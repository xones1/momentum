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

// ───────────── Geräte-Stempel für den Sync ─────────────
// Jede lokale Änderung bekommt `updatedBy = <Geräte-ID>`. Datensätze, die aus einem
// Sync/Backup übernommen werden, behalten den Stempel des Ursprungsgeräts.
let writerDevice: string | undefined;
let applyingRemote = 0;

export function setWriterDevice(id: string) {
  writerDevice = id;
}

/** Schreibt fremde Datensätze unverändert (ohne lokalen Geräte-Stempel). */
export async function withRemoteWrites<T>(fn: () => Promise<T>): Promise<T> {
  applyingRemote++;
  try {
    return await fn();
  } finally {
    applyingRemote--;
  }
}

for (const name of SYNC_TABLES) {
  const table = db.table(name);
  table.hook('creating', (_pk, obj: { updatedBy?: string }) => {
    if (!applyingRemote && writerDevice) obj.updatedBy = writerDevice;
  });
  table.hook('updating', (mods: object) => {
    if (applyingRemote || !writerDevice || 'updatedBy' in mods) return undefined;
    return { updatedBy: writerDevice };
  });
}
