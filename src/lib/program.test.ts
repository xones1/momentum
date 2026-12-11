import { describe, expect, it } from 'vitest';
import { easyRunMinutes, longRunMinutes, resolveWorkout, shouldSuggestSwimLevelUp } from './program';
import { programWeek } from './dates';
import { SEED_WORKOUTS } from '../data/workouts';
import type { CrawlFeel, WorkoutLog } from './types';

const w = (id: string) => SEED_WORKOUTS.find((x) => x.id === id)!;

describe('Programmwoche', () => {
  it('rechnet ab der Woche des Startdatums', () => {
    expect(programWeek('2026-12-02', '2026-11-30')).toBe(1); // gleiche Woche
    expect(programWeek('2026-12-02', '2026-12-07')).toBe(2);
    expect(programWeek('2026-12-02', '2026-12-31')).toBe(5);
  });
});

describe('Lauf-Progression', () => {
  it('lockere Läufe', () => {
    expect(easyRunMinutes(1)).toEqual([30, 30]);
    expect(easyRunMinutes(4)).toEqual([30, 30]);
    expect(easyRunMinutes(5)).toEqual([35, 45]);
  });
  it('langer Lauf: ab Woche 5 60 min, alle 2 Wochen +5, Deckel', () => {
    expect(longRunMinutes(4, 90)).toBeNull();
    expect(longRunMinutes(5, 90)).toBe(60);
    expect(longRunMinutes(6, 90)).toBe(60);
    expect(longRunMinutes(7, 90)).toBe(65);
    expect(longRunMinutes(9, 90)).toBe(70);
    expect(longRunMinutes(40, 90)).toBe(90);
    expect(longRunMinutes(40, 75)).toBe(75);
  });
  it('resolveWorkout setzt die Minuten', () => {
    const r = resolveWorkout(w('run_long'), { programWeek: 7, swimLevel: 1, longRunCapMin: 90 });
    expect(r.blocks[0].items[0].target.minutes).toEqual([65, 65]);
    expect(r.durationMin).toEqual([65, 65]);
    const intro = resolveWorkout(w('run_long'), { programWeek: 2, swimLevel: 1, longRunCapMin: 90 });
    expect(intro.blocks[0].items[0].label?.de).toContain('5–10 km');
  });
});

describe('Kraul-Stufen', () => {
  it('Hauptserie je Stufe', () => {
    const l1 = resolveWorkout(w('swim_a'), { programWeek: 5, swimLevel: 1, longRunCapMin: 90 });
    const main1 = l1.blocks[2].items[0];
    expect([main1.sets, main1.target.meters, main1.restSeconds]).toEqual([8, 25, 30]);
    const c3 = resolveWorkout(w('swim_c'), { programWeek: 5, swimLevel: 3, longRunCapMin: 90 });
    expect(c3.blocks[2].items.map((i) => `${i.sets}x${i.target.meters}`)).toEqual(['4x75', '4x50']);
    expect(c3.minimalBlocks[2].items[0].target.meters).toBe(75);
  });

  const log = (i: number, feel?: CrawlFeel): WorkoutLog => ({
    id: `l${i}`, workoutId: 'swim_a', workoutSnapshot: w('swim_a'), variant: 'normal', result: 'done',
    date: `2026-12-0${i}`, startedAt: `2026-12-0${i}T10:00:00Z`, finishedAt: `2026-12-0${i}T11:00:00Z`,
    progress: {}, rating: feel ? { sportSpecific: { crawlFeel: feel } } : undefined, createdAt: '', updatedAt: '',
  });

  it('schlägt Aufstieg nach 3× machbar/locker vor', () => {
    expect(shouldSuggestSwimLevelUp([log(1, 'doable'), log(2, 'easy'), log(3, 'doable')], 1)).toBe(true);
    expect(shouldSuggestSwimLevelUp([log(1, 'doable'), log(2, 'hard'), log(3, 'doable')], 1)).toBe(false);
    expect(shouldSuggestSwimLevelUp([log(1, 'doable'), log(2, 'easy')], 1)).toBe(false);
    expect(shouldSuggestSwimLevelUp([log(1, 'doable'), log(2, 'easy'), log(3, 'easy')], 6)).toBe(false);
  });

  it('zählt nur Einheiten nach dem letzten Stufenwechsel und respektiert "später"', () => {
    const logs = [log(1, 'doable'), log(2, 'easy'), log(3, 'doable')];
    expect(shouldSuggestSwimLevelUp(logs, 2, '2026-12-02T12:00:00Z')).toBe(false);
    expect(shouldSuggestSwimLevelUp(logs, 1, undefined, '2026-12-03T11:00:00Z')).toBe(false);
  });
});
