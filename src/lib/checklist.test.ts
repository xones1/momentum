import { describe, expect, it } from 'vitest';
import {
  awaitingRightSide, buildSteps, completedSets, currentStep, progressFraction, progressRecord,
  suggestedResult, tap, untap,
} from './checklist';
import type { WorkoutBlock, WorkoutItem } from './types';

const A: WorkoutItem = { id: 'A', sets: 3, target: { reps: 10 }, perSide: true };
const B: WorkoutItem = { id: 'B', sets: 3, target: { reps: 12 } };
const superset: WorkoutBlock = { id: 'p1', title: { de: '', en: '' }, type: 'superset', rounds: 3, items: [A, B] };
const C: WorkoutItem = { id: 'C', sets: 2, target: { seconds: 30 } };
const single: WorkoutBlock = { id: 'b0', title: { de: '', en: '' }, type: 'single', items: [C] };

function run(blocks: WorkoutBlock[], count: number) {
  const steps = buildSteps(blocks);
  const items = blocks.flatMap((b) => b.items);
  let taps: Record<string, number> = {};
  for (let i = 0; i < count; i++) {
    const step = currentStep(steps, taps)!;
    taps = tap(items.find((x) => x.id === step.itemId)!, taps);
  }
  return { steps, taps };
}

describe('Checkliste', () => {
  it('Einzelblock: Satz für Satz', () => {
    const steps = buildSteps([single]);
    expect(steps.map((s) => `${s.itemId}${s.set}`)).toEqual(['C1', 'C2']);
  });

  it('Supersatz wechselt A ↔ B, perSide braucht links + rechts', () => {
    const steps = buildSteps([superset]);
    expect(steps.map((s) => `${s.itemId}${s.set}${s.side ?? ''}`)).toEqual([
      'A1L', 'A1R', 'B1', 'A2L', 'A2R', 'B2', 'A3L', 'A3R', 'B3',
    ]);
  });

  it('Fokus springt nach jedem Satz zur Partnerübung', () => {
    const { steps, taps } = run([superset], 2); // A links + rechts
    expect(completedSets(A, taps)).toBe(1);
    expect(currentStep(steps, taps)?.itemId).toBe('B');
  });

  it('zeigt "· R", wenn nur die linke Seite erledigt ist', () => {
    const { taps } = run([superset], 1);
    expect(awaitingRightSide(A, taps)).toBe(true);
    expect(completedSets(A, taps)).toBe(0);
  });

  it('Tippen außerhalb der Reihenfolge bleibt konsistent', () => {
    const steps = buildSteps([superset]);
    let taps: Record<string, number> = {};
    taps = tap(B, taps); // B zuerst
    expect(currentStep(steps, taps)?.itemId).toBe('A');
    taps = tap(A, tap(A, taps));
    expect(currentStep(steps, taps)?.itemId).toBe('A'); // B1 schon erledigt → A2
  });

  it('Korrektur: ein Satz zurück', () => {
    let taps: Record<string, number> = { B: 2 };
    taps = untap(B, taps);
    expect(taps.B).toBe(1);
    expect(untap(B, { B: 0 }).B).toBe(0);
  });

  it('Tippen über das Maximum hinaus ändert nichts', () => {
    expect(tap(B, { B: 3 }).B).toBe(3);
  });

  it('Fortschritt, Abschluss und Log-Datensatz', () => {
    const { steps, taps } = run([superset, single], 11);
    expect(currentStep(steps, taps)).toBeUndefined();
    expect(progressFraction([superset, single], taps)).toBe(1);
    expect(progressRecord([superset, single], taps)).toEqual({ A: 3, B: 3, C: 2 });
  });

  it('übersprungene Zeilen werden ignoriert', () => {
    const steps = buildSteps([superset]);
    expect(currentStep(steps, {}, ['A'])?.itemId).toBe('B');
    expect(progressFraction([superset], { B: 3 }, ['A'])).toBe(1);
  });

  it('Vorauswahl beim Beenden', () => {
    expect(suggestedResult('normal', 0.9)).toBe('done');
    expect(suggestedResult('normal', 0.5)).toBe('minimal');
    expect(suggestedResult('minimal', 1)).toBe('minimal');
  });
});
