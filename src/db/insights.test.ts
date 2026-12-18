import { describe, expect, it } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import { getAllSets, getExerciseSets, getNutritionRange, getWorkoutRange } from './insights';
import type { ExerciseSet, FoodLogEntry, WorkoutSession } from './types';

const freshDb = setupTestDatabases();

const food = (date: string, kcal: number): FoodLogEntry => ({
  date,
  meal: 'lunch',
  productName: 'Food',
  quantity: 1,
  unit: 'serving',
  kcal,
  proteinG: 10,
  createdAt: 0,
  updatedAt: 0,
});

const session = (date: string): WorkoutSession => ({
  date,
  title: 'Chest',
  bodyParts: ['chest'],
  status: 'completed',
  createdAt: 0,
  updatedAt: 0,
});

const set = (sessionId: number, exerciseId: string, date: string): ExerciseSet => ({
  sessionId,
  sessionExerciseId: sessionId * 10,
  exerciseId,
  date,
  setNumber: 1,
  setType: 'working',
  weightKg: 50,
  reps: 10,
  createdAt: 0,
});

describe('getNutritionRange', () => {
  it('reads food and weigh-ins inside the range, and every goal plan', async () => {
    const database = freshDb();
    await database.foodLog.bulkAdd([food('2026-11-30', 100), food('2026-12-01', 200), food('2026-12-07', 300), food('2026-12-08', 400)]);
    await database.bodyWeights.bulkAdd([
      { date: '2026-12-01', weightKg: 80, createdAt: 0, updatedAt: 0 },
      { date: '2026-12-09', weightKg: 79, createdAt: 0, updatedAt: 0 },
    ]);
    await database.goalPlans.add({
      planId: 'maintenance',
      startDate: '2026-12-15',
      bmrFormula: 'mifflin_st_jeor',
      bmrKcal: 1700,
      tdeeKcal: 2400,
      weightKg: 80,
      proteinPerKg: 2,
      calorieGoal: 2400,
      proteinGoalG: 160,
      createdAt: 0,
    });

    const range = await getNutritionRange('2026-12-01', '2026-12-07', database);
    expect(range.entries.map((entry) => entry.kcal).sort()).toEqual([200, 300]);
    expect(range.weights.map((entry) => entry.date)).toEqual(['2026-12-01']);
    expect(range.plans).toHaveLength(1);
  });
});

describe('workout reads', () => {
  it('reads workouts in a range with their exercises and sets', async () => {
    const database = freshDb();
    const [first, second] = (await database.workoutSessions.bulkAdd([session('2026-11-30'), session('2026-12-02')], {
      allKeys: true,
    })) as number[];
    await database.sessionExercises.bulkAdd([
      { sessionId: first, exerciseId: 'bench', exerciseName: 'Bench press', position: 1, createdAt: 0 },
      { sessionId: second, exerciseId: 'bench', exerciseName: 'Bench press', position: 1, createdAt: 0 },
      { sessionId: second, exerciseId: 'custom-fly', exerciseName: 'My fly', position: 2, createdAt: 0 },
    ]);
    await database.sets.bulkAdd([set(first, 'bench', '2026-11-30'), set(second, 'bench', '2026-12-02'), set(second, 'custom-fly', '2026-12-02')]);

    const range = await getWorkoutRange('2026-12-01', '2026-12-31', database);
    expect(range.sessions.map((row) => row.id)).toEqual([second]);
    expect(range.exercises.map((row) => row.exerciseId).sort()).toEqual(['bench', 'custom-fly']);
    expect(range.sets).toHaveLength(2);

    const empty = await getWorkoutRange('2027-01-01', '2027-01-31', database);
    expect(empty).toEqual({ sessions: [], exercises: [], sets: [] });

    const all = await getAllSets(database);
    expect(all.sets).toHaveLength(3);
    expect(all.loggedNames.get('custom-fly')).toBe('My fly');

    const bench = await getExerciseSets('bench', database);
    expect(bench.sets).toHaveLength(2);
    expect(bench.loggedName).toBe('Bench press');
    expect(await getExerciseSets('missing', database)).toEqual({ sets: [], loggedName: undefined });
  });
});
