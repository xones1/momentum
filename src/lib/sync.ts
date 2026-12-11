/**
 * Verschlüsselter Sync über ein privates GitHub-Gist (Abschnitt 14).
 *
 * Ablauf eines Sync-Laufs:
 *   1. Gist lesen und entschlüsseln (oder anlegen, falls noch keins existiert)
 *   2. pro Datensatz zusammenführen (Last-Write-Wins über updatedAt, Tombstones,
 *      Geräte-ID als Tie-Breaker – siehe merge.ts)
 *   3. Gewinner lokal speichern
 *   4. falls lokal etwas Neueres dabei war: verschlüsselt zurückschreiben
 *
 * Token und Passphrase liegen nur im localStorage dieses Geräts – nie im Backup,
 * nie im Gist, nie im Code.
 */
import { useSyncExternalStore } from 'react';
import { db, SYNC_TABLES, withRemoteWrites, type SyncTable } from './db';
import { mergeRecords } from './merge';
import { decryptText, deriveKey, encryptText, fromB64, WrongPassphraseError, type Envelope } from './crypto';
import { loadSettings } from './settings';
import type { Settings, SyncMeta } from './types';

export const GIST_FILE = 'momentum-sync.json';
const API = 'https://api.github.com';
const CONFIG_KEY = 'momentum.sync';
const AUTO_INTERVAL_MS = 5 * 60 * 1000;

// ───────────────────────── Datenformat ─────────────────────────

export type SyncedSettings = Omit<Settings, 'deviceId'>;

export interface SyncPayload {
  app: 'momentum';
  v: 1;
  writtenAt: string;
  writtenBy: string;
  settings?: SyncedSettings;
  tables: Partial<Record<SyncTable, SyncMeta[]>>;
}

export interface LocalState {
  settings: Settings;
  tables: Record<SyncTable, SyncMeta[]>;
}

export interface MergePlan {
  /** Datensätze, die lokal geschrieben werden müssen. */
  writeLocal: Partial<Record<SyncTable, SyncMeta[]>>;
  /** Einstellungen von einem anderen Gerät übernehmen (deviceId bleibt lokal). */
  applySettings?: Settings;
  /** Zusammengeführter Stand für den Upload. */
  payload: SyncPayload;
  /** true = Remote kennt noch nicht alles (Upload nötig). */
  needsUpload: boolean;
  changedLocally: number;
}

function stripSettings(s: Settings): SyncedSettings {
  const { deviceId: _d, ...rest } = s;
  return rest;
}

/**
 * Reine Zusammenführung (ohne Netzwerk/DB) – Kern der Sync-Logik, unit-getestet.
 * `firstSync`: Dieses Gerät synchronisiert zum ersten Mal → bestehende Einstellungen
 * aus dem Gist übernehmen (sonst würde ein frisch eingerichtetes Gerät den Plan
 * des Hauptgeräts überschreiben).
 */
export function planMerge(local: LocalState, remote: SyncPayload | null, firstSync: boolean, now: string): MergePlan {
  const writeLocal: MergePlan['writeLocal'] = {};
  const tables: SyncPayload['tables'] = {};
  let needsUpload = !remote;
  let changedLocally = 0;

  for (const t of SYNC_TABLES) {
    const loc = local.tables[t] ?? [];
    const rem = remote?.tables[t] ?? [];
    const toLocal = mergeRecords(loc, rem);
    if (toLocal.changedLocal.length) {
      writeLocal[t] = toLocal.changedLocal;
      changedLocally += toLocal.changedLocal.length;
    }
    tables[t] = toLocal.merged;
    // Hat das Remote etwas nicht, das wir haben (oder ist unseres neuer)?
    if (!needsUpload && mergeRecords(rem, loc).changedLocal.length) needsUpload = true;
  }

  let settings: SyncedSettings = stripSettings(local.settings);
  let applySettings: Settings | undefined;
  if (remote?.settings) {
    const remoteWins = firstSync
      ? remote.settings.onboarded
      : remote.settings.updatedAt > local.settings.updatedAt;
    if (remoteWins) {
      settings = remote.settings;
      if (JSON.stringify(remote.settings) !== JSON.stringify(stripSettings(local.settings))) {
        applySettings = { ...remote.settings, deviceId: local.settings.deviceId };
      }
    } else if (remote.settings.updatedAt !== local.settings.updatedAt) {
      needsUpload = true;
    }
  } else {
    needsUpload = true;
  }

  return {
    writeLocal,
    applySettings,
    payload: { app: 'momentum', v: 1, writtenAt: now, writtenBy: local.settings.deviceId, settings, tables },
    needsUpload,
    changedLocally,
  };
}

