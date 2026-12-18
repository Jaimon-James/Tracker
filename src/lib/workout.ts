import type {
  BodyPart,
  ExerciseSet,
  SetType,
  TrackingMode,
  WarmupEntry,
  WeightUnit,
  WorkoutSession,
} from '../db/types';
import { bodyPartLabel } from './exercises';
import { formatDecimal, fromKg, roundTo, toKg } from './units';
import { checkNumber } from './validation';

/*
 * Workout maths and text: set validation per tracking mode, volume, durations and
 * timers. Timers are worked out from stored timestamps, never from a ticking counter,
 * so they stay right when the screen locks or the app is in the background.
 */

export const SET_TYPES: readonly { value: SetType; label: string; short: string }[] = [
  { value: 'warmup', label: 'Warm-up', short: 'W' },
  { value: 'working', label: 'Working', short: '' },
  { value: 'drop', label: 'Drop set', short: 'D' },
  { value: 'failure', label: 'Failure', short: 'F' },
];

export const setTypeLabel = (type: SetType) =>
  SET_TYPES.find((option) => option.value === type)?.label ?? type;

/** "Chest + Triceps" */
export function sessionTitle(bodyParts: readonly BodyPart[]): string {
  return bodyParts.length === 0 ? 'Workout' : bodyParts.map(bodyPartLabel).join(' + ');
}

/* ------------------------------------------------------------ Durations */

/**
 * Seconds from text: "90", "1:30" (minutes:seconds) or "1:02:03". Returns undefined
 * for anything else.
 */
export function parseDuration(text: string): number | undefined {
  const value = text.trim();
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [, hours, minutes, seconds] = match;
  if (Number(seconds) >= 60 || (hours !== undefined && Number(minutes) >= 60)) return undefined;
  return Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds);
}

/** "0:45", "12:05" or "1:02:03". */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** "45 min", "1 h 5 min" or "under a minute". */
export function formatMinutes(totalSeconds: number): string {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 1) return 'under a minute';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Seconds between two timestamps (ms), never negative. */
export function secondsBetween(start: number, end: number): number {
  return Math.max(0, Math.round((end - start) / 1000));
}

