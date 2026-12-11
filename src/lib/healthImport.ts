/**
 * Import eines Laufs/Schwimmens aus Apple Health über einen iOS-Kurzbefehl (Abschnitt 15).
 * Route: #/import?type=run|swim&start=ISO&durationS=…&distanceM=…&avgHr=…&laps=…&source=health
 *
 * Kurzbefehle liefern Werte je nach iOS-Version und Region unterschiedlich formatiert
 * (z. B. „5,23 km“, „1.234 m“, „11.12.2026, 18:05“, „0:42:10“). Der Parser ist daher
 * bewusst tolerant; alles bleibt vor dem Übernehmen im Bestätigungs-Screen editierbar.
 */
import { db } from './db';
import { nowISO, toISODate } from './dates';
import { loadSettings } from './settings';
import { allItems } from './checklist';
import { newId, resolveFor } from './actions';
import type { ScheduledSession, Workout, WorkoutLog, WorkoutMetrics } from './types';

export type ImportType = 'run' | 'swim';

export interface HealthImport {
  type: ImportType;
  /** Lokales Datum yyyy-mm-dd */
  date: string;
  /** Startzeit HH:mm (falls bekannt) */
  time?: string;
  /** Startzeitpunkt als ISO (falls bekannt) – auch für die Duplikat-Erkennung */
  start?: string;
  durationS?: number;
  distanceM?: number;
  avgHr?: number;
  laps?: number;
  source: 'health' | 'manual';
}

const TYPE_ALIASES: Record<string, ImportType> = {
  run: 'run', running: 'run', laufen: 'run', lauf: 'run', jogging: 'run',
  swim: 'swim', swimming: 'swim', schwimmen: 'swim', pool: 'swim', poolswim: 'swim',
};

/** Zahl aus „5,23“, „1.234,5“, „1,234.5“, „5230 m“ … */
export function parseNumber(raw: string | null | undefined): number | undefined {
  if (raw == null) return undefined;
  let s = String(raw).trim().replace(/[\s  ]/g, '').replace(/[^\d.,-]/g, '');
  if (!s || !/\d/.test(s)) return undefined;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    // Das zuletzt stehende Zeichen ist das Dezimaltrennzeichen
    const dec = lastComma > lastDot ? ',' : '.';
    s = s.split(dec === ',' ? '.' : ',').join('').replace(',', '.');
  } else if (lastComma >= 0) {
    // „1,234“ (genau 3 Nachkommastellen, mehrere Gruppen) = Tausender, sonst Dezimal
    s = /^-?\d{1,3}(,\d{3})+$/.test(s) && s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s) && s.split('.').length > 2) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Strecke in Metern; erkennt Einheiten (km, m, mi, yd). Ohne Einheit: <100 → km, sonst m. */
export function parseDistance(raw: string | null | undefined, unitHint?: 'km' | 'm'): number | undefined {
  if (raw == null) return undefined;
  const u = String(raw).toLowerCase();
  const isKm = /km/.test(u) || unitHint === 'km';
  // „1.500 m“ / „1,500 m“: bei Metern sind drei Nachkommastellen unplausibel → Tausendertrennzeichen
  const digits = u.replace(/[^\d.,]/g, '');
  const n = !isKm && /^\d{1,3}[.,]\d{3}$/.test(digits) ? Number(digits.replace(/[.,]/, '')) : parseNumber(raw);
  if (n == null || n <= 0) return undefined;
  let m: number;
  if (isKm) m = n * 1000;
  else if (/mi/.test(u)) m = n * 1609.344;
  else if (/yd/.test(u)) m = n * 0.9144;
  else if (/\bm\b|m$/.test(u.trim()) || unitHint === 'm') m = n;
  else m = n < 100 ? n * 1000 : n;
  return Math.round(m);
}

