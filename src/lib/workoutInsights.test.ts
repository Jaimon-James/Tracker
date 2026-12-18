import { describe, expect, it } from 'vitest';
import type { BodyPart, ExerciseSet, SetType, WorkoutSession } from '../db/types';
import {
  estimatedOneRepMax,
  exerciseProgress,
  personalRecords,
  trackingFromSessions,
  trainedExercises,
  workoutMonths,
} from './workoutInsights';

let created = 0;
const set = (
  sessionId: number,
  date: string,
  weightKg: number | undefined,
  reps: number | undefined,
  setType: SetType = 'working',
  extra: Partial<ExerciseSet> = {},
): ExerciseSet => ({
  sessionId,
  sessionExerciseId: sessionId * 10,
  exerciseId: 'barbell-bench-press',
  date,
  setNumber: 1,
  setType,
  weightKg,
  reps,
  createdAt: ++created,
  ...extra,
});

describe('estimatedOneRepMax', () => {
  it('uses the Epley formula', () => {
    expect(estimatedOneRepMax(100, 5)).toBeCloseTo(116.667, 3);
    expect(estimatedOneRepMax(60, 10)).toBeCloseTo(80, 6);
    expect(estimatedOneRepMax(80, 30)).toBeCloseTo(160, 6);
  });

  it('is the weight itself for a single rep', () => {
    expect(estimatedOneRepMax(140, 1)).toBe(140);
  });

  it('needs a weight and at least one rep', () => {
    expect(estimatedOneRepMax(undefined, 5)).toBeUndefined();
    expect(estimatedOneRepMax(0, 5)).toBeUndefined();
    expect(estimatedOneRepMax(100, 0)).toBeUndefined();
    expect(estimatedOneRepMax(100, undefined)).toBeUndefined();
  });
});

