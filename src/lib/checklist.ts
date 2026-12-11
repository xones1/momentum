/**
 * EFB-Checkliste: Aus den Blöcken eines Workouts wird eine flache Schrittfolge.
 * Der Fortschritt wird als "Tipps pro Zeile" gespeichert. Bei perSide braucht ein
 * Satz zwei Tipps (links, rechts). Ein Schritt ist erledigt, sobald die Zeile die
 * für diesen Schritt nötige Tippzahl erreicht hat – so bleibt der Zustand auch bei
 * Tipps außerhalb der Reihenfolge konsistent.
 */
import type { WorkoutBlock, WorkoutItem } from './types';

export interface Step {
  itemId: string;
  blockId: string;
  /** Benötigte Tipps der Zeile, nachdem dieser Schritt erledigt ist. */
  tapsAfter: number;
  /** 1-basierter Satz. */
  set: number;
  side?: 'L' | 'R';
}

export function tapsPerSet(item: WorkoutItem): number {
  return item.perSide ? 2 : 1;
}

export function totalTaps(item: WorkoutItem): number {
  return item.sets * tapsPerSet(item);
}

function stepsForSet(block: WorkoutBlock, item: WorkoutItem, setIndex: number): Step[] {
  const per = tapsPerSet(item);
  const base = setIndex * per;
  if (per === 2) {
    return [
      { itemId: item.id, blockId: block.id, tapsAfter: base + 1, set: setIndex + 1, side: 'L' },
      { itemId: item.id, blockId: block.id, tapsAfter: base + 2, set: setIndex + 1, side: 'R' },
    ];
  }
  return [{ itemId: item.id, blockId: block.id, tapsAfter: base + 1, set: setIndex + 1 }];
}

/** Reihenfolge: Einzelblock Zeile für Zeile; Supersatz/Zirkel im Wechsel pro Runde. */
export function buildSteps(blocks: WorkoutBlock[]): Step[] {
  const steps: Step[] = [];
  for (const block of blocks) {
    if (block.type === 'single') {
      for (const item of block.items) {
        for (let s = 0; s < item.sets; s++) steps.push(...stepsForSet(block, item, s));
      }
    } else {
      const maxSets = Math.max(0, ...block.items.map((i) => i.sets));
      for (let s = 0; s < maxSets; s++) {
        for (const item of block.items) {
          if (s < item.sets) steps.push(...stepsForSet(block, item, s));
        }
      }
    }
  }
  return steps;
}

export function allItems(blocks: WorkoutBlock[]): WorkoutItem[] {
  return blocks.flatMap((b) => b.items);
}

/** Nächster offener Schritt (übersprungene Zeilen werden ignoriert). */
export function currentStep(steps: Step[], taps: Record<string, number>, skipped: string[] = []): Step | undefined {
  return steps.find((s) => !skipped.includes(s.itemId) && (taps[s.itemId] ?? 0) < s.tapsAfter);
}

export function completedSets(item: WorkoutItem, taps: Record<string, number>): number {
  return Math.floor(Math.min(taps[item.id] ?? 0, totalTaps(item)) / tapsPerSet(item));
}

export function isItemComplete(item: WorkoutItem, taps: Record<string, number>): boolean {
  return (taps[item.id] ?? 0) >= totalTaps(item);
}

/** Bei perSide: Ist gerade die linke Seite erledigt und die rechte offen? */
export function awaitingRightSide(item: WorkoutItem, taps: Record<string, number>): boolean {
  const n = taps[item.id] ?? 0;
  return !!item.perSide && n % 2 === 1 && n < totalTaps(item);
}

/** Einen Tipp hinzufügen (begrenzt auf das Maximum der Zeile). */
export function tap(item: WorkoutItem, taps: Record<string, number>): Record<string, number> {
  const n = taps[item.id] ?? 0;
  if (n >= totalTaps(item)) return taps;
  return { ...taps, [item.id]: n + 1 };
}

/** Einen Tipp zurücknehmen (Korrektur per langem Drücken). */
export function untap(item: WorkoutItem, taps: Record<string, number>): Record<string, number> {
  const n = taps[item.id] ?? 0;
  if (n <= 0) return taps;
  return { ...taps, [item.id]: n - 1 };
}

export function resetItem(item: WorkoutItem, taps: Record<string, number>): Record<string, number> {
  const next = { ...taps };
  delete next[item.id];
  return next;
}

/** Fortschritt 0..1 über alle (nicht übersprungenen) Zeilen. */
export function progressFraction(blocks: WorkoutBlock[], taps: Record<string, number>, skipped: string[] = []): number {
  const items = allItems(blocks).filter((i) => !skipped.includes(i.id));
  const total = items.reduce((s, i) => s + totalTaps(i), 0);
  if (total === 0) return 0;
  const done = items.reduce((s, i) => s + Math.min(taps[i.id] ?? 0, totalTaps(i)), 0);
  return done / total;
}

/** Erledigte Sätze pro Zeile – so wird es im WorkoutLog gespeichert. */
export function progressRecord(blocks: WorkoutBlock[], taps: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of allItems(blocks)) out[i.id] = completedSets(i, taps);
  return out;
}

/** Vorauswahl beim Beenden: Minimalversion oder weniger als 70 % → "Minimal". */
export function suggestedResult(variant: 'normal' | 'minimal', fraction: number): 'done' | 'minimal' {
  if (variant === 'minimal') return 'minimal';
  return fraction >= 0.7 ? 'done' : 'minimal';
}
