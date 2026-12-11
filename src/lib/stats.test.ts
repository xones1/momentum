import { describe, expect, it } from 'vitest';
import { computeStreak, countableSessions, habitWeek, lastSessionWasSkipped, weekStat } from './stats';
import type { ScheduledSession, SessionStatus } from './types';
import { addDaysISO } from './dates';

let n = 0;
function s(date: string, status: SessionStatus, extra: Partial<ScheduledSession> = {}): ScheduledSession {
  n++;
  return { id: `x${n}`, date, workoutId: 'w', source: 'plan', status, createdAt: '', updatedAt: '', ...extra };
}

/** Woche mit `done` erledigten von `total` Einheiten ab Montag `ws`. */
function week(ws: string, done: number, total: number, minimal = 0): ScheduledSession[] {
  const out: ScheduledSession[] = [];
  for (let i = 0; i < total; i++) {
    const status: SessionStatus = i < minimal ? 'minimal' : i < done ? 'done' : 'skipped';
    out.push(s(ws, status));
  }
  return out;
}

const opts = { startDate: '2026-11-02', goal: 0.8, weekStartsOn: 1 as const, pauseWeeks: [] as string[] };

describe('weekStat', () => {
  it('zählt erledigt + minimal und ignoriert gelöschte', () => {
    const list = [...week('2026-11-02', 3, 4, 1), s('2026-11-03', 'planned', { deleted: true })];
    const w = weekStat(list, '2026-11-02', 0.8, []);
    expect(w.planned).toBe(4);
    expect(w.done).toBe(3);
    expect(w.quota).toBe(0.75);
    expect(w.achieved).toBe(false);
  });

  it('80 % genau erreicht', () => {
    const w = weekStat(week('2026-11-02', 8, 10), '2026-11-02', 0.8, []);
    expect(w.achieved).toBe(true);
  });

  it('Pausenwoche zählt nicht', () => {
    const w = weekStat(week('2026-11-02', 0, 5), '2026-11-02', 0.8, ['2026-11-02']);
    expect(w.counted).toBe(false);
    expect(w.achieved).toBe(false);
  });
});

describe('computeStreak', () => {
  it('zählt aufeinanderfolgende abgeschlossene Wochen', () => {
    const list = [
      ...week('2026-11-02', 2, 10), // nicht erreicht
      ...week('2026-11-09', 9, 10),
      ...week('2026-11-16', 8, 10),
      ...week('2026-11-23', 10, 10),
      ...week('2026-11-30', 1, 10), // laufende Woche
    ];
    const r = computeStreak(list, { ...opts, today: '2026-12-02' });
    expect(r.streak).toBe(3);
    expect(r.achievedCount).toBe(3);
    expect(r.consideredCount).toBe(4);
    expect(r.currentAchieved).toBe(false);
  });

  it('laufende Woche zählt erst nach Wochenende, wird aber als erreicht markiert', () => {
    const list = [...week('2026-11-23', 10, 10), ...week('2026-11-30', 9, 10)];
    const r = computeStreak(list, { ...opts, today: '2026-12-02' });
    expect(r.streak).toBe(1);
    expect(r.currentAchieved).toBe(true);
  });

  it('leere Wochen und Pausenwochen unterbrechen den Streak nicht', () => {
    const list = [
      ...week('2026-11-02', 9, 10),
      // 09.11. leer
      ...week('2026-11-16', 0, 10), // Pause
      ...week('2026-11-23', 10, 10),
    ];
    const r = computeStreak(list, { ...opts, pauseWeeks: ['2026-11-16'], today: '2026-12-02' });
    expect(r.streak).toBe(2);
    expect(r.consideredCount).toBe(2);
  });

  it('Streak 0, aber "X von Y" bleibt erhalten', () => {
    const list = [...week('2026-11-02', 9, 10), ...week('2026-11-09', 9, 10), ...week('2026-11-16', 1, 10)];
    const r = computeStreak(list, { ...opts, today: '2026-11-25' });
    expect(r.streak).toBe(0);
    expect(r.achievedCount).toBe(2);
    expect(r.consideredCount).toBe(3);
  });

  it('betrachtet höchstens die letzten 12 Wochen', () => {
    const list: ScheduledSession[] = [];
    let ws = '2026-01-05';
    for (let i = 0; i < 20; i++) {
      list.push(...week(ws, 10, 10));
      ws = addDaysISO(ws, 7);
    }
    const r = computeStreak(list, { ...opts, startDate: '2026-01-05', today: '2026-06-01' });
    expect(r.consideredCount).toBe(12);
    expect(r.streak).toBe(20);
  });

  it('Wochenbeginn Sonntag', () => {
    const list = [s('2026-11-29', 'done'), s('2026-12-05', 'done')]; // So + Sa derselben Woche
    const r = computeStreak(list, { ...opts, weekStartsOn: 0, startDate: '2026-11-29', today: '2026-12-07' });
    expect(r.streak).toBe(1);
  });
});

describe('countableSessions', () => {
  it('Gewohnheiten zählen nicht in die Quote', () => {
    const list = [s('2026-11-02', 'done', { workoutId: 'kraft' }), s('2026-11-02', 'planned', { workoutId: 'abend' })];
    const map = new Map([['kraft', {}], ['abend', { habit: true }]]);
    const w = weekStat(countableSessions(list, map), '2026-11-02', 0.8, []);
    expect([w.done, w.planned]).toEqual([1, 1]);
  });
});

describe('habitWeek', () => {
  it('zählt Gewohnheiten separat je Workout und Tag', () => {
    const list = [
      s('2026-11-02', 'done', { workoutId: 'abend' }),
      s('2026-11-03', 'minimal', { workoutId: 'abend' }),
      s('2026-11-04', 'planned', { workoutId: 'abend' }),
      s('2026-11-05', 'done', { workoutId: 'abend', deleted: true }),
      s('2026-11-09', 'done', { workoutId: 'abend' }), // nächste Woche
      s('2026-11-02', 'done', { workoutId: 'kraft' }),
    ];
    const map = new Map([['kraft', {}], ['abend', { habit: true }]]);
    const [h, ...rest] = habitWeek(list, map, '2026-11-02');
    expect(rest).toHaveLength(0);
    expect([h.workoutId, h.done, h.planned]).toEqual(['abend', 2, 3]);
    expect(h.days).toEqual([true, true, false, null, null, null, null]);
  });
});

describe('lastSessionWasSkipped', () => {
  it('erkennt ausgelassene letzte Einheit', () => {
    const list = [s('2026-12-01', 'done'), s('2026-12-02', 'skipped'), s('2026-12-03', 'planned')];
    expect(lastSessionWasSkipped(list, '2026-12-03')).toBe(true);
  });
  it('vergangene, nicht abgehakte Einheit zählt als ausgelassen', () => {
    const list = [s('2026-12-01', 'done'), s('2026-12-02', 'planned')];
    expect(lastSessionWasSkipped(list, '2026-12-03')).toBe(true);
  });
  it('nicht nach erledigter Einheit', () => {
    const list = [s('2026-12-02', 'skipped'), s('2026-12-03', 'minimal')];
    expect(lastSessionWasSkipped(list, '2026-12-03')).toBe(false);
  });
});
