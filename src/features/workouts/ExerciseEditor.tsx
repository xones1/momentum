/**
 * Übungs-Editor: eigene Übungen anlegen bzw. vorinstallierte anpassen.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowCounterClockwise, Trash } from '@phosphor-icons/react';
import { db } from '../../lib/db';
import { useLang } from '../../lib/hooks';
import { deleteExercise, newId, restoreDefaultExercise, saveExercise } from '../../lib/actions';
import { useUI } from '../../lib/ui';
import { nowISO } from '../../lib/dates';
import { tr } from '../../lib/format';
import { SEED_EXERCISES } from '../../data/exercises';
import { CATEGORIES, type Equipment, type Exercise, type Measure } from '../../lib/types';
import { Button, Chip, Chips, Group, Page, PageHeader, Row, uiStyles as u } from '../../components/ui';
import s from './Workouts.module.css';

const MEASURES: Measure[] = ['reps', 'repsPerSide', 'time', 'timePerSide', 'distance'];
const EQUIPMENT: Equipment[] = ['band', 'wall', 'chair', 'step', 'backpack', 'fins', 'pullbuoy'];

export function ExerciseEditor() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const { id } = useParams();
  const toast = useUI((st) => st.showToast);
  const [draft, setDraft] = useState<Exercise | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      if (id === 'new') {
        const now = nowISO();
        setDraft({ id: newId('ex'), name: { de: '', en: '' }, category: 'strength', measure: 'reps', cue: { de: '', en: '' }, equipment: [], isCustom: true, createdAt: now, updatedAt: now });
      } else {
        const e = await db.exercises.get(id!);
        if (e) setDraft(structuredClone(e));
      }
    })();
  }, [id]);

  if (!draft) return null;
  const isNew = id === 'new';
  const update = (p: Partial<Exercise>) => setDraft({ ...draft, ...p });
  const equipment = draft.equipment ?? [];

  const save = async () => {
    if (!draft.name.de.trim() && !draft.name.en.trim()) {
      setError(t('workouts.nameRequired'));
      return;
    }
    const name = { de: draft.name.de.trim() || draft.name.en.trim(), en: draft.name.en.trim() || draft.name.de.trim() };
    const cue = { de: draft.cue.de || draft.cue.en, en: draft.cue.en || draft.cue.de };
    await saveExercise({ ...draft, name, cue });
    toast(t('session.saved'));
    nav('/workouts?tab=exercises', { replace: true });
  };

  return (
    <Page>
      <PageHeader
        back={{ label: t('tabs.workouts'), to: '/workouts?tab=exercises' }}
        title={isNew ? t('workouts.newExercise') : tr(draft.name, lang)}
        actions={<Button variant="primary" size="small" onClick={save}>{t('common.save')}</Button>}
      />
      <div className={u.formStack}>
        <div className={u.fieldRow}>
          <div>
            <label className="label" htmlFor="ee-de">{t('workouts.nameDe')}</label>
            <input id="ee-de" className="field" value={draft.name.de} onChange={(e) => { setError(''); update({ name: { ...draft.name, de: e.target.value } }); }} />
          </div>
          <div>
            <label className="label" htmlFor="ee-en">{t('workouts.nameEn')}</label>
            <input id="ee-en" className="field" value={draft.name.en} onChange={(e) => { setError(''); update({ name: { ...draft.name, en: e.target.value } }); }} />
          </div>
        </div>
        {error && <p className={s.error}>{error}</p>}
        <div>
          <span className="label">{t('workouts.category')}</span>
          <Chips>{CATEGORIES.map((c) => <Chip key={c} active={draft.category === c} onClick={() => update({ category: c })}>{t(`cat.${c}`)}</Chip>)}</Chips>
        </div>
        <div>
          <span className="label">{t('workouts.measure')}</span>
          <Chips>{MEASURES.map((m) => <Chip key={m} active={draft.measure === m} onClick={() => update({ measure: m })}>{t(`workouts.measures.${m}`)}</Chip>)}</Chips>
        </div>
        <div>
          <label className="label" htmlFor="ee-cue-de">{t('workouts.cue')} (DE)</label>
          <textarea id="ee-cue-de" className="field" rows={3} value={draft.cue.de} onChange={(e) => update({ cue: { ...draft.cue, de: e.target.value } })} />
        </div>
        <div>
          <label className="label" htmlFor="ee-cue-en">{t('workouts.cue')} (EN)</label>
          <textarea id="ee-cue-en" className="field" rows={3} value={draft.cue.en} onChange={(e) => update({ cue: { ...draft.cue, en: e.target.value } })} />
        </div>
        <div>
          <label className="label" htmlFor="ee-prog">{t('workouts.progression')}</label>
          <textarea id="ee-prog" className="field" rows={2} value={tr(draft.progression, lang)}
            onChange={(e) => update({ progression: e.target.value ? { ...(draft.progression ?? { de: '', en: '' }), [lang]: e.target.value } : undefined })} />
        </div>
        <div>
          <span className="label">{t('workouts.equipment')}</span>
          <Chips>
            {EQUIPMENT.map((eq) => (
              <Chip key={eq} active={equipment.includes(eq)}
                onClick={() => update({ equipment: equipment.includes(eq) ? equipment.filter((x) => x !== eq) : [...equipment, eq] })}>
                {t(`workouts.equip.${eq}`)}
              </Chip>
            ))}
          </Chips>
        </div>
      </div>

      {!isNew && (
        <Group className={s.actions}>
          {!draft.isCustom && SEED_EXERCISES.some((e) => e.id === draft.id) && (
            <Row leading={<ArrowCounterClockwise size={22} />} title={t('workouts.restore')} onClick={async () => {
              await restoreDefaultExercise(draft.id);
              const fresh = SEED_EXERCISES.find((e) => e.id === draft.id);
              if (fresh) setDraft(structuredClone(fresh));
              toast(t('workouts.restored'));
            }} />
          )}
          <Row leading={<Trash size={22} />} title={t('common.delete')} onClick={async () => {
            const undo = await deleteExercise(draft);
            nav('/workouts?tab=exercises', { replace: true });
            toast(t('workouts.deleted'), { label: t('common.undo'), run: undo });
          }} />
        </Group>
      )}
    </Page>
  );
}
