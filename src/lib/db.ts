/**
 * Lokale Datenbank (IndexedDB über Dexie).
 */
import Dexie, { type Table } from 'dexie';
import type {
  ActiveTraining, Exercise, NutritionDay, RecurringPlanEntry, ScheduledSession, Settings, Workout, WorkoutLog,
} from './types';
import { SEED_EXERCISES } from '../data/exercises';
import { SEED_WORKOUTS } from '../data/workouts';

export class MomentumDB extends Dexie {
  exercises!: Table<Exercise, string>;
  workouts!: Table<Workout, string>;
  plan!: Table<RecurringPlanEntry, string>;
  sessions!: Table<ScheduledSession, string>;
  logs!: Table<WorkoutLog, string>;
  nutrition!: Table<NutritionDay, string>;
  settings!: Table<Settings, string>;
  active!: Table<ActiveTraining, string>;

  constructor() {
    super('momentum');
    this.version(1).stores({
      exercises: 'id, category',
      workouts: 'id, category',
      plan: 'id, workoutId, weekday',
      sessions: 'id, date, planEntryId, workoutId, status',
      logs: 'id, date, sessionId, workoutId',
      nutrition: 'id, date',
      settings: 'id',
      active: 'id',
    });
    this.on('populate', (tx) => {
      tx.table('exercises').bulkAdd(SEED_EXERCISES);
      tx.table('workouts').bulkAdd(SEED_WORKOUTS);
    });
  }
}

export const db = new MomentumDB();

/** Tabellen, die gesichert/synchronisiert werden. */
export const SYNC_TABLES = ['exercises', 'workouts', 'plan', 'sessions', 'logs', 'nutrition'] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];
