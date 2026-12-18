import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { sameExerciseName } from '../lib/exercises';
import { db as appDb, type TrackerDB } from './db';
import type { Exercise } from './types';

/**
 * Exercises: the built-in library (read-only) and the user's own custom exercises,
 * which can be added, edited and deleted.
 */

/** The fields of a custom exercise that the user fills in. */
export type ExerciseInput = Omit<Exercise, 'id' | 'isCustom' | 'createdAt' | 'updatedAt'>;

export class DuplicateExerciseError extends Error {
  readonly existingId: string;

  constructor(existing: Exercise) {
    super(`“${existing.name}” is already in the library.`);
    this.name = 'DuplicateExerciseError';
    this.existingId = existing.id;
  }
}

export class NotCustomExerciseError extends Error {
  constructor(id: string) {
    super(`Exercise ${id} is built in and can't be changed.`);
    this.name = 'NotCustomExerciseError';
  }
}

/** Another exercise with the same name (case and punctuation ignored), if any. */
export async function findExerciseByName(
  name: string,
  excludeId?: string,
  database: TrackerDB = appDb,
): Promise<Exercise | undefined> {
  const all = await database.exercises.toArray();
  return all.find((exercise) => exercise.id !== excludeId && sameExerciseName(exercise.name, name));
}

function slug(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'exercise'
  );
}

/** Stored fields: trimmed text, empty list items dropped, a leg region only for legs. */
function exerciseFields(input: ExerciseInput) {
  const clean = (items: readonly string[]) => items.map((item) => item.trim()).filter(Boolean);
  return {
    name: input.name.trim().replace(/\s+/g, ' '),
    bodyPart: input.bodyPart,
    ...(input.bodyPart === 'legs' && input.legRegion ? { legRegion: input.legRegion } : {}),
    primaryMuscle: input.primaryMuscle.trim(),
    secondaryMuscles: clean(input.secondaryMuscles),
    equipment: input.equipment,
    difficulty: input.difficulty,
    type: input.type,
    tracking: input.tracking,
    purpose: input.purpose.trim(),
    formCues: clean(input.formCues),
    commonMistakes: clean(input.commonMistakes),
  };
}

export async function addCustomExercise(
  input: ExerciseInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<string> {
  return database.transaction('rw', database.exercises, async () => {
    const duplicate = await findExerciseByName(input.name, undefined, database);
    if (duplicate) throw new DuplicateExerciseError(duplicate);
    const id = `custom-${slug(input.name)}-${now.getTime().toString(36)}`;
    await database.exercises.add({
      id,
      ...exerciseFields(input),
      isCustom: true,
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
    });
    return id;
  });
}

export async function updateCustomExercise(
  id: string,
  input: ExerciseInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.exercises, async () => {
    const current = await database.exercises.get(id);
    if (!current?.isCustom) throw new NotCustomExerciseError(id);
    const duplicate = await findExerciseByName(input.name, id, database);
    if (duplicate) throw new DuplicateExerciseError(duplicate);
    await database.exercises.put({
      id,
      ...exerciseFields(input),
      isCustom: true,
      createdAt: current.createdAt,
      updatedAt: now.getTime(),
    });
  });
}

/** Deletes a custom exercise. Workouts already logged keep the exercise's name. */
export async function deleteCustomExercise(id: string, database: TrackerDB = appDb): Promise<void> {
  await database.transaction('rw', database.exercises, async () => {
    const current = await database.exercises.get(id);
    if (current && !current.isCustom) throw new NotCustomExerciseError(id);
    await database.exercises.delete(id);
  });
}

/** Every exercise, updated live. `undefined` while loading. */
export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(() => appDb.exercises.toArray(), []);
}

export function useExercise(id: string): { exercise: Exercise | undefined; loaded: boolean } {
  const result = useLiveQuery(async () => ({ row: await appDb.exercises.get(id) }), [id]);
  return useMemo(() => ({ exercise: result?.row, loaded: result !== undefined }), [result]);
}
