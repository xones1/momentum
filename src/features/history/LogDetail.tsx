/**
 * Detail eines aufgezeichneten Workouts: was genau gemacht wurde, Werte, Bewertung (bearbeitbar).
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from '@phosphor-icons/react';
import { db } from '../../lib/db';
import { useExerciseMap, useLang } from '../../lib/hooks';
import { saveLogMetrics, saveLogRating, setSessionStatus } from '../../lib/actions';
import { useUI } from '../../lib/ui';
import { nowISO } from '../../lib/dates';
import { fmtClock, fmtDistance, fmtLongDay, fmtPace, fmtTarget, itemName, tr, workoutName } from '../../lib/format';
import type { Rating, Scale5, WorkoutMetrics } from '../../lib/types';
import { Button, CategoryIcon, Group, Page, PageHeader, Row, uiStyles as u } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { RatingForm } from './RatingForm';
import s from './History.module.css';

export function LogDetail() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const toast = useUI((st) => st.showToast);
  const { logId } = useParams();
  const log = useLiveQuery(() => (logId ? db.logs.get(logId) : undefined), [logId]);
  const exercises = useExerciseMap();
  const [editRating, setEditRating] = useState(false);
  const [editMetrics, setEditMetrics] = useState(false);

  if (!log || log.deleted) return null;
  const w = log.workoutSnapshot;
  const blocks = log.variant === 'minimal' ? w.minimalBlocks : w.blocks;
  const r = log.rating;
  const durationS = log.metrics?.durationS ?? (log.quick ? undefined : (Date.parse(log.finishedAt) - Date.parse(log.startedAt)) / 1000);
  const words = (k: string) => t(k, { returnObjects: true }) as unknown as string[];
  const scale = (k: string, v?: Scale5) => (v ? `${v} · ${words(k)[v - 1]}` : undefined);

  const removeLog = async () => {
    const snapshot = log;
    await db.logs.put({ ...log, deleted: true, updatedAt: nowISO() });
    const session = log.sessionId ? await db.sessions.get(log.sessionId) : undefined;
    if (session?.logId === log.id) await setSessionStatus({ ...session, logId: undefined }, 'planned');
    nav('/history', { replace: true });
    toast(t('workouts.deleted'), {
      label: t('common.undo'),
      run: async () => {
        await db.logs.put({ ...snapshot, deleted: false, updatedAt: nowISO() });
        if (session) await db.sessions.put({ ...session, status: snapshot.result, logId: snapshot.id, updatedAt: nowISO() });
      },
    });
  };

  return (
    <Page>
      <PageHeader back={{ label: t('history.title'), to: '/history' }} title={workoutName(w, lang)} subtitle={fmtLongDay(log.date, lang)} />

      <div className={s.summary}>
        <CategoryIcon category={w.category} size={44} filled />
        <div className={s.summaryStats}>
          <Stat label={t('history.variant')} value={log.result === 'minimal' ? t('status.minimal') : t('status.done')} />
          {durationS ? <Stat label={t('history.duration')} value={fmtClock(durationS)} /> : null}
          {log.metrics?.distanceM ? <Stat label={t('history.distance')} value={fmtDistance(log.metrics.distanceM)} /> : null}
          {log.metrics?.avgPaceSPerKm ? <Stat label={t('history.pace')} value={fmtPace(log.metrics.avgPaceSPerKm)} /> : null}
          {log.metrics?.avgHr ? <Stat label={t('history.avgHr')} value={String(log.metrics.avgHr)} /> : null}
          {log.metrics?.laps ? <Stat label={t('history.laps')} value={String(log.metrics.laps)} /> : null}
          {r?.rpe ? <Stat label="RPE" value={String(r.rpe)} /> : null}
        </div>
      </div>
      {log.swimLevel && <p className="caption">{t('history.level', { level: log.swimLevel })}</p>}
      {log.quick && <p className="caption">{t('history.quick')}</p>}

      <h2 className="section-title">{t('history.rating')}</h2>
      {r ? (
        <Group>
          {r.energy && <Row title={t('rating.energy')} value={scale('rating.energyScale', r.energy)} />}
          {r.mood && <Row title={t('rating.mood')} value={scale('rating.moodScale', r.mood)} />}
          {r.motivation && <Row title={t('rating.motivation')} value={scale('rating.motivationScale', r.motivation)} />}
          {r.sleep && <Row title={t('rating.sleep')} value={scale('rating.sleepScale', r.sleep)} />}
          {r.fueled && <Row title={t('rating.fueled')} value={t(`rating.fueled${r.fueled === 'yes' ? 'Yes' : r.fueled === 'some' ? 'Some' : 'No'}`)} />}
          {r.pain && <Row title={t('rating.pain')} value={r.pain.has ? (r.pain.regions ?? []).map((x) => t(`rating.regions.${x}`)).join(', ') || t('common.yes') : t('common.no')} />}
          {r.sportSpecific?.swimTechnique && <Row title={t('rating.swimTechnique')} value={scale('rating.swimTechniqueScale', r.sportSpecific.swimTechnique)} />}
          {r.sportSpecific?.crawlFeel && <Row title={t('rating.crawlFeel')} value={t(`rating.crawl${r.sportSpecific.crawlFeel.charAt(0).toUpperCase() + r.sportSpecific.crawlFeel.slice(1)}`)} />}
          {r.sportSpecific?.runLegs && <Row title={t('rating.runLegs')} value={scale('rating.runLegsScale', r.sportSpecific.runLegs)} />}
          {r.note && <Row title={<span className={s.note}>{r.note}</span>} />}
          <Row title={<span style={{ color: 'var(--accent)' }}>{t('rating.edit')}</span>} onClick={() => setEditRating(true)} />
        </Group>
      ) : (
        <Group>
          <Row title={<span className="muted">{t('history.noRating')}</span>} />
          <Row title={<span style={{ color: 'var(--accent)' }}>{t('rating.add')}</span>} onClick={() => setEditRating(true)} />
        </Group>
      )}

      <h2 className="section-title">{t('history.performed')}</h2>
      {blocks.map((b) => (
        <div key={b.id} className={s.performedBlock}>
          <div className={s.performedTitle}>{tr(b.title, lang)}</div>
          <Group>
            {b.items.map((i) => {
              const done = log.progress[i.id] ?? 0;
              const full = done >= i.sets;
              return (
                <Row
                  key={i.id}
                  leading={<span className={`${s.doneDot} ${full ? s.doneFull : done ? s.donePart : ''}`}>{full && <Check size={12} weight="bold" />}</span>}
                  title={itemName(i, exercises, lang)}
                  subtitle={fmtTarget(i)}
                  value={<span className="num">{done === 0 ? t('history.skippedItem') : t('history.sets', { done, total: i.sets })}</span>}
                />
              );
            })}
          </Group>
        </div>
      ))}

      <div className={s.detailActions}>
        {(w.category === 'run' || w.category === 'swim') && (
          <Button variant="secondary" block onClick={() => setEditMetrics(true)}>{t('history.editMetrics')}</Button>
        )}
        <Button variant="quiet" block onClick={removeLog}>{t('history.deleteLog')}</Button>
      </div>

      <Sheet open={editRating} onClose={() => setEditRating(false)} title={t('rating.title')} size="large">
        <RatingForm category={w.category} initial={r} onSave={async (nr: Rating) => { await saveLogRating(log.id, nr); setEditRating(false); }} />
      </Sheet>

      {editMetrics && (
        <MetricsSheet
          initial={log.metrics}
          isRun={w.category === 'run'}
          isSwim={w.category === 'swim'}
          onClose={() => setEditMetrics(false)}
          onSave={async (m) => { await saveLogMetrics(log.id, m); setEditMetrics(false); }}
        />
      )}
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={s.stat}>
      <span className={`${s.statValue} num`}>{value}</span>
      <span className={s.statLabel}>{label}</span>
    </div>
  );
}

function MetricsSheet({
  initial, isRun, isSwim, onClose, onSave,
}: { initial?: WorkoutMetrics; isRun: boolean; isSwim: boolean; onClose: () => void; onSave: (m: WorkoutMetrics | undefined) => void }) {
  const { t } = useTranslation();
  const [dist, setDist] = useState(initial?.distanceM ? String(initial.distanceM) : '');
  const [dur, setDur] = useState(initial?.durationS ? String(Math.round(initial.durationS / 60)) : '');
  const [hr, setHr] = useState(initial?.avgHr ? String(initial.avgHr) : '');
  const [laps, setLaps] = useState(initial?.laps ? String(initial.laps) : '');
  const save = () => {
    const d = Number(dist) || undefined;
    const sec = Number(dur) ? Number(dur) * 60 : undefined;
    if (!d && !sec && !hr && !laps) return onSave(undefined);
    onSave({
      source: initial?.source ?? 'manual', distanceM: d, durationS: sec, avgHr: Number(hr) || undefined, laps: Number(laps) || undefined,
      avgPaceSPerKm: isRun && d && sec ? Math.round(sec / (d / 1000)) : undefined,
    });
  };
  return (
    <Sheet open onClose={onClose} title={t('history.editMetrics')}
      footer={<><Button block onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" block onClick={save}>{t('common.save')}</Button></>}>
      <div className={u.fieldRow}>
        <div><label className="label" htmlFor="em-d">{t('train.distance')}</label><input id="em-d" className="field num" type="number" inputMode="numeric" value={dist} onChange={(e) => setDist(e.target.value)} /></div>
        <div><label className="label" htmlFor="em-t">{t('train.durationMin')}</label><input id="em-t" className="field num" type="number" inputMode="numeric" value={dur} onChange={(e) => setDur(e.target.value)} /></div>
        <div><label className="label" htmlFor="em-h">{t('train.avgHr')}</label><input id="em-h" className="field num" type="number" inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} /></div>
        {isSwim && <div><label className="label" htmlFor="em-l">{t('train.laps')}</label><input id="em-l" className="field num" type="number" inputMode="numeric" value={laps} onChange={(e) => setLaps(e.target.value)} /></div>}
      </div>
    </Sheet>
  );
}
