/**
 * Bestätigungs-Screen für den Apple-Health-Import (Abschnitt 15).
 * Erreichbar über den Kurzbefehl (#/import?type=run&…) oder ohne Parameter als
 * manuelle Eingabe. Alle Werte bleiben editierbar; Zuordnung zu einem Termin
 * desselben Tages (Vorschlag) oder als neuer Eintrag. Danach Bewertungsbogen.
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle, Circle, ClipboardText, HeartStraight, Warning } from '@phosphor-icons/react';
import { db } from '../../lib/db';
import { useLang, useWorkoutMap, useWorkouts } from '../../lib/hooks';
import { todayISO } from '../../lib/dates';
import { saveLogRating } from '../../lib/actions';
import {
  applyImport, DEFAULT_IMPORT_WORKOUT, findDuplicate, hashParams, matchSessions, parseDistance, parseDuration,
  parseImportParams, parseShortcutText, toMetrics, type HealthImport, type ImportType,
} from '../../lib/healthImport';
import { fmtClock, fmtDistance, fmtLongDay, fmtPace, workoutName } from '../../lib/format';
import type { Rating, WorkoutLog } from '../../lib/types';
import { Button, CategoryIcon, Page, PageHeader, SectionTitle, Segmented, uiStyles as u } from '../../components/ui';
import { RatingForm } from '../history/RatingForm';
import s from './Import.module.css';

type Target = { sessionId: string } | { workoutId: string };

/** Neu einlesen, wenn sich die Parameter ändern (z. B. nach „Einfügen“). */
export function ImportRoute() {
  const loc = useLocation();
  return <ImportPage key={loc.search} />;
}

/** Holt einen Import-Link aus der Zwischenablage (vom Kurzbefehl kopiert). */
export async function importFromClipboard(): Promise<string | null> {
  let text = '';
  try {
    text = await navigator.clipboard.readText();
  } catch {
    return null;
  }
  // Rohdaten des einfachen Kurzbefehls („Momentum Lauf“ + Health-Werte)
  const raw = parseShortcutText(text);
  if (raw) return raw.has('distanceM') ? `?${raw.toString()}` : null;
  // Fertiger Import-Link (ausführlicher Kurzbefehl)
  const i = text.indexOf('import?');
  const query = i >= 0 ? text.slice(i + 'import?'.length) : /(^|[?&])type=/.test(text) ? text.replace(/^\?/, '') : null;
  if (!query) return null;
  return `?${query.trim().split(/\s/)[0].replace(/^\?/, '')}`;
}

