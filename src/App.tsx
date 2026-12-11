import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loadSettings, useSettings } from './lib/settings';
import { applyTheme } from './lib/theme';
import { ensureMaterialized } from './lib/actions';
import { setWriterDevice } from './lib/db';
import { startAutoSync } from './lib/sync';
import { Sidebar, TabBar } from './components/Nav';
import { ScopeDialog, ToastHost, UpdatePrompt } from './components/Overlays';
import { SessionDetailSheet } from './components/SessionSheets';
import { Onboarding } from './features/onboarding/Onboarding';
import { Home } from './features/home/Home';
import { CalendarPage } from './features/calendar/CalendarPage';
import { TrainOverview } from './features/train/TrainOverview';
import { WorkoutInfo } from './features/train/WorkoutInfo';
import { ActiveTrainingPage } from './features/train/ActiveTraining';
import { Library } from './features/workouts/Library';
import { WorkoutEditor } from './features/workouts/WorkoutEditor';
import { ExerciseEditor } from './features/workouts/ExerciseEditor';
import { HistoryList } from './features/history/HistoryList';
import { LogDetail } from './features/history/LogDetail';
import { SettingsPage } from './features/settings/SettingsPage';
import { AnimationGallery } from './features/settings/AnimationGallery';
import { RulesPage } from './features/rules/RulesPage';
import { ImportRoute } from './features/import/ImportPage';
import { ImportHandoff } from './features/import/ImportHandoff';
import s from './App.module.css';

export function App() {
  const settings = useSettings();
  const { i18n } = useTranslation();
  const [booted, setBooted] = useState(false);

  // Start: Einstellungen anlegen, Speicher dauerhaft anfordern, Termine erzeugen.
  useEffect(() => {
    (async () => {
      const st = await loadSettings();
      setWriterDevice(st.deviceId);
      try {
        await navigator.storage?.persist?.();
      } catch {
        /* nicht unterstützt – kein Problem */
      }
      await ensureMaterialized();
      setBooted(true);
    })();
    const onVisible = () => document.visibilityState === 'visible' && ensureMaterialized();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    if (!settings) return;
    applyTheme(settings);
    if (i18n.language !== settings.lang) i18n.changeLanguage(settings.lang);
    if (settings.theme !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const on = () => applyTheme(settings);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [settings, i18n]);

  if (!booted || !settings) return <div className={s.boot} />;
  // UpdatePrompt registriert den Service Worker – schon während des Onboardings,
  // damit die App nach dem ersten Aufruf sofort offline verfügbar ist.
  return (
    <>
      {settings.onboarded
        ? <MainApp />
        : window.location.hash.startsWith('#/import?')
          ? <ImportHandoff />
          : <Onboarding settings={settings} />}
      <UpdatePrompt />
    </>
  );
}

function MainApp() {
  // Sync (falls eingerichtet): beim Start, beim Verlassen, alle 5 min, wenn wieder online
  useEffect(() => startAutoSync(), []);
  return (
    <HashRouter>
      <Sidebar />
      <main className={s.main}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/train" element={<TrainOverview />} />
          <Route path="/train/w/:workoutId" element={<WorkoutInfo />} />
          <Route path="/train/active" element={<ActiveTrainingPage />} />
          <Route path="/workouts" element={<Library />} />
          <Route path="/workouts/w/:id" element={<WorkoutEditor />} />
          <Route path="/workouts/e/:id" element={<ExerciseEditor />} />
          <Route path="/history" element={<HistoryList />} />
          <Route path="/history/:logId" element={<LogDetail />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/animations" element={<AnimationGallery />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/import" element={<ImportRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TabBar />
      <SessionDetailSheet />
      <ScopeDialog />
      <ToastHost />
    </HashRouter>
  );
}
