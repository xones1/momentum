/**
 * Bewertungsbogen (Abschnitt 11.2): alles per Tippen, < 20 Sekunden.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, CrawlFeel, Rating, Scale5 } from '../../lib/types';
import { Button, Chip, Chips } from '../../components/ui';
import s from './History.module.css';

export const PAIN_REGIONS = [
  'shoulderL', 'shoulderR', 'neck', 'upperBack', 'lowerBack', 'hipL', 'hipR', 'kneeL', 'kneeR',
  'shinL', 'shinR', 'calfL', 'calfR', 'footL', 'footR', 'other',
] as const;

function ScaleRow({
  label, value, words, onChange,
}: { label: string; value?: Scale5; words: string[]; onChange: (v: Scale5 | undefined) => void }) {
  return (
    <div className={s.q}>
      <div className={s.qLabel}>{label}</div>
      <div className={s.scale}>
        {words.map((w, i) => {
          const v = (i + 1) as Scale5;
          return (
            <button key={v} type="button" className={`${s.scaleBtn} ${value === v ? s.scaleActive : ''}`} aria-pressed={value === v}
              onClick={() => onChange(value === v ? undefined : v)}>
              <span className={`${s.scaleNum} num`}>{v}</span>
              <span className={s.scaleWord}>{w}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RatingForm({
  category, initial, onSave, onSkip, saveLabel,
}: { category: Category; initial?: Rating; onSave: (r: Rating) => void; onSkip?: () => void; saveLabel?: string }) {
  const { t } = useTranslation();
  const [r, setR] = useState<Rating>(initial ?? {});
  const set = (patch: Partial<Rating>) => setR((cur) => ({ ...cur, ...patch }));
  const setSport = (patch: NonNullable<Rating['sportSpecific']>) => setR((cur) => ({ ...cur, sportSpecific: { ...cur.sportSpecific, ...patch } }));
  const words = (k: string) => t(k, { returnObjects: true }) as unknown as string[];
  const regions = r.pain?.regions ?? [];

  return (
    <div className={s.form}>
      <div className={s.q}>
        <div className={s.qLabel}>{t('rating.rpe')}</div>
        <div className={s.rpe}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
            <button key={v} type="button" className={`${s.rpeBtn} num ${r.rpe === v ? s.scaleActive : ''}`} aria-pressed={r.rpe === v}
              onClick={() => set({ rpe: r.rpe === v ? undefined : v })}>
              {v}
            </button>
          ))}
        </div>
        <div className="caption">{t('rating.rpeLegend')}</div>
      </div>

      <ScaleRow label={t('rating.energy')} value={r.energy} words={words('rating.energyScale')} onChange={(v) => set({ energy: v })} />
      <ScaleRow label={t('rating.mood')} value={r.mood} words={words('rating.moodScale')} onChange={(v) => set({ mood: v })} />
      <ScaleRow label={t('rating.motivation')} value={r.motivation} words={words('rating.motivationScale')} onChange={(v) => set({ motivation: v })} />
      <ScaleRow label={t('rating.sleep')} value={r.sleep} words={words('rating.sleepScale')} onChange={(v) => set({ sleep: v })} />

      <div className={s.q}>
        <div className={s.qLabel}>{t('rating.fueled')}</div>
        <Chips>
          {(['yes', 'some', 'no'] as const).map((f) => (
            <Chip key={f} active={r.fueled === f} onClick={() => set({ fueled: r.fueled === f ? undefined : f })}>
              {t(`rating.fueled${f === 'yes' ? 'Yes' : f === 'some' ? 'Some' : 'No'}`)}
            </Chip>
          ))}
        </Chips>
      </div>

      <div className={s.q}>
        <div className={s.qLabel}>{t('rating.pain')}</div>
        <Chips>
          <Chip active={r.pain?.has === false} onClick={() => set({ pain: { has: false } })}>{t('common.no')}</Chip>
          <Chip active={r.pain?.has === true} onClick={() => set({ pain: { has: true, regions } })}>{t('common.yes')}</Chip>
        </Chips>
        {r.pain?.has && (
          <div className={s.regions}>
            <div className="caption">{t('rating.painRegions')}</div>
            <Chips>
              {PAIN_REGIONS.map((reg) => (
                <Chip key={reg} active={regions.includes(reg)}
                  onClick={() => set({ pain: { has: true, regions: regions.includes(reg) ? regions.filter((x) => x !== reg) : [...regions, reg] } })}>
                  {t(`rating.regions.${reg}`)}
                </Chip>
              ))}
            </Chips>
          </div>
        )}
      </div>

      {category === 'swim' && (
        <>
          <ScaleRow label={t('rating.swimTechnique')} value={r.sportSpecific?.swimTechnique} words={words('rating.swimTechniqueScale')}
            onChange={(v) => setSport({ swimTechnique: v })} />
          <div className={s.q}>
            <div className={s.qLabel}>{t('rating.crawlFeel')}</div>
            <Chips>
              {(['hard', 'doable', 'easy'] as CrawlFeel[]).map((f) => (
                <Chip key={f} active={r.sportSpecific?.crawlFeel === f}
                  onClick={() => setSport({ crawlFeel: r.sportSpecific?.crawlFeel === f ? undefined : f })}>
                  {t(`rating.crawl${f.charAt(0).toUpperCase() + f.slice(1)}`)}
                </Chip>
              ))}
            </Chips>
          </div>
        </>
      )}
      {category === 'run' && (
        <ScaleRow label={t('rating.runLegs')} value={r.sportSpecific?.runLegs} words={words('rating.runLegsScale')} onChange={(v) => setSport({ runLegs: v })} />
      )}

      <div className={s.q}>
        <label className={s.qLabel} htmlFor="rating-note">{t('rating.note')}</label>
        <textarea id="rating-note" className="field" rows={3} placeholder={t('rating.notePlaceholder')} value={r.note ?? ''}
          onChange={(e) => set({ note: e.target.value || undefined })} />
      </div>

      <div className={s.formActions}>
        {onSkip && <Button variant="secondary" size="large" onClick={onSkip}>{t('rating.skip')}</Button>}
        <Button variant="primary" size="large" block onClick={() => onSave(r)}>{saveLabel ?? t('rating.save')}</Button>
      </div>
    </div>
  );
}
