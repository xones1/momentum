/**
 * Einstellungen (Basis): Sprache, Erscheinungsbild, Farben, Plan, Kalender, Training,
 * Kalender-Export, Backup.
 */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { CaretRight, DownloadSimple, LockSimple, UploadSimple } from '@phosphor-icons/react';
import { useSettings, updateSettings, DEFAULT_ACCENT, DEFAULT_CATEGORY_COLORS } from '../../lib/settings';
import { useLang, useToday, useWorkoutMap } from '../../lib/hooks';
import { useUI } from '../../lib/ui';
import { changeDefaultTimes, completeOnboarding, downloadFile, exportBackup, importBackup, resolveFor, setSwimLevel, type BackupFile } from '../../lib/actions';
import { addDaysISO, weekStartISO } from '../../lib/dates';
import { buildIcs } from '../../lib/ics';
import { db } from '../../lib/db';
import { fmtDate, fmtSetsTarget, itemName, workoutName } from '../../lib/format';
import { CATEGORIES, type Lang, type Settings, type ThemeMode, type Weekday } from '../../lib/types';
import { Button, Group, Page, PageHeader, Row, Segmented, SectionTitle, Stepper, Switch } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { PassphraseSheet, SyncSection } from './SyncSection';
import { decryptText, encryptText, type Envelope } from '../../lib/crypto';
import s from './Settings.module.css';

