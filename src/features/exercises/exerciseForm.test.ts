import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../db/types';
import {
  EMPTY_EXERCISE_FORM,
  exerciseToFormValues,
  invalidExerciseFieldIds,
  validateExerciseForm,
  type ExerciseFormValues,
} from './exerciseForm';

const SLED: ExerciseFormValues = {
  ...EMPTY_EXERCISE_FORM,
  name: ' Sled push ',
  bodyPart: 'legs',
  legRegion: 'glutes',
  primaryMuscle: 'Quads',
  secondaryMuscles: 'Glutes, Calves,  ',
  equipment: 'other',
  tracking: 'time',
  purpose: 'Push a loaded sled.',
  formCues: 'Low body angle\n\n  Short powerful steps  \r\nDrive through the balls of the feet',
  commonMistakes: 'Standing too upright',
};

describe('validateExerciseForm', () => {
  it('turns the form into an exercise', () => {
    expect(validateExerciseForm(SLED)).toEqual({
      errors: {},
      input: {
        name: 'Sled push',
        bodyPart: 'legs',
        legRegion: 'glutes',
        primaryMuscle: 'Quads',
        secondaryMuscles: ['Glutes', 'Calves'],
        equipment: 'other',
        difficulty: 'beginner',
        type: 'compound',
        tracking: 'time',
        purpose: 'Push a loaded sled.',
        formCues: ['Low body angle', 'Short powerful steps', 'Drive through the balls of the feet'],
        commonMistakes: ['Standing too upright'],
      },
    });
  });

  it('needs a name and a main muscle', () => {
    expect(validateExerciseForm(EMPTY_EXERCISE_FORM).errors).toEqual({
      name: 'Enter a name.',
      primaryMuscle: 'Enter the main muscle worked, for example “Chest”.',
    });
  });

  it('drops the leg region for other body parts', () => {
    expect(validateExerciseForm({ ...SLED, bodyPart: 'full_body' }).input).not.toHaveProperty('legRegion');
  });

  it('limits list lengths', () => {
    const { errors } = validateExerciseForm({
      ...SLED,
      secondaryMuscles: 'a, b, c, d, e, f, g',
      formCues: Array.from({ length: 9 }, (_v, i) => `Cue ${i}`).join('\n'),
      commonMistakes: 'x'.repeat(151),
    });
    expect(errors).toEqual({
      secondaryMuscles: 'List up to 6 muscles.',
      formCues: 'Write up to 8 cues, one per line.',
      commonMistakes: 'Keep each mistake to 150 characters or fewer.',
    });
    expect(invalidExerciseFieldIds(errors)).toEqual([
      'exercise-secondaryMuscles',
      'exercise-formCues',
      'exercise-commonMistakes',
    ]);
  });

  it('round-trips a stored exercise', () => {
    const exercise: Exercise = {
      id: 'custom-x',
      ...validateExerciseForm(SLED).input!,
      isCustom: true,
      createdAt: 0,
      updatedAt: 0,
    };
    expect(validateExerciseForm(exerciseToFormValues(exercise)).input).toEqual(validateExerciseForm(SLED).input);
  });
});
