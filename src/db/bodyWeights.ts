import { useLiveQuery } from 'dexie-react-hooks';
import { db as appDb, requireKey, type TrackerDB } from './db';
import type { BodyWeightEntry, ISODate } from './types';

/**
 * The body-weight log holds at most one entry per day. The profile's weight always
 * follows the newest entry, so every change to the log ends with `syncProfileWeight`.
 */

/** Thrown when an edit would give an entry the same date as another entry. */
export class DuplicateDateError extends Error {
  readonly date: ISODate;

  constructor(date: ISODate) {
    super(`A weight is already logged for ${date}.`);
    this.name = 'DuplicateDateError';
    this.date = date;
  }
}

export class WeightEntryNotFoundError extends Error {
  constructor(id: number) {
    super(`Body-weight entry ${id} no longer exists.`);
    this.name = 'WeightEntryNotFoundError';
  }
}

export interface WeightInput {
  date: ISODate;
  weightKg: number;
  note?: string;
}

function buildEntry(
  input: WeightInput,
  previous: BodyWeightEntry | undefined,
  now: Date,
): BodyWeightEntry {
  const note = input.note?.trim();
  return {
    ...(previous?.id !== undefined ? { id: previous.id } : {}),
    date: input.date,
    weightKg: input.weightKg,
    ...(note ? { note } : {}),
    createdAt: previous?.createdAt ?? now.getTime(),
    updatedAt: now.getTime(),
  };
}

export function getWeightForDate(
  date: ISODate,
  database: TrackerDB = appDb,
): Promise<BodyWeightEntry | undefined> {
  return database.bodyWeights.where('date').equals(date).first();
}

/** The newest entry by date, if there is one. */
export function getLatestWeight(database: TrackerDB = appDb): Promise<BodyWeightEntry | undefined> {
  return database.bodyWeights.orderBy('date').last();
}

/**
 * Sets the profile's weight to the newest entry's. Does nothing when there is no
 * profile yet or the log is empty (the profile then keeps its last weight).
 */
export async function syncProfileWeight(
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.profile, database.bodyWeights, async () => {
    const profile = await database.profile.get(1);
    const latest = await getLatestWeight(database);
    if (!profile || !latest || profile.weightKg === latest.weightKg) return;
    await database.profile.put({ ...profile, weightKg: latest.weightKg, updatedAt: now.getTime() });
  });
}

/**
 * Logs the weight for a day. A day holds one entry, so logging a day that already
 * has one replaces it (weight and note). Returns the entry's id.
 */
export async function logWeight(
  input: WeightInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  return database.transaction('rw', database.bodyWeights, database.profile, async () => {
    const existing = await getWeightForDate(input.date, database);
    const id = requireKey(await database.bodyWeights.put(buildEntry(input, existing, now)));
    await syncProfileWeight(database, now);
    return id;
  });
}

/**
 * Records a weight for a day from the profile screens, keeping that day's note.
 */
export async function recordDayWeight(
  date: ISODate,
  weightKg: number,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  return database.transaction('rw', database.bodyWeights, database.profile, async () => {
    const existing = await getWeightForDate(date, database);
    return logWeight({ date, weightKg, note: existing?.note }, database, now);
  });
}

/**
 * Changes an entry's date, weight or note.
 * Throws DuplicateDateError when another entry already has the new date.
 */
export async function updateWeightEntry(
  id: number,
  input: WeightInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.bodyWeights, database.profile, async () => {
    const current = await database.bodyWeights.get(id);
    if (!current) throw new WeightEntryNotFoundError(id);
    if (input.date !== current.date && (await getWeightForDate(input.date, database))) {
      throw new DuplicateDateError(input.date);
    }
    await database.bodyWeights.put(buildEntry(input, current, now));
    await syncProfileWeight(database, now);
  });
}

export async function deleteWeightEntry(
  id: number,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.bodyWeights, database.profile, async () => {
    await database.bodyWeights.delete(id);
    await syncProfileWeight(database, now);
  });
}

/** Every entry, newest first, updated live. `undefined` while loading. */
export function useBodyWeights(): BodyWeightEntry[] | undefined {
  return useLiveQuery(() => appDb.bodyWeights.orderBy('date').reverse().toArray(), []);
}

/** The newest `count` entries, newest first, updated live. `undefined` while loading. */
export function useRecentWeights(count: number): BodyWeightEntry[] | undefined {
  return useLiveQuery(
    () => appDb.bodyWeights.orderBy('date').reverse().limit(count).toArray(),
    [count],
  );
}
