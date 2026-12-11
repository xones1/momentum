/**
 * Trends (Abschnitt 11.1): reine Berechnungen, Wochen-Eimer über einen Zeitraum.
 * Werte ohne Daten sind `null` (Lücke im Diagramm), nie 0 – außer bei Summen
 * (Kilometer, Meter, Tage), wo 0 eine echte Aussage ist.
 */
import { addDaysISO, weekStartISO } from './dates';
import { countableSessions, weekStat } from './stats';
import { allItems } from './checklist';
import type { Category, NutritionDay, Rating, ScheduledSession, Workout, WorkoutLog } from './types';

export type TrendRange = '4w' | '3m' | '1y';
export const RANGE_WEEKS: Record<TrendRange, number> = { '4w': 4, '3m': 13, '1y': 52 };

/** Wochenanfänge (aufsteigend), die letzte ist die laufende Woche. */
export function weekBuckets(today: string, weeks: number, weekStartsOn: 0 | 1): string[] {
  const cur = weekStartISO(today, weekStartsOn);
  return Array.from({ length: weeks }, (_, i) => addDaysISO(cur, -7 * (weeks - 1 - i)));
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function inWeek(date: string, ws: string): boolean {
  return date >= ws && date <= addDaysISO(ws, 6);
}

/** Geschwommene Meter: Metrik aus Apple Health, sonst aus erledigten Sätzen × Metern geschätzt. */
export function swimMeters(log: WorkoutLog): number {
  if (log.metrics?.distanceM) return log.metrics.distanceM;
  const w = log.workoutSnapshot;
  const blocks = log.variant === 'minimal' ? w.minimalBlocks : w.blocks;
  return allItems(blocks).reduce((sum, i) => sum + (i.target.meters ?? 0) * (log.progress[i.id] ?? 0), 0);
}

export function isEasyRun(log: WorkoutLog): boolean {
  return log.workoutSnapshot.autoRule === 'easyRun' || log.workoutId === 'run_easy';
}

export interface TrendInput {
  today: string;
  range: TrendRange;
  weekStartsOn: 0 | 1;
  goal: number;
  pauseWeeks: string[];
  logs: WorkoutLog[];
  sessions: ScheduledSession[];
  workouts: Map<string, Workout>;
  nutrition: NutritionDay[];
}

export type Series = (number | null)[];

export interface FuelGroup {
  key: 'yes' | 'some' | 'no';
  n: number;
  energy: number | null;
  rpe: number | null;
}

export interface Trends {
  weeks: string[];
  quota: Series;
  achieved: boolean[];
  achievedCount: number;
  countedWeeks: number;
  rpeByCategory: { category: Category; values: Series }[];
  wellbeing: Record<'energy' | 'mood' | 'motivation' | 'sleep', Series>;
  fuel: FuelGroup[];
  runKm: number[];
  easyPace: Series;
  swimM: number[];
  swimTechnique: Series;
  breakfastDays: number[];
  proteinAvg: Series;
  pain: { region: string; count: number }[];
  /** Anzahl Logs im Zeitraum – für den Hinweis „zu wenig Daten“. */
  logCount: number;
}

const CAT_ORDER: Category[] = ['swim', 'run', 'strength', 'posture', 'mobility', 'evening', 'other'];

export function computeTrends(p: TrendInput): Trends {
  const weeks = weekBuckets(p.today, RANGE_WEEKS[p.range], p.weekStartsOn);
  const from = weeks[0];
  const to = addDaysISO(weeks[weeks.length - 1], 6);
  const logs = p.logs.filter((l) => !l.deleted && l.date >= from && l.date <= to);
  const byWeek = weeks.map((ws) => logs.filter((l) => inWeek(l.date, ws)));
  const rated = (ls: WorkoutLog[], pick: (r: Rating) => number | undefined) =>
    mean(ls.map((l) => (l.rating ? pick(l.rating) : undefined)).filter((x): x is number => typeof x === 'number'));

  // Quote: nur abgeschlossene Wochen gelten als erreicht/nicht erreicht; laufende Woche zeigt Zwischenstand
  const counted = countableSessions(p.sessions.filter((s) => !s.deleted), p.workouts);
  const stats = weeks.map((ws) => weekStat(counted, ws, p.goal, p.pauseWeeks));
  const closed = stats.slice(0, -1).filter((s) => s.counted);

  const cats = CAT_ORDER.filter((c) => logs.some((l) => l.workoutSnapshot.category === c && l.rating?.rpe));

  const fuel: FuelGroup[] = (['yes', 'some', 'no'] as const).map((key) => {
    const g = logs.filter((l) => l.rating?.fueled === key);
    return { key, n: g.length, energy: rated(g, (r) => r.energy), rpe: rated(g, (r) => r.rpe) };
  });

  const painCounts = new Map<string, number>();
  for (const l of logs) {
    if (!l.rating?.pain?.has) continue;
    const regions = l.rating.pain.regions?.length ? l.rating.pain.regions : ['other'];
    for (const r of regions) painCounts.set(r, (painCounts.get(r) ?? 0) + 1);
  }

  const nut = p.nutrition.filter((n) => !n.deleted);
  const nutWeek = (ws: string) => nut.filter((n) => inWeek(n.date, ws));

  return {
    weeks,
    quota: stats.map((s) => (s.counted ? s.quota : null)),
    achieved: stats.map((s) => s.achieved),
    achievedCount: closed.filter((s) => s.achieved).length,
    countedWeeks: closed.length,
    rpeByCategory: cats.map((category) => ({
      category,
      values: byWeek.map((ls) => rated(ls.filter((l) => l.workoutSnapshot.category === category), (r) => r.rpe)),
    })),
    wellbeing: {
      energy: byWeek.map((ls) => rated(ls, (r) => r.energy)),
      mood: byWeek.map((ls) => rated(ls, (r) => r.mood)),
      motivation: byWeek.map((ls) => rated(ls, (r) => r.motivation)),
      sleep: byWeek.map((ls) => rated(ls, (r) => r.sleep)),
    },
    fuel,
    runKm: byWeek.map((ls) => ls.filter((l) => l.workoutSnapshot.category === 'run')
      .reduce((s, l) => s + (l.metrics?.distanceM ?? 0), 0) / 1000),
    easyPace: byWeek.map((ls) => mean(ls.filter((l) => isEasyRun(l) && l.metrics?.avgPaceSPerKm)
      .map((l) => l.metrics!.avgPaceSPerKm!))),
    swimM: byWeek.map((ls) => ls.filter((l) => l.workoutSnapshot.category === 'swim').reduce((s, l) => s + swimMeters(l), 0)),
    swimTechnique: byWeek.map((ls) => rated(ls.filter((l) => l.workoutSnapshot.category === 'swim'), (r) => r.sportSpecific?.swimTechnique)),
    breakfastDays: weeks.map((ws) => nutWeek(ws).filter((n) => n.breakfastOrShake).length),
    proteinAvg: weeks.map((ws) => {
      const days = nutWeek(ws).filter((n) => n.proteinMeals > 0 || n.breakfastOrShake || n.overall);
      return mean(days.map((n) => n.proteinMeals));
    }),
    pain: [...painCounts.entries()].map(([region, count]) => ({ region, count })).sort((a, b) => b.count - a.count),
    logCount: logs.length,
  };
}

/** Erst ab etwa zwei Wochen Daten sind Kurven aussagekräftig. */
export function hasEnoughData(logs: WorkoutLog[], today: string): boolean {
  const live = logs.filter((l) => !l.deleted);
  if (live.length < 3) return false;
  const first = live.reduce((m, l) => (l.date < m ? l.date : m), live[0].date);
  return first <= addDaysISO(today, -13);
}