/** Dauer in Sekunden aus „2530“, „42:10“, „0:42:10“, „42 min“, „1 h 5 min“. */
export function parseDuration(raw: string | null | undefined, unitHint?: 'min' | 's'): number | undefined {
  if (raw == null) return undefined;
  const s = String(raw).trim().toLowerCase();
  if (!s) return undefined;
  const clock = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (clock) {
    const [a, b, c] = [Number(clock[1]), Number(clock[2]), clock[3] != null ? Number(clock[3]) : undefined];
    return c != null ? a * 3600 + b * 60 + c : a * 60 + b;
  }
  const h = s.match(/([\d.,]+)\s*(h|std)/);
  const mi = s.match(/([\d.,]+)\s*(min|m\b)/);
  const se = s.match(/([\d.,]+)\s*(s|sek|sec)\b/);
  if (h || mi || se) {
    const total = (parseNumber(h?.[1]) ?? 0) * 3600 + (parseNumber(mi?.[1]) ?? 0) * 60 + (parseNumber(se?.[1]) ?? 0);
    return total > 0 ? Math.round(total) : undefined;
  }
  const n = parseNumber(s);
  if (n == null || n <= 0) return undefined;
  return Math.round(unitHint === 'min' ? n * 60 : n);
}

/** Zeitpunkt aus ISO 8601 oder deutschem/englischem Kurzbefehl-Datumsformat. */
export function parseDate(raw: string | null | undefined): Date | undefined {
  if (!raw) return undefined;
  const s = String(raw).trim();
  // 11.12.2026, 18:05[:00]  |  11.12.26 18:05
  const de = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4}),?\s*(?:um\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (de) {
    const y = Number(de[3]) < 100 ? 2000 + Number(de[3]) : Number(de[3]);
    return new Date(y, Number(de[2]) - 1, Number(de[1]), Number(de[4]), Number(de[5]), Number(de[6] ?? 0));
  }
  // „2026-12-11 18:05:00 +0100“ (Kurzbefehle ohne „T“)
  const spaced = s.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}(?::\d{2})?)\s*([+-]\d{2}):?(\d{2})$/, '$1T$2$3:$4');
  const t = Date.parse(spaced);
  if (!Number.isNaN(t)) return new Date(t);
  // Nur Datum „11.12.2026“
  const dOnly = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dOnly) return new Date(Number(dOnly[3]), Number(dOnly[2]) - 1, Number(dOnly[1]), 12, 0, 0);
  return undefined;
}

export type ParseResult = { ok: true; data: HealthImport } | { ok: false; error: 'type' };

export function parseImportParams(params: URLSearchParams, now = new Date()): ParseResult {
  const type = TYPE_ALIASES[(params.get('type') ?? '').trim().toLowerCase().replace(/[^a-z]/g, '')];
  if (!type) return { ok: false, error: 'type' };

  const start = parseDate(params.get('start'));
  const end = parseDate(params.get('end'));
  let durationS = parseDuration(params.get('durationS'), 's') ?? parseDuration(params.get('durationMin'), 'min') ?? parseDuration(params.get('duration'));
  if (!durationS && start && end && end > start) durationS = Math.round((end.getTime() - start.getTime()) / 1000);
  const distanceM = parseDistance(params.get('distanceM'), 'm') ?? parseDistance(params.get('distanceKm'), 'km') ?? parseDistance(params.get('distance'));
  const hr = parseNumber(params.get('avgHr'));
  const laps = parseNumber(params.get('laps'));
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    ok: true,
    data: {
      type,
      date: toISODate(start ?? now),
      time: start ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : undefined,
      start: start?.toISOString(),
      durationS: durationS && durationS < 24 * 3600 ? durationS : undefined,
      distanceM: distanceM && distanceM < 500_000 ? distanceM : undefined,
      avgHr: hr && hr > 30 && hr < 250 ? Math.round(hr) : undefined,
      laps: laps && laps > 0 && laps < 1000 ? Math.round(laps) : undefined,
      source: params.get('source') === 'manual' ? 'manual' : 'health',
    },
  };
}

/** Kurzbefehl-Werte ohne Typ-Präfix (Hash-Teil nach „?“) aus der aktuellen URL. */
export function hashParams(hash: string): URLSearchParams {
  const i = hash.indexOf('?');
  return new URLSearchParams(i >= 0 ? hash.slice(i + 1) : '');
}

