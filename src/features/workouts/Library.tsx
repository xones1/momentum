/**
 * Tab "Workouts": Baukasten mit Workouts und Übungen, Filter nach Kategorie, Suche.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from '@phosphor-icons/react';
import { useExercises, useLang, useWorkouts } from '../../lib/hooks';
import { fmtDuration, tr, workoutName } from '../../lib/format';
import { CATEGORIES, type Category } from '../../lib/types';
import { CategoryIcon, Chip, Chips, Empty, Group, IconButton, Page, PageHeader, Row, Segmented } from '../../components/ui';
import { SearchField, filterWorkouts } from '../../components/SessionSheets';
import s from './Workouts.module.css';

export function Library() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as 'workouts' | 'exercises') ?? 'workouts';
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [q, setQ] = useState('');
  const workouts = useWorkouts();
  const exercises = useExercises();

  const wList = useMemo(() => filterWorkouts(workouts ?? [], q, cat, lang), [workouts, q, cat, lang]);
  const eList = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (exercises ?? [])
      .filter((e) => cat === 'all' || e.category === cat)
      .filter((e) => !needle || tr(e.name, 'de').toLowerCase().includes(needle) || tr(e.name, 'en').toLowerCase().includes(needle))
      .sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || tr(a.name, lang).localeCompare(tr(b.name, lang)));
  }, [exercises, q, cat, lang]);

  return (
    <Page>
      <PageHeader
        title={t('tabs.workouts')}
        actions={
          <IconButton label={tab === 'workouts' ? t('workouts.newWorkout') : t('workouts.newExercise')}
            onClick={() => nav(tab === 'workouts' ? '/workouts/w/new' : '/workouts/e/new')}>
            <Plus size={24} />
          </IconButton>
        }
      />
      <div className={s.filters}>
        <Segmented
          value={tab}
          onChange={(v) => setParams({ tab: v }, { replace: true })}
          options={[{ value: 'workouts', label: t('workouts.workouts') }, { value: 'exercises', label: t('workouts.exercises') }]}
        />
        <SearchField value={q} onChange={setQ} placeholder={t('common.search')} />
        <Chips scroll>
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>{t('workouts.all')}</Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{t(`cat.${c}`)}</Chip>
          ))}
        </Chips>
      </div>

      {tab === 'workouts' ? (
        wList.length ? (
          <Group>
            {wList.map((w) => (
              <Row key={w.id} leading={<CategoryIcon category={w.category} />} title={workoutName(w, lang)}
                subtitle={`${t(`cat.${w.category}`)} · ${fmtDuration(w.durationMin)}${w.isCustom ? ` · ${t('workouts.custom')}` : ''}`}
                chevron onClick={() => nav(`/workouts/w/${w.id}`)} />
            ))}
          </Group>
        ) : <Empty>{t('workouts.emptyList')}</Empty>
      ) : eList.length ? (
        <Group>
          {eList.map((e) => (
            <Row key={e.id} leading={<CategoryIcon category={e.category} />} title={tr(e.name, lang)}
              subtitle={`${t(`cat.${e.category}`)} · ${t(`workouts.measures.${e.measure}`)}${e.isCustom ? ` · ${t('workouts.custom')}` : ''}`}
              chevron onClick={() => nav(`/workouts/e/${e.id}`)} />
          ))}
        </Group>
      ) : <Empty>{t('workouts.emptyList')}</Empty>}
    </Page>
  );
}
