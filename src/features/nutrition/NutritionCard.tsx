/**
 * Ernährung eines Tages mit Ein-Tipp-Elementen (Abschnitt 12).
 * Kein Gewicht, keine Kalorien, keine Makros – nur Konsistenz.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CaretDown, Check } from '@phosphor-icons/react';
import { NUTRITION_TIPS } from '../../data/plan';
import { useLang } from '../../lib/hooks';
import { saveNutrition, useNutritionDay } from '../../lib/nutrition';
import type { NutritionDay } from '../../lib/types';
import { Stepper } from '../../components/ui';
import s from './Nutrition.module.css';

export function NutritionCard({
  date, trainingDay, title, plain,
}: {
  date: string;
  /** Snack vorher / Essen danach nur an Trainingstagen zeigen. */
  trainingDay: boolean;
  title?: string;
  /** Ohne eigene Kartenfläche (z. B. im Sheet). */
  plain?: boolean;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const day = useNutritionDay(date);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [note, setNote] = useState('');

  // Notizfeld mit gespeicherter Notiz abgleichen, wenn der Tag wechselt/geladen wird
  useEffect(() => setNote(day?.note ?? ''), [day?.note, date]);

  if (day === undefined) return null;
  const n: Partial<NutritionDay> = day ?? {};
  const save = (patch: Parameters<typeof saveNutrition>[1]) => saveNutrition(date, patch);

  const toggles: { key: 'breakfastOrShake' | 'preWorkout' | 'postWorkout'; label: string; show: boolean }[] = [
    { key: 'breakfastOrShake', label: t('nutrition.breakfast'), show: true },
    { key: 'preWorkout', label: t('nutrition.pre'), show: trainingDay },
    { key: 'postWorkout', label: t('nutrition.post'), show: trainingDay },
  ];

  return (
    <section className={plain ? s.plain : s.card} aria-label={title ?? t('nutrition.today')}>
      {title !== '' && (
        <div className={s.head}>
          <h2 className={s.title}>{title ?? t('nutrition.today')}</h2>
          <button type="button" className={s.tipsBtn} onClick={() => setTipsOpen((o) => !o)} aria-expanded={tipsOpen}>
            {t('nutrition.tips')}
            <CaretDown size={14} weight="bold" className={tipsOpen ? s.caretOpen : undefined} />
          </button>
        </div>
      )}
      {tipsOpen && (
        <ul className={s.tips}>
          {NUTRITION_TIPS.map((tip, i) => <li key={i}>{tip[lang]}</li>)}
        </ul>
      )}

      <div className={s.toggles}>
        {toggles.filter((x) => x.show).map(({ key, label }) => {
          const on = !!n[key];
          return (
            <button
              key={key}
              type="button"
              role="switch"
              aria-checked={on}
              className={`${s.toggle} ${on ? s.toggleOn : ''}`}
              onClick={() => save({ [key]: !on })}
            >
              <span className={s.check} aria-hidden>{on && <Check size={14} weight="bold" />}</span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className={s.line}>
        <span>{t('nutrition.protein')}</span>
        <Stepper
          value={n.proteinMeals ?? 0}
          min={0}
          max={4}
          label={t('nutrition.protein')}
          onChange={(v) => save({ proteinMeals: v as NutritionDay['proteinMeals'] })}
        />
      </div>

      <div className={s.line}>
        <span>{t('nutrition.overall')}</span>
        <div className={s.overall} role="radiogroup" aria-label={t('nutrition.overall')}>
          {(['low', 'ok', 'good'] as const).map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={n.overall === o}
              className={`${s.overallBtn} ${n.overall === o ? s.overallOn : ''}`}
              onClick={() => save({ overall: n.overall === o ? undefined : o })}
            >
              {t(`nutrition.${o}`)}
            </button>
          ))}
        </div>
      </div>

      <input
        className={`field ${s.note}`}
        value={note}
        placeholder={`${t('nutrition.note')} (${t('nutrition.notePlaceholder').toLowerCase()})`}
        aria-label={t('nutrition.note')}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => { if ((day?.note ?? '') !== note) save({ note: note.trim() || undefined }); }}
      />
    </section>
  );
}
