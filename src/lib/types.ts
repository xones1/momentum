/**
 * Zentrales Datenmodell von Momentum.
 * Alle gespeicherten Datensätze tragen id/createdAt/updatedAt (für späteren Sync)
 * und werden beim Löschen nur als Tombstone markiert (deleted: true).
 */

export type Category = 'swim' | 'run' | 'strength' | 'posture' | 'mobility' | 'evening' | 'other';
export const CATEGORIES: Category[] = ['swim', 'run', 'strength', 'posture', 'mobility', 'evening', 'other'];

export type Lang = 'de' | 'en';
export type I18n = { de: string; en: string };

export interface SyncMeta {
  id: string;
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
  /** Geräte-ID der letzten Änderung – Tie-Breaker beim Sync (wird automatisch gesetzt). */
  updatedBy?: string;
}

export type Measure = 'reps' | 'time' | 'distance' | 'repsPerSide' | 'timePerSide';
export type Equipment = 'band' | 'wall' | 'chair' | 'step' | 'backpack' | 'fins' | 'pullbuoy' | 'none';

export interface Exercise extends SyncMeta {
  name: I18n;
  category: Category;
  measure: Measure;
  cue: I18n;
  tips?: I18n[];
  progression?: I18n;
  equipment?: Equipment[];
  /** Phase 2: Verweis auf eine Posen-Animation. */
  animationId?: string;
  isCustom: boolean;
}

export interface WorkoutTarget {
  reps?: number | [number, number];
  seconds?: number;
  meters?: number;
  minutes?: [number, number];
}

export interface WorkoutItem {
  id: string;
  exerciseId?: string;
  label?: I18n;
  sets: number;
  target: WorkoutTarget;
  restSeconds?: number;
  perSide?: boolean;
  optional?: boolean;
  /** Dauer im geführten Modus für Wiederholungs-Übungen (sonst Wdh. × 5 s). */
  guidedSeconds?: number;
  note?: I18n;
}

export type BlockType = 'single' | 'superset' | 'circuit';

export interface WorkoutBlock {
  id: string;
  title: I18n;
  type: BlockType;
  rounds?: number;
  items: WorkoutItem[];
}

/**
 * Regel, nach der sich ein Workout automatisch an den Plan anpasst
 * (Einstiegsphase, Progression langer Lauf, Kraul-Stufen).
 */
export type AutoRule = 'easyRun' | 'longRun' | 'swimLevel';

export interface WorkoutVariant {
  blocks: WorkoutBlock[];
  minimalBlocks: WorkoutBlock[];
}

export interface Workout extends SyncMeta {
  name: I18n;
  shortName?: I18n;
  category: Category;
  description?: I18n;
  /** Allgemeine Hinweise, die auf der Infoseite angezeigt werden. */
  tips?: I18n[];
  durationMin: [number, number];
  minimalDurationMin?: [number, number];
  blocks: WorkoutBlock[];
  minimalBlocks: WorkoutBlock[];
  variantsByLevel?: Record<number, WorkoutVariant>;
  autoRule?: AutoRule;
  /** Für Abend/Stretching/Haltung: geführter Modus empfohlen. */
  guidedRecommended?: boolean;
  /** Tägliche Mini-Gewohnheit: zählt nicht in Wochenquote und Streak. */
  habit?: boolean;
  isCustom: boolean;
}

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface RecurringPlanEntry extends SyncMeta {
  workoutId: string;
  weekday: Weekday;
  time?: string;
  durationMin?: number;
  /** Reihenfolge innerhalb eines Tages (für automatische Uhrzeiten). */
  order?: number;
  /** Einstiegsphase: erst ab dieser Programmwoche aktiv. */
  activeFromWeek?: number;
  /** Einstiegsphase: nur bis einschließlich dieser Programmwoche aktiv. */
  activeUntilWeek?: number;
  validFrom: string;
  validUntil?: string;
  alternativeWeekdays?: number[];
}

export type SessionStatus = 'planned' | 'done' | 'minimal' | 'skipped' | 'inProgress';

export interface ScheduledSession extends SyncMeta {
  date: string;
  time?: string;
  durationMin?: number;
  workoutId: string;
  source: 'plan' | 'manual';
  planEntryId?: string;
  /** Ursprungsdatum laut Plan – verhindert erneutes Erzeugen nach Verschieben. */
  originDate?: string;
  order?: number;
  status: SessionStatus;
  logId?: string;
}

export type Scale5 = 1 | 2 | 3 | 4 | 5;
export type CrawlFeel = 'hard' | 'doable' | 'easy';

export interface Rating {
  rpe?: number;
  energy?: Scale5;
  mood?: Scale5;
  motivation?: Scale5;
  sleep?: Scale5;
  fueled?: 'yes' | 'some' | 'no';
  pain?: { has: boolean; regions?: string[] };
  sportSpecific?: { swimTechnique?: Scale5; crawlFeel?: CrawlFeel; runLegs?: Scale5 };
  note?: string;
}

export interface WorkoutMetrics {
  distanceM?: number;
  durationS?: number;
  avgPaceSPerKm?: number;
  avgHr?: number;
  laps?: number;
  source: 'manual' | 'health';
}

export interface WorkoutLog extends SyncMeta {
  sessionId?: string;
  workoutId: string;
  /** Kopie der tatsächlich durchgeführten Blöcke (inkl. aufgelöster Stufe). */
  workoutSnapshot: Workout;
  variant: 'normal' | 'minimal';
  result: 'done' | 'minimal';
  date: string;
  startedAt: string;
  finishedAt: string;
  progress: Record<string, number>;
  metrics?: WorkoutMetrics;
  rating?: Rating;
  swimLevel?: number;
  /** true = ohne Trainingsablauf direkt als erledigt markiert. */
  quick?: boolean;
}

/** Ein laufendes Training (wird fortlaufend gespeichert, damit man fortsetzen kann). */
export interface ActiveTraining {
  id: 'active';
  sessionId?: string;
  workoutId: string;
  variant: 'normal' | 'minimal';
  guided: boolean;
  startedAt: string;
  /** Tipps pro Zeile (bei perSide zählt ein Satz nach zwei Tipps). */
  taps: Record<string, number>;
  skipped: string[];
  updatedAt: string;
}

export interface NutritionDay extends SyncMeta {
  date: string;
  breakfastOrShake: boolean;
  preWorkout: boolean | null;
  postWorkout: boolean | null;
  proteinMeals: 0 | 1 | 2 | 3 | 4;
  overall?: 'low' | 'ok' | 'good';
  note?: string;
}

export type ThemeMode = 'dark' | 'light' | 'auto';

export interface Settings {
  id: 'settings';
  updatedAt: string;
  onboarded: boolean;
  lang: Lang;
  theme: ThemeMode;
  accent: string;
  categoryColors: Record<Category, string>;
  weekStartsOn: 0 | 1;
  quotaGoal: number;
  startDate: string;
  calendarStartHour: number;
  calendarEndHour: number;
  /** Standard-Uhrzeit pro ISO-Wochentag (1 = Mo), leer = ganztägig. */
  defaultTimes: Partial<Record<Weekday, string>>;
  swimLevel: number;
  swimLevelChangedAt?: string;
  swimSuggestionDismissedAt?: string;
  longRunCapMin: number;
  pauseWeeks: string[];
  sound: boolean;
  speech: boolean;
  autoRest: boolean;
  icsWeeks: number;
  icsAlarmMin: number;
  deviceId: string;
}
