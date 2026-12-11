/**
 * Ernährungs-Tagebuch (Abschnitt 12): Konsistenz statt Kalorien.
 * Pro Tag genau ein Datensatz mit fester ID `n-<Datum>`, damit Geräte beim Sync
 * denselben Tag zusammenführen statt doppelte Einträge anzulegen.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { NutritionDay, ScheduledSession } from './types';

export const nutritionId = (date: string) => `n-${date}`;

export function emptyNutrition(date: string, now: string): NutritionDay {
  return {
    id: nutritionId(date), date, createdAt: now, updatedAt: now,
    breakfastOrShake: false, preWorkout: null, postWorkout: null, proteinMeals: 0,
  };
}

/** true = der Tag hat ein (nicht ausgelassenes) Training; Gewohnheiten zählen nicht. */
export function isTrainingDay(
  sessions: ScheduledSession[],
  workouts: Map<string, { habit?: boolean }>,
  date: string,
): boolean {
  return sessions.some((s) => !s.deleted && s.date === date && s.status !== 'skipped' && !workouts.get(s.workoutId)?.habit);
}

/** Hat der Tag überhaupt Einträge, die über den leeren Ausgangszustand hinausgehen? */
export function hasNutritionContent(n: NutritionDay | undefined): boolean {
  if (!n || n.deleted) return false;
  return n.breakfastOrShake || !!n.preWorkout || !!n.postWorkout || n.proteinMeals > 0 || !!n.overall || !!n.note?.trim();
}

export async function saveNutrition(date: string, patch: Partial<Omit<NutritionDay, 'id' | 'date' | 'createdAt'>>): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', db.nutrition, async () => {
    const cur = (await db.nutrition.get(nutritionId(date))) ?? emptyNutrition(date, now);
    await db.nutrition.put({ ...cur, ...patch, deleted: false, updatedAt: now });
  });
}

export function useNutritionDay(date: string): NutritionDay | undefined | null {
  // null = geladen, aber kein Eintrag vorhanden
  return useLiveQuery(async () => (await db.nutrition.get(nutritionId(date))) ?? null, [date]);
}

export function useNutritionDays(): NutritionDay[] | undefined {
  return useLiveQuery(async () => (await db.nutrition.toArray()).filter((n) => !n.deleted));
}
