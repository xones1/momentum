/**
 * Aktives Training – "EFB-Checkliste".
 * Ein Tipp auf eine Zeile = ein Satz. Zeitübungen starten einen Timer, nach Sätzen
 * läuft optional ein Pausen-Timer. Im geführten Modus läuft alles automatisch.
 * Der Fortschritt wird bei jedem Tipp gespeichert (Fortsetzen jederzeit möglich).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowCounterClockwise, CaretDown, Check, DotsThree, Info, Pause, Play, SkipForward, SpeakerHigh, SpeakerSlash, X,
} from '@phosphor-icons/react';
import { db } from '../../lib/db';
import { useSettings, updateSettings } from '../../lib/settings';
import { useExerciseMap, useLang, useWorkoutMap } from '../../lib/hooks';
import { cancelTraining, resolveFor, updateActive } from '../../lib/actions';
import {
  awaitingRightSide, buildSteps, completedSets, currentStep, isItemComplete, progressFraction, resetItem, tap, untap,
  type Step,
} from '../../lib/checklist';
import { createWakeLock, playChime, speak, unlockAudio } from '../../lib/feedback';
import { fmtClock, fmtSetsTarget, fmtTarget, itemName, tr, workoutName } from '../../lib/format';
import { todayISO } from '../../lib/dates';
import type { ActiveTraining, Exercise, Workout, WorkoutBlock, WorkoutItem } from '../../lib/types';
import { Button, CategoryIcon, Group, IconButton, ProgressBar, Row, Segmented, Switch, catColor } from '../../components/ui';
import { Sheet, isSheetOpen } from '../../components/Sheet';
import { ExerciseDetails } from './ExerciseDetails';
import { ExerciseFigure } from '../../components/ExerciseFigure';
import { animFor } from '../../data/poses';
import { FinishFlow } from './FinishFlow';
import { Ring } from './Ring';
import s from './Active.module.css';

type JobKind = 'work' | 'rest' | 'switch' | 'prep';
interface Job {
  kind: JobKind;
  itemId: string;
  total: number;
  /** Zeitpunkt (ms), an dem der Job endet; null = pausiert. */
  endAt: number | null;
  remaining: number;
}

const SWITCH_SECONDS = 5;
const PREP_SECONDS = 5;

const isTimed = (i: WorkoutItem) => i.target.seconds !== undefined;

/** Dauer eines Satzes im geführten Modus. */
function workSeconds(i: WorkoutItem, guided: boolean): number | null {
  if (isTimed(i)) return i.target.seconds!;
  if (!guided) return null;
  if (i.guidedSeconds) return i.guidedSeconds;
  const reps = Array.isArray(i.target.reps) ? i.target.reps[1] : i.target.reps;
  return reps ? reps * 5 : null;
}

export function ActiveTrainingPage() {
  const nav = useNavigate();
  const active = useLiveQuery(async () => (await db.active.get('active')) ?? null);
  const settings = useSettings();
  const workouts = useWorkoutMap();
  const exercises = useExerciseMap();
  const session = useLiveQuery(async () => (active?.sessionId ? (await db.sessions.get(active.sessionId)) ?? null : null), [active?.sessionId]);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    if (active === null && !finishing) nav('/train', { replace: true });
  }, [active, finishing, nav]);

  const workout = active ? workouts.get(active.workoutId) : undefined;
  if (finishing) {
    return (
      <FinishFlow
        onCancel={() => setFinishing(false)}
        onDone={(logId) => nav(logId ? `/history/${logId}` : '/', { replace: true })}
      />
    );
  }
  if (!active || !settings || !workout || session === undefined) return null;
  const resolved = resolveFor(workout, settings, session?.date ?? todayISO());
  return (
    <Runner
      key={active.startedAt}
      initial={active}
      workout={resolved}
      exercises={exercises}
      sound={settings.sound}
      speech={settings.speech}
      autoRest={settings.autoRest}
      onFinish={() => setFinishing(true)}
    />
  );
}