const ACCENTS = ['#FF5A1F', '#FF2D55', '#FFB020', '#2DB36B', '#2F7CF6', '#8E6CF0'];
const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const today = useToday();
  const workouts = useWorkoutMap();
  const toast = useUI((st) => st.showToast);
  const fileRef = useRef<HTMLInputElement>(null);
  const [timesOpen, setTimesOpen] = useState(false);
  const [restart, setRestart] = useState(false);
  const [restartDate, setRestartDate] = useState(today);
  const [passSheet, setPassSheet] = useState<{ mode: 'export' } | { mode: 'import'; env: Envelope } | null>(null);

  if (!settings) return null;
  const set = (p: Partial<Settings>) => updateSettings(p);
  const thisWeek = weekStartISO(today, settings.weekStartsOn);

  const exportIcs = async () => {
    const to = addDaysISO(today, settings.icsWeeks * 7);
    const [list, exercises] = await Promise.all([db.sessions.where('date').between(today, to, true, true).toArray(), db.exercises.toArray()]);
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    const events = list.filter((x) => !x.deleted).flatMap((x) => {
      const w = workouts.get(x.workoutId);
      if (!w) return [];
      const r = resolveFor(w, settings, x.date);
      const desc = r.blocks.flatMap((b) => b.items.map((i) => `${itemName(i, exMap, lang)} ${fmtSetsTarget(i)}`.trim())).join('\n');
      return [{ uid: x.id, date: x.date, time: x.time, durationMin: x.durationMin ?? r.durationMin[1], title: workoutName(w, lang), description: desc, updatedAt: x.updatedAt }];
    });
    downloadFile('momentum.ics', buildIcs(events, settings.icsAlarmMin), 'text/calendar;charset=utf-8');
    toast(t('calendar.exportDone'));
  };

  const exportJson = async (passphrase?: string) => {
    const data = JSON.stringify(await exportBackup(), null, passphrase ? undefined : 2);
    if (passphrase) {
      const env = await encryptText(data, passphrase);
      downloadFile(`momentum-backup-${today}.enc.json`, JSON.stringify(env), 'application/json');
    } else {
      downloadFile(`momentum-backup-${today}.json`, data, 'application/json');
    }
  };

  const applyBackup = async (data: BackupFile) => {
    const n = await importBackup(data);
    toast(t('settings.imported', { count: n }));
  };

  const importJson = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as BackupFile | Envelope;
      // Verschlüsseltes Backup → erst nach der Passphrase fragen
      if ('kdf' in data) setPassSheet({ mode: 'import', env: data });
      else await applyBackup(data);
    } catch {
      toast(t('settings.importFailed'));
    }
  };

  const onPassphrase = async (pass: string): Promise<string | null> => {
    if (passSheet?.mode === 'export') {
      await exportJson(pass);
      return null;
    }
    if (passSheet?.mode === 'import') {
      let text: string;
      try {
        text = await decryptText(passSheet.env, pass);
      } catch {
        return t('settings.backupWrongPass');
      }
      try {
        await applyBackup(JSON.parse(text) as BackupFile);
      } catch {
        toast(t('settings.importFailed'));
      }
    }
    return null;
  };

  return (
    <Page>
      <PageHeader back={{ label: t('tabs.home'), to: '/' }} title={t('settings.title')} />

      <SectionTitle>{t('settings.general')}</SectionTitle>
      <Group>
        <Row title={t('settings.language')} trailing={
          <div className={s.seg}>
            <Segmented value={settings.lang} onChange={(l: Lang) => { i18n.changeLanguage(l); set({ lang: l }); }}
              options={[{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }]} />
          </div>
        } />
        <Row title={t('settings.appearance')} trailing={
          <div className={s.seg}>
            <Segmented value={settings.theme} onChange={(v: ThemeMode) => set({ theme: v })}
              options={[{ value: 'dark', label: t('settings.dark') }, { value: 'light', label: t('settings.light') }, { value: 'auto', label: t('settings.auto') }]} />
          </div>
        } />
        <Row title={t('settings.accent')} trailing={
          <div className={s.swatches}>
            {ACCENTS.map((c) => (
              <button key={c} type="button" className={`${s.swatch} ${settings.accent.toUpperCase() === c ? s.swatchActive : ''}`}
                style={{ background: c }} aria-label={c} aria-pressed={settings.accent.toUpperCase() === c} onClick={() => set({ accent: c })} />
            ))}
          </div>
        } />
      </Group>

      <SectionTitle>{t('settings.categoryColors')}</SectionTitle>
      <Group>
        {CATEGORIES.map((c) => (
          <Row key={c} title={t(`cat.${c}`)} trailing={
            <input type="color" className={s.color} aria-label={t(`cat.${c}`)} value={settings.categoryColors[c]}
              onChange={(e) => set({ categoryColors: { ...settings.categoryColors, [c]: e.target.value } })} />
          } />
        ))}
        <Row title={<span style={{ color: 'var(--accent)' }}>{t('settings.resetColors')}</span>}
          onClick={() => set({ categoryColors: { ...DEFAULT_CATEGORY_COLORS }, accent: DEFAULT_ACCENT })} />
      </Group>

      <SectionTitle>{t('settings.plan')}</SectionTitle>
      <Group>
        <Row title={t('settings.startDate')} value={fmtDate(settings.startDate, lang === 'de' ? 'd. MMM yyyy' : 'd MMM yyyy', lang)} />
        <Row title={t('settings.weekStart')} trailing={
          <div className={s.seg}>
            <Segmented value={settings.weekStartsOn} onChange={(v: 0 | 1) => set({ weekStartsOn: v })}
              options={[{ value: 1, label: t('settings.monday') }, { value: 0, label: t('settings.sunday') }]} />
          </div>
        } />
        <Row title={t('settings.goal')} trailing={
          <Stepper value={Math.round(settings.quotaGoal * 100)} min={50} max={100} step={5} label={t('settings.goal')}
            format={(v) => `${v} %`} onChange={(v) => set({ quotaGoal: v / 100 })} />
        } />
        <Row title={t('settings.defaultTimes')} chevron onClick={() => setTimesOpen(true)}
          value={Object.keys(settings.defaultTimes).length ? `${Object.keys(settings.defaultTimes).length}/7` : t('common.none')} />
        <Row title={t('settings.swimLevel')} trailing={
          <Stepper value={settings.swimLevel} min={1} max={6} label={t('settings.swimLevel')} onChange={(v) => setSwimLevel(v)} />
        } />
        <Row title={t('settings.longRunCap')} trailing={
          <Stepper value={settings.longRunCapMin} min={60} max={180} step={5} label={t('settings.longRunCap')} onChange={(v) => set({ longRunCapMin: v })} />
        } />
        <Row title={t('settings.restartOnboarding')} chevron onClick={() => setRestart(true)} />
      </Group>

      <SectionTitle>{t('settings.pauseWeeks')}</SectionTitle>
      <Group>
        {settings.pauseWeeks.length === 0 && <Row title={<span className="muted">{t('settings.noPause')}</span>} />}
        {[...settings.pauseWeeks].sort().map((w) => (
          <Row key={w} title={t('history.weekOf', { date: fmtDate(w, lang === 'de' ? 'd. MMM yyyy' : 'd MMM yyyy', lang) })}
            trailing={<Button variant="plain" size="small" onClick={() => set({ pauseWeeks: settings.pauseWeeks.filter((x) => x !== w) })}>{t('calendar.pauseOff')}</Button>} />
        ))}
        {!settings.pauseWeeks.includes(thisWeek) && (
          <Row title={<span style={{ color: 'var(--accent)' }}>{t('settings.addPause')}</span>} onClick={() => set({ pauseWeeks: [...settings.pauseWeeks, thisWeek] })} />
        )}
      </Group>
      <p className="caption">{t('settings.pauseWeeksHint')}</p>

      <SectionTitle>{t('settings.calendar')}</SectionTitle>
      <Group>
        <Row title={`${t('settings.calendarRange')} ${t('settings.from')}`} trailing={
          <Stepper value={settings.calendarStartHour} min={0} max={settings.calendarEndHour - 4} label={t('settings.from')}
            format={(v) => `${String(v).padStart(2, '0')}:00`} onChange={(v) => set({ calendarStartHour: v })} />
        } />
        <Row title={`${t('settings.calendarRange')} ${t('settings.to')}`} trailing={
          <Stepper value={settings.calendarEndHour} min={settings.calendarStartHour + 4} max={24} label={t('settings.to')}
            format={(v) => `${String(v).padStart(2, '0')}:00`} onChange={(v) => set({ calendarEndHour: v })} />
        } />
      </Group>

      <SectionTitle>{t('settings.training')}</SectionTitle>
      <Group>
        <Row title={t('settings.sound')} trailing={<Switch checked={settings.sound} onChange={(v) => set({ sound: v })} label={t('settings.sound')} />} />
        <Row title={t('settings.speech')} trailing={<Switch checked={settings.speech} onChange={(v) => set({ speech: v })} label={t('settings.speech')} />} />
        <Row title={t('settings.autoRest')} trailing={<Switch checked={settings.autoRest} onChange={(v) => set({ autoRest: v })} label={t('settings.autoRest')} />} />
      </Group>

      <SectionTitle>{t('settings.export')}</SectionTitle>
      <Group>
        <Row title={t('settings.exportWeeks')} trailing={<Stepper value={settings.icsWeeks} min={1} max={12} label={t('settings.exportWeeks')} onChange={(v) => set({ icsWeeks: v })} />} />
        <Row title={t('settings.exportAlarm')} trailing={<Stepper value={settings.icsAlarmMin} min={0} max={240} step={5} label={t('settings.exportAlarm')} onChange={(v) => set({ icsAlarmMin: v })} />} />
        <Row leading={<DownloadSimple size={20} />} title={<span style={{ color: 'var(--accent)' }}>{t('settings.exportNow')}</span>} onClick={exportIcs} />
      </Group>

      <SyncSection />

      <SectionTitle>{t('settings.data')}</SectionTitle>
      <Group>
        <Row leading={<DownloadSimple size={20} />} title={t('settings.backupExport')} onClick={() => exportJson()} />
        <Row leading={<LockSimple size={20} />} title={t('settings.backupExportEnc')} onClick={() => setPassSheet({ mode: 'export' })} />
        <Row leading={<UploadSimple size={20} />} title={t('settings.backupImport')} onClick={() => fileRef.current?.click()} />
      </Group>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) importJson(f);
        e.target.value = '';
      }} />
      <p className="caption">{t('settings.backupHint')} {t('settings.storage')}</p>

      <SectionTitle>{t('settings.info')}</SectionTitle>
      <Group>
        <Row title={t('settings.rules')} trailing={<CaretRight size={16} weight="bold" style={{ color: 'var(--text-3)' }} />} onClick={() => nav('/rules')} />
        <Row title={t('figure.gallery')} trailing={<CaretRight size={16} weight="bold" style={{ color: 'var(--text-3)' }} />} onClick={() => nav('/settings/animations')} />
        <Row title="Momentum" value={t('settings.version', { v: __APP_VERSION__ })} />
      </Group>
      <p className={s.tagline}>{t('app.tagline')}</p>

      {passSheet && (
        <PassphraseSheet
          confirm={passSheet.mode === 'export'}
          title={t(passSheet.mode === 'export' ? 'settings.backupExportEnc' : 'settings.backupImport')}
          text={t(passSheet.mode === 'export' ? 'settings.backupEncText' : 'settings.backupDecText')}
          onSubmit={onPassphrase}
          onClose={() => setPassSheet(null)}
        />
      )}

      {timesOpen && <DefaultTimesSheet initial={settings.defaultTimes} onClose={() => setTimesOpen(false)} />}

      <Sheet open={restart} onClose={() => setRestart(false)} title={t('settings.restartOnboarding')}
        footer={<>
          <Button block onClick={() => setRestart(false)}>{t('common.cancel')}</Button>
          <Button variant="primary" block onClick={async () => { await completeOnboarding({ lang: settings.lang, startDate: restartDate, defaultTimes: settings.defaultTimes }); setRestart(false); }}>{t('common.save')}</Button>
        </>}>
        <p className="muted" style={{ marginTop: 0 }}>{t('settings.restartConfirm')}</p>
        <label className="label" htmlFor="rs-date">{t('onboarding.startDate')}</label>
        <input id="rs-date" className="field" type="date" value={restartDate} onChange={(e) => e.target.value && setRestartDate(e.target.value)} />
      </Sheet>
    </Page>
  );
}

