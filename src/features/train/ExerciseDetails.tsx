/**
 * Übungsdetails: Ausführung, Tipps, Progression, Equipment.
 * (Die animierte Figur folgt in Phase 2 an dieser Stelle.)
 */
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db';
import { useLang } from '../../lib/hooks';
import { tr } from '../../lib/format';
import type { Exercise } from '../../lib/types';
import { CategoryIcon } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import s from './Train.module.css';

export function ExerciseDetails({ exercise }: { exercise: Exercise }) {
  const { t } = useTranslation();
  const lang = useLang();
  const equipment = (exercise.equipment ?? []).filter((e) => e !== 'none');
  return (
    <div className={s.exDetails}>
      <p className={s.exCue}>{tr(exercise.cue, lang)}</p>
      {exercise.tips && exercise.tips.length > 0 && (
        <>
          <div className={s.exLabel}>{t('train.tips')}</div>
          <ul className={s.exList}>
            {exercise.tips.map((tip, i) => <li key={i}>{tr(tip, lang)}</li>)}
          </ul>
        </>
      )}
      {exercise.progression && (
        <>
          <div className={s.exLabel}>{t('train.progression')}</div>
          <p className={s.exText}>{tr(exercise.progression, lang)}</p>
        </>
      )}
      {equipment.length > 0 && (
        <>
          <div className={s.exLabel}>{t('train.equipment')}</div>
          <p className={s.exText}>{equipment.map((e) => t(`workouts.equip.${e}`)).join(' · ')}</p>
        </>
      )}
    </div>
  );
}

export function ExerciseSheet({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const lang = useLang();
  const ex = useLiveQuery(() => (exerciseId ? db.exercises.get(exerciseId) : undefined), [exerciseId]);
  return (
    <Sheet
      open={!!exerciseId && !!ex}
      onClose={onClose}
      title={ex ? <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><CategoryIcon category={ex.category} size={28} />{tr(ex.name, lang)}</span> : ''}
    >
      {ex && <ExerciseDetails exercise={ex} />}
    </Sheet>
  );
}
