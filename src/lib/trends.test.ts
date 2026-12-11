import { describe, expect, it } from 'vitest';
import { computeTrends, hasEnoughData, swimMeters, weekBuckets } from './trends';
import type { Category, Rating, ScheduledSession, Workout, WorkoutLog, WorkoutMetrics } from './types';

const T = '2026-01-01T00:00:00.000Z';

function workout(id: string, category: Category, extra: Partial<Workout> = {}): Workout {
  return {
    id, name: { de: id, en: id }, category, durationMin: [30, 30], blocks: [], minimalBlocks: [], isCustom: false,
    createdAt: T, updatedAt: T, ...extra,
  };
}

let n = 0;
function log(date: string, w: Workout, rating?: Rating, metrics?: WorkoutMetrics, extra: Partial<WorkoutLog> = {}): WorkoutLog {
  return {
    id: `l${n++}`, workoutId: w.id, workoutSnapshot: w, variant: 'normal', result: 'done', date,
    startedAt: T, finishedAt: T, progress: {}, rating, metrics, createdAt: T, updatedAt: T, ...extra,
  };
}

function session(date: string, workoutId: string, status: ScheduledSession['status']): ScheduledSession {
  return { id: `s${n++}`, date, workoutId, source: 'plan', status, createdAt: T, updatedAt: T };
}

const run = workout('run_easy', 'run', { autoRule: 'easyRun' });
const swim = workout('swim_a', 'swim', {
  blocks: [{ id: 'b', title: { de: '', en: '' }, type: 'single', items: [{ id: 'i1', sets: 8, target: { meters: 25 } }] }],
});
const strength = workout('strength_a', 'strength');
const habit = workout('evening', 'evening', { habit: true });
const workouts = new Map([run, swim, strength, habit].map((w) => [w.id, w]));

const base = {
  today: '2026-03-04', // Mittwoch
  range: '4w' as const,
  weekStartsOn: 1 as const,
  goal: 0.8,
  pauseWeeks: [],
  sessions: [] as ScheduledSession[],
  workouts,
  nutrition: [],
};

describe('weekBuckets', () => {
  it('liefert aufsteigende Wochenanfänge bis zur laufenden Woche', () => {
    expect(weekBuckets('2026-03-04', 3, 1)).toEqual(['2026-02-16', '2026-02-23', '2026-03-02']);
  });
});

describe('swimMeters', () => {
  it('schätzt Meter aus erledigten Sätzen, bevorzugt aber Health-Distanz', () => {
    expect(swimMeters(log('2026-03-02', swim, undefined, undefined, { progress: { i1: 6 } }))).toBe(150);
    expect(swimMeters(log('2026-03-02', swim, undefined, { distanceM: 1000, source: 'health' }, { progress: { i1: 6 } }))).toBe(1000);
  });
});

describe('computeTrends', () => {
  it('summiert Kilometer und mittelt Pace nur für lockere Läufe', () => {
    const logs = [
      log('2026-03-02', run, undefined, { distanceM: 5000, avgPaceSPerKm: 360, source: 'health' }),
      log('2026-03-03', run, undefined, { distanceM: 7000, avgPaceSPerKm: 380, source: 'health' }),
      log('2026-03-04', workout('run_long', 'run'), undefined, { distanceM: 10000, avgPaceSPerKm: 400, source: 'health' }),
    ];
    const t = computeTrends({ ...base, logs });
    expect(t.runKm.at(-1)).toBe(22);
    expect(t.easyPace.at(-1)).toBe(370);
    expect(t.easyPace[0]).toBeNull();
  });

  it('RPE je Kategorie nur für Kategorien mit Bewertungen', () => {
    const logs = [log('2026-03-02', strength, { rpe: 6 }), log('2026-03-03', strength, { rpe: 8 }), log('2026-03-03', swim)];
    const t = computeTrends({ ...base, logs });
    expect(t.rpeByCategory.map((r) => r.category)).toEqual(['strength']);
    expect(t.rpeByCategory[0].values.at(-1)).toBe(7);
  });

  it('vergleicht „vorher gegessen“ mit Energie und RPE', () => {
    const logs = [
      log('2026-03-02', strength, { fueled: 'yes', energy: 4, rpe: 6 }),
      log('2026-03-03', strength, { fueled: 'yes', energy: 5, rpe: 7 }),
      log('2026-03-03', strength, { fueled: 'no', energy: 2 }),
    ];
    const [yes, some, no] = computeTrends({ ...base, logs }).fuel;
    expect([yes.n, yes.energy, yes.rpe]).toEqual([2, 4.5, 6.5]);
    expect([some.n, some.energy]).toEqual([0, null]);
    expect([no.n, no.energy, no.rpe]).toEqual([1, 2, null]);
  });

  it('zählt Schmerzregionen und Quote ohne Gewohnheiten', () => {
    const logs = [
      log('2026-03-02', run, { pain: { has: true, regions: ['kneeL', 'shin'] } }),
      log('2026-03-03', run, { pain: { has: true, regions: ['kneeL'] } }),
      log('2026-03-03', run, { pain: { has: false } }),
    ];
    const sessions = [
      session('2026-02-23', 'strength_a', 'done'), session('2026-02-24', 'strength_a', 'skipped'),
      session('2026-02-24', 'evening', 'planned'),
    ];
    const t = computeTrends({ ...base, logs, sessions });
    expect(t.pain).toEqual([{ region: 'kneeL', count: 2 }, { region: 'shin', count: 1 }]);
    expect(t.quota.at(-2)).toBe(0.5);
    expect(t.quota[0]).toBeNull();
    expect([t.achievedCount, t.countedWeeks]).toEqual([0, 1]);
  });
});

describe('hasEnoughData', () => {
  it('braucht mindestens 3 Workouts über ca. zwei Wochen', () => {
    const recent = [log('2026-03-01', run), log('2026-03-02', run), log('2026-03-03', run)];
    expect(hasEnoughData(recent, '2026-03-04')).toBe(false);
    expect(hasEnoughData([...recent, log('2026-02-15', run)], '2026-03-04')).toBe(true);
  });
});
