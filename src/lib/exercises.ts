import type {
  BodyPart,
  Difficulty,
  Equipment,
  Exercise,
  ExerciseType,
  LegRegion,
  TrackingMode,
} from '../db/types';

/* ------------------------------------------------------------- Labels */

export const BODY_PARTS: readonly { value: BodyPart; label: string }[] = [
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'biceps', label: 'Biceps' },
  { value: 'triceps', label: 'Triceps' },
  { value: 'forearms', label: 'Forearms' },
  { value: 'legs', label: 'Legs' },
  { value: 'abs', label: 'Abs and core' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'full_body', label: 'Full body' },
];

export const LEG_REGIONS: readonly { value: LegRegion; label: string }[] = [
  { value: 'quads', label: 'Quads' },
  { value: 'hamstrings', label: 'Hamstrings' },
  { value: 'glutes', label: 'Glutes' },
  { value: 'calves', label: 'Calves' },
];

export const EQUIPMENT: readonly { value: Equipment; label: string }[] = [
  { value: 'barbell', label: 'Barbell' },
  { value: 'dumbbell', label: 'Dumbbell' },
  { value: 'machine', label: 'Machine' },
  { value: 'cable', label: 'Cable' },
  { value: 'bodyweight', label: 'Bodyweight' },
  { value: 'kettlebell', label: 'Kettlebell' },
  { value: 'band', label: 'Band' },
  { value: 'other', label: 'Other' },
];

export const DIFFICULTIES: readonly { value: Difficulty; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

export const EXERCISE_TYPES: readonly { value: ExerciseType; label: string }[] = [
  { value: 'compound', label: 'Compound' },
  { value: 'isolation', label: 'Isolation' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
];

export const TRACKING_MODES: readonly { value: TrackingMode; label: string }[] = [
  { value: 'weight_reps', label: 'Weight and reps' },
  { value: 'reps', label: 'Reps only' },
  { value: 'time', label: 'Time' },
  { value: 'distance_time', label: 'Distance and time' },
];

const labelOf = <T extends string>(options: readonly { value: T; label: string }[], value: T) =>
  options.find((option) => option.value === value)?.label ?? value;

export const bodyPartLabel = (value: BodyPart) => labelOf(BODY_PARTS, value);
export const legRegionLabel = (value: LegRegion) => labelOf(LEG_REGIONS, value);
export const equipmentLabel = (value: Equipment) => labelOf(EQUIPMENT, value);
export const difficultyLabel = (value: Difficulty) => labelOf(DIFFICULTIES, value);
export const exerciseTypeLabel = (value: ExerciseType) => labelOf(EXERCISE_TYPES, value);
export const trackingLabel = (value: TrackingMode) => labelOf(TRACKING_MODES, value);

/** "Legs (quads)" or "Chest". */
export function exerciseAreaLabel(exercise: Pick<Exercise, 'bodyPart' | 'legRegion'>): string {
  const part = bodyPartLabel(exercise.bodyPart);
  return exercise.legRegion ? `${part} (${legRegionLabel(exercise.legRegion).toLowerCase()})` : part;
}

/* ------------------------------------------------------ Built-in data */

/** A library entry as stored in the JSON files: an exercise without bookkeeping fields. */
export type LibraryExercise = Omit<Exercise, 'isCustom' | 'createdAt' | 'updatedAt'>;

const isOneOf = <T extends string>(options: readonly { value: T }[], value: unknown): value is T =>
  typeof value === 'string' && options.some((option) => option.value === value);

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const isTextList = (value: unknown, min: number, max: number, maxLength: number): value is string[] =>
  Array.isArray(value) &&
  value.length >= min &&
  value.length <= max &&
  value.every((item) => isText(item, maxLength));

/**
 * Checks the built-in library and returns it typed. Throws on the first problem, naming
 * the exercise, so a mistake in the JSON is caught by the tests rather than in the app.
 */
export function parseExerciseLibrary(raw: readonly unknown[]): LibraryExercise[] {
  const ids = new Set<string>();
  return raw.map((entry, index) => {
    const item = entry as Record<string, unknown>;
    const where = `exercise ${index} (${String(item?.id)})`;
    const fail = (problem: string): never => {
      throw new Error(`Exercise library: ${where}: ${problem}`);
    };
    if (typeof item !== 'object' || item === null) fail('not an object');
    if (typeof item.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.id)) fail('id must be a slug');
    if (ids.has(item.id as string)) fail('duplicate id');
    ids.add(item.id as string);
    if (!isText(item.name, 60)) fail('name');
    if (!isOneOf(BODY_PARTS, item.bodyPart)) fail('bodyPart');
    if (item.bodyPart === 'legs' ? !isOneOf(LEG_REGIONS, item.legRegion) : item.legRegion !== undefined) {
      fail('legRegion (required for legs only)');
    }
    if (!isText(item.primaryMuscle, 40)) fail('primaryMuscle');
    if (!isTextList(item.secondaryMuscles, 0, 6, 40)) fail('secondaryMuscles');
    if (!isOneOf(EQUIPMENT, item.equipment)) fail('equipment');
    if (!isOneOf(DIFFICULTIES, item.difficulty)) fail('difficulty');
    if (!isOneOf(EXERCISE_TYPES, item.type)) fail('type');
    if (!isOneOf(TRACKING_MODES, item.tracking)) fail('tracking');
    if (!isText(item.purpose, 300)) fail('purpose');
    if (!isTextList(item.formCues, 3, 6, 150)) fail('formCues (3–6)');
    if (!isTextList(item.commonMistakes, 2, 4, 150)) fail('commonMistakes (2–4)');
    return item as unknown as LibraryExercise;
  });
}

/** Built-in library entries as database rows. */
export function toExerciseRows(library: readonly LibraryExercise[], now: Date): Exercise[] {
  return library.map((entry) => ({
    ...entry,
    isCustom: false,
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
  }));
}

/* ------------------------------------------------------------ Listing */

export interface ExerciseFilter {
  query?: string;
  bodyPart?: BodyPart | 'all';
  equipment?: Equipment | 'all';
  difficulty?: Difficulty | 'all';
}

const DIFFICULTY_ORDER: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const BODY_PART_ORDER = new Map(BODY_PARTS.map((part, index) => [part.value, index]));

function comparable(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Same name, ignoring case, accents and punctuation ("Push-up" = "push up"). */
export function sameExerciseName(a: string, b: string): boolean {
  return comparable(a) === comparable(b);
}

/**
 * Filters exercises and sorts them by body part, then difficulty, then name. Every word
 * of the query must appear in the name or the muscles worked.
 */
export function filterExercises(exercises: readonly Exercise[], filter: ExerciseFilter = {}): Exercise[] {
  const words = comparable(filter.query ?? '').split(' ').filter(Boolean);
  return exercises
    .filter((exercise) => {
      if (filter.bodyPart && filter.bodyPart !== 'all' && exercise.bodyPart !== filter.bodyPart) return false;
      if (filter.equipment && filter.equipment !== 'all' && exercise.equipment !== filter.equipment) return false;
      if (filter.difficulty && filter.difficulty !== 'all' && exercise.difficulty !== filter.difficulty) return false;
      const haystack = comparable(
        [exercise.name, exercise.primaryMuscle, ...exercise.secondaryMuscles, exercise.legRegion ?? ''].join(' '),
      );
      return words.every((word) => haystack.includes(word));
    })
    .sort(
      (a, b) =>
        (BODY_PART_ORDER.get(a.bodyPart) ?? 0) - (BODY_PART_ORDER.get(b.bodyPart) ?? 0) ||
        DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty] ||
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );
}