/** Passende Termine desselben Tages und derselben Kategorie, bester Vorschlag zuerst. */
export function matchSessions(
  imp: HealthImport,
  sessions: ScheduledSession[],
  workouts: Map<string, Workout>,
): ScheduledSession[] {
  const toMin = (t?: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : undefined);
  const target = toMin(imp.time);
  const rank = (s: ScheduledSession) => (s.status === 'planned' || s.status === 'inProgress' ? 0 : s.status === 'skipped' ? 1 : 2);
  return sessions
    .filter((s) => !s.deleted && s.date === imp.date && workouts.get(s.workoutId)?.category === imp.type)
    .sort((a, b) => {
      const r = rank(a) - rank(b);
      if (r) return r;
      const da = target != null && a.time ? Math.abs(toMin(a.time)! - target) : 9999;
      const db_ = target != null && b.time ? Math.abs(toMin(b.time)! - target) : 9999;
      return da - db_ || (a.order ?? 50) - (b.order ?? 50);
    });
}

export function toMetrics(imp: HealthImport): WorkoutMetrics {
  return {
    source: imp.source,
    distanceM: imp.distanceM,
    durationS: imp.durationS,
    avgHr: imp.avgHr,
    laps: imp.type === 'swim' ? imp.laps : undefined,
    avgPaceSPerKm: imp.type === 'run' && imp.distanceM && imp.durationS ? Math.round(imp.durationS / (imp.distanceM / 1000)) : undefined,
  };
}

/** Wurde genau dieses Workout schon einmal übernommen? */
export async function findDuplicate(imp: HealthImport): Promise<WorkoutLog | undefined> {
  if (!imp.start) return undefined;
  const logs = await db.logs.where('date').equals(imp.date).toArray();
  return logs.find((l) => !l.deleted && l.metrics?.source === 'health' && l.startedAt === imp.start);
}

/**
 * Übernimmt die Werte: in einen bestehenden Termin (Metriken ergänzen, auf erledigt setzen)
 * oder als neuen Termin mit dem gewählten Workout. Gibt die Log-ID zurück.
 */
export async function applyImport(imp: HealthImport, target: { sessionId: string } | { workoutId: string }): Promise<string> {
  const now = nowISO();
  const settings = await loadSettings();
  const metrics = toMetrics(imp);
  const startedAt = imp.start ?? now;
  const finishedAt = imp.start && imp.durationS ? new Date(Date.parse(imp.start) + imp.durationS * 1000).toISOString() : now;

  let session: ScheduledSession | undefined;
  if ('sessionId' in target) session = await db.sessions.get(target.sessionId);
  const workoutId = session?.workoutId ?? ('workoutId' in target ? target.workoutId : undefined);
  const workout = workoutId ? await db.workouts.get(workoutId) : undefined;
  if (!workout) throw new Error('workout-missing');

  if (!session) {
    session = {
      id: newId('s'), date: imp.date, time: imp.time, workoutId: workout.id, source: 'manual', status: 'done', order: 60,
      durationMin: imp.durationS ? Math.max(1, Math.round(imp.durationS / 60)) : undefined, createdAt: now, updatedAt: now,
    };
  }

  const existing = session.logId ? await db.logs.get(session.logId) : undefined;
  const result = session.status === 'minimal' ? 'minimal' : 'done';
  let log: WorkoutLog;
  if (existing && !existing.deleted) {
    // Vorhandene Aufzeichnung behalten (Checkliste, Bewertung) – nur Messwerte ergänzen
    log = {
      ...existing, result, metrics: { ...existing.metrics, ...stripUndefined(metrics), source: metrics.source }, quick: false,
      startedAt: existing.quick ? startedAt : existing.startedAt, finishedAt: existing.quick ? finishedAt : existing.finishedAt,
      updatedAt: now,
    };
  } else {
    const resolved = resolveFor(workout, settings, session.date);
    const blocks = resolved.blocks;
    log = {
      id: newId('log'), sessionId: session.id, workoutId: workout.id, workoutSnapshot: resolved, variant: 'normal', result,
      date: session.date, startedAt, finishedAt, progress: Object.fromEntries(allItems(blocks).map((i) => [i.id, i.sets])),
      metrics, swimLevel: workout.category === 'swim' ? settings.swimLevel : undefined, createdAt: now, updatedAt: now,
    };
  }
  const s = session;
  await db.transaction('rw', db.logs, db.sessions, async () => {
    await db.logs.put(log);
    await db.sessions.put({ ...s, status: result, logId: log.id, updatedAt: now });
  });
  return log.id;
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export const DEFAULT_IMPORT_WORKOUT: Record<ImportType, string> = { run: 'run_easy', swim: 'swim_a' };
