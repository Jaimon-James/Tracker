import { useLiveQuery } from 'dexie-react-hooks';
import { db as appDb, type TrackerDB } from './db';
import type { ISODate } from './types';

/*
 * Rows the Insights screens read. The numbers themselves are worked out by the pure
 * functions in lib/nutritionInsights.ts and lib/workoutInsights.ts.
 */

/** Food logged, goal plans and weigh-ins between two days (both included). */
export async function getNutritionRange(start: ISODate, end: ISODate, database: TrackerDB = appDb) {
  const [entries, plans, weights] = await Promise.all([
    database.foodLog.where('date').between(start, end, true, true).toArray(),
    database.goalPlans.toArray(),
    database.bodyWeights.where('date').between(start, end, true, true).toArray(),
  ]);
  return { entries, plans, weights };
}

export function useNutritionRange(start: ISODate, end: ISODate) {
  return useLiveQuery(() => getNutritionRange(start, end), [start, end]);
}

/** Workouts between two days with their exercises and sets. */
export async function getWorkoutRange(start: ISODate, end: ISODate, database: TrackerDB = appDb) {
  const [sessions, sets] = await Promise.all([
    database.workoutSessions.where('date').between(start, end, true, true).toArray(),
    database.sets.where('date').between(start, end, true, true).toArray(),
  ]);
  const ids = sessions.flatMap((session) => (session.id === undefined ? [] : [session.id]));
  const exercises = ids.length > 0 ? await database.sessionExercises.where('sessionId').anyOf(ids).toArray() : [];
  return { sessions, exercises, sets };
}

export function useWorkoutRange(start: ISODate, end: ISODate) {
  return useLiveQuery(() => getWorkoutRange(start, end), [start, end]);
}

/**
 * Every set logged, plus the name each exercise was logged under (so an exercise
 * still has a name after a custom one is deleted).
 */
export async function getAllSets(database: TrackerDB = appDb) {
  const [sets, sessionExercises] = await Promise.all([database.sets.toArray(), database.sessionExercises.toArray()]);
  const loggedNames = new Map<string, string>();
  for (const exercise of sessionExercises) loggedNames.set(exercise.exerciseId, exercise.exerciseName);
  return { sets, loggedNames };
}

export function useAllSets() {
  return useLiveQuery(() => getAllSets(), []);
}

/** The sets of one exercise and the name it was last logged under. */
export async function getExerciseSets(exerciseId: string, database: TrackerDB = appDb) {
  const [sets, logged] = await Promise.all([
    database.sets.where('exerciseId').equals(exerciseId).toArray(),
    database.sessionExercises.where('exerciseId').equals(exerciseId).last(),
  ]);
  return { sets, loggedName: logged?.exerciseName };
}

export function useExerciseSets(exerciseId: string) {
  return useLiveQuery(() => getExerciseSets(exerciseId), [exerciseId]);
}

/** How many sets of an exercise have been logged. */
export function useExerciseSetCount(exerciseId: string): number | undefined {
  return useLiveQuery(() => appDb.sets.where('exerciseId').equals(exerciseId).count(), [exerciseId]);
}
