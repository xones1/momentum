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

/* ------------------------------------------------------------------------- *
 * Rohdaten-Format des einfachen Kurzbefehls (nur 3 Aktionen):
 *
 *   Momentum Lauf
 *   Start: <Startdaten aller Distanz-Samples, eine pro Zeile>
 *   Ende: <Enddaten>
 *   Distanz: <Werte>
 *   Einheit: <Einheiten>
 *   Puls-Zeit: <Startdaten der Herzfrequenz-Samples>   (optional)
 *   Puls: <Werte>                                     (optional)
 *
 * Die App sucht darin den zusammenhängenden Block mit der größten Strecke
 * (= das Training), berechnet Dauer/Distanz und mittelt den Puls in diesem Fenster.
 * ------------------------------------------------------------------------- */

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mär: 2, mrz: 2, mar: 2, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, aug: 7,
  sep: 8, okt: 9, oct: 9, nov: 10, dez: 11, dec: 11,
};

/** Zeitpunkt aus beliebigem Kurzbefehl-Datumsformat (DE/EN, kurz/mittel/lang, ISO). */
export function parseLooseDate(raw: string, now = new Date()): Date | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d/.test(s)) {
    const iso = parseDate(s);
    if (iso) return iso;
  }
  const ampm = s.match(/(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([ap])\.?\s*m\b\.?/i);
  const clock = ampm ?? s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!clock) return undefined;
  let h = Number(clock[1]);
  if (ampm) {
    const pm = ampm[4].toLowerCase() === 'p';
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  const mi = Number(clock[2]);
  const sec = Number(clock[3] ?? 0);
  // Datumsteil: alles vor der Uhrzeit
  const datePart = s.slice(0, clock.index).toLowerCase();
  const year = (y: string) => (Number(y) < 100 ? 2000 + Number(y) : Number(y));
  const at = (y: number, m: number, d: number) => new Date(y, m, d, h, mi, sec);
  let m: RegExpMatchArray | null;
  if ((m = datePart.match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/))) return at(year(m[3]), Number(m[2]) - 1, Number(m[1]));
  if ((m = datePart.match(/(\d{1,2})\.?\s*([a-zä]{3})[a-zä]*\.?\s*(\d{4})/)) && MONTHS[m[2]] != null) return at(Number(m[3]), MONTHS[m[2]], Number(m[1]));
  if ((m = datePart.match(/([a-zä]{3})[a-zä]*\.?\s+(\d{1,2}),?\s+(\d{4})/)) && MONTHS[m[1]] != null) return at(Number(m[3]), MONTHS[m[1]], Number(m[2]));
  if ((m = datePart.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) {
    // US (M/T) oder UK (T/M): die Variante, die am nächsten am heutigen Tag liegt
    const y = year(m[3]);
    const [p, q] = [Number(m[1]), Number(m[2])];
    const valid = (mon: number, day: number) => mon >= 1 && mon <= 12 && new Date(y, mon - 1, day).getDate() === day;
    const cands = [valid(p, q) ? at(y, p - 1, q) : null, valid(q, p) ? at(y, q - 1, p) : null].filter((d): d is Date => !!d);
    const dist = (d: Date) => Math.abs(d.getTime() - now.getTime());
    return cands.sort((x, z) => dist(x) - dist(z))[0];
  }
  const base = new Date(now);
  if (/gestern|yesterday/.test(datePart)) base.setDate(base.getDate() - 1);
  return at(base.getFullYear(), base.getMonth(), base.getDate());
}

type RawKey = 'start' | 'end' | 'dist' | 'unit' | 'hrTime' | 'hr';
const RAW_LABELS: [RegExp, RawKey][] = [
  [/^(puls[- ]?zeit(en)?|hr[- ]?times?|heart[- ]?rate[- ]?times?)$/, 'hrTime'],
  [/^(puls|hr|heart[- ]?rate|herzfrequenz)$/, 'hr'],
  [/^(start|beginn|startdatum|start[- ]?date)$/, 'start'],
  [/^(ende|end|enddatum|end[- ]?date)$/, 'end'],
  [/^(distanz|distance|strecke|wert|werte|value|values)$/, 'dist'],
  [/^(einheit|einheiten|unit|units)$/, 'unit'],
];

