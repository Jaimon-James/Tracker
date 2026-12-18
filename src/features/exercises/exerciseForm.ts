import type { ExerciseInput } from '../../db/exercises';
import type {
  BodyPart,
  Difficulty,
  Equipment,
  Exercise,
  ExerciseType,
  LegRegion,
  TrackingMode,
} from '../../db/types';

/** The custom-exercise form as typed. Lists are text: muscles comma-separated, cues one per line. */
export interface ExerciseFormValues {
  name: string;
  bodyPart: BodyPart;
  legRegion: LegRegion;
  primaryMuscle: string;
  secondaryMuscles: string;
  equipment: Equipment;
  difficulty: Difficulty;
  type: ExerciseType;
  tracking: TrackingMode;
  purpose: string;
  formCues: string;
  commonMistakes: string;
}

export type ExerciseField = keyof ExerciseFormValues;
export type ExerciseFormErrors = Partial<Record<ExerciseField, string>>;

export const EXERCISE_FIELDS: readonly ExerciseField[] = [
  'name',
  'bodyPart',
  'legRegion',
  'equipment',
  'difficulty',
  'type',
  'tracking',
  'primaryMuscle',
  'secondaryMuscles',
  'purpose',
  'formCues',
  'commonMistakes',
];

export const exerciseFieldId = (field: ExerciseField) => `exercise-${field}`;

export const LIMITS = {
  name: 60,
  muscle: 40,
  secondaryCount: 6,
  purpose: 300,
  line: 150,
  cues: 8,
  mistakes: 6,
} as const;

export const EMPTY_EXERCISE_FORM: ExerciseFormValues = {
  name: '',
  bodyPart: 'chest',
  legRegion: 'quads',
  primaryMuscle: '',
  secondaryMuscles: '',
  equipment: 'dumbbell',
  difficulty: 'beginner',
  type: 'compound',
  tracking: 'weight_reps',
  purpose: '',
  formCues: '',
  commonMistakes: '',
};

export function exerciseToFormValues(exercise: Exercise): ExerciseFormValues {
  return {
    name: exercise.name,
    bodyPart: exercise.bodyPart,
    legRegion: exercise.legRegion ?? 'quads',
    primaryMuscle: exercise.primaryMuscle,
    secondaryMuscles: exercise.secondaryMuscles.join(', '),
    equipment: exercise.equipment,
    difficulty: exercise.difficulty,
    type: exercise.type,
    tracking: exercise.tracking,
    purpose: exercise.purpose,
    formCues: exercise.formCues.join('\n'),
    commonMistakes: exercise.commonMistakes.join('\n'),
  };
}

const splitList = (text: string, separator: RegExp) =>
  text
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);

export interface ExerciseFormResult {
  errors: ExerciseFormErrors;
  input?: ExerciseInput;
}

export function validateExerciseForm(values: ExerciseFormValues): ExerciseFormResult {
  const errors: ExerciseFormErrors = {};
  const name = values.name.trim();
  const primaryMuscle = values.primaryMuscle.trim();
  const secondaryMuscles = splitList(values.secondaryMuscles, /,/);
  const formCues = splitList(values.formCues, /\r?\n/);
  const commonMistakes = splitList(values.commonMistakes, /\r?\n/);
  const purpose = values.purpose.trim();

  if (!name) errors.name = 'Enter a name.';
  else if (name.length > LIMITS.name) errors.name = `Use ${LIMITS.name} characters or fewer.`;
  if (!primaryMuscle) errors.primaryMuscle = 'Enter the main muscle worked, for example “Chest”.';
  else if (primaryMuscle.length > LIMITS.muscle) errors.primaryMuscle = `Use ${LIMITS.muscle} characters or fewer.`;
  if (secondaryMuscles.length > LIMITS.secondaryCount) {
    errors.secondaryMuscles = `List up to ${LIMITS.secondaryCount} muscles.`;
  } else if (secondaryMuscles.some((muscle) => muscle.length > LIMITS.muscle)) {
    errors.secondaryMuscles = `Keep each muscle to ${LIMITS.muscle} characters or fewer.`;
  }
  if (purpose.length > LIMITS.purpose) errors.purpose = `Use ${LIMITS.purpose} characters or fewer.`;
  if (formCues.length > LIMITS.cues) errors.formCues = `Write up to ${LIMITS.cues} cues, one per line.`;
  else if (formCues.some((cue) => cue.length > LIMITS.line)) {
    errors.formCues = `Keep each cue to ${LIMITS.line} characters or fewer.`;
  }
  if (commonMistakes.length > LIMITS.mistakes) {
    errors.commonMistakes = `Write up to ${LIMITS.mistakes} mistakes, one per line.`;
  } else if (commonMistakes.some((mistake) => mistake.length > LIMITS.line)) {
    errors.commonMistakes = `Keep each mistake to ${LIMITS.line} characters or fewer.`;
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    input: {
      name,
      bodyPart: values.bodyPart,
      ...(values.bodyPart === 'legs' ? { legRegion: values.legRegion } : {}),
      primaryMuscle,
      secondaryMuscles,
      equipment: values.equipment,
      difficulty: values.difficulty,
      type: values.type,
      tracking: values.tracking,
      purpose,
      formCues,
      commonMistakes,
    },
  };
}

export function invalidExerciseFieldIds(errors: ExerciseFormErrors): string[] {
  return EXERCISE_FIELDS.filter((field) => errors[field]).map(exerciseFieldId);
}