// ───────────────────────── GitHub-Gist ─────────────────────────

export type SyncErrorCode = 'auth' | 'scope' | 'passphrase' | 'offline' | 'ratelimit' | 'network' | 'invalid';

export class SyncError extends Error {
  constructor(public code: SyncErrorCode, detail?: string) {
    super(detail ?? code);
  }
}

type Fetch = typeof fetch;

export class GistClient {
  constructor(private token: string, private fetchImpl: Fetch = (...a) => fetch(...a)) {}

  private async req(path: string, init: RequestInit = {}): Promise<Response> {
    let res: Response;
    try {
      res = await this.fetchImpl(path.startsWith('http') ? path : API + path, {
        ...init,
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new SyncError(navigator.onLine === false ? 'offline' : 'network');
    }
    if (res.ok) return res;
    if (res.status === 401) throw new SyncError('auth');
    if (res.status === 403 || res.status === 429) {
      if (res.headers.get('x-ratelimit-remaining') === '0' || res.status === 429) throw new SyncError('ratelimit');
      throw new SyncError('scope');
    }
    if (res.status === 404) throw new SyncError('scope', 'not-found');
    throw new SyncError('network', `HTTP ${res.status}`);
  }

  /** Sucht das Momentum-Gist (fester Dateiname) unter den Gists des Kontos. */
  async find(): Promise<string | null> {
    for (let page = 1; page <= 10; page++) {
      const list = (await (await this.req(`/gists?per_page=100&page=${page}`)).json()) as { id: string; files: Record<string, unknown> }[];
      const hit = list.find((g) => g.files && GIST_FILE in g.files);
      if (hit) return hit.id;
      if (list.length < 100) return null;
    }
    return null;
  }

  /** Liest den Dateiinhalt; `null`, wenn das Gist nicht (mehr) existiert. */
  async read(id: string): Promise<string | null> {
    let res: Response;
    try {
      res = await this.req(`/gists/${id}`);
    } catch (e) {
      if (e instanceof SyncError && e.message === 'not-found') return null;
      throw e;
    }
    const gist = (await res.json()) as { files: Record<string, { content?: string; truncated?: boolean; raw_url?: string }> };
    const f = gist.files?.[GIST_FILE];
    if (!f) return null;
    // Große Dateien liefert die API gekürzt – dann die Rohdatei laden
    if (f.truncated && f.raw_url) return (await this.req(f.raw_url)).text();
    return f.content ?? null;
  }

  async create(content: string): Promise<string> {
    const res = await this.req('/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: 'Momentum – verschlüsselte Sync-Daten (nicht bearbeiten)',
        public: false,
        files: { [GIST_FILE]: { content } },
      }),
    });
    return ((await res.json()) as { id: string }).id;
  }

  async update(id: string, content: string): Promise<void> {
    await this.req(`/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files: { [GIST_FILE]: { content } } }) });
  }
}

// ───────────────────────── Lokale Konfiguration ─────────────────────────

export interface SyncConfig {
  token: string;
  passphrase: string;
  gistId?: string;
  lastSyncAt?: string;
}

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? (JSON.parse(raw) as SyncConfig) : null;
  } catch {
    return null;
  }
}

function saveSyncConfig(c: SyncConfig | null) {
  if (c) localStorage.setItem(CONFIG_KEY, JSON.stringify(c));
  else localStorage.removeItem(CONFIG_KEY);
  emit({});
}

// ───────────────────────── Status für die Oberfläche ─────────────────────────

export interface SyncStatus {
  configured: boolean;
  running: boolean;
  lastSyncAt?: string;
  error?: SyncErrorCode;
}

let status: SyncStatus = { configured: !!loadSyncConfig(), running: false, lastSyncAt: loadSyncConfig()?.lastSyncAt };
const listeners = new Set<() => void>();

function emit(patch: Partial<SyncStatus>) {
  const c = loadSyncConfig();
  status = { ...status, ...patch, configured: !!c, lastSyncAt: c?.lastSyncAt };
  listeners.forEach((l) => l());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

// ───────────────────────── Sync-Lauf ─────────────────────────

let keyCache: { pass: string; salt: string; iter: number; key: CryptoKey } | null = null;

async function keyFor(pass: string, saltB64: string, iter: number): Promise<CryptoKey> {
  if (keyCache && keyCache.pass === pass && keyCache.salt === saltB64 && keyCache.iter === iter) return keyCache.key;
  const key = await deriveKey(pass, fromB64(saltB64), iter);
  keyCache = { pass, salt: saltB64, iter, key };
  return key;
}

async function readLocal(): Promise<LocalState> {
  const tables = {} as Record<SyncTable, SyncMeta[]>;
  for (const t of SYNC_TABLES) tables[t] = (await db.table(t).toArray()) as SyncMeta[];
  return { settings: await loadSettings(), tables };
}

async function decode(content: string, pass: string): Promise<{ payload: SyncPayload; env: Envelope }> {
  let env: Envelope;
  try {
    env = JSON.parse(content) as Envelope;
  } catch {
    throw new SyncError('invalid');
  }
  try {
    const text = await decryptText(env, pass, await keyFor(pass, env.salt, env.iter));
    const payload = JSON.parse(text) as SyncPayload;
    if (payload.app !== 'momentum') throw new SyncError('invalid');
    return { payload, env };
  } catch (e) {
    if (e instanceof WrongPassphraseError) throw new SyncError('passphrase');
    if (e instanceof SyncError) throw e;
    throw new SyncError('invalid');
  }
}

async function encode(payload: SyncPayload, pass: string, prev?: Envelope): Promise<string> {
  const reuse = prev ? { key: await keyFor(pass, prev.salt, prev.iter), salt: fromB64(prev.salt), iter: prev.iter } : undefined;
  return JSON.stringify(await encryptText(JSON.stringify(payload), pass, reuse));
}

let inFlight: Promise<void> | null = null;

/** Führt einen Sync aus. Mehrfachaufrufe während eines Laufs warten auf denselben Lauf. */
export function syncNow(config?: SyncConfig): Promise<void> {
  if (!inFlight) {
    inFlight = runSync(config).finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

async function runSync(override?: SyncConfig): Promise<void> {
  const cfg = override ?? loadSyncConfig();
  if (!cfg) return;
  if (navigator.onLine === false) {
    emit({ error: 'offline' });
    throw new SyncError('offline');
  }
  emit({ running: true, error: undefined });
  try {
    const client = new GistClient(cfg.token);
    let gistId = cfg.gistId ?? (await client.find()) ?? undefined;
    let content = gistId ? await client.read(gistId) : null;
    if (gistId && content === null) {
      // Gist gelöscht → neu suchen bzw. neu anlegen
      gistId = (await client.find()) ?? undefined;
      content = gistId ? await client.read(gistId) : null;
    }
    const remote = content ? await decode(content, cfg.passphrase) : null;

    const local = await readLocal();
    const plan = planMerge(local, remote?.payload ?? null, !cfg.lastSyncAt, new Date().toISOString());

    await withRemoteWrites(() => db.transaction('rw', SYNC_TABLES.map((t) => db.table(t)), async () => {
      for (const t of SYNC_TABLES) {
        const recs = plan.writeLocal[t];
        if (recs?.length) await db.table(t).bulkPut(recs);
      }
    }));
    if (plan.applySettings) await db.settings.put(plan.applySettings);
    if (plan.changedLocally || plan.applySettings) {
      const { ensureMaterialized } = await import('./actions');
      await ensureMaterialized();
    }

    if (plan.needsUpload || !gistId) {
      const out = await encode(plan.payload, cfg.passphrase, remote?.env);
      if (gistId) await client.update(gistId, out);
      else gistId = await client.create(out);
    }

    saveSyncConfig({ ...cfg, gistId, lastSyncAt: new Date().toISOString() });
    emit({ running: false, error: undefined });
  } catch (e) {
    const code: SyncErrorCode = e instanceof SyncError ? e.code : 'network';
    emit({ running: false, error: code });
    throw e instanceof SyncError ? e : new SyncError(code);
  }
}

/**
 * Sync einrichten: prüft Token und Passphrase mit einem echten Lauf und speichert
 * die Zugangsdaten nur, wenn alles geklappt hat.
 */
export async function connectSync(token: string, passphrase: string): Promise<void> {
  const cfg: SyncConfig = { token: token.trim(), passphrase };
  await syncNow(cfg);
}

/** Zugangsdaten von diesem Gerät entfernen (das Gist bleibt erhalten). */
export function disconnectSync() {
  keyCache = null;
  saveSyncConfig(null);
  emit({ error: undefined });
}

/** Automatischer Sync: beim Start, beim Verlassen der App, alle 5 min und wenn wieder online. */
export function startAutoSync(): () => void {
  const run = () => {
    if (loadSyncConfig()) syncNow().catch(() => undefined);
  };
  run();
  const onVis = () => run();
  const timer = window.setInterval(() => document.visibilityState === 'visible' && run(), AUTO_INTERVAL_MS);
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('online', run);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('online', run);
  };
}