/** Seconds of rest left, or 0 once over. */
export function restRemaining(endsAt: number | undefined, now: number): number {
  return endsAt === undefined ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/* ----------------------------------------------------------------- Sets */

/** A set as typed: numbers stay text until validated. Weight is in the display unit. */
export interface SetFormValues {
  setType: SetType;
  weight: string;
  reps: string;
  duration: string;
  distance: string;
  rpe: string;
  note: string;
}

export const EMPTY_SET_FORM: SetFormValues = {
  setType: 'working',
  weight: '',
  reps: '',
  duration: '',
  distance: '',
  rpe: '',
  note: '',
};

export type SetField = Exclude<keyof SetFormValues, 'setType'>;

/** Fields shown for each tracking mode. */
export const SET_FIELDS: Record<TrackingMode, readonly SetField[]> = {
  weight_reps: ['weight', 'reps'],
  reps: ['reps'],
  time: ['duration'],
  distance_time: ['distance', 'duration'],
};

export type SetInput = Pick<ExerciseSet, 'setType' | 'weightKg' | 'reps' | 'durationSec' | 'distanceKm' | 'rpe' | 'note'>;

const WEIGHT_MAX: Record<WeightUnit, number> = { kg: 1000, lb: 2200 };

/** Checks a set for the exercise's tracking mode and converts it for storage (kg, seconds). */
export function validateSet(
  values: SetFormValues,
  tracking: TrackingMode,
  unit: WeightUnit,
): { errors: Partial<Record<SetField, string>>; input?: SetInput } {
  const errors: Partial<Record<SetField, string>> = {};
  const fields = SET_FIELDS[tracking];
  const input: SetInput = { setType: values.setType };

  if (fields.includes('weight')) {
    const weight = checkNumber(values.weight, {
      name: 'weight',
      min: 0,
      max: WEIGHT_MAX[unit],
      unit,
      required: true,
      requiredMessage: 'Enter the weight (0 for bodyweight).',
    });
    if (weight.error) errors.weight = weight.error;
    else if (weight.value !== undefined) input.weightKg = toKg(weight.value, unit);
  }
  if (fields.includes('reps')) {
    const reps = checkNumber(values.reps, {
      name: 'reps',
      min: 1,
      max: 1000,
      integer: true,
      required: true,
      requiredMessage: 'Enter the reps.',
    });
    if (reps.error) errors.reps = reps.error;
    else input.reps = reps.value;
  }
  if (fields.includes('distance')) {
    const distance = checkNumber(values.distance, { name: 'distance', min: 0.01, max: 500, unit: 'km' });
    if (distance.error) errors.distance = distance.error;
    else if (distance.value !== undefined) input.distanceKm = distance.value;
  }
  if (fields.includes('duration')) {
    const seconds = parseDuration(values.duration);
    if (!values.duration.trim()) errors.duration = 'Enter the time, like 1:30 or 90.';
    else if (seconds === undefined) errors.duration = 'Use minutes:seconds, like 1:30, or seconds, like 90.';
    else if (seconds < 1 || seconds > 24 * 3600) errors.duration = 'The time must be between 1 second and 24 hours.';
    else input.durationSec = seconds;
  }
  const rpe = checkNumber(values.rpe, { name: 'RPE', min: 1, max: 10 });
  if (rpe.error) errors.rpe = rpe.error;
  else if (rpe.value !== undefined) input.rpe = rpe.value;
  const note = values.note.trim();
  if (note.length > 100) errors.note = 'Use 100 characters or fewer.';
  else if (note) input.note = note;

  return Object.keys(errors).length > 0 ? { errors } : { errors, input };
}

/** A stored set back as form values (for editing and "copy previous set"). */
export function setToFormValues(set: Partial<SetInput>, unit: WeightUnit): SetFormValues {
  return {
    setType: set.setType ?? 'working',
    weight: set.weightKg === undefined ? '' : String(roundTo(fromKg(set.weightKg, unit), 2)),
    reps: set.reps === undefined ? '' : String(set.reps),
    duration: set.durationSec === undefined ? '' : formatClock(set.durationSec),
    distance: set.distanceKm === undefined ? '' : String(set.distanceKm),
    rpe: set.rpe === undefined ? '' : String(set.rpe),
    note: set.note ?? '',
  };
}

/** "60 kg × 8", "12 reps", "1:30", "2.5 km in 14:20"; with " @ RPE 8" when given. */
export function formatSet(set: Partial<SetInput>, tracking: TrackingMode, unit: WeightUnit, locale?: string): string {
  const weight = (kg: number) => `${formatDecimal(roundTo(fromKg(kg, unit), 2), locale)} ${unit}`;
  let text: string;
  switch (tracking) {
    case 'weight_reps':
      text = `${weight(set.weightKg ?? 0)} × ${set.reps ?? 0}`;
      break;
    case 'reps':
      text = `${set.reps ?? 0} reps`;
      break;
    case 'time':
      text = formatClock(set.durationSec ?? 0);
      break;
    case 'distance_time':
      text =
        set.distanceKm !== undefined
          ? `${formatDecimal(set.distanceKm, locale)} km in ${formatClock(set.durationSec ?? 0)}`
          : formatClock(set.durationSec ?? 0);
      break;
  }
  return set.rpe !== undefined ? `${text} @ RPE ${formatDecimal(set.rpe, locale)}` : text;
}

/* --------------------------------------------------------------- Volume */

/** Sets that count as work: everything except warm-up sets. */
export function workingSets<T extends Pick<ExerciseSet, 'setType'>>(sets: readonly T[]): T[] {
  return sets.filter((set) => set.setType !== 'warmup');
}

/** Volume in kg: weight × reps over working sets (warm-up sets excluded). */
export function volumeKg(sets: readonly Pick<ExerciseSet, 'setType' | 'weightKg' | 'reps'>[]): number {
  return roundTo(
    workingSets(sets).reduce((total, set) => total + (set.weightKg ?? 0) * (set.reps ?? 0), 0),
    2,
  );
}

/** "4,320 kg" in the display unit, without decimals. */
export function formatVolume(kg: number, unit: WeightUnit, locale?: string): string {
  return `${new Intl.NumberFormat(locale).format(Math.round(fromKg(kg, unit)))} ${unit}`;
}

/* ------------------------------------------------------------- Summary */

export interface SessionSummary {
  /** Typed or measured duration; while in progress, measured so far. Undefined if unknown. */
  durationSec?: number;
  volumeKg: number;
  workingSets: number;
  warmupSets: number;
  exerciseCount: number;
  warmupActivities: number;
  warmupMinutes: number;
}

export function summarizeSession(
  data: {
    session: Pick<WorkoutSession, 'startedAt' | 'endedAt' | 'durationSec'>;
    exerciseCount: number;
    sets: readonly Pick<ExerciseSet, 'setType' | 'weightKg' | 'reps'>[];
    warmups: readonly Pick<WarmupEntry, 'durationMin'>[];
  },
  now: number,
): SessionSummary {
  const { session, sets, warmups } = data;
  const durationSec =
    session.durationSec ??
    (session.startedAt !== undefined ? secondsBetween(session.startedAt, session.endedAt ?? now) : undefined);
  return {
    ...(durationSec !== undefined ? { durationSec } : {}),
    volumeKg: volumeKg(sets),
    workingSets: workingSets(sets).length,
    warmupSets: sets.length - workingSets(sets).length,
    exerciseCount: data.exerciseCount,
    warmupActivities: warmups.length,
    warmupMinutes: warmups.reduce((total, warmup) => total + (warmup.durationMin ?? 0), 0),
  };
}
