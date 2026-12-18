import Dexie, { type EntityTable, type Table } from 'dexie';
import type {
  AppSettings,
  BodyWeightEntry,
  Exercise,
  ExerciseSet,
  FoodLogEntry,
  GoalPlan,
  MetaEntry,
  Product,
  Profile,
  SessionExercise,
  SplitTemplate,
  WarmupEntry,
  WorkoutSession,
} from './types';

export const DB_NAME = 'tracker';

/**
 * Schema version 1. Each entry lists a table's primary key, then its indexes:
 * `++id` auto-increments, `&` makes an index unique, `[a+b]` is a compound index.
 * Only indexed fields are listed; every other field is still stored.
 *
 * IndexedDB can't index booleans, so boolean fields (e.g. `isCustom`) are filtered in memory.
 */
export const SCHEMA_V1 = {
  profile: 'id',
  bodyWeights: '++id, &date',
  goalPlans: '++id, startDate',
  products: '++id, &nameKey, name, category, lastUsedAt, useCount',
  foodLog: '++id, date, [date+meal], productId',
  exercises: 'id, name, bodyPart, difficulty, equipment, type',
  splitTemplates: '++id, name',
  workoutSessions: '++id, date, status',
  sessionExercises: '++id, sessionId, exerciseId',
  sets: '++id, sessionExerciseId, sessionId, exerciseId, date',
  warmupEntries: '++id, sessionId',
  settings: 'id',
  meta: 'key',
} as const;

export class TrackerDB extends Dexie {
  profile!: Table<Profile, number>;
  bodyWeights!: EntityTable<BodyWeightEntry, 'id'>;
  goalPlans!: EntityTable<GoalPlan, 'id'>;
  products!: EntityTable<Product, 'id'>;
  foodLog!: EntityTable<FoodLogEntry, 'id'>;
  exercises!: Table<Exercise, string>;
  splitTemplates!: EntityTable<SplitTemplate, 'id'>;
  workoutSessions!: EntityTable<WorkoutSession, 'id'>;
  sessionExercises!: EntityTable<SessionExercise, 'id'>;
  sets!: EntityTable<ExerciseSet, 'id'>;
  warmupEntries!: EntityTable<WarmupEntry, 'id'>;
  settings!: Table<AppSettings, number>;
  meta!: Table<MetaEntry, string>;

  constructor(name: string = DB_NAME) {
    // No optimistic query cache: live queries always re-read from IndexedDB. The cache
    // could keep serving a stale result for a sorted, limited query after a change to a
    // field that isn't indexed (a finished workout kept showing as "in progress").
    super(name, { cache: 'disabled' });

    // Schema history. Never edit a version that has been released: add a new
    // version below it instead, with an .upgrade() step when existing rows must
    // change. Dexie runs the missing upgrades in order when the app opens.
    // See docs/schema.md → "Migrations".
    this.version(1).stores(SCHEMA_V1);
  }
}

/**
 * Tables with an auto-incremented `id?: number` report the key of a written row as
 * `number | undefined`. A written row always has one; this narrows the type.
 */
export function requireKey(key: number | undefined): number {
  if (key === undefined) throw new Error('The database did not return a key for the saved row.');
  return key;
}

/** The app's database. Tests create their own `TrackerDB` with a unique name. */
export const db = new TrackerDB();
