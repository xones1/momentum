/**
 * Alle schreibenden Aktionen der App an einer Stelle.
 */
import { db, SYNC_TABLES, withRemoteWrites } from './db';
import { addDaysISO, isoWeekday, nowISO, programWeek, todayISO, weekStartISO } from './dates';
import { loadSettings, updateSettings } from './settings';
import {
  assignSequentialTimes, materializeSessions, splitSeries, WINDOW_FUTURE_WEEKS, WINDOW_PAST_WEEKS, type SeriesChange,
} from './recurrence';
import { resolveWorkout, type PlanContext } from './program';
import { progressRecord, allItems } from './checklist';
import { mergeRecords } from './merge';
import { ALL_DAY_WORKOUTS, buildSeedPlan } from '../data/plan';
import { SEED_EXERCISES } from '../data/exercises';
import { SEED_WORKOUTS } from '../data/workouts';
import type {
  ActiveTraining, Exercise, Lang, Rating, RecurringPlanEntry, ScheduledSession, SessionStatus, Settings, Weekday,
  Workout, WorkoutLog, WorkoutMetrics,
} from './types';

export function newId(prefix = 'id'): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${rnd}`;
}

export function planContext(settings: Settings, date: string): PlanContext {
  return {
    programWeek: programWeek(settings.startDate, date, settings.weekStartsOn),
    swimLevel: settings.swimLevel,
    longRunCapMin: settings.longRunCapMin,
  };
}

export function resolveFor(w: Workout, settings: Settings, date: string): Workout {
  return resolveWorkout(w, planContext(settings, date));
}

// ───────────────────────── Onboarding & Plan ─────────────────────────

export async function completeOnboarding(input: { lang: Lang; startDate: string; defaultTimes: Settings['defaultTimes'] }) {
  await db.transaction('rw', db.plan, db.sessions, db.settings, async () => {
    // Vorhandenen Plan (z. B. erneutes Onboarding) ersetzen.
    const now = nowISO();
    const existing = await db.plan.toArray();
    await db.plan.bulkPut(existing.map((e) => ({ ...e, deleted: true, updatedAt: now })));
    const futurePlanned = (await db.sessions.where('date').aboveOrEqual(input.startDate).toArray())
      .filter((s) => s.source === 'plan' && s.status === 'planned');
    await db.sessions.bulkPut(futurePlanned.map((s) => ({ ...s, deleted: true, updatedAt: now })));

    let plan = buildSeedPlan(input.startDate).map((e) => ({ ...e, id: existing.length ? `${e.id}~${input.startDate}` : e.id }));
    plan = applyTimesToEntries(plan, input.defaultTimes);
    await db.plan.bulkPut(plan);
    await updateSettings({ onboarded: true, lang: input.lang, startDate: input.startDate, defaultTimes: input.defaultTimes });
  });
  await ensureMaterialized();
}

function applyTimesToEntries(plan: RecurringPlanEntry[], times: Settings['defaultTimes']): RecurringPlanEntry[] {
  const out: RecurringPlanEntry[] = [];
  for (let wd = 1 as Weekday; wd <= 7; wd = (wd + 1) as Weekday) {
    const day = plan.filter((p) => p.weekday === wd);
    out.push(...assignSequentialTimes(day, times[wd], ALL_DAY_WORKOUTS));
  }
  return out;
}

/** Standard-Uhrzeiten nachträglich ändern: gilt ab heute für alle zukünftigen Termine. */
export async function changeDefaultTimes(times: Settings['defaultTimes']) {
  const today = todayISO();
  const now = nowISO();
  const plan = (await db.plan.toArray()).filter((p) => !p.deleted && (!p.validUntil || p.validUntil >= today));
  const sessions = await db.sessions.toArray();
  const withTimes = applyTimesToEntries(plan, times);
  for (const updated of withTimes) {
    const original = plan.find((p) => p.id === updated.id)!;
    if (original.time === updated.time) continue;
    const split = splitSeries(original, original.validFrom > today ? original.validFrom : today,
      { time: updated.time ?? null }, sessions, now);
    await db.plan.bulkPut([split.oldEntry, ...(split.newEntry ? [split.newEntry] : [])]);
    await db.sessions.bulkPut(split.sessionsToDelete.map((s) => ({ ...s, deleted: true, updatedAt: now })));
  }
  await updateSettings({ defaultTimes: times });
  await ensureMaterialized();
}

/** Erzeugt fehlende Plan-Termine im rollierenden Fenster (−8 bis +12 Wochen). */
export async function ensureMaterialized(): Promise<void> {
  const settings = await loadSettings();
  if (!settings.onboarded) return;
  const today = todayISO();
  const ws = weekStartISO(today, settings.weekStartsOn);
  let from = addDaysISO(ws, -7 * WINDOW_PAST_WEEKS);
  if (from < settings.startDate) from = settings.startDate;
  const to = addDaysISO(ws, 7 * WINDOW_FUTURE_WEEKS + 6);
  const [entries, existing] = await Promise.all([db.plan.toArray(), db.sessions.toArray()]);
  const created = materializeSessions(entries, existing, {
    from, to, startDate: settings.startDate, weekStartsOn: settings.weekStartsOn, now: nowISO(),
  });
  if (created.length) await db.sessions.bulkPut(created);
}

// ───────────────────────── Sessions ─────────────────────────

export type Scope = 'single' | 'future';

/** Status direkt setzen (ohne Trainingsablauf). Erledigt/Minimal erzeugen einen schlanken Log. */
export async function setSessionStatus(session: ScheduledSession, status: SessionStatus): Promise<string | undefined> {
  const now = nowISO();
  let logId = session.logId;
  if ((status === 'done' || status === 'minimal') && !logId) {
    const workout = await db.workouts.get(session.workoutId);
    const settings = await loadSettings();
    if (workout) {
      const resolved = resolveFor(workout, settings, session.date);
      const variant = status === 'minimal' ? 'minimal' : 'normal';
      const blocks = variant === 'minimal' ? resolved.minimalBlocks : resolved.blocks;
      const full = Object.fromEntries(allItems(blocks).map((i) => [i.id, i.sets]));
      const log: WorkoutLog = {
        id: newId('log'), sessionId: session.id, workoutId: workout.id, workoutSnapshot: resolved,
        variant, result: status, date: session.date, startedAt: now, finishedAt: now, progress: full,
        swimLevel: workout.category === 'swim' ? settings.swimLevel : undefined,
        quick: true, createdAt: now, updatedAt: now,
      };
      await db.logs.put(log);
      logId = log.id;
    }
  } else if ((status === 'done' || status === 'minimal') && logId) {
    const log = await db.logs.get(logId);
    if (log && !log.deleted) await db.logs.put({ ...log, result: status, updatedAt: now });
  } else if (logId) {
    // Zurück auf geplant/ausgelassen: schnellen Log entfernen, echte Aufzeichnungen bleiben erhalten.
    const log = await db.logs.get(logId);
    if (log?.quick) {
      await db.logs.put({ ...log, deleted: true, updatedAt: now });
      logId = undefined;
    }
  }
  await db.sessions.put({ ...session, status, logId, updatedAt: now });
  return logId;
}

export interface SessionPatch {
  date?: string;
  time?: string | null;
  durationMin?: number;
  workoutId?: string;
}

function applyPatch(s: ScheduledSession, p: SessionPatch, now: string): ScheduledSession {
  return {
    ...s,
    date: p.date ?? s.date,
    time: p.time === null ? undefined : p.time ?? s.time,
    durationMin: p.durationMin ?? s.durationMin,
    workoutId: p.workoutId ?? s.workoutId,
    updatedAt: now,
  };
}

/** Termin ändern – bei Plan-Terminen wahlweise nur diesen oder diesen und alle zukünftigen. */
export async function updateSession(session: ScheduledSession, patch: SessionPatch, scope: Scope): Promise<void> {
  const now = nowISO();
  if (scope === 'single' || !session.planEntryId) {
    await db.sessions.put(applyPatch(session, patch, now));
    return;
  }
  const entry = await db.plan.get(session.planEntryId);
  if (!entry) {
    await db.sessions.put(applyPatch(session, patch, now));
    return;
  }
  const fromDate = session.originDate ?? session.date;
  const change: SeriesChange = {
    weekday: patch.date ? isoWeekday(patch.date) : undefined,
    time: patch.time,
    durationMin: patch.durationMin,
    workoutId: patch.workoutId,
  };
  const sessions = await db.sessions.where('planEntryId').equals(entry.id).toArray();
  const split = splitSeries(entry, fromDate, change, sessions, now, session.id);
  const newDate = patch.date ?? session.date;
  await db.transaction('rw', db.plan, db.sessions, async () => {
    await db.plan.bulkPut([split.oldEntry, ...(split.newEntry ? [split.newEntry] : [])]);
    await db.sessions.bulkPut(split.sessionsToDelete.map((s) => ({ ...s, deleted: true, updatedAt: now })));
    // Der bearbeitete Termin wandert in die neue Serie.
    await db.sessions.put({
      ...applyPatch(session, patch, now),
      planEntryId: split.newEntry?.id ?? session.planEntryId,
      originDate: newDate,
    });
  });
  await ensureMaterialized();
}

/** Löschen (Tombstone). Gibt eine Rückgängig-Funktion zurück. */
export async function deleteSession(session: ScheduledSession, scope: Scope): Promise<() => Promise<void>> {
  const now = nowISO();
  if (scope === 'single' || !session.planEntryId) {
    await db.sessions.put({ ...session, deleted: true, updatedAt: now });
    return async () => { await db.sessions.put({ ...session, deleted: false, updatedAt: nowISO() }); };
  }
  const entry = await db.plan.get(session.planEntryId);
  if (!entry) return async () => {};
  const sessions = await db.sessions.where('planEntryId').equals(entry.id).toArray();
  const split = splitSeries(entry, session.originDate ?? session.date, null, sessions, now);
  const toDelete = [...split.sessionsToDelete];
  if (!toDelete.find((s) => s.id === session.id)) toDelete.push(session);
  await db.transaction('rw', db.plan, db.sessions, async () => {
    await db.plan.put(split.oldEntry);
    await db.sessions.bulkPut(toDelete.map((s) => ({ ...s, deleted: true, updatedAt: now })));
  });
  return async () => {
    const t = nowISO();
    await db.plan.put({ ...entry, updatedAt: t });
    await db.sessions.bulkPut(toDelete.map((s) => ({ ...s, deleted: false, updatedAt: t })));
  };
}

export interface NewSessionInput {
  workoutId: string;
  date: string;
  time?: string;
  durationMin?: number;
  /** Wöchentlich an diesen ISO-Wochentagen (leer = einmalig). */
  repeatWeekdays?: Weekday[];
}

export async function addSession(input: NewSessionInput): Promise<void> {
  const now = nowISO();
  if (input.repeatWeekdays?.length) {
    const entries: RecurringPlanEntry[] = input.repeatWeekdays.map((wd) => ({
      id: newId('plan'), workoutId: input.workoutId, weekday: wd, time: input.time, durationMin: input.durationMin,
      order: 50, validFrom: input.date, createdAt: now, updatedAt: now,
    }));
    await db.plan.bulkPut(entries);
    await ensureMaterialized();
    return;
  }
  await db.sessions.put({
    id: newId('s'), date: input.date, time: input.time, durationMin: input.durationMin, workoutId: input.workoutId,
    source: 'manual', status: 'planned', order: 50, createdAt: now, updatedAt: now,
  });
}

// ───────────────────────── Training ─────────────────────────

export async function startTraining(workoutId: string, variant: 'normal' | 'minimal', sessionId?: string, guided = false) {
  const now = nowISO();
  const active: ActiveTraining = {
    id: 'active', workoutId, variant, sessionId, guided, startedAt: now, taps: {}, skipped: [], updatedAt: now,
  };
  await db.active.put(active);
  if (sessionId) {
    const s = await db.sessions.get(sessionId);
    if (s && s.status === 'planned') await db.sessions.put({ ...s, status: 'inProgress', updatedAt: now });
  }
}

export async function updateActive(patch: Partial<ActiveTraining>) {
  const a = await db.active.get('active');
  if (a) await db.active.put({ ...a, ...patch, updatedAt: nowISO() });
}

export async function cancelTraining() {
  const a = await db.active.get('active');
  if (a?.sessionId) {
    const s = await db.sessions.get(a.sessionId);
    if (s && s.status === 'inProgress') await db.sessions.put({ ...s, status: 'planned', updatedAt: nowISO() });
  }
  await db.active.delete('active');
}

export async function finishTraining(result: 'done' | 'minimal', metrics?: WorkoutMetrics): Promise<string | undefined> {
  const a = await db.active.get('active');
  if (!a) return undefined;
  const now = nowISO();
  const settings = await loadSettings();
  const workout = await db.workouts.get(a.workoutId);
  if (!workout) return undefined;

  let session = a.sessionId ? await db.sessions.get(a.sessionId) : undefined;
  const date = session?.date ?? todayISO();
  const resolved = resolveFor(workout, settings, date);
  const blocks = a.variant === 'minimal' ? resolved.minimalBlocks : resolved.blocks;

  if (!session) {
    // Frei gestartetes Training erscheint als manueller Termin im Kalender.
    session = {
      id: newId('s'), date, workoutId: workout.id, source: 'manual', status: result, order: 60,
      durationMin: Math.round((Date.parse(now) - Date.parse(a.startedAt)) / 60000) || undefined,
      createdAt: now, updatedAt: now,
    };
  }
  // Ein bereits vorhandener schneller Log wird durch die echte Aufzeichnung ersetzt.
  if (session.logId) {
    const old = await db.logs.get(session.logId);
    if (old) await db.logs.put({ ...old, deleted: true, updatedAt: now });
  }
  const log: WorkoutLog = {
    id: newId('log'), sessionId: session.id, workoutId: workout.id, workoutSnapshot: resolved, variant: a.variant,
    result, date, startedAt: a.startedAt, finishedAt: now, progress: progressRecord(blocks, a.taps), metrics,
    swimLevel: workout.category === 'swim' ? settings.swimLevel : undefined, createdAt: now, updatedAt: now,
  };
  await db.transaction('rw', db.logs, db.sessions, db.active, async () => {
    await db.logs.put(log);
    await db.sessions.put({ ...session!, status: result, logId: log.id, updatedAt: now });
    await db.active.delete('active');
  });
  return log.id;
}

export async function saveLogRating(logId: string, rating: Rating) {
  const log = await db.logs.get(logId);
  if (log) await db.logs.put({ ...log, rating, updatedAt: nowISO() });
}

export async function saveLogMetrics(logId: string, metrics: WorkoutMetrics | undefined) {
  const log = await db.logs.get(logId);
  if (log) await db.logs.put({ ...log, metrics, updatedAt: nowISO() });
}

export async function setSwimLevel(level: number) {
  await updateSettings({ swimLevel: Math.max(1, Math.min(6, level)), swimLevelChangedAt: nowISO(), swimSuggestionDismissedAt: undefined });
}

// ───────────────────────── Bibliothek ─────────────────────────

export async function saveWorkout(w: Workout) {
  await db.workouts.put({ ...w, updatedAt: nowISO() });
}

export async function saveExercise(e: Exercise) {
  await db.exercises.put({ ...e, updatedAt: nowISO() });
}

export async function duplicateWorkout(w: Workout): Promise<Workout> {
  const now = nowISO();
  const copy: Workout = {
    ...structuredClone(w), id: newId('w'), isCustom: true, deleted: false, createdAt: now, updatedAt: now,
    name: { de: `${w.name.de} (Kopie)`, en: `${w.name.en} (copy)` },
  };
  await db.workouts.put(copy);
  return copy;
}

export async function deleteWorkout(w: Workout): Promise<() => Promise<void>> {
  await db.workouts.put({ ...w, deleted: true, updatedAt: nowISO() });
  return async () => { await db.workouts.put({ ...w, deleted: false, updatedAt: nowISO() }); };
}

export async function deleteExercise(e: Exercise): Promise<() => Promise<void>> {
  await db.exercises.put({ ...e, deleted: true, updatedAt: nowISO() });
  return async () => { await db.exercises.put({ ...e, deleted: false, updatedAt: nowISO() }); };
}

export async function restoreDefaultWorkout(id: string) {
  const seed = SEED_WORKOUTS.find((w) => w.id === id);
  if (seed) await db.workouts.put({ ...structuredClone(seed), updatedAt: nowISO() });
}

export async function restoreDefaultExercise(id: string) {
  const seed = SEED_EXERCISES.find((e) => e.id === id);
  if (seed) await db.exercises.put({ ...structuredClone(seed), updatedAt: nowISO() });
}

// ───────────────────────── Backup ─────────────────────────

export interface BackupFile {
  app: 'momentum';
  version: 1;
  exportedAt: string;
  settings: Settings;
  tables: Record<string, unknown[]>;
}

export async function exportBackup(): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {};
  for (const t of SYNC_TABLES) tables[t] = await db.table(t).toArray();
  return { app: 'momentum', version: 1, exportedAt: nowISO(), settings: await loadSettings(), tables };
}

/** Importiert ein Backup und führt es mit den lokalen Daten zusammen (neuere Version gewinnt). */
export async function importBackup(file: BackupFile): Promise<number> {
  if (file?.app !== 'momentum' || !file.tables) throw new Error('invalid');
  let changed = 0;
  await withRemoteWrites(() => db.transaction('rw', SYNC_TABLES.map((t) => db.table(t)), async () => {
    for (const t of SYNC_TABLES) {
      const remote = (file.tables[t] ?? []) as { id: string; createdAt: string; updatedAt: string }[];
      const local = (await db.table(t).toArray()) as typeof remote;
      const { changedLocal } = mergeRecords(local, remote);
      if (changedLocal.length) await db.table(t).bulkPut(changedLocal);
      changed += changedLocal.length;
    }
  }));
  const current = await loadSettings();
  if (file.settings && (!current.onboarded || file.settings.updatedAt > current.updatedAt)) {
    await db.settings.put({ ...file.settings, deviceId: current.deviceId });
  }
  await ensureMaterialized();
  return changed;
}

export function downloadFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
