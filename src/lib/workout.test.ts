import { describe, expect, it } from 'vitest';
import {
  EMPTY_SET_FORM,
  formatClock,
  formatMinutes,
  formatSet,
  formatVolume,
  parseDuration,
  restRemaining,
  secondsBetween,
  sessionTitle,
  summarizeSession,
  setToFormValues,
  validateSet,
  volumeKg,
} from './workout';

describe('durations', () => {
  it.each([
    ['90', 90],
    ['1:30', 90],
    ['0:05', 5],
    ['1:02:03', 3723],
    [' 45 ', 45],
  ])('parses %j as %d seconds', (text, seconds) => {
    expect(parseDuration(text)).toBe(seconds);
  });

  it.each(['', '1:75', '1:5', 'abc', '1:60:00', '-5'])('rejects %j', (text) => {
    expect(parseDuration(text)).toBeUndefined();
  });

  it('formats clocks and minutes', () => {
    expect(formatClock(45)).toBe('0:45');
    expect(formatClock(725)).toBe('12:05');
    expect(formatClock(3723)).toBe('1:02:03');
    expect(formatMinutes(2700)).toBe('45 min');
    expect(formatMinutes(3900)).toBe('1 h 5 min');
    expect(formatMinutes(7200)).toBe('2 h');
    expect(formatMinutes(20)).toBe('under a minute');
  });

  it('works out time from timestamps', () => {
    expect(secondsBetween(1_000, 61_400)).toBe(60);
    expect(secondsBetween(5_000, 1_000)).toBe(0);
    expect(restRemaining(100_000, 10_500)).toBe(90);
    expect(restRemaining(100_000, 200_000)).toBe(0);
    expect(restRemaining(undefined, 0)).toBe(0);
  });
});

describe('validateSet', () => {
  it('stores weight in kg and reps for weight-and-reps exercises', () => {
    expect(validateSet({ ...EMPTY_SET_FORM, weight: '135', reps: '8', rpe: '8.5', note: ' easy ' }, 'weight_reps', 'lb')).toEqual({
      errors: {},
      input: { setType: 'working', weightKg: 61.235, reps: 8, rpe: 8.5, note: 'easy' },
    });
  });

  it('accepts 0 kg for bodyweight on a weighted exercise', () => {
    expect(validateSet({ ...EMPTY_SET_FORM, weight: '0', reps: '10' }, 'weight_reps', 'kg').input).toMatchObject({ weightKg: 0 });
  });

  it('asks only for the fields of the tracking mode', () => {
    expect(validateSet(EMPTY_SET_FORM, 'weight_reps', 'kg').errors).toEqual({
      weight: 'Enter the weight (0 for bodyweight).',
      reps: 'Enter the reps.',
    });
    expect(validateSet(EMPTY_SET_FORM, 'reps', 'kg').errors).toEqual({ reps: 'Enter the reps.' });
    expect(validateSet(EMPTY_SET_FORM, 'time', 'kg').errors).toEqual({ duration: 'Enter the time, like 1:30 or 90.' });
  });

  it('reads time and distance', () => {
    expect(validateSet({ ...EMPTY_SET_FORM, distance: '2,5', duration: '14:20', setType: 'warmup' }, 'distance_time', 'kg')).toEqual({
      errors: {},
      input: { setType: 'warmup', distanceKm: 2.5, durationSec: 860 },
    });
  });

  it('explains bad values', () => {
    const { errors } = validateSet({ ...EMPTY_SET_FORM, weight: '-5', reps: '7.5', rpe: '11' }, 'weight_reps', 'kg');
    expect(errors).toEqual({
      weight: "Weight can't be negative.",
      reps: 'Enter a whole number, like 30.',
      rpe: 'RPE must be between 1 and 10.',
    });
    expect(validateSet({ ...EMPTY_SET_FORM, duration: '1:99' }, 'time', 'kg').errors.duration).toContain('minutes:seconds');
  });

  it('round-trips through form values', () => {
    const input = { setType: 'drop' as const, weightKg: 61.235, reps: 8, rpe: 9 };
    const values = setToFormValues(input, 'lb');
    expect(values).toMatchObject({ setType: 'drop', weight: '135', reps: '8', rpe: '9' });
    expect(validateSet(values, 'weight_reps', 'lb').input).toEqual(input);
  });
});

describe('formatSet', () => {
  it('describes sets for each tracking mode', () => {
    expect(formatSet({ weightKg: 60, reps: 8 }, 'weight_reps', 'kg', 'en-US')).toBe('60 kg × 8');
    expect(formatSet({ weightKg: 61.235, reps: 8, rpe: 8.5 }, 'weight_reps', 'lb', 'en-US')).toBe('135 lb × 8 @ RPE 8.5');
    expect(formatSet({ reps: 12 }, 'reps', 'kg')).toBe('12 reps');
    expect(formatSet({ durationSec: 90 }, 'time', 'kg')).toBe('1:30');
    expect(formatSet({ distanceKm: 2.5, durationSec: 860 }, 'distance_time', 'kg', 'en-US')).toBe('2.5 km in 14:20');
  });
});

describe('volume', () => {
  it('adds weight × reps over working sets, leaving out warm-ups', () => {
    const sets = [
      { setType: 'warmup' as const, weightKg: 40, reps: 10 },
      { setType: 'working' as const, weightKg: 60, reps: 8 },
      { setType: 'working' as const, weightKg: 60, reps: 7 },
      { setType: 'drop' as const, weightKg: 40, reps: 10 },
      { setType: 'failure' as const, reps: 12 },
    ];
    expect(volumeKg(sets)).toBe(1300);
    expect(formatVolume(1300, 'kg', 'en-US')).toBe('1,300 kg');
    expect(formatVolume(1300, 'lb', 'en-US')).toBe('2,866 lb');
  });

  it('names a session after its body parts', () => {
    expect(sessionTitle(['chest', 'triceps'])).toBe('Chest + Triceps');
    expect(sessionTitle([])).toBe('Workout');
  });
});

describe('summarizeSession', () => {
  const sets = [
    { setType: 'warmup' as const, weightKg: 40, reps: 10 },
    { setType: 'working' as const, weightKg: 60, reps: 8 },
    { setType: 'working' as const, weightKg: 60, reps: 8 },
  ];
  const warmups = [{ durationMin: 5 }, {}, { durationMin: 3 }];

  it('measures a timed session, live while in progress', () => {
    expect(summarizeSession({ session: { startedAt: 0 }, exerciseCount: 1, sets, warmups }, 1_500_000)).toEqual({
      durationSec: 1500,
      volumeKg: 960,
      workingSets: 2,
      warmupSets: 1,
      exerciseCount: 1,
      warmupActivities: 3,
      warmupMinutes: 8,
    });
  });

  it('prefers a stored duration, and has none when nothing was timed', () => {
    expect(summarizeSession({ session: { startedAt: 0, endedAt: 60_000, durationSec: 3300 }, exerciseCount: 0, sets: [], warmups: [] }, 0).durationSec).toBe(3300);
    expect(summarizeSession({ session: {}, exerciseCount: 0, sets: [], warmups: [] }, 0)).not.toHaveProperty('durationSec');
  });
});
