/**
 * Verlauf → Ernährung: Tage als Liste, jeder Tag antippbar und bearbeitbar.
 * Zeigt die letzten Wochen lückenlos, damit man vergessene Tage nachtragen kann.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { BowlFood, Check, Coffee, Lightning } from '@phosphor-icons/react';
import { useAllSessions, useLang, useToday, useWorkoutMap } from '../../lib/hooks';
import { hasNutritionContent, isTrainingDay, useNutritionDays } from '../../lib/nutrition';
import { addDaysISO } from '../../lib/dates';
import { fmtDate } from '../../lib/format';
import type { NutritionDay } from '../../lib/types';
import { Button, Group, Row } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { NutritionCard } from './NutritionCard';
import s from './Nutrition.module.css';

const PAGE_DAYS = 28;

export function NutritionList() {
  const { t } = useTranslation();
  const lang = useLang();
  const today = useToday();
  const days = useNutritionDays();
  const sessions = useAllSessions();
  const workouts = useWorkoutMap();
  const [count, setCount] = useState(PAGE_DAYS);
  const [edit, setEdit] = useState<string | null>(null);

  const byDate = useMemo(() => new Map((days ?? []).map((d) => [d.date, d])), [days]);
  const dates = useMemo(() => Array.from({ length: count }, (_, i) => addDaysISO(today, -i)), [count, today]);

  if (!days || !sessions) return null;

  return (
    <>
      <Group>
        {dates.map((d) => {
          const n = byDate.get(d);
          const training = isTrainingDay(sessions, workouts, d);
          return (
            <Row
              key={d}
              title={d === today ? `${t('common.today')} · ${fmtDate(d, lang === 'de' ? 'd. MMM' : 'd MMM', lang)}` : fmtDate(d, lang === 'de' ? 'EEE, d. MMM' : 'EEE, d MMM', lang)}
              subtitle={summary(n, training, t)}
              trailing={<DayIcons n={n} />}
              chevron
              onClick={() => setEdit(d)}
            />
          );
        })}
      </Group>
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--s3)' }}>
        <Button variant="quiet" onClick={() => setCount((c) => c + PAGE_DAYS)}>{t('nutrition.older')}</Button>
      </div>

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit ? fmtDate(edit, lang === 'de' ? 'EEEE, d. MMMM' : 'EEEE, d MMMM', lang) : undefined}
      >
        {edit && <NutritionCard date={edit} trainingDay={isTrainingDay(sessions, workouts, edit)} plain />}
      </Sheet>
    </>
  );
}

function summary(n: NutritionDay | undefined, training: boolean, t: TFunction): string {
  const parts: string[] = [];
  if (training) parts.push(t('nutrition.trainingDay'));
  if (!hasNutritionContent(n)) {
    parts.push(t('nutrition.noEntry'));
    return parts.join(' · ');
  }
  if (n!.proteinMeals > 0) parts.push(t('nutrition.proteinShort', { count: n!.proteinMeals }));
  if (n!.overall) parts.push(`${t('nutrition.overall')}: ${t(`nutrition.${n!.overall}`)}`);
  return parts.join(' · ');
}

/** Kleine Symbole für Frühstück, vorher, danach. */
function DayIcons({ n }: { n?: NutritionDay }) {
  const { t } = useTranslation();
  if (!hasNutritionContent(n)) return null;
  const items = [
    n!.breakfastOrShake && { k: 'b', icon: <Coffee size={16} weight="fill" />, label: t('nutrition.breakfast') },
    n!.preWorkout && { k: 'p', icon: <Lightning size={16} weight="fill" />, label: t('nutrition.pre') },
    n!.postWorkout && { k: 'a', icon: <BowlFood size={16} weight="fill" />, label: t('nutrition.post') },
  ].filter(Boolean) as { k: string; icon: React.ReactElement; label: string }[];
  if (!items.length) return <span className={s.dayIcons}><Check size={16} weight="bold" /></span>;
  return (
    <span className={s.dayIcons}>
      {items.map((i) => <span key={i.k} title={i.label} aria-label={i.label}>{i.icon}</span>)}
    </span>
  );
}