/**
 * Wandelt den Rohtext des einfachen Kurzbefehls in Import-Parameter um.
 * Gibt null zurück, wenn der Text nicht von einem Momentum-Kurzbefehl stammt.
 */
export function parseShortcutText(text: string, now = new Date()): URLSearchParams | null {
  const lines = text.split(/\r?\n/);
  const head = lines.find((l) => l.trim())?.toLowerCase() ?? '';
  if (!/momentum/.test(head)) return null;
  const type: ImportType | undefined = /schwimm|swim/.test(head) ? 'swim' : /lauf|run|jog/.test(head) ? 'run' : undefined;
  if (!type) return null;

  const cols: Record<RawKey, string[]> = { start: [], end: [], dist: [], unit: [], hrTime: [], hr: [] };
  let cur: RawKey | undefined;
  for (const line of lines.slice(lines.findIndex((l) => l.trim()) + 1)) {
    const lab = line.match(/^\s*([A-Za-zÄÖÜäöü][A-Za-zÄÖÜäöü \-]*?)\s*:\s*(.*)$/);
    const key = lab ? RAW_LABELS.find(([re]) => re.test(lab[1].toLowerCase()))?.[1] : undefined;
    if (key) {
      cur = key;
      if (lab![2].trim()) cols[key].push(lab![2].trim());
    } else if (cur && line.trim()) {
      cols[cur].push(line.trim());
    }
  }

  // Distanz-Samples paaren und nach Zeit sortieren
  type Sample = { s: number; e: number; v: number };
  const samples: Sample[] = [];
  for (let i = 0; i < cols.dist.length; i++) {
    const v = parseNumber(cols.dist[i]);
    const s = cols.start[i] ? parseLooseDate(cols.start[i], now) : undefined;
    if (v == null || v <= 0 || !s) continue;
    const e = cols.end[i] ? parseLooseDate(cols.end[i], now) : undefined;
    samples.push({ s: s.getTime(), e: Math.max(s.getTime(), e?.getTime() ?? s.getTime()), v });
  }
  const params = new URLSearchParams({ type, source: 'health' });
  if (!samples.length) return params;
  samples.sort((a, b) => a.s - b.s);

  // In zusammenhängende Blöcke teilen; der Block mit der größten Strecke ist das Training
  const maxGap = (type === 'swim' ? 10 : 6) * 60_000;
  const blocks: Sample[][] = [];
  let lastEnd = -Infinity;
  for (const smp of samples) {
    if (smp.s - lastEnd > maxGap) blocks.push([]);
    blocks[blocks.length - 1].push(smp);
    lastEnd = Math.max(lastEnd, smp.e);
  }
  const sum = (b: Sample[]) => b.reduce((acc, x) => acc + x.v, 0);
  const best = blocks.reduce((a, b) => (sum(b) > sum(a) ? b : a));
  const start = best[0].s;
  const end = Math.max(...best.map((x) => x.e));
  const total = sum(best);

  const unit = (cols.unit.find((u) => u.trim()) ?? '').toLowerCase().trim();
  const factor = /^km|kilomet/.test(unit) ? 1000 : /^mi|meile|mile/.test(unit) ? 1609.344 : /^yd|yard/.test(unit) ? 0.9144
    : /^ft|fu(ß|ss)|feet|foot/.test(unit) ? 0.3048 : /^m\b|^m$|met/.test(unit) ? 1 : type === 'run' && total < 100 ? 1000 : 1;
  params.set('start', new Date(start).toISOString());
  if (end > start) params.set('end', new Date(end).toISOString());
  params.set('distanceM', String(Math.round(total * factor)));

  // Puls: Durchschnitt der Herzfrequenz-Samples im Trainingsfenster
  const hrVals: number[] = [];
  for (let i = 0; i < cols.hr.length; i++) {
    const t = cols.hrTime[i] ? parseLooseDate(cols.hrTime[i], now)?.getTime() : undefined;
    const v = parseNumber(cols.hr[i]);
    if (t == null || v == null) continue;
    if (t >= start - 60_000 && t <= end + 60_000) hrVals.push(v);
  }
  if (hrVals.length) params.set('avgHr', String(Math.round(hrVals.reduce((a, b) => a + b, 0) / hrVals.length)));
  return params;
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
