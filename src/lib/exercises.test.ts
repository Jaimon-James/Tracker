import { describe, expect, it } from 'vitest';
import { RAW_EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import type { BodyPart } from '../db/types';
import {
  BODY_PARTS,
  exerciseAreaLabel,
  filterExercises,
  parseExerciseLibrary,
  sameExerciseName,
  toExerciseRows,
} from './exercises';

const library = parseExerciseLibrary(RAW_EXERCISE_LIBRARY);
const rows = toExerciseRows(library, new Date(0));

/** The spec asks for 10–15 exercises per major body part, across three levels. */
const MAJOR_PARTS: readonly BodyPart[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'abs'];

describe('built-in library', () => {
  it('passes the checks', () => {
    expect(library.length).toBeGreaterThan(100);
  });

  it.each(MAJOR_PARTS)('has at least 10 %s exercises at every level', (part) => {
    const exercises = library.filter((exercise) => exercise.bodyPart === part);
    expect(exercises.length).toBeGreaterThanOrEqual(10);
    expect(new Set(exercises.map((exercise) => exercise.difficulty))).toEqual(
      new Set(['beginner', 'intermediate', 'advanced']),
    );
  });

  it('covers every body part, and every leg region at least three times', () => {
    expect(new Set(library.map((exercise) => exercise.bodyPart))).toEqual(
      new Set(BODY_PARTS.map((part) => part.value)),
    );
    for (const region of ['quads', 'hamstrings', 'glutes', 'calves']) {
      expect(library.filter((exercise) => exercise.legRegion === region).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('includes mobility drills and cardio for warm-ups', () => {
    expect(library.filter((exercise) => exercise.type === 'mobility').length).toBeGreaterThanOrEqual(3);
    expect(library.filter((exercise) => exercise.type === 'cardio').length).toBeGreaterThanOrEqual(5);
  });

  it('has no two exercises with the same name', () => {
    const names = library.map((exercise) => exercise.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('parseExerciseLibrary', () => {
  const valid = RAW_EXERCISE_LIBRARY[0] as Record<string, unknown>;

  it.each([
    [{ ...valid, id: 'Bad Id' }, 'id must be a slug'],
    [{ ...valid, bodyPart: 'neck' }, 'bodyPart'],
    [{ ...valid, legRegion: 'quads' }, 'legRegion'],
    [{ ...valid, formCues: ['Only one'] }, 'formCues'],
    [{ ...valid, commonMistakes: [] }, 'commonMistakes'],
    [{ ...valid, equipment: 'rope' }, 'equipment'],
  ])('rejects a bad entry (%#)', (entry, problem) => {
    expect(() => parseExerciseLibrary([entry])).toThrow(problem);
  });

  it('rejects duplicate ids', () => {
    expect(() => parseExerciseLibrary([valid, valid])).toThrow('duplicate id');
  });
});

describe('filterExercises', () => {
  it('filters by body part, equipment and level', () => {
    const result = filterExercises(rows, { bodyPart: 'chest', equipment: 'barbell', difficulty: 'intermediate' });
    expect(result.map((exercise) => exercise.id)).toEqual([
      'barbell-bench-press',
      'decline-bench-press',
      'incline-barbell-bench-press',
    ]);
  });

  it('searches names and muscles, ignoring punctuation', () => {
    expect(filterExercises(rows, { query: 'push up' }).map((exercise) => exercise.id)).toContain('push-up');
    const hamstrings = filterExercises(rows, { query: 'hamstrings' });
    expect(hamstrings.some((exercise) => exercise.id === 'romanian-deadlift')).toBe(true);
  });

  it('sorts by body part, then level, then name', () => {
    const result = filterExercises(rows);
    expect(result[0].bodyPart).toBe('chest');
    expect(result[0].difficulty).toBe('beginner');
    expect(result.at(-1)?.bodyPart).toBe('full_body');
  });
});

describe('labels', () => {
  it('names the area', () => {
    expect(exerciseAreaLabel({ bodyPart: 'legs', legRegion: 'hamstrings' })).toBe('Legs (hamstrings)');
    expect(exerciseAreaLabel({ bodyPart: 'abs' })).toBe('Abs and core');
    expect(sameExerciseName('Push-Up', 'push up')).toBe(true);
  });
});
