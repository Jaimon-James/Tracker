import { useLiveQuery } from 'dexie-react-hooks';
import { secondsBetween, sessionTitle, type SetInput } from '../lib/workout';
import { db as appDb, requireKey, type TrackerDB } from './db';
import type {
  BodyPart,
  ExerciseSet,
  ISODate,
  SessionExercise,
  WarmupEntry,
  WorkoutSession,
} from './types';

/**
 * Workout sessions: the exercises done, their sets, and the warm-up. Exercise names
 * and set dates are copied, so history reads correctly even after a custom exercise
 * is deleted. Timers are stored as timestamps (see lib/workout.ts).
 */

export class WorkoutNotFoundError extends Error {
  constructor(what: string, id: number | string) {
    super(`${what} ${id} no longer exists.`);
    this.name = 'WorkoutNotFoundError';
  }
}

/* ------------------------------------------------------------ Sessions */

export interface NewSessionInput {
  date: ISODate;
  bodyParts: BodyPart[];
  title?: string;
  templateId?: number;
}

export async function createSession(
  input: NewSessionInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  const bodyParts = [...new Set(input.bodyParts)];
  const title = input.title?.trim() || sessionTitle(bodyParts);
  return requireKey(
    await database.workoutSessions.add({
      date: input.date,
      title,
      bodyParts,
      ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
      status: 'in_progress',
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
    }),
  );
}

async function touchSession(database: TrackerDB, sessionId: number, now: Date, changes: Partial<WorkoutSession> = {}) {
  await database.workoutSessions.update(sessionId, { ...changes, updatedAt: now.getTime() });
}

/** Ends a session. The duration is the one given, else the measured one (first exercise start → now). */
export async function finishSession(
  sessionId: number,
  details: { durationSec?: number; notes?: string },
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.workoutSessions, database.sessionExercises, async () => {
    const session = await database.workoutSessions.get(sessionId);
    if (!session) throw new WorkoutNotFoundError('Workout', sessionId);
    // Exercise timers still running stop now.
    const running = await database.sessionExercises
      .where('sessionId')
      .equals(sessionId)
      .filter((exercise) => exercise.timerStartedAt !== undefined && exercise.timerEndedAt === undefined)
      .toArray();
    for (const exercise of running) {
      await database.sessionExercises.update(exercise.id ?? -1, {
        timerEndedAt: now.getTime(),
        durationSec: secondsBetween(exercise.timerStartedAt ?? now.getTime(), now.getTime()),
      });
    }
    const measured = session.startedAt !== undefined ? secondsBetween(session.startedAt, now.getTime()) : undefined;
    const durationSec = details.durationSec ?? measured;
    const notes = details.notes?.trim();
    // update() with undefined removes a field.
    await database.workoutSessions.update(sessionId, {
      status: 'completed',
      endedAt: now.getTime(),
      durationSec,
      notes: notes || undefined,
      restTimerEndsAt: undefined,
      updatedAt: now.getTime(),
    });
  });
}

/** Deletes a session with its exercises, sets and warm-up. */
export async function deleteSession(sessionId: number, database: TrackerDB = appDb): Promise<void> {
  await database.transaction(
    'rw',
    [database.workoutSessions, database.sessionExercises, database.sets, database.warmupEntries],
    async () => {
      await database.sets.where('sessionId').equals(sessionId).delete();
      await database.sessionExercises.where('sessionId').equals(sessionId).delete();
      await database.warmupEntries.where('sessionId').equals(sessionId).delete();
      await database.workoutSessions.delete(sessionId);
    },
  );
}

/* ----------------------------------------------------------- Exercises */

/** Adds an exercise to the end of a session. */
export async function addSessionExercise(
  sessionId: number,
  exerciseId: string,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  return database.transaction(
    'rw',
    [database.workoutSessions, database.sessionExercises, database.exercises],
    async () => {
      const exercise = await database.exercises.get(exerciseId);
      if (!exercise) throw new WorkoutNotFoundError('Exercise', exerciseId);
      const position = (await database.sessionExercises.where('sessionId').equals(sessionId).count()) + 1;
      const id = requireKey(
        await database.sessionExercises.add({
          sessionId,
          exerciseId,
          exerciseName: exercise.name,
          position,
          createdAt: now.getTime(),
        }),
      );
      await touchSession(database, sessionId, now);
      return id;
    },
  );
}

