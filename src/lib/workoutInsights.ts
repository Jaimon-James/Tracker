import type {
  BodyPart,
  ExerciseSet,
  ISODate,
  SessionExercise,
  TrackingMode,
  WorkoutSession,
} from '../db/types';
import { monthOf, type ISOMonth } from './dates';
import { volumeKg, workingSets } from './workout';

/*
 * Workout insights: estimated one-rep max, per-exercise progress and personal records,
 * and monthly totals. Warm-up sets never count.
 */

/**
 * Estimated one-rep max with the Epley formula, weight × (1 + reps / 30). A single
 * rep is the weight itself. Undefined without a weight and at least one rep.
 */
export function estimatedOneRepMax(weightKg: number | undefined, reps: number | undefined): number | undefined {
  if (weightKg === undefined || reps === undefined || weightKg <= 0 || reps < 1) return undefined;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

type ProgressSet = Pick<
  ExerciseSet,
  'sessionId' | 'date' | 'setType' | 'weightKg' | 'reps' | 'durationSec' | 'distanceKm' | 'createdAt'
>;

/** How one session of an exercise went, from its working sets. */
export interface ExerciseSession {
  sessionId: number;
  date: ISODate;
  workingSets: number;
  /** The heaviest set (more reps wins a tie at the same weight). */
  bestSet?: { weightKg: number; reps: number };
  /** The best estimated one-rep max over the sets. */
  e1rmKg?: number;
  volumeKg: number;
  maxReps?: number;
  totalReps: number;
  longestSec?: number;
  longestKm?: number;
}

/** The exercise's sessions, oldest first, skipping sessions with only warm-up sets. */
export function exerciseProgress(sets: readonly ProgressSet[]): ExerciseSession[] {
  const bySession = new Map<number, ProgressSet[]>();
  for (const set of workingSets(sets)) {
    const list = bySession.get(set.sessionId);
    if (list) list.push(set);
    else bySession.set(set.sessionId, [set]);
  }

  const sessions = [...bySession.entries()].map(([sessionId, list]) => {
    const session: ExerciseSession = {
      sessionId,
      date: list[0].date,
      workingSets: list.length,
      volumeKg: volumeKg(list),
      totalReps: list.reduce((total, set) => total + (set.reps ?? 0), 0),
    };
    for (const set of list) {
      const { weightKg, reps } = set;
      if (weightKg !== undefined && weightKg > 0 && reps !== undefined && reps >= 1) {
        const best = session.bestSet;
        if (!best || weightKg > best.weightKg || (weightKg === best.weightKg && reps > best.reps)) {
          session.bestSet = { weightKg, reps };
        }
      }
      const e1rm = estimatedOneRepMax(weightKg, reps);
      if (e1rm !== undefined && (session.e1rmKg === undefined || e1rm > session.e1rmKg)) session.e1rmKg = e1rm;
      if (reps !== undefined && reps > 0 && (session.maxReps === undefined || reps > session.maxReps)) {
        session.maxReps = reps;
      }
      if (set.durationSec !== undefined && set.durationSec > 0 && set.durationSec > (session.longestSec ?? 0)) {
        session.longestSec = set.durationSec;
      }
      if (set.distanceKm !== undefined && set.distanceKm > 0 && set.distanceKm > (session.longestKm ?? 0)) {
        session.longestKm = set.distanceKm;
      }
    }
    return { session, firstCreated: Math.min(...list.map((set) => set.createdAt)) };
  });

  return sessions
    .sort((a, b) => (a.session.date === b.session.date ? a.firstCreated - b.firstCreated : a.session.date < b.session.date ? -1 : 1))
    .map(({ session }) => session);
}

/* ---------------------------------------------------------- Personal records */

export type RecordKind = 'heaviest' | 'e1rm' | 'volume' | 'reps' | 'session_reps' | 'duration' | 'distance';

export interface PersonalRecord {
  kind: RecordKind;
  /** kg for weights and volume, reps, seconds or km. */
  value: number;
  /** When it was first reached. */
  date: ISODate;
  sessionId: number;
  /** The set behind a weight record. */
  set?: { weightKg: number; reps: number };
}

export const RECORD_LABELS: Record<RecordKind, string> = {
  heaviest: 'Heaviest set',
  e1rm: 'Best estimated 1RM',
  volume: 'Most volume in a session',
  reps: 'Most reps in a set',
  session_reps: 'Most reps in a session',
  duration: 'Longest set',
  distance: 'Longest distance',
};

/** Which records an exercise keeps, by how it is logged. */
const RECORDS_BY_TRACKING: Record<TrackingMode, readonly RecordKind[]> = {
  weight_reps: ['heaviest', 'e1rm', 'volume', 'reps'],
  reps: ['reps', 'session_reps'],
  time: ['duration'],
  distance_time: ['distance', 'duration'],
};

const recordValue = (session: ExerciseSession, kind: RecordKind): number | undefined => {
  switch (kind) {
    case 'heaviest':
      return session.bestSet?.weightKg;
    case 'e1rm':
      return session.e1rmKg;
    case 'volume':
      return session.volumeKg > 0 ? session.volumeKg : undefined;
    case 'reps':
      return session.maxReps;
    case 'session_reps':
      return session.totalReps > 0 ? session.totalReps : undefined;
    case 'duration':
      return session.longestSec;
    case 'distance':
      return session.longestKm;
  }
};

/**
 * Personal records over `sessions` (oldest first, as exerciseProgress returns them).
 * A record belongs to the first session that reached it; a heavier-or-equal weight
 * with more reps also counts as a better heaviest set.
 */
export function personalRecords(sessions: readonly ExerciseSession[], tracking: TrackingMode): PersonalRecord[] {
  const records: PersonalRecord[] = [];
  for (const kind of RECORDS_BY_TRACKING[tracking]) {
    let record: PersonalRecord | undefined;
    for (const session of sessions) {
      const value = recordValue(session, kind);
      if (value === undefined) continue;
      const better =
        !record ||
        value > record.value ||
        (kind === 'heaviest' && value === record.value && (session.bestSet?.reps ?? 0) > (record.set?.reps ?? 0));
      if (!better) continue;
      record = { kind, value, date: session.date, sessionId: session.sessionId };
      if (kind === 'heaviest' && session.bestSet) record.set = session.bestSet;
    }
    if (record) records.push(record);
  }
  return records;
}

/**
 * How an exercise was logged, judged from its sessions: for history whose exercise is
 * no longer in the library (a deleted custom exercise).
 */
export function trackingFromSessions(sessions: readonly ExerciseSession[]): TrackingMode {
  if (sessions.some((session) => session.bestSet)) return 'weight_reps';
  if (sessions.some((session) => session.longestKm !== undefined)) return 'distance_time';
  if (sessions.some((session) => session.totalReps > 0)) return 'reps';
  if (sessions.some((session) => session.longestSec !== undefined)) return 'time';
  return 'weight_reps';
}

/* ------------------------------------------------------------- Monthly view */

export interface MonthWorkouts {
  month: ISOMonth;
  /** Finished workouts in the month. */
  sessions: number;
  volumeKg: number;
  workingSets: number;
  /** Total of the known durations, and how many workouts had one. */
  durationSec: number;
  timedSessions: number;
  /** In how many workouts each body part was trained, most often first. */
  bodyParts: { bodyPart: BodyPart; sessions: number }[];
}

type MonthSession = Pick<WorkoutSession, 'id' | 'date' | 'status' | 'bodyParts' | 'durationSec'>;

/**
 * Totals for each of `months` over finished workouts. A workout trains the body parts
 * of the exercises logged in it, or the parts it was planned for when none of its
 * exercises are known (e.g. it has none yet).
 */
export function workoutMonths(
  months: readonly ISOMonth[],
  sessions: readonly MonthSession[],
  exercises: readonly Pick<SessionExercise, 'sessionId' | 'exerciseId'>[],
  sets: readonly Pick<ExerciseSet, 'sessionId' | 'setType' | 'weightKg' | 'reps'>[],
  bodyPartOf: (exerciseId: string) => BodyPart | undefined,
): MonthWorkouts[] {
  const finished = sessions.filter((session) => session.status === 'completed' && session.id !== undefined);
  const setsBySession = groupBy(sets, (set) => set.sessionId);
  const exercisesBySession = groupBy(exercises, (exercise) => exercise.sessionId);

  return months.map((month) => {
    const inMonth = finished.filter((session) => monthOf(session.date) === month);
    const partCounts = new Map<BodyPart, number>();
    let volume = 0;
    let setCount = 0;
    let durationSec = 0;
    let timedSessions = 0;

    for (const session of inMonth) {
      const id = session.id as number;
      const sessionSets = setsBySession.get(id) ?? [];
      volume += volumeKg(sessionSets);
      setCount += workingSets(sessionSets).length;
      if (session.durationSec !== undefined) {
        durationSec += session.durationSec;
        timedSessions += 1;
      }
      const trained = new Set<BodyPart>();
      for (const exercise of exercisesBySession.get(id) ?? []) {
        const part = bodyPartOf(exercise.exerciseId);
        if (part) trained.add(part);
      }
      for (const part of trained.size > 0 ? trained : session.bodyParts) {
        partCounts.set(part, (partCounts.get(part) ?? 0) + 1);
      }
    }

    return {
      month,
      sessions: inMonth.length,
      volumeKg: Math.round(volume * 100) / 100,
      workingSets: setCount,
      durationSec,
      timedSessions,
      bodyParts: [...partCounts.entries()]
        .map(([bodyPart, count]) => ({ bodyPart, sessions: count }))
        .sort((a, b) => b.sessions - a.sessions),
    };
  });
}

/* ------------------------------------------------------ Exercises trained */

export interface TrainedExercise {
  exerciseId: string;
  /** Sessions with at least one working set. */
  sessions: number;
  lastDate: ISODate;
}

/** Exercises with working sets logged, most recently trained first. */
export function trainedExercises(
  sets: readonly Pick<ExerciseSet, 'exerciseId' | 'sessionId' | 'date' | 'setType'>[],
): TrainedExercise[] {
  const byExercise = new Map<string, { sessions: Set<number>; lastDate: ISODate }>();
  for (const set of workingSets(sets)) {
    const entry = byExercise.get(set.exerciseId);
    if (entry) {
      entry.sessions.add(set.sessionId);
      if (set.date > entry.lastDate) entry.lastDate = set.date;
    } else {
      byExercise.set(set.exerciseId, { sessions: new Set([set.sessionId]), lastDate: set.date });
    }
  }
  return [...byExercise.entries()]
    .map(([exerciseId, entry]) => ({ exerciseId, sessions: entry.sessions.size, lastDate: entry.lastDate }))
    .sort((a, b) => (a.lastDate === b.lastDate ? b.sessions - a.sessions : a.lastDate < b.lastDate ? 1 : -1));
}

function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const value = key(item);
    const list = groups.get(value);
    if (list) list.push(item);
    else groups.set(value, [item]);
  }
  return groups;
}
