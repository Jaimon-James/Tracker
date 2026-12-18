import { describe, expect, it } from 'vitest';
import { volumeKg } from '../lib/workout';
import { setupTestDatabases } from '../test/databases';
import type { TrackerDB } from './db';
import { ensureSeedData } from './seed';
import { addSplitTemplate, BUILT_IN_TEMPLATES, deleteSplitTemplate, TemplateNameTakenError } from './splitTemplates';
import {
  addSessionExercise,
  addSet,
  addWarmup,
  clearRest,
  createSession,
  deleteSession,
  deleteSet,
  extendRest,
  finishExerciseTimer,
  finishSession,
  getLastPerformance,
  getSessionData,
  removeSessionExercise,
  startExerciseTimer,
  startRest,
  updateSet,
} from './workouts';

const freshDb = setupTestDatabases();

const at = (day: number, hour: number, minute = 0, second = 0) => new Date(2026, 11, day, hour, minute, second);

async function seeded(): Promise<TrackerDB> {
  const database = freshDb();
  await ensureSeedData(database);
  return database;
}

describe('split templates', () => {
  it('installs the built-in templates', async () => {
    const database = await seeded();
    const templates = await database.splitTemplates.toArray();
    expect(templates).toHaveLength(BUILT_IN_TEMPLATES.length);
    expect(templates.find((template) => template.name === 'Push')).toMatchObject({
      program: 'Push/Pull/Legs',
      bodyParts: ['chest', 'shoulders', 'triceps'],
      isBuiltIn: true,
    });
  });

  it('saves and deletes the user\'s own templates, keeping built-in ones', async () => {
    const database = await seeded();
    const id = await addSplitTemplate(' My  arms ', ['biceps', 'triceps', 'biceps'], database);
    expect(await database.splitTemplates.get(id)).toMatchObject({ name: 'My arms', bodyParts: ['biceps', 'triceps'], isBuiltIn: false });
    await expect(addSplitTemplate('my arms', ['chest'], database)).rejects.toBeInstanceOf(TemplateNameTakenError);
    const push = (await database.splitTemplates.toArray()).find((template) => template.name === 'Push');
    await deleteSplitTemplate(push?.id ?? -1, database);
    await deleteSplitTemplate(id, database);
    expect(await database.splitTemplates.count()).toBe(BUILT_IN_TEMPLATES.length);
  });
});