function Runner({
  initial, workout, exercises, sound, speech, autoRest, onFinish,
}: {
  initial: ActiveTraining; workout: Workout; exercises: Map<string, Exercise>;
  sound: boolean; speech: boolean; autoRest: boolean; onFinish: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();

  const [taps, setTaps] = useState(initial.taps);
  const [skipped, setSkipped] = useState(initial.skipped);
  const [variant, setVariant] = useState(initial.variant);
  const [guided, setGuided] = useState(initial.guided);
  const [guidedRunning, setGuidedRunning] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [now, setNow] = useState(Date.now());
  const [flash, setFlash] = useState<string | null>(null);
  const [menuItem, setMenuItem] = useState<WorkoutItem | null>(null);
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const blocks: WorkoutBlock[] = variant === 'minimal' ? workout.minimalBlocks : workout.blocks;
  const steps = useMemo(() => buildSteps(blocks), [blocks]);
  const items = useMemo(() => new Map(blocks.flatMap((b) => b.items).map((i) => [i.id, i])), [blocks]);
  const cur = currentStep(steps, taps, skipped);
  const curItem = cur ? items.get(cur.itemId) : undefined;
  const fraction = progressFraction(blocks, taps, skipped);
  const allDone = !cur;

  // Neueste Werte für Timer-Callbacks
  const ref = useRef({ taps, skipped, steps, items, guided, guidedRunning, sound, speech, autoRest, lang });
  ref.current = { taps, skipped, steps, items, guided, guidedRunning, sound, speech, autoRest, lang };

  const nameOf = useCallback((i: WorkoutItem) => itemName(i, exercises, lang), [exercises, lang]);
  const say = useCallback((text: string) => {
    if (ref.current.guided && ref.current.speech) speak(text, ref.current.lang);
  }, []);

  // ───────────── Speichern ─────────────
  const persist = (patch: Partial<ActiveTraining>) => updateActive(patch);

  // ───────────── Wake Lock ─────────────
  useEffect(() => {
    const wl = createWakeLock();
    wl.acquire();
    return () => wl.release();
  }, []);

  // ───────────── Timer-Takt ─────────────
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const startJob = useCallback((kind: JobKind, itemId: string, seconds: number) => {
    setJob({ kind, itemId, total: seconds, endAt: Date.now() + seconds * 1000, remaining: seconds });
  }, []);

  /** Nach einem erledigten Schritt: Seitenwechsel, Pause oder (geführt) nächste Übung. */
  const afterStep = useCallback((item: WorkoutItem, newTaps: Record<string, number>) => {
    const r = ref.current;
    const next = currentStep(r.steps, newTaps, r.skipped);
    if (awaitingRightSide(item, newTaps) && (isTimed(item) || (r.guided && r.guidedRunning))) {
      say(t('train.switchSide'));
      startJob('switch', item.id, SWITCH_SECONDS);
      return;
    }
    if (!next) {
      setJob(null);
      setGuidedRunning(false);
      return;
    }
    if (item.restSeconds && (r.autoRest || (r.guided && r.guidedRunning))) {
      startJob('rest', next.itemId, item.restSeconds);
      return;
    }
    if (r.guided && r.guidedRunning) {
      const ni = r.items.get(next.itemId)!;
      say(nameOf(ni));
      startJob('prep', next.itemId, PREP_SECONDS);
      return;
    }
    setJob(null);
  }, [nameOf, say, startJob, t]);

  const commitTap = useCallback((item: WorkoutItem) => {
    const r = ref.current;
    const newTaps = tap(item, r.taps);
    if (newTaps === r.taps) return;
    setTaps(newTaps);
    persist({ taps: newTaps });
    setFlash(item.id);
    window.setTimeout(() => setFlash((f) => (f === item.id ? null : f)), 400);
    afterStep(item, newTaps);
  }, [afterStep]);

  const startWork = useCallback((item: WorkoutItem) => {
    const secs = workSeconds(item, ref.current.guided && ref.current.guidedRunning);
    if (secs === null) {
      setJob(null);
      return;
    }
    startJob('work', item.id, secs);
  }, [startJob]);

  // ───────────── Job-Ende ─────────────
  useEffect(() => {
    if (!job || job.endAt === null || now < job.endAt) return;
    const r = ref.current;
    const item = r.items.get(job.itemId);
    const finished = job;
    setJob(null);
    if (!item) return;
    if (finished.kind === 'work') {
      if (r.sound) playChime('end');
      commitTap(item);
    } else if (finished.kind === 'switch') {
      startWork(item);
    } else if (finished.kind === 'rest') {
      if (r.sound) playChime('tick');
      if (r.guided && r.guidedRunning) {
        say(nameOf(item));
        startWork(item);
      }
    } else if (finished.kind === 'prep') {
      startWork(item);
    }
  }, [now, job, commitTap, startWork, say, nameOf]);

  // ───────────── Interaktion ─────────────
  const onRowTap = (item: WorkoutItem) => {
    unlockAudio();
    if (isItemComplete(item, taps) || skipped.includes(item.id)) return;
    if (isTimed(item)) {
      if (job?.kind === 'work' && job.itemId === item.id) {
        togglePause();
        return;
      }
      startWork(item);
      return;
    }
    if (job?.kind === 'rest' || job?.kind === 'prep' || job?.kind === 'switch') setJob(null);
    commitTap(item);
  };

  const togglePause = () => {
    setJob((j) => {
      if (!j) return j;
      if (j.endAt === null) return { ...j, endAt: Date.now() + j.remaining * 1000 };
      return { ...j, endAt: null, remaining: Math.max(0, (j.endAt - Date.now()) / 1000) };
    });
  };

  const finishJobNow = () => {
    if (!job) return;
    setJob({ ...job, endAt: Date.now() - 1 });
  };

  const startGuided = () => {
    unlockAudio();
    setGuidedRunning(true);
    ref.current.guidedRunning = true;
    if (curItem) {
      say(nameOf(curItem));
      startJob('prep', curItem.id, PREP_SECONDS);
    }
  };

  const setVariantAndSave = (v: 'normal' | 'minimal') => {
    setVariant(v);
    setJob(null);
    persist({ variant: v });
  };

  const setGuidedAndSave = (g: boolean) => {
    setGuided(g);
    if (!g) {
      setGuidedRunning(false);
      setJob(null);
    }
    persist({ guided: g });
  };

  const undoOne = (item: WorkoutItem) => {
    const next = untap(item, taps);
    setTaps(next);
    persist({ taps: next });
    setJob(null);
  };

  // Tastatur: Leertaste = nächsten Satz abhaken
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isSheetOpen()) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, select')) return;
      // Andere Buttons behalten ihre Leertasten-Funktion; eine fokussierte
      // Übungszeile dagegen nicht – sonst würde ihr eigener Klick den Satz
      // doppelt bzw. an der falschen Zeile zählen.
      if (el?.closest('button') && !el.closest('[data-row]')) return;
      e.preventDefault();
      if (el?.closest('[data-row]')) el.blur();
      if (curItem) onRowTap(curItem);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Fokus auf den aktuellen Schritt scrollen
  const focusKey = cur ? `${cur.itemId}` : 'done';
  useEffect(() => {
    if (!cur) return;
    const el = document.getElementById(`row-${cur.itemId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  const elapsed = (now - Date.parse(initial.startedAt)) / 1000;
  const remaining = job ? (job.endAt === null ? job.remaining : Math.max(0, (job.endAt - now) / 1000)) : 0;
  const jobProgress = job ? 1 - remaining / job.total : 0;
  const jobItem = job ? items.get(job.itemId) : undefined;
  const curExercise = curItem?.exerciseId ? exercises.get(curItem.exerciseId) : undefined;

  return (
    <div className={s.screen}>
      <header className={s.top}>
        <div className={s.topRow}>
          <IconButton label={t('common.close')} onClick={() => nav('/train')}><CaretDown size={22} weight="bold" /></IconButton>
          <div className={s.topTitle}>
            <span className={s.topName}>{workoutName(workout, lang)}</span>
            <span className={`${s.topTime} num`}>{fmtClock(elapsed)}</span>
          </div>
          <IconButton label={sound ? t('train.soundOn') : t('train.soundOff')} onClick={() => updateSettings({ sound: !sound })}>
            {sound ? <SpeakerHigh size={22} /> : <SpeakerSlash size={22} />}
          </IconButton>
        </div>
        <ProgressBar value={fraction} color="var(--success)" label={t('train.finish')} />
        <div className={s.controls}>
          <div className={s.variant}>
            <Segmented value={variant} onChange={setVariantAndSave}
              options={[{ value: 'normal', label: t('train.normal') }, { value: 'minimal', label: t('train.minimal') }]} />
          </div>
          <label className={s.guidedToggle}>
            <span>{t('train.guided')}</span>
            <Switch checked={guided} onChange={setGuidedAndSave} label={t('train.guided')} />
          </label>
        </div>
      </header>

      <div className={s.layout}>
        <aside className={s.side}>
          {guided ? (
            <GuidedPanel
              workout={workout}
              item={jobItem ?? curItem}
              exercise={(jobItem ?? curItem)?.exerciseId ? exercises.get((jobItem ?? curItem)!.exerciseId!) : undefined}
              name={(jobItem ?? curItem) ? nameOf((jobItem ?? curItem)!) : t('train.allComplete')}
              job={job}
              remaining={remaining}
              progress={jobProgress}
              running={guidedRunning}
              allDone={allDone}
              onStart={startGuided}
              onPause={togglePause}
              onSkip={() => { if (job?.kind === 'work') finishJobNow(); else if (job) finishJobNow(); else if (curItem) commitTap(curItem); }}
              side={curItem && awaitingRightSide(curItem, taps) ? 'R' : curItem?.perSide ? 'L' : undefined}
            />
          ) : (
            curItem && (
              <button type="button" className={s.current} onClick={() => curExercise && setDetail(curExercise)} style={{ ['--cat' as string]: catColor(workout.category) }}>
                <CategoryIcon category={curExercise?.category ?? workout.category} size={44} />
                <span className={s.currentText}>
                  <span className="caption">{t('train.current')}</span>
                  <strong>{nameOf(curItem)}</strong>
                  {curExercise && <span className={s.currentCue}>{tr(curExercise.cue, lang)}</span>}
                </span>
                {curExercise && <Info size={20} className={s.currentInfo} />}
              </button>
            )
          )}
        </aside>

        <main className={s.list}>
          {blocks.map((b) => (
            <section key={b.id} className={s.block}>
              <div className={s.blockHead}>
                <span>{tr(b.title, lang)}</span>
                {b.type !== 'single' && (
                  <span className={s.blockType}>
                    {b.type === 'superset' ? t('train.superset') : t('train.circuit')} · {t('train.rounds', { count: Math.max(...b.items.map((i) => i.sets)) })}
                  </span>
                )}
              </div>
              <div className={b.type !== 'single' ? `${s.items} ${s.linked}` : s.items}>
                {b.items.map((i) => (
                  <ChecklistRow
                    key={i.id}
                    item={i}
                    name={nameOf(i)}
                    taps={taps}
                    isCurrent={cur?.itemId === i.id}
                    isSkipped={skipped.includes(i.id)}
                    flash={flash === i.id}
                    job={job?.itemId === i.id && job.kind === 'work' ? { remaining, progress: jobProgress, paused: job.endAt === null } : undefined}
                    onTap={() => onRowTap(i)}
                    onLongPress={() => undoOne(i)}
                    onMenu={() => setMenuItem(i)}
                    step={cur}
                  />
                ))}
              </div>
            </section>
          ))}
          {allDone && (
            <div className={s.allDone}>
              <Check size={28} weight="bold" />
              <span>{t('train.allComplete')}</span>
            </div>
          )}
        </main>
      </div>

      {/* Pausen-/Seitenwechsel-Leiste */}
      {job && job.kind !== 'work' && !guided && (
        <div className={s.restBar} role="timer" aria-live="polite">
          <Ring progress={jobProgress} size={44}>{Math.ceil(remaining)}</Ring>
          <div className={s.restText}>
            <strong>{job.kind === 'rest' ? t('train.restTimer') : job.kind === 'switch' ? t('train.switchSide') : t('train.getReady')}</strong>
            {jobItem && <span className="caption">{t('train.upNext')}: {nameOf(jobItem)}</span>}
          </div>
          <Button variant="secondary" size="small" onClick={() => setJob(null)}>{t('train.skipRest')}</Button>
        </div>
      )}

      <footer className={s.bottom}>
        <Button variant={allDone ? 'primary' : 'secondary'} size="large" block onClick={() => { setJob(null); onFinish(); }}>
          {t('train.finish')}
        </Button>
        <IconButton label={t('common.more')} onClick={() => setConfirmDiscard(true)}><DotsThree size={24} weight="bold" /></IconButton>
      </footer>

      {/* Zeilen-Menü */}
      <Sheet open={!!menuItem} onClose={() => setMenuItem(null)} title={menuItem ? nameOf(menuItem) : ''}>
        {menuItem && (
          <Group>
            <Row leading={<ArrowCounterClockwise size={20} />} title={t('train.undoSet')} onClick={() => { undoOne(menuItem); setMenuItem(null); }} />
            <Row leading={<X size={20} />} title={t('train.resetRow')} onClick={() => {
              const next = resetItem(menuItem, taps); setTaps(next); persist({ taps: next }); setJob(null); setMenuItem(null);
            }} />
            <Row leading={<SkipForward size={20} />} title={skipped.includes(menuItem.id) ? t('train.unskipExercise') : t('train.skipExercise')} onClick={() => {
              const next = skipped.includes(menuItem.id) ? skipped.filter((x) => x !== menuItem.id) : [...skipped, menuItem.id];
              setSkipped(next); persist({ skipped: next }); setJob(null); setMenuItem(null);
            }} />
            {menuItem.exerciseId && exercises.get(menuItem.exerciseId) && (
              <Row leading={<Info size={20} />} title={t('train.cue')} onClick={() => { setDetail(exercises.get(menuItem.exerciseId!)!); setMenuItem(null); }} />
            )}
          </Group>
        )}
      </Sheet>

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail ? tr(detail.name, lang) : ''}>
        {detail && <ExerciseDetails exercise={detail} />}
      </Sheet>

      <Sheet open={confirmDiscard} onClose={() => setConfirmDiscard(false)} title={t('train.discard')}>
        <p className="muted" style={{ marginTop: 0 }}>{t('train.discardConfirm')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Button variant="secondary" block onClick={async () => { await cancelTraining(); nav('/train', { replace: true }); }}>
            {t('train.discard')}
          </Button>
          <Button variant="quiet" block onClick={() => setConfirmDiscard(false)}>{t('common.cancel')}</Button>
        </div>
      </Sheet>
    </div>
  );
}

// ───────────────────────── Zeile ─────────────────────────

function ChecklistRow({
  item, name, taps, isCurrent, isSkipped, flash, job, onTap, onLongPress, onMenu, step,
}: {
  item: WorkoutItem; name: string; taps: Record<string, number>; isCurrent: boolean; isSkipped: boolean;
  flash: boolean; job?: { remaining: number; progress: number; paused: boolean }; onTap: () => void; onLongPress: () => void;
  onMenu: () => void; step?: Step;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const done = isItemComplete(item, taps);
  const sets = completedSets(item, taps);
  const right = awaitingRightSide(item, taps);
  const press = useRef<{ timer: number; fired: boolean } | null>(null);

  const down = () => {
    press.current = {
      fired: false,
      timer: window.setTimeout(() => {
        if (press.current) press.current.fired = true;
        onLongPress();
      }, 550),
    };
  };
  const up = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };
  const click = () => {
    if (press.current?.fired) {
      press.current = null;
      return;
    }
    press.current = null;
    onTap();
  };

  const target = fmtTarget(item);
  const sideLabel = item.perSide && !done ? (right ? t('train.right') : isCurrent && step?.side === 'L' ? t('train.left') : null) : null;

  return (
    <div
      id={`row-${item.id}`}
      className={[s.row, isCurrent && s.rowCurrent, done && s.rowDone, isSkipped && s.rowSkipped, flash && s.rowFlash].filter(Boolean).join(' ')}
    >
      <button
        type="button"
        className={s.rowMain}
        data-row
        onClick={click}
        onPointerDown={down}
        onPointerUp={up}
        onPointerLeave={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={`${name}, ${target}, ${sets}/${item.sets}`}
        disabled={isSkipped}
      >
        <span className={s.check} aria-hidden>{done && <Check size={16} weight="bold" />}</span>
        <span className={s.rowText}>
          <span className={s.rowName}>
            {name}
            {item.optional && <span className={s.optional}> · {t('train.optionalItem')}</span>}
          </span>
          {!done && (
            <span className={`${s.rowTarget} num`}>
              {target}
              {item.restSeconds ? ` · ${t('train.rest', { count: item.restSeconds })}` : ''}
              {item.note ? ` · ${tr(item.note, lang)}` : ''}
            </span>
          )}
          {!done && isCurrent && !job && (
            <span className={s.rowHint}>{item.target.seconds !== undefined ? t('train.tapToStart') : t('train.tapToCount')}</span>
          )}
        </span>
        {job ? (
          <Ring progress={job.progress} size={52} stroke={5} color={job.paused ? 'var(--text-3)' : 'var(--accent)'}>
            {job.paused ? <Play size={16} weight="fill" /> : Math.ceil(job.remaining)}
          </Ring>
        ) : (
          <span className={`${s.counter} num`}>
            {sets}/{item.sets}
            {sideLabel && <span className={s.side}> · {sideLabel.charAt(0)}</span>}
          </span>
        )}
      </button>
      <button type="button" className={s.rowMenu} onClick={onMenu} aria-label={t('common.more')}>
        <DotsThree size={20} weight="bold" />
      </button>
    </div>
  );
}

// ───────────────────────── Geführter Modus ─────────────────────────

function GuidedPanel({
  workout, item, exercise, name, job, remaining, progress, running, allDone, onStart, onPause, onSkip, side,
}: {
  workout: Workout; item?: WorkoutItem; exercise?: Exercise; name: string; job: Job | null; remaining: number; progress: number;
  running: boolean; allDone: boolean; onStart: () => void; onPause: () => void; onSkip: () => void; side?: 'L' | 'R';
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const anim = animFor(exercise?.id);
  const label = !job ? '' : job.kind === 'rest' ? t('train.restTimer') : job.kind === 'switch' ? t('train.switchSide') : job.kind === 'prep' ? t('train.getReady') : '';
  return (
    <div className={s.guided} style={{ ['--cat' as string]: catColor(workout.category) }}>
      {anim && exercise && !allDone
        ? <ExerciseFigure anim={anim} category={exercise.category} label={t('figure.label', { name })} className={s.guidedFigure} />
        : <CategoryIcon category={exercise?.category ?? workout.category} size={64} />}
      <div className={s.guidedName}>{name}{side && !allDone ? ` · ${side === 'L' ? t('train.left') : t('train.right')}` : ''}</div>
      {item && !allDone && <div className="caption num">{fmtSetsTarget(item)}</div>}
      {exercise && !allDone && <p className={s.guidedCue}>{tr(exercise.cue, lang)}</p>}
      {!allDone && (
        <Ring progress={job ? progress : 0} size={132} stroke={8} color={job?.kind === 'work' ? 'var(--accent)' : 'var(--text-2)'}>
          <span className={s.guidedTime}>{job ? fmtClock(remaining) : '–'}</span>
        </Ring>
      )}
      {label && <div className={s.guidedLabel}>{label}</div>}
      {!allDone && (
        <div className={s.guidedBtns}>
          {!running ? (
            <Button variant="primary" size="large" icon={<Play size={18} weight="fill" />} onClick={onStart}>{t('common.start')}</Button>
          ) : (
            <>
              <Button variant="secondary" icon={job?.endAt === null ? <Play size={18} weight="fill" /> : <Pause size={18} weight="fill" />} onClick={onPause} disabled={!job}>
                {job?.endAt === null ? t('train.resumeTimer') : t('train.pauseTimer')}
              </Button>
              <Button variant="secondary" icon={<SkipForward size={18} />} onClick={onSkip}>{t('train.guidedNext')}</Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
