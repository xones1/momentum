/**
 * Einstellungen → Animationsvorschau (Abschnitt 13): alle Übungsfiguren als Raster,
 * antippbar groß, mit wählbarer Geschwindigkeit. Zum Prüfen und Melden falscher Posen.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useExercises, useLang } from '../../lib/hooks';
import { tr } from '../../lib/format';
import type { Category, Exercise } from '../../lib/types';
import { POSES } from '../../data/poses';
import { ExerciseFigure } from '../../components/ExerciseFigure';
import { Page, PageHeader, SectionTitle, Segmented } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import s from './Gallery.module.css';

const ORDER: Category[] = ['strength', 'posture', 'mobility', 'evening'];
const SPEEDS = [0.5, 1, 1.5, 2] as const;

export function AnimationGallery() {
  const { t } = useTranslation();
  const lang = useLang();
  const exercises = useExercises();
  const [speed, setSpeed] = useState<number>(1);
  const [open, setOpen] = useState<Exercise | null>(null);

  const withAnim = (exercises ?? []).filter((e) => !e.deleted && POSES[e.id]);
  const name = (e: Exercise) => tr(e.name, lang);

  return (
    <Page wide>
      <PageHeader back={{ label: t('settings.title'), to: '/settings' }} title={t('figure.gallery')} />
      <p className="muted" style={{ marginTop: 0 }}>{t('figure.galleryHint')}</p>
      <div className={s.speed}>
        <Segmented<string>
          value={String(speed)}
          label={t('figure.speed')}
          options={SPEEDS.map((v) => ({ value: String(v), label: `${String(v).replace('.', lang === 'de' ? ',' : '.')}×` }))}
          onChange={(v) => setSpeed(Number(v))}
        />
      </div>

      {ORDER.map((cat) => {
        const list = withAnim.filter((e) => e.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat}>
            <SectionTitle>{t(`cat.${cat}`)} · {list.length}</SectionTitle>
            <div className={s.grid}>
              {list.map((e) => (
                <button key={e.id} type="button" className={s.card} onClick={() => setOpen(e)} aria-label={t('figure.open', { name: name(e) })}>
                  <ExerciseFigure anim={POSES[e.id]} category={e.category} speed={speed} label={name(e)} fullFrame />
                  <span className={s.name}>{name(e)}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? name(open) : ''} size="large">
        {open && (
          <div className={s.detail}>
            <ExerciseFigure anim={POSES[open.id]} category={open.category} speed={speed} label={name(open)} />
            <div className={s.speed}>
              <Segmented<string>
                value={String(speed)}
                label={t('figure.speed')}
                options={SPEEDS.map((v) => ({ value: String(v), label: `${String(v).replace('.', lang === 'de' ? ',' : '.')}×` }))}
                onChange={(v) => setSpeed(Number(v))}
              />
            </div>
            <p className={s.cue}>{tr(open.cue, lang)}</p>
            <p className="caption">{t('figure.reportHint', { id: open.id })}</p>
          </div>
        )}
      </Sheet>
    </Page>
  );
}
