import type { SCHEMA_V1 } from './db';
import type {
  AppSettings,
  BodyWeightEntry,
  Exercise,
  ExerciseSet,
  FoodLogEntry,
  GoalPlan,
  Product,
  Profile,
  SessionExercise,
  SplitTemplate,
  WarmupEntry,
  WorkoutSession,
} from './types';

/*
 * The tables a backup holds, and how each is written to CSV. Every table is in the
 * JSON backup; `meta` (internal bookkeeping) has no CSV.
 */

export type TableName = keyof typeof SCHEMA_V1;

/** How a table's rows are keyed. */
export type KeyKind =
  /** The single row with id 1 (profile, settings). */
  | 'single'
  /** Auto-incremented number. */
  | 'auto'
  /** A text id (exercises). */
  | 'text'
  /** A text `key` (meta). */
  | 'meta';

export interface BackupTable {
  name: TableName;
  /** Name for people, e.g. "Food log". */
  label: string;
  key: KeyKind;
  /** File name of its CSV, without ".csv"; undefined when the table has no CSV. */
  csvFile?: string;
  /**
   * CSV columns in order. Fields a row has that aren't listed are added at the end, so
   * nothing is left out; `csvOmit` names internal fields that are never written.
   */
  csvColumns?: readonly string[];
  csvOmit?: readonly string[];
}

const PROFILE = [
  'id', 'name', 'sex', 'age', 'heightCm', 'weightKg', 'bodyFatPct', 'activityLevel', 'targetWeightKg',
  'createdAt', 'updatedAt',
] as const satisfies readonly (keyof Profile)[];

const BODY_WEIGHTS = ['id', 'date', 'weightKg', 'note', 'createdAt', 'updatedAt'] as const satisfies readonly (keyof BodyWeightEntry)[];

const GOAL_PLANS = [
  'id', 'planId', 'startDate', 'bmrFormula', 'bmrKcal', 'tdeeKcal', 'weightKg', 'proteinPerKg',
  'calorieGoal', 'proteinGoalG', 'carbsGoalG', 'fatGoalG', 'createdAt',
] as const satisfies readonly (keyof GoalPlan)[];

const PRODUCTS = [
  'id', 'name', 'brand', 'category', 'basisAmount', 'basisUnit', 'servingSize', 'servingUnit', 'servingLabel',
  'kcal', 'proteinG', 'carbsG', 'sugarsG', 'fatG', 'fibreG', 'sodiumMg', 'source', 'notes', 'useCount',
  'lastUsedAt', 'createdAt', 'updatedAt',
] as const satisfies readonly (keyof Product)[];

const FOOD_LOG = [
  'id', 'date', 'meal', 'productId', 'productName', 'brand', 'quantity', 'unit', 'servingLabel',
  'kcal', 'proteinG', 'carbsG', 'sugarsG', 'fatG', 'fibreG', 'sodiumMg', 'createdAt', 'updatedAt',
] as const satisfies readonly (keyof FoodLogEntry)[];

const EXERCISES = [
  'id', 'name', 'bodyPart', 'legRegion', 'primaryMuscle', 'secondaryMuscles', 'equipment', 'difficulty',
  'type', 'tracking', 'purpose', 'formCues', 'commonMistakes', 'isCustom', 'createdAt', 'updatedAt',
] as const satisfies readonly (keyof Exercise)[];

const SPLIT_TEMPLATES = ['id', 'name', 'program', 'bodyParts', 'isBuiltIn', 'createdAt'] as const satisfies readonly (keyof SplitTemplate)[];

const WORKOUT_SESSIONS = [
  'id', 'date', 'title', 'bodyParts', 'templateId', 'status', 'startedAt', 'endedAt', 'durationSec',
  'notes', 'createdAt', 'updatedAt',
] as const satisfies readonly (keyof WorkoutSession)[];

const SESSION_EXERCISES = [
  'id', 'sessionId', 'exerciseId', 'exerciseName', 'position', 'timerStartedAt', 'timerEndedAt',
  'durationSec', 'notes', 'createdAt',
] as const satisfies readonly (keyof SessionExercise)[];

const SETS = [
  'id', 'sessionId', 'sessionExerciseId', 'exerciseId', 'date', 'setNumber', 'setType', 'weightKg', 'reps',
  'durationSec', 'distanceKm', 'rpe', 'note', 'createdAt',
] as const satisfies readonly (keyof ExerciseSet)[];

const WARMUP_ENTRIES = [
  'id', 'sessionId', 'kind', 'exerciseId', 'name', 'durationMin', 'distanceKm', 'reps', 'kcal', 'note',
  'createdAt',
] as const satisfies readonly (keyof WarmupEntry)[];

const SETTINGS = [
  'id', 'theme', 'weightUnit', 'exerciseTimerEnabled', 'restTimerEnabled', 'restTimerSeconds',
  'restTimerSound', 'restTimerVibrate', 'onboardingComplete', 'lastBackupAt',
] as const satisfies readonly (keyof AppSettings)[];

/** Every table, in the order backups and CSV lists show them. */
export const BACKUP_TABLES: readonly BackupTable[] = [
  { name: 'profile', label: 'Profile', key: 'single', csvFile: 'profile', csvColumns: PROFILE },
  { name: 'bodyWeights', label: 'Body weight', key: 'auto', csvFile: 'body_weights', csvColumns: BODY_WEIGHTS },
  { name: 'goalPlans', label: 'Goal plans', key: 'auto', csvFile: 'goal_plans', csvColumns: GOAL_PLANS },
  { name: 'products', label: 'Products', key: 'auto', csvFile: 'products', csvColumns: PRODUCTS, csvOmit: ['nameKey'] },
  { name: 'foodLog', label: 'Food log', key: 'auto', csvFile: 'food_log', csvColumns: FOOD_LOG },
  { name: 'exercises', label: 'Exercises', key: 'text', csvFile: 'exercises', csvColumns: EXERCISES },
  { name: 'splitTemplates', label: 'Split templates', key: 'auto', csvFile: 'split_templates', csvColumns: SPLIT_TEMPLATES },
  {
    name: 'workoutSessions',
    label: 'Workouts',
    key: 'auto',
    csvFile: 'workout_sessions',
    csvColumns: WORKOUT_SESSIONS,
    csvOmit: ['restTimerEndsAt'],
  },
  { name: 'sessionExercises', label: 'Workout exercises', key: 'auto', csvFile: 'session_exercises', csvColumns: SESSION_EXERCISES },
  { name: 'sets', label: 'Sets', key: 'auto', csvFile: 'sets', csvColumns: SETS },
  { name: 'warmupEntries', label: 'Warm-ups', key: 'auto', csvFile: 'warmup_entries', csvColumns: WARMUP_ENTRIES },
  {
    name: 'settings',
    label: 'Settings',
    key: 'single',
    csvFile: 'settings',
    csvColumns: SETTINGS,
    csvOmit: ['dismissedGoalReview'],
  },
  { name: 'meta', label: 'App data', key: 'meta' },
];

/** Columns holding timestamps (ms), written to CSV as local date and time. */
export const TIMESTAMP_COLUMNS: ReadonlySet<string> = new Set([
  'createdAt',
  'updatedAt',
  'lastUsedAt',
  'startedAt',
  'endedAt',
  'timerStartedAt',
  'timerEndedAt',
  'restTimerEndsAt',
  'lastBackupAt',
]);
