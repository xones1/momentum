/**
 * Wiederkehrende Termine: Aus dem Wochenplan (RecurringPlanEntry) werden konkrete
 * Sessions für ein rollierendes Fenster erzeugt. Änderungen an Serien folgen dem
 * Apple-Kalender-Muster "Nur dieser Termin" / "Dieser und alle zukünftigen".
 */
import { addDaysISO, isoWeekday, minutesToTime, programWeek, timeToMinutes } from './dates';
import type { RecurringPlanEntry, ScheduledSession, Weekday } from './types';

export const WINDOW_PAST_WEEKS = 8;
export const WINDOW_FUTURE_WEEKS = 12;

export interface MaterializeOptions {
  from: string;
  to: string;
  startDate: string;
  weekStartsOn: 0 | 1;
  now: string;
}

export function sessionKey(planEntryId: string, originDate: string): string {
  return `${planEntryId}|${originDate}`;
}

export function planSessionId(planEntryId: string, originDate: string): string {
  return `s-${planEntryId}-${originDate}`;
}

/** Ist der Planeintrag an diesem Datum aktiv? */
export function entryOccursOn(e: RecurringPlanEntry, date: string, startDate: string, weekStartsOn: 0 | 1): boolean {
  if (e.deleted) return false;
  if (isoWeekday(date) !== e.weekday) return false;
  if (date < e.validFrom || (e.validUntil && date > e.validUntil)) return false;
  if (date < startDate) return false;
  const pw = programWeek(startDate, date, weekStartsOn);
  if (e.activeFromWeek && pw < e.activeFromWeek) return false;
  if (e.activeUntilWeek && pw > e.activeUntilWeek) return false;
  return true;
}

/**
 * Erzeugt fehlende Sessions im Fenster [from, to]. Bereits vorhandene (auch
 * gelöschte/verschobene) Vorkommen werden über (planEntryId, originDate) erkannt.
 */
export function materializeSessions(
  entries: RecurringPlanEntry[],
  existing: ScheduledSession[],
  opts: MaterializeOptions,
): ScheduledSession[] {
  const known = new Set<string>();
  for (const s of existing) {
    if (s.planEntryId && s.originDate) known.add(sessionKey(s.planEntryId, s.originDate));
    known.add(s.id);
  }
  const created: ScheduledSession[] = [];
  for (let d = opts.from; d <= opts.to; d = addDaysISO(d, 1)) {
    for (const e of entries) {
      if (!entryOccursOn(e, d, opts.startDate, opts.weekStartsOn)) continue;
      const id = planSessionId(e.id, d);
      if (known.has(sessionKey(e.id, d)) || known.has(id)) continue;
      known.add(id);
      created.push({
        id,
        date: d,
        originDate: d,
        time: e.time,
        durationMin: e.durationMin,
        workoutId: e.workoutId,
        source: 'plan',
        planEntryId: e.id,
        order: e.order,
        status: 'planned',
        // Zeitstempel des Plan-Eintrags statt „jetzt“: So erzeugen alle Geräte
        // denselben unberührten Termin, und jede echte Änderung (abhaken,
        // verschieben …) ist beim Sync garantiert neuer und gewinnt.
        createdAt: e.updatedAt,
        updatedAt: e.updatedAt,
      });
    }
  }
  return created;
}

export interface SeriesChange {
  weekday?: Weekday;
  time?: string | null;
  durationMin?: number;
  workoutId?: string;
}

export interface SplitResult {
  /** Geänderter alter Eintrag (validUntil gesetzt oder gelöscht). */
  oldEntry: RecurringPlanEntry;
  /** Neuer Eintrag ab dem Datum (nicht bei "alle zukünftigen löschen"). */
  newEntry?: RecurringPlanEntry;
  /** Sessions, die als Tombstone markiert werden müssen. */
  sessionsToDelete: ScheduledSession[];
}

/**
 * "Dieser und alle zukünftigen": beendet die alte Serie vor `fromDate` und legt
 * (bei Änderungen) eine neue ab `fromDate` an. Die Vergangenheit bleibt unverändert.
 * Nur noch nicht erledigte zukünftige Sessions der alten Serie werden entfernt.
 */
export function splitSeries(
  entry: RecurringPlanEntry,
  fromDate: string,
  change: SeriesChange | null,
  sessions: ScheduledSession[],
  now: string,
  keepSessionId?: string,
): SplitResult {
  const endsBeforeStart = fromDate <= entry.validFrom;
  const oldEntry: RecurringPlanEntry = endsBeforeStart
    ? { ...entry, deleted: true, updatedAt: now }
    : { ...entry, validUntil: addDaysISO(fromDate, -1), updatedAt: now };

  const sessionsToDelete = sessions.filter(
    (s) =>
      !s.deleted &&
      s.planEntryId === entry.id &&
      (s.originDate ?? s.date) >= fromDate &&
      s.status === 'planned' &&
      s.id !== keepSessionId,
  );

  let newEntry: RecurringPlanEntry | undefined;
  if (change) {
    newEntry = {
      ...entry,
      id: `${entry.id}~${fromDate}`,
      weekday: change.weekday ?? entry.weekday,
      time: change.time === null ? undefined : change.time ?? entry.time,
      durationMin: change.durationMin ?? entry.durationMin,
      workoutId: change.workoutId ?? entry.workoutId,
      validFrom: fromDate,
      validUntil: entry.validUntil,
      deleted: false,
      createdAt: now,
      updatedAt: now,
    };
  }
  return { oldEntry, newEntry, sessionsToDelete };
}

/**
 * Verteilt Standard-Uhrzeiten auf die Einträge eines Wochentags in Reihenfolge
 * (z. B. Mo 17:00: Lauf 17:00, Kraft 17:40, Dehnen 18:10). Ganztägige bleiben ohne Zeit.
 */
export function assignSequentialTimes(
  entries: RecurringPlanEntry[],
  startTime: string | undefined,
  allDayWorkouts: Set<string>,
): RecurringPlanEntry[] {
  const timed = entries
    .filter((e) => !allDayWorkouts.has(e.workoutId))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  let cursor = startTime ? timeToMinutes(startTime) : null;
  const times = new Map<string, string | undefined>();
  for (const e of timed) {
    if (cursor === null) {
      times.set(e.id, undefined);
    } else {
      times.set(e.id, minutesToTime(cursor));
      cursor += e.durationMin ?? 30;
    }
  }
  return entries.map((e) => (times.has(e.id) ? { ...e, time: times.get(e.id) } : e));
}
