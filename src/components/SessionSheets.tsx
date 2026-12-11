/**
 * Sheets rund um Termine: Detail (Start/Erledigt/Minimal/Auslassen/…),
 * Formular zum Hinzufügen/Bearbeiten und Workout-Auswahl.
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowCounterClockwise, Check, Clock, MagnifyingGlass, Play, SkipForward, Trash } from '@phosphor-icons/react';
import { db } from '../lib/db';
import { useUI, scopeFor } from '../lib/ui';
import { useLang, useWorkoutMap, useWorkouts } from '../lib/hooks';
import { useSettings } from '../lib/settings';
import { addSession, deleteSession, resolveFor, setSessionStatus, updateSession, type SessionPatch } from '../lib/actions';
import { fmtDuration, fmtLongDay, tr, workoutName } from '../lib/format';
import { isoWeekday } from '../lib/dates';
import { SWIM_WEEKDAYS } from '../data/plan';
import { CATEGORIES, type Category, type ScheduledSession, type Weekday, type Workout } from '../lib/types';
import { Sheet } from './Sheet';
import { Button, CategoryIcon, Chip, Chips, Group, Row, Segmented, Switch, uiStyles as u } from './ui';
import s from './SessionSheets.module.css';

// ───────────────────────── Detail ─────────────────────────

export function SessionDetailSheet() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const id = useUI((st) => st.sessionSheetId);
  const open = useUI((st) => st.openSession);
  const toast = useUI((st) => st.showToast);
  const settings = useSettings();
  const workouts = useWorkoutMap();
  const session = useLiveQuery(() => (id ? db.sessions.get(id) : undefined), [id]);
  const [editing, setEditing] = useState(false);

  useEffect(() => setEditing(false), [id]);

  const close = () => open(undefined);
  if (!id || !session || !settings) return null;
  const w = workouts.get(session.workoutId);
  if (!w) return null;
  const resolved = resolveFor(w, settings, session.date);
  const isPlan = !!session.planEntryId;
  const done = session.status === 'done' || session.status === 'minimal';

  const setStatus = async (st: ScheduledSession['status']) => {
    await setSessionStatus(session, st);
    close();
  };
  const start = (variant: 'normal' | 'minimal' = 'normal') => {
    close();
    nav(`/train/w/${session.workoutId}?session=${session.id}${variant === 'minimal' ? '&v=minimal' : ''}`);
  };
  const remove = async () => {
    const scope = await scopeFor(isPlan, true);
    if (!scope) return;
    const undo = await deleteSession(session, scope);
    close();
    toast(t(scope === 'future' ? 'session.deletedSeries' : 'session.deleted'), { label: t('common.undo'), run: undo });
  };

  return (
    <>
      <Sheet open={!editing} onClose={close} title={workoutName(w, lang)}>
        <div className={s.detailHead}>
          <CategoryIcon category={w.category} size={44} filled={done} />
          <div>
            <div className={s.detailDate}>{fmtLongDay(session.date, lang)}</div>
            <div className="caption num">
              {session.time ?? t('common.allDay')} · {fmtDuration(resolved.durationMin)} · {t(`cat.${w.category}`)}
            </div>
            <div className={s.statusLine}>{t(`status.${session.status}`)}</div>
          </div>
        </div>
        {w.category === 'swim' && !SWIM_WEEKDAYS.includes(isoWeekday(session.date)) && (
          <p className={s.hint}>{t('session.swimDaysHint')}</p>
        )}

        {!done && (
          <Button variant="primary" size="large" block icon={<Play size={18} weight="fill" />} onClick={() => start()}>
            {t('session.start')}
          </Button>
        )}

        <div className={s.actionGrid}>
          {!done && (
            <>
              <ActionTile icon={<Check size={20} weight="bold" />} label={t('session.markDone')} onClick={() => setStatus('done')} />
              <ActionTile icon={<Check size={20} />} label={t('session.markMinimal')} onClick={() => setStatus('minimal')} />
              {session.status !== 'skipped' && (
                <ActionTile icon={<SkipForward size={20} />} label={t('session.skip')} onClick={() => setStatus('skipped')} />
              )}
            </>
          )}
          {(done || session.status === 'skipped') && (
            <ActionTile icon={<ArrowCounterClockwise size={20} />} label={t('session.reset')} onClick={() => setStatus('planned')} />
          )}
          <ActionTile icon={<Clock size={20} />} label={t('session.move')} onClick={() => setEditing(true)} />
          <ActionTile icon={<Trash size={20} />} label={t('common.delete')} onClick={remove} />
        </div>

        {done && session.logId && (
          <Group>
            <Row title={t('session.openLog')} chevron onClick={() => { close(); nav(`/history/${session.logId}`); }} />
          </Group>
        )}
      </Sheet>
      {editing && (
        <SessionFormSheet
          open
          session={session}
          onClose={() => setEditing(false)}
          onSaved={() => { setEditing(false); close(); }}
        />
      )}
    </>
  );
}

function ActionTile({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" className={s.tile} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

// ───────────────────────── Formular ─────────────────────────

export function SessionFormSheet({
  open, onClose, onSaved, session, initial,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  session?: ScheduledSession;
  initial?: { date: string; time?: string; workoutId?: string };
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const workouts = useWorkoutMap();
  const toast = useUI((st) => st.showToast);
  const [workoutId, setWorkoutId] = useState(session?.workoutId ?? initial?.workoutId ?? '');
  const [date, setDate] = useState(session?.date ?? initial?.date ?? '');
  const [allDay, setAllDay] = useState(session ? !session.time : !initial?.time);
  const [time, setTime] = useState(session?.time ?? initial?.time ?? '18:00');
  const [duration, setDuration] = useState<number>(session?.durationMin ?? 0);
  const [repeat, setRepeat] = useState<'once' | 'weekly'>('once');
  const [weekdays, setWeekdays] = useState<Weekday[]>([]);
  const [picking, setPicking] = useState(false);

  const w = workouts.get(workoutId);
  useEffect(() => {
    if (!session && w && !duration) setDuration(Math.round((w.durationMin[0] + w.durationMin[1]) / 2));
  }, [w, session, duration]);
  useEffect(() => {
    if (date && !weekdays.length) setWeekdays([isoWeekday(date)]);
  }, [date, weekdays.length]);

  const swimWarning = w?.category === 'swim' && date && !SWIM_WEEKDAYS.includes(isoWeekday(date));

  const save = async () => {
    if (!workoutId || !date) return;
    if (session) {
      const patch: SessionPatch = {};
      if (date !== session.date) patch.date = date;
      const newTime = allDay ? undefined : time;
      if (newTime !== session.time) patch.time = newTime ?? null;
      if (duration && duration !== session.durationMin) patch.durationMin = duration;
      if (workoutId !== session.workoutId) patch.workoutId = workoutId;
      if (Object.keys(patch).length) {
        const scope = await scopeFor(!!session.planEntryId);
        if (!scope) return;
        await updateSession(session, patch, scope);
        toast(t('session.saved'));
      }
    } else {
      await addSession({
        workoutId, date, time: allDay ? undefined : time, durationMin: duration || undefined,
        repeatWeekdays: repeat === 'weekly' ? weekdays : undefined,
      });
      toast(t('session.saved'));
    }
    onSaved?.();
    onClose();
  };

  return (
    <>
      <Sheet
        open={open && !picking}
        onClose={onClose}
        title={session ? t('calendar.editTitle') : t('calendar.add')}
        footer={
          <>
            <Button variant="secondary" block onClick={onClose}>{t('common.cancel')}</Button>
            <Button variant="primary" block disabled={!workoutId || !date} onClick={save}>{t('common.save')}</Button>
          </>
        }
      >
        <div className={u.formStack}>
          <Group>
            <Row
              title={t('calendar.workout')}
              value={w ? workoutName(w, lang) : t('calendar.chooseWorkout')}
              leading={w ? <CategoryIcon category={w.category} size={28} /> : undefined}
              chevron
              onClick={() => setPicking(true)}
            />
          </Group>
          <div>
            <label className="label" htmlFor="sf-date">{t('calendar.date')}</label>
            <input id="sf-date" className="field" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            {swimWarning && <p className={s.hint}>{t('session.swimDaysHint')}</p>}
          </div>
          <Group>
            <Row title={t('common.allDay')} trailing={<Switch checked={allDay} onChange={setAllDay} label={t('common.allDay')} />} />
          </Group>
          <div className={u.fieldRow}>
            {!allDay && (
              <div>
                <label className="label" htmlFor="sf-time">{t('calendar.time')}</label>
                <input id="sf-time" className="field" type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            )}
            <div>
              <label className="label" htmlFor="sf-dur">{t('calendar.duration')}</label>
              <input id="sf-dur" className="field num" type="number" inputMode="numeric" min={1} max={600}
                value={duration || ''} onChange={(e) => setDuration(Number(e.target.value))} />
            </div>
          </div>
          {!session && (
            <div>
              <span className="label">{t('calendar.repeat')}</span>
              <Segmented
                value={repeat}
                onChange={setRepeat}
                options={[{ value: 'once', label: t('calendar.once') }, { value: 'weekly', label: t('calendar.weekly') }]}
              />
              {repeat === 'weekly' && (
                <div style={{ marginTop: 12 }}>
                  <Chips>
                    {([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((wd) => (
                      <Chip key={wd} active={weekdays.includes(wd)}
                        onClick={() => setWeekdays((cur) => (cur.includes(wd) ? cur.filter((x) => x !== wd) : [...cur, wd].sort()))}>
                        {t(`weekdayShort.${wd}`)}
                      </Chip>
                    ))}
                  </Chips>
                </div>
              )}
            </div>
          )}
        </div>
      </Sheet>
      <WorkoutPickerSheet
        open={open && picking}
        onClose={() => setPicking(false)}
        onPick={(id) => { setWorkoutId(id); setDuration(0); setPicking(false); }}
      />
    </>
  );
}

// ───────────────────────── Workout-Auswahl ─────────────────────────

export function WorkoutPickerSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const { t } = useTranslation();
  const lang = useLang();
  const workouts = useWorkouts();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const list = useMemo(() => filterWorkouts(workouts ?? [], q, cat, lang), [workouts, q, cat, lang]);
  return (
    <Sheet open={open} onClose={onClose} title={t('calendar.chooseWorkout')}>
      <div className={u.formStack}>
        <SearchField value={q} onChange={setQ} placeholder={t('common.search')} />
        <Chips scroll>
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>{t('common.all')}</Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{t(`cat.${c}`)}</Chip>
          ))}
        </Chips>
        <Group>
          {list.map((w) => (
            <Row
              key={w.id}
              leading={<CategoryIcon category={w.category} size={32} />}
              title={workoutName(w, lang)}
              subtitle={`${t(`cat.${w.category}`)} · ${fmtDuration(w.durationMin)}`}
              onClick={() => onPick(w.id)}
            />
          ))}
          {!list.length && <Row title={<span className="muted">{t('train.noResults')}</span>} />}
        </Group>
      </div>
    </Sheet>
  );
}

export function filterWorkouts(list: Workout[], q: string, cat: Category | 'all', lang: 'de' | 'en'): Workout[] {
  const needle = q.trim().toLowerCase();
  return list
    .filter((w) => cat === 'all' || w.category === cat)
    .filter((w) => !needle || tr(w.name, lang).toLowerCase().includes(needle) || tr(w.name, lang === 'de' ? 'en' : 'de').toLowerCase().includes(needle))
    .sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || tr(a.name, lang).localeCompare(tr(b.name, lang)));
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className={s.search}>
      <MagnifyingGlass size={18} aria-hidden />
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
