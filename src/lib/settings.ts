import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { nowISO, todayISO } from './dates';
import type { Settings } from './types';

export const DEFAULT_CATEGORY_COLORS: Settings['categoryColors'] = {
  swim: '#2F7CF6',
  run: '#2DB36B',
  strength: '#E5A93A',
  posture: '#1FB5A8',
  mobility: '#8E6CF0',
  evening: '#4C5BD4',
  other: '#8E8E93',
};

export const DEFAULT_ACCENT = '#FF5A1F';

export function defaultSettings(): Settings {
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'de';
  return {
    id: 'settings',
    updatedAt: nowISO(),
    onboarded: false,
    lang: nav.toLowerCase().startsWith('en') ? 'en' : 'de',
    theme: 'dark',
    accent: DEFAULT_ACCENT,
    categoryColors: { ...DEFAULT_CATEGORY_COLORS },
    weekStartsOn: 1,
    quotaGoal: 0.8,
    startDate: todayISO(),
    calendarStartHour: 6,
    calendarEndHour: 23,
    defaultTimes: {},
    swimLevel: 1,
    longRunCapMin: 90,
    pauseWeeks: [],
    sound: true,
    speech: true,
    autoRest: true,
    icsWeeks: 8,
    icsAlarmMin: 30,
    deviceId: Math.random().toString(36).slice(2, 10),
  };
}

export async function loadSettings(): Promise<Settings> {
  const s = await db.settings.get('settings');
  if (s) return { ...defaultSettings(), ...s };
  const fresh = defaultSettings();
  await db.settings.put(fresh);
  return fresh;
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const current = await loadSettings();
  await db.settings.put({ ...current, ...patch, updatedAt: nowISO() });
}

/** Reaktive Einstellungen (undefined, solange geladen wird). */
export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => {
    const s = await db.settings.get('settings');
    return s ? { ...defaultSettings(), ...s } : undefined;
  });
}
