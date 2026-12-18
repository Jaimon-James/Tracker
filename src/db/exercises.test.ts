import { describe, expect, it } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import {
  addCustomExercise,
  deleteCustomExercise,
  DuplicateExerciseError,
  NotCustomExerciseError,
  updateCustomExercise,
  type ExerciseInput,
} from './exercises';
import { ensureSeedData } from './seed';

const freshDb = setupTestDatabases();

const NOW = new Date(2026, 11, 18, 9, 0);
const LATER = new Date(2026, 11, 19, 9, 0);

const SLED: ExerciseInput = {
  name: '  Sled   push ',
  bodyPart: 'legs',
  legRegion: 'quads',
  primaryMuscle: ' Quads ',
  secondaryMuscles: ['Glutes', ' ', 'Calves '],
  equipment: 'other',
  difficulty: 'intermediate',
  type: 'compound',
  tracking: 'time',
  purpose: ' Push a loaded sled. ',
  formCues: ['Low body angle', '', 'Short powerful steps'],
  commonMistakes: ['Standing too upright'],
};

describe('custom exercises', () => {
  it('adds a tidy custom exercise', async () => {
    const database = freshDb();
    const id = await addCustomExercise(SLED, database, NOW);
    expect(id).toMatch(/^custom-sled-push-/);
    expect(await database.exercises.get(id)).toEqual({
      id,
      name: 'Sled push',
      bodyPart: 'legs',
      legRegion: 'quads',
      primaryMuscle: 'Quads',
      secondaryMuscles: ['Glutes', 'Calves'],
      equipment: 'other',
      difficulty: 'intermediate',
      type: 'compound',
      tracking: 'time',
      purpose: 'Push a loaded sled.',
      formCues: ['Low body angle', 'Short powerful steps'],
      commonMistakes: ['Standing too upright'],
      isCustom: true,
      createdAt: NOW.getTime(),
      updatedAt: NOW.getTime(),
    });
  });

  it('refuses a name already in the library, ignoring case and punctuation', async () => {
    const database = freshDb();
    await ensureSeedData(database);
    await expect(addCustomExercise({ ...SLED, name: 'push up' }, database)).rejects.toBeInstanceOf(
      DuplicateExerciseError,
    );
  });

  it('edits a custom exercise and drops the leg region off legs', async () => {
    const database = freshDb();
    const id = await addCustomExercise(SLED, database, NOW);
    await updateCustomExercise(id, { ...SLED, name: 'Sled drag', bodyPart: 'full_body' }, database, LATER);
    const exercise = await database.exercises.get(id);
    expect(exercise).toMatchObject({ name: 'Sled drag', bodyPart: 'full_body', createdAt: NOW.getTime(), updatedAt: LATER.getTime() });
    expect(exercise).not.toHaveProperty('legRegion');
  });

  it('lets an exercise keep its own name when edited', async () => {
    const database = freshDb();
    const id = await addCustomExercise(SLED, database, NOW);
    await expect(updateCustomExercise(id, { ...SLED, difficulty: 'advanced' }, database)).resolves.toBeUndefined();
  });

  it('protects built-in exercises', async () => {
    const database = freshDb();
    await ensureSeedData(database);
    await expect(updateCustomExercise('push-up', SLED, database)).rejects.toBeInstanceOf(NotCustomExerciseError);
    await expect(deleteCustomExercise('push-up', database)).rejects.toBeInstanceOf(NotCustomExerciseError);
    expect(await database.exercises.get('push-up')).toBeDefined();
  });

  it('deletes a custom exercise', async () => {
    const database = freshDb();
    const id = await addCustomExercise(SLED, database, NOW);
    await deleteCustomExercise(id, database);
    expect(await database.exercises.get(id)).toBeUndefined();
  });
});
