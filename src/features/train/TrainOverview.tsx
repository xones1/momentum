/**
 * Tab "Training": Suche, heutige Workouts, diese Woche, alle Workouts nach Kategorie.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Play } from '@phosphor-icons/react';
import { useActive, useExercises, useLang, useSessions, useToday, useWorkoutMap, useWorkouts } from '../../lib/hooks';
import { useSettings } from '../../lib/settings';
import { addDaysISO, weekStartISO } from '../../lib/dates';
import { resolveFor } from '../../lib/actions';
import { fmtDate, fmtDuration, tr, workoutName } from '../../lib/format';
import { CATEGORIES } from '../../lib/types';
import { CategoryIcon, Empty, Group, Page, PageHeader, Row, SectionTitle, catColor } from '../../components/ui';
import { SearchField, filterWorkouts } from '../../components/SessionSheets';
import { SessionEntry } from '../../components/SessionEntry';
import { sortSessions } from '../calendar/TimeGrid';
import { ExerciseSheet } from './ExerciseDetails';
import s from './Train.module.css';

export function TrainOverview() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const today = useToday();
  const workouts = useWorkouts();
  const workoutMap = useWorkoutMap();
  const exercises = useExercises();
  const active = useActive();
  const [q, setQ] = useState('');
  const [exId, setExId] = useState<string | null>(null);

  const ws = weekStartISO(today, settings?.weekStartsOn ?? 1);
  const weekSessions = useSessions(ws, addDaysISO(ws, 6));

  const todays = useMemo(() => sortSessions((weekSessions ?? []).filter((x) => x.date === today)), [weekSessions, today]);
  const rest = useMemo(
    () => sortSessions((weekSessions ?? []).filter((x) => x.date > today)).sort((a, b) => a.date.localeCompare(b.date)),
    [weekSessions, today],
  );

  const needle = q.trim().toLowerCase();
  const foundWorkouts = needle ? filterWorkouts(workouts ?? [], q, 'all', lang) : [];
  const foundExercises = needle
    ? (exercises ?? []).filter((e) => tr(e.name, 'de').toLowerCase().includes(needle) || tr(e.name, 'en').toLowerCase().includes(needle))
    : [];

  if (!settings) return null;
  const activeW = active ? workoutMap.get(active.workoutId) : undefined;

  return (
    <Page>
      <PageHeader title={t('tabs.train')} />
      <SearchField value={q} onChange={setQ} placeholder={t('train.search')} />

      {needle ? (
        <>
          {foundWorkouts.length > 0 && (
            <>
              <SectionTitle>{t('tabs.workouts')}</SectionTitle>
              <Group>
                {foundWorkouts.map((w) => (
                  <Row key={w.id} leading={<CategoryIcon category={w.category} />} title={workoutName(w, lang)}
                    subtitle={`${t(`cat.${w.category}`)} · ${fmtDuration(w.durationMin)}`} chevron onClick={() => nav(`/train/w/${w.id}`)} />
                ))}
              </Group>
            </>
          )}
          {foundExercises.length > 0 && (
            <>
              <SectionTitle>{t('train.exercises')}</SectionTitle>
              <Group>
                {foundExercises.map((e) => (
                  <Row key={e.id} leading={<CategoryIcon category={e.category} />} title={tr(e.name, lang)}
                    subtitle={t(`cat.${e.category}`)} chevron onClick={() => setExId(e.id)} />
                ))}
              </Group>
            </>
          )}
          {!foundWorkouts.length && !foundExercises.length && <Empty>{t('train.noResults')}</Empty>}
        </>
      ) : (
        <>
          {active && activeW && (
            <button type="button" className={s.activeBanner} onClick={() => nav('/train/active')}>
              <span>
                <span className="caption">{t('home.resume')}</span>
                <strong>{workoutName(activeW, lang)}</strong>
              </span>
              <span className={s.activeAction}>{t('home.resumeAction')}</span>
            </button>
          )}

          <SectionTitle>{t('train.today')}</SectionTitle>
          {todays.length === 0 ? (
            <p className="muted">{t('home.nothingToday')}</p>
          ) : (
            <div className={s.todayGrid}>
              {todays.map((x) => {
                const w = workoutMap.get(x.workoutId);
                if (!w) return null;
                const r = resolveFor(w, settings, x.date);
                const done = x.status === 'done' || x.status === 'minimal';
                return (
                  <button key={x.id} type="button" className={s.todayCard} style={{ ['--cat' as string]: catColor(w.category) }}
                    onClick={() => nav(`/train/w/${w.id}?session=${x.id}`)}>
                    <CategoryIcon category={w.category} size={40} filled={done} />
                    <span className={s.todayName}>{workoutName(w, lang)}</span>
                    <span className="caption num">
                      {x.time ?? t('common.allDay')} · {fmtDuration(r.durationMin)}
                    </span>
                    <span className={s.todayStatus}>
                      {done ? t(`status.${x.status}`) : <><Play size={14} weight="fill" /> {t('common.start')}</>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {rest.length > 0 && (
            <>
              <SectionTitle>{t('train.thisWeek')}</SectionTitle>
              <div className={s.weekList}>
                {rest.map((x) => {
                  const w = workoutMap.get(x.workoutId);
                  if (!w) return null;
                  return (
                    <SessionEntry key={x.id} session={x} category={w.category} name={workoutName(w, lang)}
                      meta={`${fmtDate(x.date, 'EEEE', lang)}${x.time ? ` · ${x.time}` : ''}`}
                      className={s.weekEntry} onClick={() => nav(`/train/w/${w.id}?session=${x.id}`)} />
                  );
                })}
              </div>
            </>
          )}

          <SectionTitle>{t('train.all')}</SectionTitle>
          {CATEGORIES.map((c) => {
            const list = (workouts ?? []).filter((w) => w.category === c);
            if (!list.length) return null;
            return (
              <div key={c} className={s.catGroup}>
                <div className={s.catTitle}>{t(`cat.${c}`)}</div>
                <Group>
                  {list.map((w) => (
                    <Row key={w.id} leading={<CategoryIcon category={w.category} />} title={workoutName(w, lang)}
                      subtitle={fmtDuration(resolveFor(w, settings, today).durationMin)} chevron onClick={() => nav(`/train/w/${w.id}`)} />
                  ))}
                </Group>
              </div>
            );
          })}
        </>
      )}
      <ExerciseSheet exerciseId={exId} onClose={() => setExId(null)} />
    </Page>
  );
}