describe('exerciseProgress', () => {
  it('summarises each session from its working sets, oldest first', () => {
    const sessions = exerciseProgress([
      set(2, '2026-12-10', 40, 10, 'warmup'),
      set(2, '2026-12-10', 80, 8),
      set(2, '2026-12-10', 85, 5),
      set(2, '2026-12-10', 85, 6, 'failure'),
      set(1, '2026-12-03', 80, 6),
      set(1, '2026-12-03', 60, 12, 'drop'),
      set(3, '2026-12-12', 20, 15, 'warmup'), // warm-up only: skipped
    ]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({
      sessionId: 1,
      date: '2026-12-03',
      workingSets: 2,
      bestSet: { weightKg: 80, reps: 6 },
      volumeKg: 80 * 6 + 60 * 12,
      maxReps: 12,
      totalReps: 18,
    });
    expect(sessions[0].e1rmKg).toBeCloseTo(96, 6); // 80 × (1 + 6/30), above 60 × 1.4 = 84
    expect(sessions[1]).toMatchObject({
      sessionId: 2,
      workingSets: 3,
      bestSet: { weightKg: 85, reps: 6 }, // more reps wins at the same weight
      volumeKg: 80 * 8 + 85 * 5 + 85 * 6,
    });
    expect(sessions[1].e1rmKg).toBeCloseTo(102, 6); // 85 × 1.2
  });

  it('orders two sessions on the same day by when they were logged', () => {
    const sessions = exerciseProgress([set(7, '2026-12-10', 50, 5), set(6, '2026-12-10', 50, 5)]);
    expect(sessions.map((session) => session.sessionId)).toEqual([7, 6]);
  });

  it('keeps durations and distances', () => {
    const [session] = exerciseProgress([
      set(1, '2026-12-01', undefined, undefined, 'working', { durationSec: 60 }),
      set(1, '2026-12-01', undefined, undefined, 'working', { durationSec: 90, distanceKm: 1.2 }),
    ]);
    expect(session).toMatchObject({ longestSec: 90, longestKm: 1.2, totalReps: 0, volumeKg: 0 });
    expect(session.bestSet).toBeUndefined();
    expect(session.e1rmKg).toBeUndefined();
  });
});

describe('personalRecords', () => {
  const sessions = exerciseProgress([
    set(1, '2026-12-01', 80, 8),
    set(2, '2026-12-05', 90, 3),
    set(3, '2026-12-09', 90, 5),
    set(3, '2026-12-09', 70, 12),
    set(4, '2026-12-12', 85, 8),
  ]);

  it('finds the records for weight and reps exercises', () => {
    const records = personalRecords(sessions, 'weight_reps');
    expect(records.map((record) => record.kind)).toEqual(['heaviest', 'e1rm', 'volume', 'reps']);
    const [heaviest, e1rm, volume, reps] = records;
    expect(heaviest).toMatchObject({ value: 90, date: '2026-12-09', sessionId: 3, set: { weightKg: 90, reps: 5 } });
    // 70 × 1.4 = 98, 85 × (1 + 8/30) ≈ 107.67, 90 × (1 + 5/30) = 105
    expect(e1rm.sessionId).toBe(4);
    expect(e1rm.value).toBeCloseTo(107.667, 3);
    expect(volume).toMatchObject({ value: 90 * 5 + 70 * 12, sessionId: 3 });
    expect(reps).toMatchObject({ value: 12, sessionId: 3 });
  });

  it('keeps the first session that reached a record', () => {
    const tied = exerciseProgress([set(1, '2026-12-01', 50, 10), set(2, '2026-12-08', 50, 10)]);
    const records = personalRecords(tied, 'weight_reps');
    expect(records.every((record) => record.sessionId === 1)).toBe(true);
  });

  it('keeps reps records for bodyweight exercises', () => {
    const bodyweight = exerciseProgress([
      set(1, '2026-12-01', undefined, 12),
      set(1, '2026-12-01', undefined, 10),
      set(2, '2026-12-04', undefined, 15),
    ]);
    expect(personalRecords(bodyweight, 'reps')).toMatchObject([
      { kind: 'reps', value: 15, sessionId: 2 },
      { kind: 'session_reps', value: 22, sessionId: 1 },
    ]);
  });

  it('leaves out records with no data', () => {
    expect(personalRecords([], 'weight_reps')).toEqual([]);
    expect(personalRecords(exerciseProgress([set(1, '2026-12-01', undefined, 10)]), 'weight_reps')).toMatchObject([
      { kind: 'reps', value: 10 },
    ]);
  });
});

describe('workoutMonths', () => {
  const session = (
    id: number,
    date: string,
    bodyParts: BodyPart[],
    extra: Partial<WorkoutSession> = {},
  ): WorkoutSession => ({
    id,
    date,
    title: 'Workout',
    bodyParts,
    status: 'completed',
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  });
  const parts: Record<string, BodyPart> = { bench: 'chest', pushdown: 'triceps', squat: 'legs', curl: 'biceps' };

  it('totals finished workouts per month and counts body parts once per workout', () => {
    const months = workoutMonths(
      ['2026-11', '2026-12'],
      [
        session(1, '2026-11-28', ['legs'], { durationSec: 3000 }),
        session(2, '2026-12-01', ['chest', 'triceps'], { durationSec: 3600 }),
        session(3, '2026-12-04', ['chest'], { durationSec: 2400 }),
        session(4, '2026-12-08', ['back', 'biceps']), // no duration; exercises say biceps only
        session(5, '2026-12-10', ['chest'], { status: 'in_progress' }), // not counted
        session(6, '2026-12-12', ['shoulders']), // no exercises: planned parts
      ],
      [
        { sessionId: 1, exerciseId: 'squat' },
        { sessionId: 2, exerciseId: 'bench' },
        { sessionId: 2, exerciseId: 'bench' },
        { sessionId: 2, exerciseId: 'pushdown' },
        { sessionId: 3, exerciseId: 'bench' },
        { sessionId: 3, exerciseId: 'deleted-custom' },
        { sessionId: 4, exerciseId: 'curl' },
        { sessionId: 5, exerciseId: 'bench' },
      ],
      [
        { sessionId: 1, setType: 'working', weightKg: 100, reps: 5 },
        { sessionId: 2, setType: 'warmup', weightKg: 40, reps: 10 },
        { sessionId: 2, setType: 'working', weightKg: 80, reps: 8 },
        { sessionId: 3, setType: 'working', weightKg: 82.5, reps: 6 },
        { sessionId: 4, setType: 'working', weightKg: 15, reps: 12 },
        { sessionId: 5, setType: 'working', weightKg: 100, reps: 10 },
      ],
      (id) => parts[id],
    );

    expect(months[0]).toEqual({
      month: '2026-11',
      sessions: 1,
      volumeKg: 500,
      workingSets: 1,
      durationSec: 3000,
      timedSessions: 1,
      bodyParts: [{ bodyPart: 'legs', sessions: 1 }],
    });
    expect(months[1]).toMatchObject({
      month: '2026-12',
      sessions: 4,
      volumeKg: 640 + 495 + 180,
      workingSets: 3,
      durationSec: 6000,
      timedSessions: 2,
    });
    expect(months[1].bodyParts).toEqual([
      { bodyPart: 'chest', sessions: 2 },
      { bodyPart: 'triceps', sessions: 1 },
      { bodyPart: 'biceps', sessions: 1 },
      { bodyPart: 'shoulders', sessions: 1 },
    ]);
  });

  it('gives empty months zeros', () => {
    expect(workoutMonths(['2026-10'], [], [], [], () => undefined)).toEqual([
      { month: '2026-10', sessions: 0, volumeKg: 0, workingSets: 0, durationSec: 0, timedSessions: 0, bodyParts: [] },
    ]);
  });
});

describe('trainedExercises', () => {
  it('lists exercises with working sets, most recent first', () => {
    const list = trainedExercises([
      { exerciseId: 'a', sessionId: 1, date: '2026-12-01', setType: 'working' },
      { exerciseId: 'a', sessionId: 1, date: '2026-12-01', setType: 'working' },
      { exerciseId: 'a', sessionId: 3, date: '2026-12-09', setType: 'working' },
      { exerciseId: 'b', sessionId: 2, date: '2026-12-05', setType: 'working' },
      { exerciseId: 'c', sessionId: 3, date: '2026-12-09', setType: 'drop' },
      { exerciseId: 'd', sessionId: 3, date: '2026-12-09', setType: 'warmup' },
    ]);
    expect(list).toEqual([
      { exerciseId: 'a', sessions: 2, lastDate: '2026-12-09' },
      { exerciseId: 'c', sessions: 1, lastDate: '2026-12-09' },
      { exerciseId: 'b', sessions: 1, lastDate: '2026-12-05' },
    ]);
  });
});

describe('trackingFromSessions', () => {
  it('judges how an exercise was logged from its sets', () => {
    expect(trackingFromSessions(exerciseProgress([set(1, '2026-12-01', 50, 10)]))).toBe('weight_reps');
    expect(trackingFromSessions(exerciseProgress([set(1, '2026-12-01', undefined, 10)]))).toBe('reps');
    expect(
      trackingFromSessions(exerciseProgress([set(1, '2026-12-01', undefined, undefined, 'working', { durationSec: 60 })])),
    ).toBe('time');
    expect(
      trackingFromSessions(
        exerciseProgress([set(1, '2026-12-01', undefined, undefined, 'working', { durationSec: 600, distanceKm: 2 })]),
      ),
    ).toBe('distance_time');
    expect(trackingFromSessions([])).toBe('weight_reps');
  });
});
