/**
 * Plan-Logik: Einstiegsphase, Lauf-Progression und Kraul-Stufen.
 * Ein Workout wird für einen konkreten Tag "aufgelöst" (resolveWorkout).
 */
import type { Workout, WorkoutBlock, WorkoutLog } from './types';

export const INTRO_WEEKS = 4;
export const MAX_SWIM_LEVEL = 6;

export interface PlanContext {
  programWeek: number;
  swimLevel: number;
  longRunCapMin: number;
}

/** Lockere Läufe: Woche 1–4 30 min, danach 35–45 min. */
export function easyRunMinutes(week: number): [number, number] {
  return week <= INTRO_WEEKS ? [30, 30] : [35, 45];
}

/**
 * Langer Lauf ab Woche 5: 60 min, alle 2 Wochen +5 min, gedeckelt.
 * Vor Woche 5: null (= "Lauf wie bisher").
 */
export function longRunMinutes(week: number, capMin: number): number | null {
  if (week <= INTRO_WEEKS) return null;
  const steps = Math.floor((week - INTRO_WEEKS - 1) / 2);
  return Math.min(capMin, 60 + steps * 5);
}

function mapFirstItem(blocks: WorkoutBlock[], fn: (target: WorkoutBlock['items'][number]) => WorkoutBlock['items'][number]): WorkoutBlock[] {
  if (!blocks.length || !blocks[0].items.length) return blocks;
  const [first, ...rest] = blocks;
  return [{ ...first, items: [fn(first.items[0]), ...first.items.slice(1)] }, ...rest];
}

/** Liefert die konkrete Version eines Workouts für den gegebenen Plan-Kontext. */
export function resolveWorkout(w: Workout, ctx: PlanContext): Workout {
  switch (w.autoRule) {
    case 'swimLevel': {
      const v = w.variantsByLevel?.[ctx.swimLevel];
      return v ? { ...w, blocks: v.blocks, minimalBlocks: v.minimalBlocks } : w;
    }
    case 'easyRun': {
      const mins = easyRunMinutes(ctx.programWeek);
      return {
        ...w,
        durationMin: mins,
        blocks: mapFirstItem(w.blocks, (i) => ({ ...i, target: { ...i.target, minutes: mins } })),
      };
    }
    case 'longRun': {
      const m = longRunMinutes(ctx.programWeek, ctx.longRunCapMin);
      if (m === null) {
        return {
          ...w,
          durationMin: [40, 60],
          blocks: mapFirstItem(w.blocks, (i) => ({
            ...i,
            target: {},
            label: { de: 'Lauf wie bisher: 5–10 km locker', en: 'Run as usual: 5–10 km easy' },
          })),
        };
      }
      return {
        ...w,
        durationMin: [m, m],
        blocks: mapFirstItem(w.blocks, (i) => ({ ...i, target: { ...i.target, minutes: [m, m] } })),
      };
    }
    default:
      return w;
  }
}

export function isIntroPhase(week: number): boolean {
  return week >= 1 && week <= INTRO_WEEKS;
}

/**
 * Kraul-Aufstieg vorschlagen, wenn die letzten 3 Schwimm-Einheiten
 * (seit dem letzten Stufenwechsel) als "machbar" oder "locker" bewertet wurden.
 */
export function shouldSuggestSwimLevelUp(
  logs: WorkoutLog[],
  level: number,
  levelChangedAt?: string,
  dismissedAt?: string,
): boolean {
  if (level >= MAX_SWIM_LEVEL) return false;
  const swims = logs
    .filter((l) => !l.deleted && l.workoutSnapshot.category === 'swim')
    .filter((l) => !levelChangedAt || l.finishedAt > levelChangedAt)
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
    .slice(0, 3);
  if (swims.length < 3) return false;
  if (dismissedAt && swims[0].finishedAt <= dismissedAt) return false;
  return swims.every((l) => {
    const f = l.rating?.sportSpecific?.crawlFeel;
    return f === 'doable' || f === 'easy';
  });
}
