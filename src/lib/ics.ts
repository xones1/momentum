/**
 * Kalender-Export (.ics, RFC 5545) für den Apple Kalender.
 * Stabile UIDs (Session-ID) → ein erneuter Import aktualisiert statt zu duplizieren.
 * Zeiten als "floating" Ortszeit, ganztägige Einheiten als Ganztagstermine.
 */
import { addDaysISO, minutesToTime, timeToMinutes } from './dates';

export interface IcsEvent {
  uid: string;
  date: string;
  time?: string;
  durationMin?: number;
  title: string;
  description?: string;
  updatedAt: string;
}

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Zeilen auf 75 Oktette falten (RFC 5545, 3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentLen = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (currentLen + len > limit) {
      parts.push(current);
      current = '';
      currentLen = 0;
    }
    current += ch;
    currentLen += len;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compactDate = (d: string) => d.replace(/-/g, '');
const compactDateTime = (d: string, t: string) => `${compactDate(d)}T${t.replace(':', '')}00`;

function utcStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function buildIcs(events: IcsEvent[], alarmMin: number, calName = 'Momentum'): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Momentum//Training//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(calName)}`,
  ];
  for (const e of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${e.uid}@momentum.app`);
    lines.push(`DTSTAMP:${utcStamp(e.updatedAt)}`);
    lines.push(`LAST-MODIFIED:${utcStamp(e.updatedAt)}`);
    if (e.time) {
      const end = timeToMinutes(e.time) + (e.durationMin ?? 30);
      const endDate = end >= 24 * 60 ? addDaysISO(e.date, 1) : e.date;
      lines.push(`DTSTART:${compactDateTime(e.date, e.time)}`);
      lines.push(`DTEND:${compactDateTime(endDate, minutesToTime(end % (24 * 60)))}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(e.date)}`);
      lines.push(`DTEND;VALUE=DATE:${compactDate(addDaysISO(e.date, 1))}`);
    }
    lines.push(`SUMMARY:${escapeText(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    if (alarmMin > 0) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, `TRIGGER:-PT${alarmMin}M`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
