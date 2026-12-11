import { describe, expect, it } from 'vitest';
import { mergeRecords } from './merge';
import { buildIcs } from './ics';

type R = { id: string; createdAt: string; updatedAt: string; deleted?: boolean; v: number };
const r = (id: string, updatedAt: string, v: number, deleted?: boolean): R => ({ id, createdAt: '', updatedAt, v, deleted });

describe('mergeRecords', () => {
  it('neuere Version gewinnt, neue Datensätze kommen dazu', () => {
    const res = mergeRecords([r('a', '2026-01-02', 1), r('b', '2026-01-05', 1)], [r('a', '2026-01-03', 2), r('b', '2026-01-04', 2), r('c', '2026-01-01', 3)]);
    const byId = Object.fromEntries(res.merged.map((x) => [x.id, x.v]));
    expect(byId).toEqual({ a: 2, b: 1, c: 3 });
    expect(res.changedLocal.map((x) => x.id).sort()).toEqual(['a', 'c']);
  });

  it('Tombstones werden übertragen und gewinnen bei Gleichstand', () => {
    const res = mergeRecords([r('a', '2026-01-02', 1)], [r('a', '2026-01-02', 1, true)]);
    expect(res.merged[0].deleted).toBe(true);
  });

  it('ist symmetrisch (beide Geräte kommen zum gleichen Ergebnis)', () => {
    const x = [r('a', '2026-01-02', 1), r('b', '2026-01-02', 5)];
    const y = [r('a', '2026-01-02', 2), r('b', '2026-01-03', 4)];
    const sort = (l: R[]) => [...l].sort((p, q) => p.id.localeCompare(q.id));
    expect(sort(mergeRecords(x, y).merged)).toEqual(sort(mergeRecords(y, x).merged));
  });
});

describe('buildIcs', () => {
  const ics = buildIcs([
    { uid: 's-1', date: '2026-12-08', time: '17:30', durationMin: 45, title: 'Kraft A, Paar 1', updatedAt: '2026-12-01T10:00:00Z' },
    { uid: 's-2', date: '2026-12-08', title: 'Abendroutine', updatedAt: '2026-12-01T10:00:00Z' },
  ], 30);

  it('enthält stabile UIDs, Zeiten und Alarm', () => {
    expect(ics).toContain('UID:s-1@momentum.app');
    expect(ics).toContain('DTSTART:20261208T173000');
    expect(ics).toContain('DTEND:20261208T181500');
    expect(ics).toContain('TRIGGER:-PT30M');
    expect(ics).toContain('SUMMARY:Kraft A\\, Paar 1');
  });

  it('ganztägige Termine als DATE', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20261208');
    expect(ics).toContain('DTEND;VALUE=DATE:20261209');
  });

  it('nutzt CRLF', () => {
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
