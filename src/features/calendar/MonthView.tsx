/**
 * Monatsansicht: Raster mit kurzen Balken pro Einheit (Status-Stil), Tipp auf Tag → Tagesliste.
 */
import { useTranslation } from 'react-i18next';
import { addDaysISO, fromISODate } from '../../lib/dates';
import { fmtDate, fmtDuration, workoutName } from '../../lib/format';
import { useLang } from '../../lib/hooks';
import { resolveFor } from '../../lib/actions';
import type { ScheduledSession, Settings, Workout } from '../../lib/types';
import { SessionEntry, sessionVisual } from '../../components/SessionEntry';
import { Empty } from '../../components/ui';
import { sortSessions } from './TimeGrid';
import s from './Calendar.module.css';

export function MonthView({
  cursor, from, today, sessions, workouts, settings, onSelect, onOpen,
}: {
  cursor: string; from: string; today: string; sessions: ScheduledSession[]; workouts: Map<string, Workout>;
  settings: Settings; onSelect: (d: string) => void; onOpen: (s: ScheduledSession) => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const month = fromISODate(cursor).getMonth();
  const days = Array.from({ length: 42 }, (_, i) => addDaysISO(from, i));
  const head = days.slice(0, 7);
  const selected = sortSessions(sessions.filter((x) => x.date === cursor));

  return (
    <>
      <div className={s.month} role="grid">
        {head.map((d) => (
          <div key={d} className={s.monthHead} role="columnheader">{fmtDate(d, 'EEEEEE', lang)}</div>
        ))}
        {days.map((d) => {
          const list = sortSessions(sessions.filter((x) => x.date === d));
          const inMonth = fromISODate(d).getMonth() === month;
          return (
            <button
              key={d}
              type="button"
              role="gridcell"
              aria-selected={d === cursor}
              className={[s.cell, !inMonth && s.outside, d === cursor && s.selected, d === today && s.todayCell].filter(Boolean).join(' ')}
              onClick={() => onSelect(d)}
            >
              <span className={`${s.cellNum} num`}>{fmtDate(d, 'd', lang)}</span>
              <span className={s.bars}>
                {list.slice(0, 5).map((x) => {
                  const w = workouts.get(x.workoutId);
                  if (!w) return null;
                  return <span key={x.id} className={`${s.bar} ${x.status === 'skipped' ? s.barSkipped : ''} ${x.status === 'minimal' ? 'stripes' : ''}`} style={sessionVisual(w.category, x.status)} />;
                })}
                {list.length > 5 && <span className={s.more}>+{list.length - 5}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="section-title">{fmtDate(cursor, lang === 'de' ? 'EEEE, d. MMMM' : 'EEEE, d MMMM', lang)}</h2>
      {selected.length === 0 ? (
        <Empty>{t('calendar.empty')}</Empty>
      ) : (
        <div className={s.dayList}>
          {selected.map((x) => {
            const w = workouts.get(x.workoutId);
            if (!w) return null;
            const r = resolveFor(w, settings, x.date);
            return (
              <SessionEntry
                key={x.id}
                session={x}
                category={w.category}
                name={workoutName(w, lang)}
                meta={`${x.time ?? t('common.allDay')} · ${fmtDuration(r.durationMin)}`}
                onClick={() => onOpen(x)}
                className={s.listEntry}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
