import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { db } from './db';
import { todayISO } from './dates';
import type { Exercise, Lang, ScheduledSession, Workout, WorkoutLog } from './types';

export function useLang(): Lang {
  const { i18n } = useTranslation();
  return (i18n.language === 'en' ? 'en' : 'de') as Lang;
}

export function useWorkouts(): Workout[] | undefined {
  return useLiveQuery(async () => (await db.workouts.toArray()).filter((w) => !w.deleted));
}

/** Alle Workouts inkl. gelöschter (für Anzeige alter Termine). */
export function useWorkoutMap(): Map<string, Workout> {
  const all = useLiveQuery(() => db.workouts.toArray(), [], []);
  return useMemo(() => new Map(all.map((w) => [w.id, w])), [all]);
}

export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => !e.deleted));
}

export function useExerciseMap(): Map<string, Exercise> {
  const all = useLiveQuery(() => db.exercises.toArray(), [], []);
  return useMemo(() => new Map(all.map((e) => [e.id, e])), [all]);
}

export function useSessions(from: string, to: string): ScheduledSession[] | undefined {
  return useLiveQuery(
    async () => (await db.sessions.where('date').between(from, to, true, true).toArray()).filter((s) => !s.deleted),
    [from, to],
  );
}

export function useAllSessions(): ScheduledSession[] | undefined {
  return useLiveQuery(() => db.sessions.toArray());
}

export function useLogs(): WorkoutLog[] | undefined {
  return useLiveQuery(async () => (await db.logs.toArray()).filter((l) => !l.deleted));
}

export function useActive() {
  return useLiveQuery(() => db.active.get('active'));
}

/** Aktuelles Datum; aktualisiert sich um Mitternacht bzw. wenn die App wieder sichtbar wird. */
export function useToday(): string {
  const [today, setToday] = useState(todayISO());
  useEffect(() => {
    const tick = () => setToday(todayISO());
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return today;
}

/** Aktuelle Minute des Tages (für die Jetzt-Linie). */
export function useNowMinutes(): number {
  const calc = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [m, setM] = useState(calc);
  useEffect(() => {
    const id = window.setInterval(() => setM(calc()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return m;
}

export function useMediaQuery(q: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return match;
}

export const useIsWide = () => useMediaQuery('(min-width: 700px)');
