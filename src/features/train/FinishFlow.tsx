/**
 * Training beenden: Erledigt/Minimal (vorausgewählt nach Fortschritt), optionale Werte
 * bei Lauf/Schwimmen, dann Bewertungsbogen (überspringbar).
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../../lib/db';
import { useSettings } from '../../lib/settings';
import { useLang } from '../../lib/hooks';
import { finishTraining, resolveFor, saveLogRating } from '../../lib/actions';
import { progressFraction, suggestedResult } from '../../lib/checklist';
import { todayISO } from '../../lib/dates';
import { workoutName } from '../../lib/format';
import type { Category, Rating, WorkoutMetrics } from '../../lib/types';
import { Button, Page, PageHeader, uiStyles as u } from '../../components/ui';
import { RatingForm } from '../history/RatingForm';
import s from './Active.module.css';

export function FinishFlow({ onDone, onCancel }: { onDone: (logId?: string) => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const lang = useLang();
  const settings = useSettings();
  const [step, setStep] = useState<'result' | 'rating'>('result');
  const [result, setResult] = useState<'done' | 'minimal'>('done');
  const [info, setInfo] = useState<{ name: string; category: Category } | null>(null);
  const [logId, setLogId] = useState<string>();
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [hr, setHr] = useState('');
  const [laps, setLaps] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!settings) return;
    (async () => {
      const a = await db.active.get('active');
      if (!a) return;
      const w = await db.workouts.get(a.workoutId);
      if (!w) return;
      const session = a.sessionId ? await db.sessions.get(a.sessionId) : undefined;
      const r = resolveFor(w, settings, session?.date ?? todayISO());
      const blocks = a.variant === 'minimal' ? r.minimalBlocks : r.blocks;
      setResult(suggestedResult(a.variant, progressFraction(blocks, a.taps, a.skipped)));
      setInfo({ name: workoutName(w, lang), category: w.category });
      setDuration(String(Math.max(1, Math.round((Date.now() - Date.parse(a.startedAt)) / 60000))));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!settings]);

  if (!info) return null;
  const endurance = info.category === 'run' || info.category === 'swim';

  const confirm = async () => {
    setBusy(true);
    let metrics: WorkoutMetrics | undefined;
    if (endurance && (distance || hr || laps)) {
      const d = Number(distance) || undefined;
      const sec = Number(duration) ? Number(duration) * 60 : undefined;
      metrics = {
        source: 'manual',
        distanceM: d,
        durationS: sec,
        avgHr: Number(hr) || undefined,
        laps: Number(laps) || undefined,
        avgPaceSPerKm: d && sec && info.category === 'run' ? Math.round(sec / (d / 1000)) : undefined,
      };
    }
    const id = await finishTraining(result, metrics);
    setLogId(id);
    setBusy(false);
    setStep('rating');
  };

  const saveRating = async (r: Rating) => {
    if (logId) await saveLogRating(logId, r);
    onDone(logId);
  };

  return (
    <div className={s.finish}>
      <Page>
        {step === 'result' ? (
          <>
            <PageHeader title={t('train.howWasIt')} subtitle={info.name} />
            <div className={s.resultGrid}>
              {(['done', 'minimal'] as const).map((r) => (
                <button key={r} type="button" className={`${s.resultBtn} ${result === r ? s.resultActive : ''}`} onClick={() => setResult(r)} aria-pressed={result === r}>
                  <span className={`${s.resultSwatch} ${r === 'minimal' ? 'stripes' : ''}`} style={{ backgroundColor: `var(--cat-${info.category})` }} />
                  {r === 'done' ? t('train.resultDone') : t('train.resultMinimal')}
                </button>
              ))}
            </div>
            <p className="caption" style={{ textAlign: 'center' }}>{t('train.resultHint')}</p>

            {endurance && (
              <>
                <h2 className="section-title">{t('train.metrics')}</h2>
                <div className={u.fieldRow}>
                  <div>
                    <label className="label" htmlFor="m-dist">{t('train.distance')}</label>
                    <input id="m-dist" className="field num" type="number" inputMode="numeric" value={distance} onChange={(e) => setDistance(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-dur">{t('train.durationMin')}</label>
                    <input id="m-dur" className="field num" type="number" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="m-hr">{t('train.avgHr')}</label>
                    <input id="m-hr" className="field num" type="number" inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} />
                  </div>
                  {info.category === 'swim' && (
                    <div>
                      <label className="label" htmlFor="m-laps">{t('train.laps')}</label>
                      <input id="m-laps" className="field num" type="number" inputMode="numeric" value={laps} onChange={(e) => setLaps(e.target.value)} />
                    </div>
                  )}
                </div>
              </>
            )}

            <div className={s.finishActions}>
              <Button variant="secondary" size="large" onClick={onCancel} disabled={busy}>{t('common.back')}</Button>
              <Button variant="primary" size="large" block onClick={confirm} disabled={busy}>{t('train.saveAndRate')}</Button>
            </div>
          </>
        ) : (
          <>
            <PageHeader title={t('rating.title')} subtitle={info.name} />
            <RatingForm category={info.category} onSave={saveRating} onSkip={() => onDone(logId)} />
          </>
        )}
      </Page>
    </div>
  );
}