/** Removes an exercise and its sets, and closes the gap in the order. */
export async function removeSessionExercise(id: number, database: TrackerDB = appDb, now: Date = new Date()): Promise<void> {
  await database.transaction('rw', [database.workoutSessions, database.sessionExercises, database.sets], async () => {
    const exercise = await database.sessionExercises.get(id);
    if (!exercise) return;
    await database.sets.where('sessionExerciseId').equals(id).delete();
    await database.sessionExercises.delete(id);
    const later = await database.sessionExercises
      .where('sessionId')
      .equals(exercise.sessionId)
      .filter((other) => other.position > exercise.position)
      .toArray();
    for (const other of later) await database.sessionExercises.update(other.id ?? -1, { position: other.position - 1 });
    await touchSession(database, exercise.sessionId, now);
  });
}

/** Starts an exercise's timer; the session's own clock starts with its first exercise. */
export async function startExerciseTimer(id: number, database: TrackerDB = appDb, now: Date = new Date()): Promise<void> {
  await database.transaction('rw', database.workoutSessions, database.sessionExercises, async () => {
    const exercise = await database.sessionExercises.get(id);
    if (!exercise) throw new WorkoutNotFoundError('Session exercise', id);
    await database.sessionExercises.update(id, {
      timerStartedAt: now.getTime(),
      timerEndedAt: undefined,
      durationSec: undefined,
    });
    const session = await database.workoutSessions.get(exercise.sessionId);
    await touchSession(database, exercise.sessionId, now, session?.startedAt === undefined ? { startedAt: now.getTime() } : {});
  });
}

/** Stops an exercise's timer and saves its duration. */
export async function finishExerciseTimer(id: number, database: TrackerDB = appDb, now: Date = new Date()): Promise<void> {
  await database.transaction('rw', database.sessionExercises, async () => {
    const exercise = await database.sessionExercises.get(id);
    if (!exercise?.timerStartedAt) return;
    await database.sessionExercises.update(id, {
      timerEndedAt: now.getTime(),
      durationSec: secondsBetween(exercise.timerStartedAt, now.getTime()),
    });
  });
}

/* ---------------------------------------------------------------- Sets */

function setFields(input: SetInput) {
  return {
    setType: input.setType,
    ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
    ...(input.reps !== undefined ? { reps: input.reps } : {}),
    ...(input.durationSec !== undefined ? { durationSec: input.durationSec } : {}),
    ...(input.distanceKm !== undefined ? { distanceKm: input.distanceKm } : {}),
    ...(input.rpe !== undefined ? { rpe: input.rpe } : {}),
    ...(input.note ? { note: input.note } : {}),
  };
}

/** Adds the next set to an exercise in a session. */
export async function addSet(
  sessionExerciseId: number,
  input: SetInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  return database.transaction(
    'rw',
    [database.workoutSessions, database.sessionExercises, database.sets],
    async () => {
      const exercise = await database.sessionExercises.get(sessionExerciseId);
      if (!exercise) throw new WorkoutNotFoundError('Session exercise', sessionExerciseId);
      const session = await database.workoutSessions.get(exercise.sessionId);
      if (!session) throw new WorkoutNotFoundError('Workout', exercise.sessionId);
      const setNumber = (await database.sets.where('sessionExerciseId').equals(sessionExerciseId).count()) + 1;
      const id = requireKey(
        await database.sets.add({
          sessionId: exercise.sessionId,
          sessionExerciseId,
          exerciseId: exercise.exerciseId,
          date: session.date,
          setNumber,
          ...setFields(input),
          createdAt: now.getTime(),
        }),
      );
      await touchSession(database, exercise.sessionId, now);
      return id;
    },
  );
}

export async function updateSet(id: number, input: SetInput, database: TrackerDB = appDb): Promise<void> {
  await database.transaction('rw', database.sets, async () => {
    const set = await database.sets.get(id);
    if (!set) throw new WorkoutNotFoundError('Set', id);
    await database.sets.put({
      id,
      sessionId: set.sessionId,
      sessionExerciseId: set.sessionExerciseId,
      exerciseId: set.exerciseId,
      date: set.date,
      setNumber: set.setNumber,
      ...setFields(input),
      createdAt: set.createdAt,
    });
  });
}

/** Deletes a set and renumbers the ones after it. */
export async function deleteSet(id: number, database: TrackerDB = appDb): Promise<void> {
  await database.transaction('rw', database.sets, async () => {
    const set = await database.sets.get(id);
    if (!set) return;
    await database.sets.delete(id);
    const later = await database.sets
      .where('sessionExerciseId')
      .equals(set.sessionExerciseId)
      .filter((other) => other.setNumber > set.setNumber)
      .toArray();
    for (const other of later) await database.sets.update(other.id ?? -1, { setNumber: other.setNumber - 1 });
  });
}

/* ------------------------------------------------------------ Rest timer */

export async function startRest(sessionId: number, seconds: number, database: TrackerDB = appDb, now: Date = new Date()) {
  await database.workoutSessions.update(sessionId, { restTimerEndsAt: now.getTime() + seconds * 1000 });
}

