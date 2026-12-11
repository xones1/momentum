import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns';
import type { Weekday } from './types';

/** 'YYYY-MM-DD' in lokaler Zeit. */
export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function fromISODate(s: string): Date {
  return parseISO(s);
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function addDaysISO(s: string, n: number): string {
  return toISODate(addDays(fromISODate(s), n));
}

export function diffDays(a: string, b: string): number {
  return differenceInCalendarDays(fromISODate(a), fromISODate(b));
}

/** ISO-Wochentag (1 = Montag … 7 = Sonntag). */
export function isoWeekday(s: string): Weekday {
  const d = fromISODate(s).getDay();
  return (d === 0 ? 7 : d) as Weekday;
}

/** Erster Tag der Woche, in der s liegt. */
export function weekStartISO(s: string, weekStartsOn: 0 | 1 = 1): string {
  return toISODate(startOfWeek(fromISODate(s), { weekStartsOn }));
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
}

/** Programmwoche (1-basiert) relativ zur Woche des Startdatums. */
export function programWeek(startDate: string, date: string, weekStartsOn: 0 | 1 = 1): number {
  const diff = diffDays(weekStartISO(date, weekStartsOn), weekStartISO(startDate, weekStartsOn));
  return Math.floor(diff / 7) + 1;
}

/** 'HH:mm' → Minuten seit Mitternacht. */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}