describe('sessions', () => {
  it('creates a session named after its body parts', async () => {
    const database = await seeded();
    const id = await createSession({ date: '2026-12-18', bodyParts: ['chest', 'triceps', 'chest'] }, database, at(18, 7));
    expect(await database.workoutSessions.get(id)).toEqual({
      id,
      date: '2026-12-18',
      title: 'Chest + Triceps',
      bodyParts: ['chest', 'triceps'],
      status: 'in_progress',
      createdAt: at(18, 7).getTime(),
      updatedAt: at(18, 7).getTime(),
    });
  });

  it('logs exercises and numbered sets, and works out volume without warm-ups', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-18', bodyParts: ['chest'] }, database);
    const bench = await addSessionExercise(sessionId, 'barbell-bench-press', database);
    const fly = await addSessionExercise(sessionId, 'dumbbell-fly', database);
    await addSet(bench, { setType: 'warmup', weightKg: 40, reps: 10 }, database);
    await addSet(bench, { setType: 'working', weightKg: 60, reps: 8, rpe: 8 }, database);
    await addSet(bench, { setType: 'working', weightKg: 60, reps: 7, note: 'tough' }, database);
    await addSet(fly, { setType: 'working', weightKg: 12, reps: 12 }, database);

    const data = await getSessionData(sessionId, database);
    expect(data?.exercises.map((exercise) => [exercise.position, exercise.exerciseName])).toEqual([
      [1, 'Barbell bench press'],
      [2, 'Dumbbell fly'],
    ]);
    const benchSets = data?.sets.filter((set) => set.sessionExerciseId === bench) ?? [];
    expect(benchSets.map((set) => set.setNumber)).toEqual([1, 2, 3]);
    expect(benchSets[1]).toMatchObject({ exerciseId: 'barbell-bench-press', date: '2026-12-18', rpe: 8 });
    expect(volumeKg(data?.sets ?? [])).toBe(60 * 8 + 60 * 7 + 12 * 12);
  });

  it('edits and deletes sets, renumbering the rest', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-18', bodyParts: ['chest'] }, database);
    const bench = await addSessionExercise(sessionId, 'barbell-bench-press', database);
    const first = await addSet(bench, { setType: 'working', weightKg: 60, reps: 8 }, database);
    const second = await addSet(bench, { setType: 'working', weightKg: 60, reps: 8, note: 'x' }, database);
    await addSet(bench, { setType: 'working', weightKg: 60, reps: 6 }, database);
    await updateSet(second, { setType: 'failure', weightKg: 62.5, reps: 5 }, database);
    expect(await database.sets.get(second)).not.toHaveProperty('note');
    await deleteSet(first, database);
    const sets = await database.sets.where('sessionExerciseId').equals(bench).sortBy('setNumber');
    expect(sets.map((set) => [set.setNumber, set.reps, set.setType])).toEqual([
      [1, 5, 'failure'],
      [2, 6, 'working'],
    ]);
  });

  it('removes an exercise with its sets and closes the gap', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-18', bodyParts: ['chest'] }, database);
    const a = await addSessionExercise(sessionId, 'push-up', database);
    await addSessionExercise(sessionId, 'dumbbell-fly', database);
    await addSet(a, { setType: 'working', reps: 20 }, database);
    await removeSessionExercise(a, database);
    const data = await getSessionData(sessionId, database);
    expect(data?.exercises.map((exercise) => [exercise.position, exercise.exerciseId])).toEqual([[1, 'dumbbell-fly']]);
    expect(data?.sets).toEqual([]);
  });

  it('times exercises and the session from timestamps', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-18', bodyParts: ['legs'] }, database, at(18, 17));
    const squat = await addSessionExercise(sessionId, 'back-squat', database);
    const press = await addSessionExercise(sessionId, 'leg-press', database);
    await startExerciseTimer(squat, database, at(18, 18, 0));
    await finishExerciseTimer(squat, database, at(18, 18, 12, 30));
    await startExerciseTimer(press, database, at(18, 18, 15));

    expect(await database.sessionExercises.get(squat)).toMatchObject({ durationSec: 750 });
    expect((await database.workoutSessions.get(sessionId))?.startedAt).toBe(at(18, 18).getTime());

    await finishSession(sessionId, { notes: ' Good one ' }, database, at(18, 18, 40));
    const session = await database.workoutSessions.get(sessionId);
    expect(session).toMatchObject({ status: 'completed', durationSec: 2400, notes: 'Good one', endedAt: at(18, 18, 40).getTime() });
    // The exercise still running is stopped at the finish.
    expect(await database.sessionExercises.get(press)).toMatchObject({ durationSec: 1500 });
  });

  it('takes a typed duration when the workout is logged afterwards', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-17', bodyParts: ['back'] }, database);
    await finishSession(sessionId, { durationSec: 3300 }, database);
    expect(await database.workoutSessions.get(sessionId)).toMatchObject({ status: 'completed', durationSec: 3300 });
  });

  it('keeps a rest timer as an end time', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-18', bodyParts: ['back'] }, database);
    await startRest(sessionId, 90, database, at(18, 9));
    expect((await database.workoutSessions.get(sessionId))?.restTimerEndsAt).toBe(at(18, 9, 1, 30).getTime());
    await extendRest(sessionId, 30, database, at(18, 9, 1));
    expect((await database.workoutSessions.get(sessionId))?.restTimerEndsAt).toBe(at(18, 9, 2).getTime());
    await clearRest(sessionId, database);
    expect(await database.workoutSessions.get(sessionId)).not.toHaveProperty('restTimerEndsAt');
  });

  it('logs warm-ups and deletes a whole session', async () => {
    const database = await seeded();
    const sessionId = await createSession({ date: '2026-12-18', bodyParts: ['legs'] }, database);
    await addWarmup(sessionId, { kind: 'cardio', exerciseId: 'stationary-bike', name: 'Stationary bike', durationMin: 5, kcal: 40 }, database);
    await addWarmup(sessionId, { kind: 'mobility', exerciseId: 'leg-swings', name: 'Leg swings', reps: 20 }, database);
    const squat = await addSessionExercise(sessionId, 'back-squat', database);
    await addSet(squat, { setType: 'warmup', weightKg: 20, reps: 10 }, database);
    expect((await getSessionData(sessionId, database))?.warmups.map((warmup) => warmup.name)).toEqual(['Stationary bike', 'Leg swings']);

    await deleteSession(sessionId, database);
    expect(await getSessionData(sessionId, database)).toBeNull();
    expect(await database.sets.count()).toBe(0);
    expect(await database.warmupEntries.count()).toBe(0);
    expect(await database.sessionExercises.count()).toBe(0);
  });
});

describe('getLastPerformance', () => {
  it('finds the most recent other session up to this one\'s date', async () => {
    const database = await seeded();
    const log = async (date: string, weights: number[]) => {
      const sessionId = await createSession({ date, bodyParts: ['chest'] }, database);
      const exercise = await addSessionExercise(sessionId, 'barbell-bench-press', database);
      for (const weightKg of weights) await addSet(exercise, { setType: 'working', weightKg, reps: 8 }, database);
      return sessionId;
    };
    await log('2026-12-10', [55, 55]);
    await log('2026-12-14', [60, 60, 57.5]);
    const today = await log('2026-12-18', [62.5]);
    await log('2026-12-20', [65]);

    const last = await getLastPerformance('barbell-bench-press', { id: today, date: '2026-12-18' }, database);
    expect(last?.date).toBe('2026-12-14');
    expect(last?.sets.map((set) => set.weightKg)).toEqual([60, 60, 57.5]);
    expect(await getLastPerformance('push-up', { id: today, date: '2026-12-18' }, database)).toBeUndefined();
  });
});
