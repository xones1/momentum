import { describe, expect, it } from 'vitest';
import { hashParams, matchSessions, parseDate, parseLooseDate, parseShortcutText, parseDistance, parseDuration, parseImportParams, parseNumber, toMetrics } from './healthImport';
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

describe('Rohdaten des einfachen Kurzbefehls', () => {
  const now = new Date(2026, 11, 11, 20, 0);
  const iso = (d: Date) => d.toISOString();

  it('erkennt Datumsformate aus Kurzbefehlen (DE/EN)', () => {
    const t = new Date(2026, 11, 11, 18, 5).getTime();
    expect(parseLooseDate('11.12.26, 18:05', now)?.getTime()).toBe(t);
    expect(parseLooseDate('11.12.2026 um 18:05', now)?.getTime()).toBe(t);
    expect(parseLooseDate('11. Dez. 2026 um 18:05', now)?.getTime()).toBe(t);
    expect(parseLooseDate('Dec 11, 2026 at 6:05 PM', now)?.getTime()).toBe(t);
    expect(parseLooseDate('12/11/26, 6:05 PM', now)?.getTime()).toBe(t);
    expect(parseLooseDate('Heute, 18:05', now)?.getTime()).toBe(t);
    expect(parseLooseDate('18:05', now)?.getTime()).toBe(t);
    expect(parseLooseDate('11.12.2026, 18:05:30', now)?.getTime()).toBe(t + 30_000);
    expect(parseLooseDate('Gestern, 07:00', now)?.getDate()).toBe(10);
    expect(parseLooseDate('kein Datum', now)).toBeUndefined();
  });

  it('ignoriert fremde Texte', () => {
    expect(parseShortcutText('Einkaufsliste\nMilch: 1', now)).toBeNull();
    expect(parseShortcutText('Momentum\nStart: 18:00', now)).toBeNull();
  });

  it('Lauf mit Strava-Samples (eine Quelle): Strecke, Dauer, Puls im Fenster', () => {
    const text = [
      'Momentum Lauf',
      'Start: 11.12.26, 18:00', '11.12.26, 18:10', '11.12.26, 18:20', '11.12.26, 18:30',
      'Ende: 11.12.26, 18:10', '11.12.26, 18:20', '11.12.26, 18:30', '11.12.26, 18:42',
      'Distanz: 1,25', '1,3', '1,28', '1,4',
      'Einheit: km', 'km', 'km', 'km',
      'Puls-Zeit: 11.12.26, 07:00', '11.12.26, 18:05', '11.12.26, 18:25', '11.12.26, 18:40', '11.12.26, 21:00',
      'Puls: 60', '140', '150', '160', '70',
    ].join('\n');
    const p = parseShortcutText(text, now)!;
    expect(p.get('type')).toBe('run');
    expect(p.get('distanceM')).toBe('5230');
    expect(p.get('start')).toBe(iso(new Date(2026, 11, 11, 18, 0)));
    expect(p.get('end')).toBe(iso(new Date(2026, 11, 11, 18, 42)));
    expect(p.get('avgHr')).toBe('150');
    const r = parseImportParams(p, now);
    expect(r.ok && r.data.durationS).toBe(42 * 60);
    expect(r.ok && r.data.time).toBe('18:00');
  });

  it('Apple Watch: Spaziergänge des Tages werden vom Lauf getrennt', () => {
    const samples: [string, string, string][] = [
      ['08:00', '08:05', '0,4'], ['08:05', '08:12', '0,5'], // Weg zur Arbeit
      ['12:30', '12:40', '0,8'],                              // Mittagspause
      ['18:00', '18:01', '0,19'], ['18:01', '18:02', '0,2'], ['18:02', '18:03', '0,2'], ['18:03', '18:04', '0,21'],
      ['18:04', '18:05', '0,2'], ['18:05', '18:06', '0,2'], ['18:06', '18:07', '0,2'], ['18:07', '18:08', '0,2'],
      ['18:20', '18:25', '0,3'],                              // nach Hause gehen (Lücke > 6 min)
    ];
    const text = ['Momentum Lauf',
      'Start: ' + samples.map((x) => x[0]).join('\n'),
      'Ende: ' + samples.map((x) => x[1]).join('\n'),
      'Distanz: ' + samples.map((x) => x[2]).join('\n'),
      'Einheit: km'].join('\n');
    const p = parseShortcutText(text, now)!;
    expect(p.get('distanceM')).toBe('1600');
    expect(p.get('start')).toBe(iso(new Date(2026, 11, 11, 18, 0)));
    expect(p.get('end')).toBe(iso(new Date(2026, 11, 11, 18, 8)));
    expect(p.get('avgHr')).toBeNull();
  });

  it('Schwimmen in Metern, Einheit fehlt, englische Labels', () => {
    const text = 'Momentum Swim\nStart: Dec 11, 2026 at 7:00 AM\nDec 11, 2026 at 7:02 AM\nEnd: Dec 11, 2026 at 7:01 AM\nDec 11, 2026 at 7:30 AM\nDistance: 50\n1450\n';
    const p = parseShortcutText(text, now)!;
    expect(p.get('type')).toBe('swim');
    expect(p.get('distanceM')).toBe('1500');
    const r = parseImportParams(p, now);
    expect(r.ok && r.data.durationS).toBe(30 * 60);
  });

  it('Meilen werden umgerechnet; leere Daten liefern nur den Typ', () => {
    const p = parseShortcutText('Momentum Lauf\nStart: 18:00\nEnde: 18:30\nDistanz: 3,1\nEinheit: mi', now)!;
    expect(p.get('distanceM')).toBe('4989');
    const empty = parseShortcutText('Momentum Lauf\nStart:\nDistanz:', now)!;
    expect(empty.get('type')).toBe('run');
    expect(empty.get('distanceM')).toBeNull();
  });
});