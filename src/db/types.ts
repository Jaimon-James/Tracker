/**
 * Data model for the Tracker app, stored in the browser's IndexedDB through Dexie.
 * Tables, indexes and the migration policy are documented in docs/schema.md.
 *
 * Conventions
 * - Weights are always stored in kilograms; the kg/lb setting only changes what is displayed.
 * - `ISODate` values are local calendar dates ("2026-12-17"), so a day means the user's day.
 * - Rows that copy data from another table (e.g. a food-log entry copies a product's
 *   nutrients) keep that copy on purpose: editing or deleting the source never changes history.
 */

/** A local calendar date in ISO format, e.g. "2026-12-17". */
export type ISODate = string;
/** Milliseconds since the Unix epoch. */
export type Timestamp = number;

/* ------------------------------------------------------------------ Profile */

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

/** The single user profile, always stored with id 1. */
export interface Profile {
  id: 1;
  name?: string;
  sex: Sex;
  age: number;
  heightCm: number;
  /** Current body weight; follows the latest body-weight log entry. */
  weightKg: number;
  bodyFatPct?: number;
  activityLevel?: ActivityLevel;
  targetWeightKg?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Body-weight log: at most one measurement per day. */
export interface BodyWeightEntry {
  id?: number;
  date: ISODate;
  weightKg: number;
  note?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/* -------------------------------------------------------------- Goal plans */

export type PlanId =
  | 'aggressive_cut'
  | 'moderate_cut'
  | 'mild_cut'
  | 'maintenance'
  | 'lean_bulk'
  | 'bulk';

export type BmrFormula = 'mifflin_st_jeor' | 'katch_mcardle';

/**
 * A goal plan applied from `startDate`. The goals for any day come from the latest
 * plan that started on or before that day, so past days keep the goals they had.
 */
export interface GoalPlan {
  id?: number;
  planId: PlanId;
  startDate: ISODate;
  bmrFormula: BmrFormula;
  bmrKcal: number;
  tdeeKcal: number;
  /** Body weight the goals were calculated from. */
  weightKg: number;
  proteinPerKg: number;
  calorieGoal: number;
  proteinGoalG: number;
  carbsGoalG?: number;
  fatGoalG?: number;
  createdAt: Timestamp;
}

/* ---------------------------------------------------------------- Products */

export type ProductCategory = 'food' | 'drink' | 'supplement';
/** What a product's nutrient values refer to: grams, millilitres or servings. */
export type BasisUnit = 'g' | 'ml' | 'serving';
/** Unit of a logged quantity. */
export type QuantityUnit = BasisUnit;

/** Nutrient amounts. Energy and protein are required; labels vary for the rest. */
export interface Nutrients {
  kcal: number;
  proteinG: number;
  carbsG?: number;
  sugarsG?: number;
  fatG?: number;
  fibreG?: number;
  sodiumMg?: number;
}

export interface Product extends Nutrients {
  id?: number;
  name: string;
  brand?: string;
  /** Normalised "name|brand" with a unique index, so the same product can't be saved twice. */
  nameKey: string;
  category: ProductCategory;
  /** The nutrient values are per `basisAmount` of `basisUnit`: per 100 g, per 100 ml or per 1 serving. */
  basisAmount: number;
  basisUnit: BasisUnit;
  /** Size of one serving, e.g. 30 g for "1 scoop (30 g)". */
  servingSize?: number;
  servingUnit?: 'g' | 'ml';
  /** How a serving is described, e.g. "1 scoop". */
  servingLabel?: string;
  source: 'manual' | 'scan';
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastUsedAt?: Timestamp;
  /** How many times the product has been logged; drives the "frequent" list. */
  useCount: number;
}

/* ---------------------------------------------------------------- Food log */

export type MealType =
  | 'breakfast'
  | 'lunch'
  | 'snack'
  | 'dinner'
  | 'pre_workout'
  | 'post_workout';

/**
 * One logged food. The nutrient values are the totals for the logged quantity,
 * copied when the entry is saved.
 */
export interface FoodLogEntry extends Nutrients {
  id?: number;
  date: ISODate;
  meal: MealType;
  productId?: number;
  productName: string;
  brand?: string;
  /** The product's serving description when logged, e.g. "1 scoop", to show "2 × 1 scoop". */
  servingLabel?: string;
  quantity: number;
  unit: QuantityUnit;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/* --------------------------------------------------------------- Exercises */

export type BodyPart =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'legs'
  | 'abs'
  | 'cardio'
  | 'full_body';

/** Finer grouping for leg exercises. */
export type LegRegion = 'quads' | 'hamstrings' | 'glutes' | 'calves';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'kettlebell'
  | 'band'
  | 'other';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type ExerciseType = 'compound' | 'isolation' | 'cardio' | 'mobility';
/** Which fields a set of the exercise records. */
export type TrackingMode = 'weight_reps' | 'reps' | 'time' | 'distance_time';

export interface Exercise {
  /** A slug for built-in exercises ("barbell-bench-press"); "custom-…" for the user's own. */
  id: string;
  name: string;
  bodyPart: BodyPart;
  legRegion?: LegRegion;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: Equipment;
  difficulty: Difficulty;
  type: ExerciseType;
  tracking: TrackingMode;
  /** One or two lines on what the exercise is for. */
  purpose: string;
  formCues: string[];
  commonMistakes: string[];
  isCustom: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** A named day split, e.g. "Push" = chest + shoulders + triceps. */
export interface SplitTemplate {
  id?: number;
  name: string;
  bodyParts: BodyPart[];
  /** The program a built-in template belongs to ("Push/Pull/Legs"); "Custom" for the user's own. */
  program: string;
  isBuiltIn: boolean;
  createdAt: Timestamp;
}

/* ---------------------------------------------------------------- Workouts */

export type SessionStatus = 'in_progress' | 'completed';

export interface WorkoutSession {
  id?: number;
  date: ISODate;
  title: string;
  bodyParts: BodyPart[];
  templateId?: number;
  status: SessionStatus;
  /** When the first exercise started; the total duration runs from here to `endedAt`. */
  startedAt?: Timestamp;
  endedAt?: Timestamp;
  /** Total duration in seconds: measured, or typed in when logging after the workout. */
  durationSec?: number;
  /** When the current rest between sets ends; cleared when skipped. */
  restTimerEndsAt?: Timestamp;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** An exercise performed within a session. */
export interface SessionExercise {
  id?: number;
  sessionId: number;
  exerciseId: string;
  /** Copied so the session still reads correctly if a custom exercise is deleted. */
  exerciseName: string;
  /** Order within the session, starting at 1. */
  position: number;
  /** Optional per-exercise timer (Settings → Exercise timer). */
  timerStartedAt?: Timestamp;
  timerEndedAt?: Timestamp;
  durationSec?: number;
  notes?: string;
  createdAt: Timestamp;
}

export type SetType = 'warmup' | 'working' | 'drop' | 'failure';

export interface ExerciseSet {
  id?: number;
  sessionId: number;
  sessionExerciseId: number;
  /** Copied from the session exercise so "last time" and PR lookups need one query. */
  exerciseId: string;
  /** Copied from the session. */
  date: ISODate;
  /** Order within the exercise, starting at 1. */
  setNumber: number;
  setType: SetType;
  weightKg?: number;
  reps?: number;
  durationSec?: number;
  distanceKm?: number;
  /** Rate of perceived exertion, 1–10. */
  rpe?: number;
  note?: string;
  createdAt: Timestamp;
}

export type WarmupKind = 'cardio' | 'mobility';

/** Warm-up activity logged at the start of a session (warm-up sets live in `sets`). */
export interface WarmupEntry {
  id?: number;
  sessionId: number;
  kind: WarmupKind;
  /** Library exercise, when picked from the library. */
  exerciseId?: string;
  name: string;
  durationMin?: number;
  distanceKm?: number;
  reps?: number;
  kcal?: number;
  note?: string;
  createdAt: Timestamp;
}

/* ---------------------------------------------------------------- Settings */

export type ThemePreference = 'system' | 'light' | 'dark';
export type WeightUnit = 'kg' | 'lb';

/** App settings, a single row with id 1. */
export interface AppSettings {
  id: 1;
  theme: ThemePreference;
  weightUnit: WeightUnit;
  /** Per-exercise timer. Off by default, because workouts are often logged afterwards. */
  exerciseTimerEnabled: boolean;
  restTimerEnabled: boolean;
  restTimerSeconds: number;
  restTimerSound: boolean;
  restTimerVibrate: boolean;
  onboardingComplete: boolean;
  /**
   * A goal update the user chose not to apply ("Keep current goals"), so it isn't
   * offered again until the numbers change. See goalReview() in lib/goalPlans.ts.
   */
  dismissedGoalReview?: string;
  lastBackupAt?: Timestamp;
}

/** Internal bookkeeping, e.g. which version of the built-in seed data is installed. */
export interface MetaEntry {
  key: string;
  value: unknown;
}
