/**
 * Workout-Infoseite vor dem Start: Beschreibung, Normal/Minimal, Blöcke & Übungen,
 * Kraul-Stufe, geführter Modus, "Training starten".
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CaretDown, Minus, Play, Plus } from '@phosphor-icons/react';
import { db } from '../../lib/db';
import { useSettings } from '../../lib/settings';
import { useActive, useExerciseMap, useLang, useToday } from '../../lib/hooks';
import { resolveFor, setSwimLevel, startTraining } from '../../lib/actions';
import { fmtDuration, fmtLongDay, fmtSetsTarget, itemName, tr, workoutName } from '../../lib/format';
import { MAX_SWIM_LEVEL } from '../../lib/program';
import type { Equipment, WorkoutBlock } from '../../lib/types';
import { Button, CategoryIcon, IconButton, Page, PageHeader, Segmented, Switch, catColor } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { ExerciseDetails } from './ExerciseDetails';
import s from './Train.module.css';

export function WorkoutInfo() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const { workoutId } = useParams();
  const [params] = useSearchParams();
  const sessionId = params.get('session') ?? undefined;
  const settings = useSettings();
  const today = useToday();
  const exercises = useExerciseMap();
  const active = useActive();
  const workout = useLiveQuery(() => (workoutId ? db.workouts.get(workoutId) : undefined), [workoutId]);
  const session = useLiveQuery(() => (sessionId ? db.sessions.get(sessionId) : undefined), [sessionId]);
  const [variant, setVariant] = useState<'normal' | 'minimal'>(params.get('v') === 'minimal' ? 'minimal' : 'normal');
  const [guided, setGuided] = useState<boolean | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  if (!workout || !settings) return null;
  const date = session?.date ?? today;
  const resolved = resolveFor(workout, settings, date);
  const blocks = variant === 'minimal' ? resolved.minimalBlocks : resolved.blocks;
  const guidedOn = guided ?? !!workout.guidedRecommended;
  const equipment = [...new Set(blocks.flatMap((b) => b.items.flatMap((i) => (i.exerciseId ? exercises.get(i.exerciseId)?.equipment ?? [] : []))))]
    .filter((e): e is Equipment => e !== 'none');
  const isEndurance = workout.category === 'run' || workout.category === 'swim';

  const begin = async (force = false) => {
    if (active && !force) {
      setConflict(true);
      return;
    }
    await startTraining(workout.id, variant, sessionId, guidedOn);
    nav('/train/active', { replace: true });
  };

  return (
    <Page>
      <PageHeader
        back={{ label: t('common.back') }}
        title={workoutName(workout, lang)}
        subtitle={session ? `${fmtLongDay(session.date, lang)}${session.time ? ` · ${session.time}` : ''}` : undefined}
      />

      <div className={s.infoMeta}>
        <CategoryIcon category={workout.category} size={36} />
        <span>{t(`cat.${workout.category}`)}</span>
        <span className={s.metaDot}>·</span>
        <span className="num">{fmtDuration(variant === 'minimal' && resolved.minimalDurationMin ? resolved.minimalDurationMin : resolved.durationMin)}</span>
      </div>

      {workout.description && <p className={s.infoDesc}>{tr(workout.description, lang)}</p>}

      <Segmented
        value={variant}
        onChange={setVariant}
        options={[{ value: 'normal', label: t('train.normal') }, { value: 'minimal', label: t('train.minimal') }]}
      />

      {workout.autoRule === 'swimLevel' && (
        <div className={s.levelRow}>
          <div>
            <div className={s.levelTitle}>{t('train.swimLevel', { level: settings.swimLevel })}</div>
            <div className="caption">{t('train.swimLevelHint')}</div>
          </div>
          <div className={s.levelBtns}>
            <IconButton label="−" disabled={settings.swimLevel <= 1} onClick={() => setSwimLevel(settings.swimLevel - 1)}><Minus size={18} /></IconButton>
            <IconButton label="+" disabled={settings.swimLevel >= MAX_SWIM_LEVEL} onClick={() => setSwimLevel(settings.swimLevel + 1)}><Plus size={18} /></IconButton>
          </div>
        </div>
      )}

      {equipment.length > 0 && (
        <p className={s.equipLine}><strong>{t('train.equipment')}:</strong> {equipment.map((e) => t(`workouts.equip.${e}`)).join(' · ')}</p>
      )}

      <div className={s.blocks}>
        {blocks.map((b) => (
          <BlockView key={b.id} block={b} open={open} setOpen={setOpen} exercises={exercises} lang={lang} catColorVar={catColor(workout.category)} />
        ))}
      </div>

      {workout.tips && workout.tips.length > 0 && (
        <div className={s.tipsBox}>
          <div className={s.exLabel}>{t('train.tips')}</div>
          <ul className={s.exList}>{workout.tips.map((tip, i) => <li key={i}>{tr(tip, lang)}</li>)}</ul>
        </div>
      )}

      {!isEndurance && (
        <div className={s.guidedRow}>
          <div>
            <div>{t('train.guided')}</div>
            <div className="caption">{t('train.guidedHint')}</div>
          </div>
          <Switch checked={guidedOn} onChange={setGuided} label={t('train.guided')} />
        </div>
      )}

      <div className={s.startBar}>
        <Button variant="primary" size="large" block icon={<Play size={18} weight="fill" />} onClick={() => begin()}>
          {t('train.startTraining')}
        </Button>
      </div>

      <Sheet open={conflict} onClose={() => setConflict(false)} title={t('train.alreadyActive')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Button variant="primary" block onClick={() => nav('/train/active')}>{t('home.resumeAction')}</Button>
          <Button variant="secondary" block onClick={() => begin(true)}>{t('train.discard')} · {t('train.startTraining')}</Button>
        </div>
      </Sheet>
    </Page>
  );
}

function BlockView({
  block, open, setOpen, exercises, lang, catColorVar,
}: {
  block: WorkoutBlock; open: string | null; setOpen: (id: string | null) => void;
  exercises: Map<string, import('../../lib/types').Exercise>; lang: 'de' | 'en'; catColorVar: string;
}) {
  const { t } = useTranslation();
  const typeLabel = block.type === 'superset' ? t('train.superset') : block.type === 'circuit' ? t('train.circuit') : null;
  const rounds = block.type !== 'single' ? Math.max(...block.items.map((i) => i.sets)) : 0;
  return (
    <section className={s.block}>
      <div className={s.blockHead}>
        <span className={s.blockTitle}>{tr(block.title, lang)}</span>
        {typeLabel && <span className={s.blockType}>{typeLabel} · {t('train.rounds', { count: rounds })}</span>}
      </div>
      <div className={`${s.blockItems} ${block.type !== 'single' ? s.linked : ''}`} style={{ ['--cat' as string]: catColorVar }}>
        {block.items.map((i) => {
          const ex = i.exerciseId ? exercises.get(i.exerciseId) : undefined;
          const isOpen = open === i.id;
          return (
            <div key={i.id} className={s.item}>
              <button type="button" className={s.itemHead} onClick={() => setOpen(isOpen ? null : i.id)} aria-expanded={isOpen} disabled={!ex}>
                <span className={s.itemMain}>
                  <span className={s.itemName}>
                    {itemName(i, exercises, lang)}
                    {i.optional && <span className={s.optional}> · {t('train.optionalItem')}</span>}
                  </span>
                  <span className="caption num">
                    {block.type === 'single' ? fmtSetsTarget(i) : fmtSetsTarget({ ...i, sets: 1 })}
                    {i.restSeconds ? ` · ${t('train.rest', { count: i.restSeconds })}` : ''}
                    {i.note ? ` · ${tr(i.note, lang)}` : ''}
                  </span>
                </span>
                {ex && <CaretDown size={16} className={`${s.chev} ${isOpen ? s.chevOpen : ''}`} />}
              </button>
              {isOpen && ex && <ExerciseDetails exercise={ex} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
