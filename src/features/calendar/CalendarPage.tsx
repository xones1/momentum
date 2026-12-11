/**
 * Tab "Kalender": Tag · Woche · Monat, Hinzufügen, Bearbeiten, Verschieben, .ics-Export.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getISOWeek, getWeek } from 'date-fns';
import { CaretLeft, CaretRight, DotsThree, DownloadSimple, Pause, Plus } from '@phosphor-icons/react';
import { useSettings, updateSettings } from '../../lib/settings';
import { useLang, useNowMinutes, useSessions, useToday, useWorkoutMap } from '../../lib/hooks';
import { scopeFor, useUI } from '../../lib/ui';
import { addDaysISO, fromISODate, isoWeekday, toISODate, weekDays, weekStartISO } from '../../lib/dates';
import { updateSession, downloadFile, resolveFor } from '../../lib/actions';
import { buildIcs } from '../../lib/ics';
import { fmtDate, fmtSetsTarget, itemName, workoutName } from '../../lib/format';
import { db } from '../../lib/db';
import { SWIM_WEEKDAYS } from '../../data/plan';
import type { ScheduledSession } from '../../lib/types';
import { Button, Group, IconButton, Page, Row, Segmented } from '../../components/ui';
import { Sheet, isSheetOpen } from '../../components/Sheet';
import { SessionFormSheet } from '../../components/SessionSheets';
import { TimeGrid } from './TimeGrid';
import { MonthView } from './MonthView';
import s from './Calendar.module.css';

type View = 'day' | 'week' | 'month';

export function CalendarPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const settings = useSettings();
  const today = useToday();
  const now = useNowMinutes();
  const workouts = useWorkoutMap();
  const openSession = useUI((st) => st.openSession);
  const toast = useUI((st) => st.showToast);
  const [view, setView] = useState<View>('week');
  const [cursor, setCursor] = useState(today);
  const [creating, setCreating] = useState<{ date: string; time?: string } | null>(null);
  const [menu, setMenu] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);

  const ws = settings?.weekStartsOn ?? 1;
  const range = useMemo(() => {
    if (view === 'day') return { from: cursor, to: cursor };
    if (view === 'week') {
      const start = weekStartISO(cursor, ws);
      return { from: start, to: addDaysISO(start, 6) };
    }
    const d = fromISODate(cursor);
    const first = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
    const gridStart = weekStartISO(first, ws);
    return { from: gridStart, to: addDaysISO(gridStart, 41) };
  }, [view, cursor, ws]);
  const sessions = useSessions(range.from, range.to);

  const step = (dir: 1 | -1) => {
    if (view === 'day') setCursor(addDaysISO(cursor, dir));
    else if (view === 'week') setCursor(addDaysISO(cursor, 7 * dir));
    else {
      const d = fromISODate(cursor);
      setCursor(toISODate(new Date(d.getFullYear(), d.getMonth() + dir, 1)));
    }
  };

  // Tastatur (PC): Pfeiltasten blättern, T = heute
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isSheetOpen() || (e.target as HTMLElement)?.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key.toLowerCase() === 't') setCursor(today);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!settings) return null;

  const currentWeekStart = weekStartISO(cursor, ws);
  const isPause = settings.pauseWeeks.includes(currentWeekStart);
  const kw = ws === 1 ? getISOWeek(fromISODate(cursor)) : getWeek(fromISODate(cursor), { weekStartsOn: 0 });

  const move = async (x: ScheduledSession, date: string, time: string | null) => {
    const w = workouts.get(x.workoutId);
    const scope = await scopeFor(!!x.planEntryId);
    if (!scope) return;
    await updateSession(x, { date: date !== x.date ? date : undefined, time }, scope);
    if (w?.category === 'swim' && !SWIM_WEEKDAYS.includes(isoWeekday(date))) toast(t('session.swimDaysHint'));
  };
  const resize = async (x: ScheduledSession, durationMin: number) => {
    const scope = await scopeFor(!!x.planEntryId);
    if (!scope) return;
    await updateSession(x, { durationMin }, scope);
  };

  const exportIcs = async () => {
    const from = today;
    const to = addDaysISO(today, settings.icsWeeks * 7);
    const [list, exercises] = await Promise.all([
      db.sessions.where('date').between(from, to, true, true).toArray(),
      db.exercises.toArray(),
    ]);
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    const events = list
      .filter((x) => !x.deleted)
      .flatMap((x) => {
        const w = workouts.get(x.workoutId);
        if (!w) return [];
        const r = resolveFor(w, settings, x.date);
        const lines = r.blocks.flatMap((b) => b.items.map((i) => `${itemName(i, exMap, lang)} ${fmtSetsTarget(i)}`.trim()));
        return [{
          uid: x.id, date: x.date, time: x.time, durationMin: x.durationMin ?? r.durationMin[1],
          title: workoutName(w, lang), description: lines.join('\n'), updatedAt: x.updatedAt,
        }];
      });
    downloadFile('momentum.ics', buildIcs(events, settings.icsAlarmMin), 'text/calendar;charset=utf-8');
    setMenu(false);
    toast(t('calendar.exportDone'));
  };

  const togglePause = async () => {
    const next = isPause ? settings.pauseWeeks.filter((w) => w !== currentWeekStart) : [...settings.pauseWeeks, currentWeekStart];
    await updateSettings({ pauseWeeks: next });
    setMenu(false);
  };

  const title = view === 'day' ? fmtDate(cursor, lang === 'de' ? 'EEEE, d. MMMM' : 'EEEE, d MMMM', lang) : fmtDate(cursor, 'LLLL yyyy', lang);
  const isWide = window.matchMedia('(min-width: 700px)').matches;

  return (
    <Page wide>
      <header className={s.header}>
        <div className={s.titleRow}>
          <button type="button" className={s.title} onClick={() => dateInput.current?.showPicker?.() ?? dateInput.current?.focus()} aria-label={t('calendar.pickDate')}>
            {title}
          </button>
          <input
            ref={dateInput}
            className={s.hiddenDate}
            type="date"
            value={cursor}
            tabIndex={-1}
            aria-hidden
            onChange={(e) => e.target.value && setCursor(e.target.value)}
          />
          <div className={s.titleActions}>
            <IconButton label={t('common.more')} onClick={() => setMenu(true)}>
              <DotsThree size={26} weight="bold" />
            </IconButton>
          </div>
        </div>
        <div className={s.sub}>
          <span className="num">{t('calendar.cw', { n: kw })}</span>
          {isPause && <span className={s.pauseBadge}>{t('calendar.pauseBadge')}</span>}
        </div>
        <div className={s.controls}>
          <div className={s.segWrap}>
            <Segmented
              value={view}
              onChange={setView}
              label={t('tabs.calendar')}
              options={[
                { value: 'day', label: t('calendar.day') },
                { value: 'week', label: t('calendar.week') },
                { value: 'month', label: t('calendar.month') },
              ]}
            />
          </div>
          <div className={s.nav}>
            <IconButton label={t('calendar.prev')} onClick={() => step(-1)}><CaretLeft size={20} weight="bold" /></IconButton>
            <Button variant="secondary" size="small" onClick={() => setCursor(today)}>{t('calendar.today')}</Button>
            <IconButton label={t('calendar.next')} onClick={() => step(1)}><CaretRight size={20} weight="bold" /></IconButton>
          </div>
        </div>
      </header>

      {sessions && view !== 'month' && (
        <div className={s.gridCard}>
          <TimeGrid
            days={view === 'day' ? [cursor] : weekDays(weekStartISO(cursor, ws))}
            sessions={sessions}
            workouts={workouts}
            startHour={settings.calendarStartHour}
            endHour={settings.calendarEndHour}
            hourHeight={view === 'day' ? 60 : isWide ? 52 : 46}
            today={today}
            nowMinutes={now}
            onOpen={(x) => openSession(x.id)}
            interactive
            showDayHeader={view === 'week'}
            onDayClick={(d) => { setCursor(d); setView('day'); }}
            onCreate={(date, time) => setCreating({ date, time })}
            onMove={move}
            onResize={resize}
          />
        </div>
      )}

      {sessions && view === 'month' && (
        <MonthView
          cursor={cursor}
          from={range.from}
          today={today}
          sessions={sessions}
          workouts={workouts}
          settings={settings}
          onSelect={setCursor}
          onOpen={(x) => openSession(x.id)}
        />
      )}

      <button type="button" className={s.fab} aria-label={t('calendar.add')} onClick={() => setCreating({ date: cursor < today && view !== 'day' ? today : cursor })}>
        <Plus size={26} weight="bold" />
      </button>

      {creating && (
        <SessionFormSheet open initial={creating} onClose={() => setCreating(null)} />
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title={t('tabs.calendar')}>
        <Group>
          <Row leading={<DownloadSimple size={22} />} title={t('calendar.export')} onClick={exportIcs} />
          <Row leading={<Pause size={22} />} title={isPause ? t('calendar.pauseOff') : t('calendar.pauseOn')}
            subtitle={t('calendar.cw', { n: kw })} onClick={togglePause} />
        </Group>
      </Sheet>
    </Page>
  );
}
