/**
 * Anzeige-Helfer: Texte, Ziele, Dauern, Datumsangaben (DE/EN).
 */
import { format } from 'date-fns';
import { de as deLocale, enGB } from 'date-fns/locale';
import i18n from '../i18n';
import { fromISODate } from './dates';
import type { Exercise, I18n, Lang, Workout, WorkoutItem } from './types';

export function tr(text: I18n | undefined, lang: Lang): string {
  if (!text) return '';
  return text[lang] || text.de || text.en || '';
}

export function dateLocale(lang: Lang) {
  return lang === 'de' ? deLocale : enGB;
}

export function fmtDate(iso: string, pattern: string, lang: Lang): string {
  return format(fromISODate(iso), pattern, { locale: dateLocale(lang) });
}

/** z. B. "Freitag, 11. Dez." / "Friday, 11 Dec" */
export function fmtLongDay(iso: string, lang: Lang): string {
  return lang === 'de' ? fmtDate(iso, 'EEEE, d. MMM', lang).replace('..', '.') : fmtDate(iso, 'EEEE, d MMM', lang);
}

export function fmtRange(r: number | [number, number]): string {
  if (typeof r === 'number') return String(r);
  return r[0] === r[1] ? String(r[0]) : `${r[0]}–${r[1]}`;
}

export function fmtDuration(d: [number, number]): string {
  return i18n.t('units.minutes', { value: fmtRange(d) });
}

export function fmtSeconds(total: number): string {
  if (total >= 60 && total % 60 === 0) return i18n.t('units.minutes', { value: total / 60 });
  if (total >= 90) {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')} min`;
  }
  return i18n.t('units.seconds', { value: total });
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

/** Ziel einer Zeile, z. B. "10–12 Wdh. / Seite", "45 s", "25 m", "35–45 min". */
export function fmtTarget(item: WorkoutItem): string {
  const t = item.target;
  let base = '';
  if (t.reps !== undefined) base = i18n.t('units.reps', { value: fmtRange(t.reps) });
  else if (t.seconds !== undefined) base = fmtSeconds(t.seconds);
  else if (t.meters !== undefined) base = i18n.t('units.meters', { value: t.meters });
  else if (t.minutes !== undefined) base = i18n.t('units.minutes', { value: fmtRange(t.minutes) });
  if (!base) return '';
  return item.perSide ? i18n.t('units.perSide', { value: base }) : base;
}

/** Sätze × Ziel, z. B. "3 × 10–12 Wdh. / Seite" oder "8 × 25 m". */
export function fmtSetsTarget(item: WorkoutItem): string {
  const target = fmtTarget(item);
  if (item.sets <= 1) return target;
  return target ? i18n.t('units.setsX', { sets: item.sets, value: target }) : `${item.sets} ×`;
}

export function itemName(item: WorkoutItem, exercises: Map<string, Exercise>, lang: Lang): string {
  if (item.label) return tr(item.label, lang);
  const ex = item.exerciseId ? exercises.get(item.exerciseId) : undefined;
  return ex ? tr(ex.name, lang) : '';
}

export function workoutName(w: Workout | undefined, lang: Lang, short = false): string {
  if (!w) return '';
  return tr(short && w.shortName ? w.shortName : w.name, lang);
}

export function fmtPace(sPerKm: number): string {
  const m = Math.floor(sPerKm / 60);
  const s = Math.round(sPerKm % 60);
  return `${m}:${String(s).padStart(2, '0')} /km`;
}

export function fmtDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(m % 1000 === 0 ? 0 : 2).replace('.', i18n.language === 'de' ? ',' : '.')} km` : `${m} m`;
}
