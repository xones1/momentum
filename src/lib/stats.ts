/**
 * Wochenquote & Streak (Abschnitt 11.3).
 * Quote = (erledigt + minimal) / geplante Einheiten der Woche (ohne gelöschte).
 * Wochen ohne Einheiten oder als Pause markierte Wochen zählen weder positiv noch negativ.
 */
import { addDaysISO, weekStartISO } from './dates';
import type { ScheduledSession } from './types';

export interface WeekStat {
  weekStart: string;
  planned: number;
  done: number;
  quota: number | null;
  achieved: boolean;
  /** false = leere Woche oder Pausenwoche → wird übersprungen. */
  counted: boolean;
  isPause: boolean;
}

/** Nur Einheiten, die in Quote/Streak zählen (tägliche Mini-Gewohnheiten ausgenommen). */
export function countableSessions(sessions: ScheduledSession[], workouts: Map<string, { habit?: boolean }>): ScheduledSession[] {
  return sessions.filter((s) => !workouts.get(s.workoutId)?.habit);
}

export interface HabitWeek {
  workoutId: string;
  done: number;
  planned: number;
  /** Je Wochentag (Index 0 = erster Tag der Woche): true = erledigt, false = offen, null = nicht geplant. */
  days: (boolean | null)[];
}

/**
 * Gewohnheiten der Woche – getrennt von der Quote, nur zur Sichtbarkeit.
 * Reihenfolge wie die Sitzungen im Plan (order), sonst nach workoutId.
 */
export function habitWeek(
  sessions: ScheduledSession[],
  workouts: Map<string, { habit?: boolean }>,
  weekStart: string,
): HabitWeek[] {
  const end = addDaysISO(weekStart, 6);
  const byWorkout = new Map<string, HabitWeek & { order: number }>();
  for (const s of sessions) {
    if (s.deleted || s.date < weekStart || s.date > end || !workouts.get(s.workoutId)?.habit) continue;
    let h = byWorkout.get(s.workoutId);
    if (!h) {
      h = { workoutId: s.workoutId, done: 0, planned: 0, days: Array(7).fill(null), order: s.order ?? 0 };
      byWorkout.set(s.workoutId, h);
    }
    const idx = Math.round((Date.parse(s.date) - Date.parse(weekStart)) / 86_400_000);
    const ok = isDoneStatus(s.status);
    h.planned++;
    if (ok) h.done++;
    h.days[idx] = (h.days[idx] ?? false) || ok;
  }
  return [...byWorkout.values()]
    .sort((a, b) => a.order - b.order || a.workoutId.localeCompare(b.workoutId))
    .map(({ order: _o, ...h }) => h);
}

export function isDoneStatus(s: ScheduledSession['status']): boolean {
  return s === 'done' || s === 'minimal';
}

export function weekStat(
  sessions: ScheduledSession[],
  weekStart: string,
  goal: number,
  pauseWeeks: string[],
): WeekStat {
  const end = addDaysISO(weekStart, 6);
  const inWeek = sessions.filter((s) => !s.deleted && s.date >= weekStart && s.date <= end);
  const planned = inWeek.length;
  const done = inWeek.filter((s) => isDoneStatus(s.status)).length;
  const isPause = pauseWeeks.includes(weekStart);
  const quota = planned > 0 ? done / planned : null;
  const counted = planned > 0 && !isPause;
  return {
    weekStart,
    planned,
    done,
    quota,
    achieved: counted && quota !== null && quota >= goal - 1e-9,
    counted,
    isPause,
  };
}

export interface StreakSummary {
  /** Abgeschlossene Wochen in Folge mit Quote ≥ Ziel. */
  streak: number;
  /** Laufende Woche hat das Ziel bereits erreicht ("läuft"). */
  currentAchieved: boolean;
  /** "X von Y Wochen erreicht" (letzte bis zu 12 gezählten, abgeschlossenen Wochen). */
  achievedCount: number;
  consideredCount: number;
  current: WeekStat;
}

export interface StreakOptions {
  today: string;
  startDate: string;
  goal: number;
  weekStartsOn: 0 | 1;
  pauseWeeks: string[];
  lookbackWeeks?: number;
}

export function computeStreak(sessions: ScheduledSession[], opts: StreakOptions): StreakSummary {
  const currentWeek = weekStartISO(opts.today, opts.weekStartsOn);
  const firstWeek = weekStartISO(opts.startDate, opts.weekStartsOn);
  const lookback = opts.lookbackWeeks ?? 12;

  const current = weekStat(sessions, currentWeek, opts.goal, opts.pauseWeeks);

  // Abgeschlossene Wochen, neueste zuerst.
  const completed: WeekStat[] = [];
  for (let ws = addDaysISO(currentWeek, -7); ws >= firstWeek; ws = addDaysISO(ws, -7)) {
    completed.push(weekStat(sessions, ws, opts.goal, opts.pauseWeeks));
  }

  let streak = 0;
  for (const w of completed) {
    if (!w.counted) continue; // Pause/leer: überspringen, Streak bleibt bestehen
    if (w.achieved) streak++;
    else break;
  }

  const considered = completed.filter((w) => w.counted).slice(0, lookback);
  return {
    streak,
    currentAchieved: current.achieved,
    achievedCount: considered.filter((w) => w.achieved).length,
    consideredCount: considered.length,
    current,
  };
}

/** War die letzte vergangene Einheit ausgelassen? ("Nie zweimal hintereinander") */
export function lastSessionWasSkipped(sessions: ScheduledSession[], today: string): boolean {
  // Vergangene, nicht abgehakte Einheiten gelten als ausgelassen.
  const past = sessions
    .filter((s) => !s.deleted && s.status !== 'inProgress' && (s.date < today || (s.date === today && s.status !== 'planned')))
    .sort((a, b) => (b.date + (b.time ?? '99')).localeCompare(a.date + (a.time ?? '99')));
  const last = past[0];
  return !!last && (last.status === 'skipped' || last.status === 'planned');
}
