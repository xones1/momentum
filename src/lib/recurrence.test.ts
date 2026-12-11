import { describe, expect, it } from 'vitest';
import { assignSequentialTimes, materializeSessions, splitSeries } from './recurrence';
import { buildSeedPlan, ALL_DAY_WORKOUTS } from '../data/plan';
import type { RecurringPlanEntry, ScheduledSession } from './types';

const NOW = '2026-12-01T10:00:00.000Z';
const base = { createdAt: NOW, updatedAt: NOW };

function entry(e: Partial<RecurringPlanEntry>): RecurringPlanEntry {
  return { id: 'e1', workoutId: 'w', weekday: 2, validFrom: '2026-11-30', ...base, ...e };
}

const opts = { from: '2026-11-30', to: '2026-12-27', startDate: '2026-11-30', weekStartsOn: 1 as const, now: NOW };

describe('materializeSessions', () => {
  it('erzeugt wöchentliche Termine am richtigen Wochentag', () => {
    const out = materializeSessions([entry({})], [], opts);
    expect(out.map((s) => s.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22']);
  });

  it('ist idempotent und respektiert verschobene/gelöschte Vorkommen', () => {
    const first = materializeSessions([entry({})], [], opts);
    const moved: ScheduledSession = { ...first[0], date: '2026-12-04' };
    const deleted: ScheduledSession = { ...first[1], deleted: true };
    const again = materializeSessions([entry({})], [moved, deleted, first[2], first[3]], opts);
    expect(again).toHaveLength(0);
  });

  it('Einstiegsphase: activeFromWeek', () => {
    const out = materializeSessions([entry({ activeFromWeek: 3 })], [], opts);
    expect(out.map((s) => s.date)).toEqual(['2026-12-15', '2026-12-22']);
  });

  it('respektiert validUntil und Startdatum', () => {
    const out = materializeSessions([entry({ validUntil: '2026-12-10' })], [], { ...opts, startDate: '2026-12-02' });
    expect(out.map((s) => s.date)).toEqual(['2026-12-08']);
  });

  it('Seed-Plan: Woche 1 ohne Mi-Lauf und Do-Schwimmen, Woche 5 voll', () => {
    const plan = buildSeedPlan('2026-11-30');
    const out = materializeSessions(plan, [], { ...opts, to: '2027-01-03' });
    const on = (d: string) => out.filter((s) => s.date === d).map((s) => s.workoutId).sort();
    expect(on('2026-12-02')).toEqual(['balance', 'evening', 'strength_b']);
    expect(on('2026-12-03')).toEqual(['balance', 'evening']);
    expect(on('2026-12-17')).toContain('swim_b'); // Woche 3
    expect(on('2026-12-30')).toEqual(['balance', 'evening', 'post_run_short', 'run_easy', 'strength_b']); // Woche 5
  });
});

describe('splitSeries', () => {
  const e = entry({});
  const sessions = materializeSessions([e], [], opts);
  const done = { ...sessions[0], status: 'done' as const };

  it('"Dieser und alle zukünftigen" beendet alte Serie und legt neue an', () => {
    const r = splitSeries(e, '2026-12-08', { weekday: 5, time: '18:00' }, [done, ...sessions.slice(1)], NOW);
    expect(r.oldEntry.validUntil).toBe('2026-12-07');
    expect(r.newEntry?.weekday).toBe(5);
    expect(r.newEntry?.validFrom).toBe('2026-12-08');
    expect(r.newEntry?.time).toBe('18:00');
    expect(r.sessionsToDelete.map((s) => s.date)).toEqual(['2026-12-08', '2026-12-15', '2026-12-22']);
    const next = materializeSessions([r.oldEntry, r.newEntry!], [done, ...sessions.slice(1).map((s) => ({ ...s, deleted: true }))], opts);
    expect(next.map((s) => s.date)).toEqual(['2026-12-11', '2026-12-18', '2026-12-25']);
  });

  it('Vergangenheit bleibt unverändert, erledigte werden nicht gelöscht', () => {
    const r = splitSeries(e, '2026-12-01', null, [done, ...sessions.slice(1)], NOW);
    expect(r.oldEntry.validUntil).toBe('2026-11-30');
    expect(r.sessionsToDelete).toHaveLength(3);
    const fromStart = splitSeries(e, '2026-11-30', null, [done], NOW);
    expect(fromStart.oldEntry.deleted).toBe(true);
    expect(r.sessionsToDelete.find((s) => s.id === done.id)).toBeUndefined();
  });

  it('Uhrzeit entfernen (ganztägig)', () => {
    const r = splitSeries({ ...e, time: '07:00' }, '2026-12-08', { time: null }, sessions, NOW);
    expect(r.newEntry?.time).toBeUndefined();
  });
});

describe('assignSequentialTimes', () => {
  it('verteilt Uhrzeiten nach Reihenfolge, ganztägige bleiben ohne Zeit', () => {
    const plan = buildSeedPlan('2026-11-30').filter((p) => p.weekday === 1);
    const out = assignSequentialTimes(plan, '17:00', ALL_DAY_WORKOUTS);
    const t = (w: string) => out.find((p) => p.workoutId === w)?.time;
    expect(t('run_easy')).toBe('17:00');
    expect(t('strength_a')).toBe('17:40');
    expect(t('post_run_short')).toBe('18:10');
    expect(t('evening')).toBeUndefined();
  });
});
