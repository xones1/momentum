import { describe, expect, it } from 'vitest';
import { hashParams, matchSessions, parseDate, parseDistance, parseDuration, parseImportParams, parseNumber, toMetrics } from './healthImport';
import type { ScheduledSession, Workout } from './types';

describe('Werte aus Kurzbefehlen einlesen', () => {
  it('Zahlen in deutschem und englischem Format', () => {
    expect(parseNumber('5,23')).toBe(5.23);
    expect(parseNumber('1.234,5')).toBe(1234.5);
    expect(parseNumber('1,234.5')).toBe(1234.5);
    expect(parseNumber('5230 m')).toBe(5230);
    expect(parseNumber('142,3 count/min')).toBe(142.3);
    expect(parseNumber('')).toBeUndefined();
  });

  it('Strecken mit und ohne Einheit', () => {
    expect(parseDistance('5,23 km')).toBe(5230);
    expect(parseDistance('1.500 m')).toBe(1500);
    expect(parseDistance('5.23')).toBe(5230); // ohne Einheit, klein → km
    expect(parseDistance('1500')).toBe(1500);
    expect(parseDistance('5230', 'm')).toBe(5230);
    expect(parseDistance('3,1 mi')).toBe(4989);
  });

  it('Dauer in Sekunden, Uhrzeitform und mit Einheiten', () => {
    expect(parseDuration('2530', 's')).toBe(2530);
    expect(parseDuration('42:10')).toBe(2530);
    expect(parseDuration('0:42:10')).toBe(2530);
    expect(parseDuration('42 min')).toBe(2520);
    expect(parseDuration('1 h 5 min')).toBe(3900);
    expect(parseDuration('42,5', 'min')).toBe(2550);
  });

  it('Datum als ISO, mit Leerzeichen-Offset oder deutsch', () => {
    expect(parseDate('2026-12-11T18:05:00+01:00')?.toISOString()).toBe('2026-12-11T17:05:00.000Z');
    expect(parseDate('2026-12-11 18:05:00 +0100')?.toISOString()).toBe('2026-12-11T17:05:00.000Z');
    const de = parseDate('11.12.2026, 18:05');
    expect([de?.getDate(), de?.getHours(), de?.getMinutes()]).toEqual([11, 18, 5]);
    expect(parseDate('unsinn')).toBeUndefined();
  });

  it('vollständige Import-URL aus dem Hash', () => {
    const p = hashParams('#/import?type=Laufen&start=2026-12-11T18:05:00%2B01:00&durationS=2530&distanceM=5230&avgHr=148,6&source=health');
    const r = parseImportParams(p);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toMatchObject({ type: 'run', date: '2026-12-11', durationS: 2530, distanceM: 5230, avgHr: 149, source: 'health' });
    expect(toMetrics(r.data).avgPaceSPerKm).toBe(484); // 8:04 /km
  });

  it('Dauer aus Start und Ende, wenn keine Dauer übergeben wurde', () => {
    const r = parseImportParams(new URLSearchParams('type=swim&start=2026-12-10T07:00:00Z&end=2026-12-10T07:45:00Z&distance=1500 m&laps=30'));
    expect(r.ok && r.data.durationS).toBe(2700);
    expect(r.ok && r.data.laps).toBe(30);
  });

  it('unbekannter Typ wird abgelehnt, fehlende Werte bleiben leer', () => {
    expect(parseImportParams(new URLSearchParams('type=yoga')).ok).toBe(false);
    const r = parseImportParams(new URLSearchParams('type=run'), new Date(2026, 11, 11, 9));
    expect(r.ok && r.data).toMatchObject({ date: '2026-12-11', distanceM: undefined, durationS: undefined });
  });

  it('unplausible Werte werden verworfen', () => {
    const r = parseImportParams(new URLSearchParams('type=run&avgHr=0&distanceM=-5&durationS=999999'));
    expect(r.ok && r.data).toMatchObject({ avgHr: undefined, distanceM: undefined, durationS: undefined });
  });
});

describe('Zuordnung zum Termin', () => {
  const w = (id: string, category: Workout['category']) => [id, { id, category } as Workout] as const;
  const workouts = new Map([w('run_easy', 'run'), w('run_long', 'run'), w('swim_a', 'swim'), w('strength_a', 'strength')]);
  const s = (id: string, workoutId: string, extra: Partial<ScheduledSession> = {}): ScheduledSession => ({
    id, date: '2026-12-11', workoutId, source: 'plan', status: 'planned', createdAt: '', updatedAt: '', ...extra,
  });

  it('schlägt den geplanten Lauf desselben Tages vor, der zeitlich am nächsten liegt', () => {
    const list = [
      s('a', 'run_easy', { time: '07:00' }),
      s('b', 'run_long', { time: '18:00' }),
      s('c', 'strength_a', { time: '18:00' }),
      s('d', 'run_easy', { date: '2026-12-12', time: '18:00' }),
    ];
    const m = matchSessions({ type: 'run', date: '2026-12-11', time: '18:10', source: 'health' }, list, workouts);
    expect(m.map((x) => x.id)).toEqual(['b', 'a']);
  });

  it('offene Termine vor bereits erledigten; Gelöschte nie', () => {
    const list = [s('a', 'run_easy', { status: 'done' }), s('b', 'run_easy'), s('c', 'run_easy', { deleted: true })];
    const m = matchSessions({ type: 'run', date: '2026-12-11', source: 'health' }, list, workouts);
    expect(m.map((x) => x.id)).toEqual(['b', 'a']);
  });
});