function DefaultTimesSheet({ initial, onClose }: { initial: Settings['defaultTimes']; onClose: () => void }) {
  const { t } = useTranslation();
  const [times, setTimes] = useState(initial);
  return (
    <Sheet open onClose={onClose} title={t('settings.defaultTimes')}
      footer={<>
        <Button block onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" block onClick={async () => { await changeDefaultTimes(times); onClose(); }}>{t('common.save')}</Button>
      </>}>
      <p className="caption" style={{ marginTop: 0 }}>{t('settings.defaultTimesHint')}</p>
      <Group>
        {WEEKDAYS.map((wd) => (
          <Row key={wd} title={t(`weekday.${wd}`)} trailing={
            <div className={s.timeCell}>
              {times[wd] !== undefined && (
                <input className={`field ${s.timeInput}`} type="time" step={300} value={times[wd]} aria-label={t(`weekday.${wd}`)}
                  onChange={(e) => setTimes({ ...times, [wd]: e.target.value })} />
              )}
              <Switch label={t(`weekday.${wd}`)} checked={times[wd] !== undefined} onChange={(on) => {
                const next = { ...times };
                if (on) next[wd] = wd >= 6 ? '10:00' : '18:00';
                else delete next[wd];
                setTimes(next);
              }} />
            </div>
          } />
        ))}
      </Group>
    </Sheet>
  );
}