/** Adds time to the rest in progress (or starts one). */
export async function extendRest(sessionId: number, seconds: number, database: TrackerDB = appDb, now: Date = new Date()) {
  await database.transaction('rw', database.workoutSessions, async () => {
    const session = await database.workoutSessions.get(sessionId);
    const base = Math.max(session?.restTimerEndsAt ?? 0, now.getTime());
    await database.workoutSessions.update(sessionId, { restTimerEndsAt: base + seconds * 1000 });
  });
}

export async function clearRest(sessionId: number, database: TrackerDB = appDb) {
  await database.workoutSessions.update(sessionId, { restTimerEndsAt: undefined });
}

/* ------------------------------------------------------------- Warm-up */

export type WarmupInput = Omit<WarmupEntry, 'id' | 'sessionId' | 'createdAt'>;

export async function addWarmup(
  sessionId: number,
  input: WarmupInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  const note = input.note?.trim();
  return requireKey(
    await database.warmupEntries.add({
      sessionId,
      kind: input.kind,
      ...(input.exerciseId ? { exerciseId: input.exerciseId } : {}),
      name: input.name.trim(),
      ...(input.durationMin !== undefined ? { durationMin: input.durationMin } : {}),
      ...(input.distanceKm !== undefined ? { distanceKm: input.distanceKm } : {}),
      ...(input.reps !== undefined ? { reps: input.reps } : {}),
      ...(input.kcal !== undefined ? { kcal: input.kcal } : {}),
      ...(note ? { note } : {}),
      createdAt: now.getTime(),
    }),
  );
}

export async function deleteWarmup(id: number, database: TrackerDB = appDb): Promise<void> {
  await database.warmupEntries.delete(id);
}

/* ------------------------------------------------------------- History */

export interface LastPerformance {
  date: ISODate;
  sessionId: number;
  sets: ExerciseSet[];
}

/**
 * The sets of an exercise from the most recent other session on or before this one's
 * date: "last time" numbers to beat.
 */
export async function getLastPerformance(
  exerciseId: string,
  current: Pick<WorkoutSession, 'id' | 'date'>,
  database: TrackerDB = appDb,
): Promise<LastPerformance | undefined> {
  const sets = await database.sets
    .where('exerciseId')
    .equals(exerciseId)
    .filter((set) => set.sessionId !== current.id && set.date <= current.date)
    .toArray();
  if (sets.length === 0) return undefined;
  const latest = sets.reduce((best, set) =>
    set.date > best.date || (set.date === best.date && set.createdAt > best.createdAt) ? set : best,
  );
  return {
    date: latest.date,
    sessionId: latest.sessionId,
    sets: sets.filter((set) => set.sessionId === latest.sessionId).sort((a, b) => a.setNumber - b.setNumber),
  };
}

export interface SessionData {
  session: WorkoutSession;
  exercises: SessionExercise[];
  sets: ExerciseSet[];
  warmups: WarmupEntry[];
}

export async function getSessionData(sessionId: number, database: TrackerDB = appDb): Promise<SessionData | null> {
  const session = await database.workoutSessions.get(sessionId);
  if (!session) return null;
  const [exercises, sets, warmups] = await Promise.all([
    database.sessionExercises.where('sessionId').equals(sessionId).sortBy('position'),
    database.sets.where('sessionId').equals(sessionId).sortBy('setNumber'),
    database.warmupEntries.where('sessionId').equals(sessionId).sortBy('createdAt'),
  ]);
  return { session, exercises, sets, warmups };
}

/** A session with everything in it, updated live: undefined while loading, null if missing. */
export function useSessionData(sessionId: number): SessionData | null | undefined {
  return useLiveQuery(() => getSessionData(sessionId), [sessionId]);
}

export function useLastPerformance(exerciseId: string, current: Pick<WorkoutSession, 'id' | 'date'>) {
  return useLiveQuery(
    () => getLastPerformance(exerciseId, current).then((result) => result ?? null),
    [exerciseId, current.id, current.date],
  );
}

/** Sessions with their sets, newest first, for the history list. */
export function useRecentSessions(limit: number) {
  return useLiveQuery(async () => {
    const sessions = await appDb.workoutSessions.orderBy('date').reverse().limit(limit).toArray();
    sessions.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
    return Promise.all(
      sessions.map(async (session) => ({
        session,
        exerciseCount: await appDb.sessionExercises.where('sessionId').equals(session.id ?? -1).count(),
        sets: await appDb.sets.where('sessionId').equals(session.id ?? -1).toArray(),
      })),
    );
  }, [limit]);
}