export function ImportPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const location = useLocation();
  const workouts = useWorkoutMap();
  const allWorkouts = useWorkouts();

  // Einmalig aus der URL lesen – danach gehört der Zustand dem Formular
  const parsed = useMemo(() => parseImportParams(new URLSearchParams(location.search || hashParams(window.location.hash).toString())), []); // eslint-disable-line react-hooks/exhaustive-deps
  const initial: HealthImport = parsed.ok ? parsed.data : { type: 'run', date: todayISO(), source: 'manual' };
  // Ohne Parameter = manuelle Eingabe; ein falscher Typ zeigt einen Hinweis
  const fromHealth = parsed.ok && parsed.data.source === 'health' && location.search.length > 1;
  const badType = !parsed.ok && location.search.length > 1;

  const [type, setType] = useState<ImportType>(initial.type);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time ?? '');
  const [dist, setDist] = useState(initial.distanceM ? String(initial.distanceM) : '');
  const [dur, setDur] = useState(initial.durationS ? fmtClock(initial.durationS) : '');
  const [hr, setHr] = useState(initial.avgHr ? String(initial.avgHr) : '');
  const [laps, setLaps] = useState(initial.laps ? String(initial.laps) : '');
  const [target, setTarget] = useState<Target | null>(null);
  const [duplicate, setDuplicate] = useState<WorkoutLog>();
  const [busy, setBusy] = useState(false);
  const [logId, setLogId] = useState<string>();
  const [pasteFailed, setPasteFailed] = useState(false);

  const imp: HealthImport = {
    type, date, time: time || undefined, start: date === initial.date && time === (initial.time ?? '') ? initial.start : undefined,
    distanceM: parseDistance(dist, 'm'), durationS: parseDuration(dur), avgHr: Number(hr) || undefined, laps: Number(laps) || undefined,
    source: fromHealth ? 'health' : 'manual',
  };
  const metrics = toMetrics(imp);

  const daySessions = useLiveQuery(() => db.sessions.where('date').equals(date).toArray(), [date]);
  const matches = useMemo(
    () => (daySessions ? matchSessions(imp, daySessions, workouts) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [daySessions, workouts, type, date, time],
  );
  const categoryWorkouts = (allWorkouts ?? []).filter((w) => w.category === type && !w.deleted);

  // Vorschlag: bester passender Termin, sonst neuer Eintrag mit Standard-Workout
  useEffect(() => {
    if (!daySessions) return;
    setTarget(matches[0] ? { sessionId: matches[0].id } : { workoutId: DEFAULT_IMPORT_WORKOUT[type] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches]);

  useEffect(() => {
    findDuplicate({ ...initial }).then(setDuplicate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasValues = !!(imp.distanceM || imp.durationS || imp.avgHr || imp.laps);

  const accept = async () => {
    if (!target) return;
    setBusy(true);
    try {
      setLogId(await applyImport(imp, target));
    } finally {
      setBusy(false);
    }
  };

  if (logId) {
    const w = workouts.get(target && 'sessionId' in target ? daySessions?.find((x) => x.id === target.sessionId)?.workoutId ?? '' : target?.workoutId ?? '');
    const done = () => nav(`/history/${logId}`, { replace: true });
    return (
      <Page>
        <PageHeader title={t('rating.title')} subtitle={workoutName(w, lang)} />
        <RatingForm category={type} onSave={async (r: Rating) => { await saveLogRating(logId, r); done(); }} onSkip={done} />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        back={{ label: t('common.cancel'), to: '/' }}
        title={fromHealth ? t('import.titleHealth') : t('import.titleManual')}
        subtitle={fmtLongDay(date, lang)}
      />

      {!fromHealth && (
        <div className={s.paste}>
          <Button icon={<ClipboardText size={20} />} block onClick={async () => {
            const q = await importFromClipboard();
            if (q) nav(`/import${q}`, { replace: true });
            else setPasteFailed(true);
          }}>{t('import.paste')}</Button>
          <p className="caption">{pasteFailed ? t('import.pasteFailed') : t('import.pasteHint')}</p>
        </div>
      )}
      {badType && <p className={s.notice}><Warning size={18} /> {t('import.badType')}</p>}
      {duplicate && (
        <p className={s.notice} role="status">
          <Warning size={18} />
          <span>{t('import.duplicate')} <button type="button" className={s.link} onClick={() => nav(`/history/${duplicate.id}`)}>{t('import.showLog')}</button></span>
        </p>
      )}
      {fromHealth && <p className={`caption ${s.source}`}><HeartStraight size={14} weight="fill" /> {t('import.fromHealth')}</p>}

      <Segmented
        value={type}
        onChange={(v) => setType(v)}
        options={[{ value: 'run', label: t('cat.run') }, { value: 'swim', label: t('cat.swim') }]}
        label={t('import.type')}
      />

      <div className={s.summary} aria-live="polite">
        <Big label={t('history.distance')} value={imp.distanceM ? fmtDistance(imp.distanceM) : '–'} />
        <Big label={t('history.duration')} value={imp.durationS ? fmtClock(imp.durationS) : '–'} />
        {type === 'run'
          ? <Big label={t('history.pace')} value={metrics.avgPaceSPerKm ? fmtPace(metrics.avgPaceSPerKm) : '–'} />
          : <Big label={t('history.laps')} value={imp.laps ? String(imp.laps) : '–'} />}
        <Big label={t('history.avgHr')} value={imp.avgHr ? String(imp.avgHr) : '–'} />
      </div>

      <SectionTitle>{t('import.values')}</SectionTitle>
      <div className={u.fieldRow}>
        <div><label className="label" htmlFor="im-date">{t('import.date')}</label>
          <input id="im-date" className="field" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></div>
        <div><label className="label" htmlFor="im-time">{t('import.time')}</label>
          <input id="im-time" className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
        <div><label className="label" htmlFor="im-dist">{t('train.distance')}</label>
          <input id="im-dist" className="field num" inputMode="numeric" value={dist} onChange={(e) => setDist(e.target.value)} /></div>
        <div><label className="label" htmlFor="im-dur">{t('import.duration')}</label>
          <input id="im-dur" className="field num" inputMode="numeric" placeholder="42:10" value={dur} onChange={(e) => setDur(e.target.value)} /></div>
        <div><label className="label" htmlFor="im-hr">{t('train.avgHr')}</label>
          <input id="im-hr" className="field num" type="number" inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} /></div>
        {type === 'swim' && (
          <div><label className="label" htmlFor="im-laps">{t('train.laps')}</label>
            <input id="im-laps" className="field num" type="number" inputMode="numeric" value={laps} onChange={(e) => setLaps(e.target.value)} /></div>
        )}
      </div>

      <SectionTitle>{t('import.assign')}</SectionTitle>
      <div className={s.options} role="radiogroup" aria-label={t('import.assign')}>
        {matches.map((m, i) => {
          const w = workouts.get(m.workoutId);
          const on = !!target && 'sessionId' in target && target.sessionId === m.id;
          return (
            <button key={m.id} type="button" role="radio" aria-checked={on} className={`${s.option} ${on ? s.optionOn : ''}`} onClick={() => setTarget({ sessionId: m.id })}>
              {w && <CategoryIcon category={w.category} size={28} />}
              <span className={s.optionMain}>
                <span className={s.optionTitle}>{workoutName(w, lang)}</span>
                <span className={s.optionSub}>
                  {[m.time, t(`status.${m.status}`), i === 0 ? t('import.suggested') : null].filter(Boolean).join(' · ')}
                </span>
              </span>
              {on ? <CheckCircle size={24} weight="fill" className={s.check} /> : <Circle size={24} className={s.uncheck} />}
            </button>
          );
        })}
        {(() => {
          const on = !!target && 'workoutId' in target;
          return (
            <div className={`${s.option} ${on ? s.optionOn : ''}`}>
              <button type="button" role="radio" aria-checked={on} className={s.optionBtn}
                onClick={() => setTarget({ workoutId: on && target && 'workoutId' in target ? target.workoutId : DEFAULT_IMPORT_WORKOUT[type] })}>
                <span className={s.optionMain}>
                  <span className={s.optionTitle}>{t('import.newEntry')}</span>
                  <span className={s.optionSub}>{matches.length ? t('import.newEntryHint') : t('import.noMatch')}</span>
                </span>
                {on ? <CheckCircle size={24} weight="fill" className={s.check} /> : <Circle size={24} className={s.uncheck} />}
              </button>
              {on && (
                <select className="field" aria-label={t('import.workout')}
                  value={target && 'workoutId' in target ? target.workoutId : ''}
                  onChange={(e) => setTarget({ workoutId: e.target.value })}>
                  {categoryWorkouts.map((w) => <option key={w.id} value={w.id}>{workoutName(w, lang)}</option>)}
                </select>
              )}
            </div>
          );
        })()}
      </div>

      <div className={s.actions}>
        <Button variant="primary" size="large" block onClick={accept} disabled={busy || !target || !hasValues}>
          {t('import.accept')}
        </Button>
        {!hasValues && <p className="caption" style={{ textAlign: 'center' }}>{t('import.needValue')}</p>}
      </div>
    </Page>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <div className={s.big}>
      <span className={`${s.bigValue} num`}>{value}</span>
      <span className={s.bigLabel}>{label}</span>
    </div>
  );
}
