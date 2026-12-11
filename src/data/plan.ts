/**
 * Standard-Wochenplan inkl. Einstiegsphase (Abschnitt 16.1/16.2).
 * activeFromWeek/activeUntilWeek beziehen sich auf die Programmwoche ab Startdatum.
 */
import type { RecurringPlanEntry, Weekday } from '../lib/types';
import { SEED_TIMESTAMP } from './exercises';

type Def = {
  id: string; weekday: Weekday; workoutId: string; order: number; durationMin: number;
  activeFromWeek?: number; alternativeWeekdays?: number[]; allDay?: boolean;
};

const defs: Def[] = [
  // Montag
  { id: 'mo-run', weekday: 1, workoutId: 'run_easy', order: 1, durationMin: 40 },
  { id: 'mo-strength', weekday: 1, workoutId: 'strength_a', order: 2, durationMin: 30 },
  { id: 'mo-post', weekday: 1, workoutId: 'post_run_short', order: 3, durationMin: 5, activeFromWeek: 5 },
  // Dienstag
  { id: 'tu-posture', weekday: 2, workoutId: 'posture', order: 1, durationMin: 12 },
  { id: 'tu-swim', weekday: 2, workoutId: 'swim_a', order: 2, durationMin: 60, alternativeWeekdays: [5, 7] },
  // Mittwoch
  { id: 'we-run', weekday: 3, workoutId: 'run_easy', order: 1, durationMin: 40, activeFromWeek: 5 },
  { id: 'we-strength', weekday: 3, workoutId: 'strength_b', order: 2, durationMin: 30 },
  { id: 'we-post', weekday: 3, workoutId: 'post_run_short', order: 3, durationMin: 5, activeFromWeek: 5 },
  // Donnerstag
  { id: 'th-posture', weekday: 4, workoutId: 'posture', order: 1, durationMin: 12, activeFromWeek: 3 },
  { id: 'th-swim', weekday: 4, workoutId: 'swim_b', order: 2, durationMin: 60, activeFromWeek: 3, alternativeWeekdays: [5, 7] },
  // Freitag
  { id: 'fr-stretch', weekday: 5, workoutId: 'deep_stretch', order: 1, durationMin: 25 },
  // Samstag
  { id: 'sa-swim', weekday: 6, workoutId: 'swim_c', order: 1, durationMin: 70 },
  // Sonntag
  { id: 'su-run', weekday: 7, workoutId: 'run_long', order: 1, durationMin: 60 },
  { id: 'su-post', weekday: 7, workoutId: 'post_run_sunday', order: 2, durationMin: 15 },
];

// Täglich: Abendroutine + Einbeinstand (ganztägig)
const daily: Def[] = ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).flatMap((wd) => [
  { id: `d${wd}-balance`, weekday: wd, workoutId: 'balance', order: 90, durationMin: 2, allDay: true },
  { id: `d${wd}-evening`, weekday: wd, workoutId: 'evening', order: 91, durationMin: 10, allDay: true },
]);

/** Workouts, die nie eine automatische Uhrzeit bekommen (ganztägig). */
export const ALL_DAY_WORKOUTS = new Set(['balance', 'evening']);

/** Wochentage, an denen Schwimmen möglich ist. */
export const SWIM_WEEKDAYS = [2, 4, 5, 6, 7];

export function buildSeedPlan(startDate: string): RecurringPlanEntry[] {
  return [...defs, ...daily].map((d) => ({
    id: `plan-${d.id}`,
    workoutId: d.workoutId,
    weekday: d.weekday,
    order: d.order,
    durationMin: d.durationMin,
    activeFromWeek: d.activeFromWeek,
    alternativeWeekdays: d.alternativeWeekdays,
    validFrom: startDate,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  }));
}

/** Ernährungs-Spickzettel (Abschnitt 16.8) – wird in Phase 2 in der Ernährungskarte gezeigt. */
export const NUTRITION_TIPS = [
  {
    de: 'Kein Appetit morgens? Shake trinken: 400 ml Milch, 50 g Haferflocken, 1 Banane, 1 EL Erdnussbutter (optional Proteinpulver, Kreatin rein).',
    en: 'No appetite in the morning? Have a shake: 400 ml milk, 50 g oats, 1 banana, 1 tbsp peanut butter (optional protein powder, add creatine).',
  },
  {
    de: '30–60 min vor dem Training: kleiner Kohlenhydrat-Snack (Banane, Toast mit Honig, Riegel).',
    en: '30–60 min before training: a small carb snack (banana, toast with honey, a bar).',
  },
  {
    de: '1–2 h nach dem Training: Eiweiß + Kohlenhydrate (Skyr mit Haferflocken und Obst, Brot mit Käse + Milch).',
    en: '1–2 h after training: protein + carbs (skyr with oats and fruit, bread with cheese + milk).',
  },
  {
    de: 'Fertiggerichte aufwerten: + Eier/Hähnchen/Thunfisch/Feta + extra Reis/Brot.',
    en: 'Upgrade ready meals: add eggs/chicken/tuna/feta plus extra rice or bread.',
  },
  { de: 'Spätes Essen ist okay – die Gesamtmenge zählt.', en: 'Eating late is fine – the total amount is what counts.' },
];
