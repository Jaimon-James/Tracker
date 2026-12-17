import { describe, expect, it } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import {
  deleteWeightEntry,
  DuplicateDateError,
  getLatestWeight,
  logWeight,
  recordDayWeight,
  updateWeightEntry,
  WeightEntryNotFoundError,
} from './bodyWeights';
import type { TrackerDB } from './db';
import type { Profile } from './types';

const freshDb = setupTestDatabases();

const NOW = new Date(2026, 11, 17, 9, 30);
const LATER = new Date(2026, 11, 17, 21, 0);

const PROFILE: Profile = {
  id: 1,
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  createdAt: 0,
  updatedAt: 0,
};

async function profileWeight(database: TrackerDB) {
  return (await database.profile.get(1))?.weightKg;
}

describe('logWeight', () => {
  it('adds an entry and makes it the profile weight', async () => {
    const database = freshDb();
    await database.profile.put(PROFILE);

    const id = await logWeight({ date: '2026-12-17', weightKg: 79.4, note: '  after run ' }, database, NOW);

    expect(await database.bodyWeights.get(id)).toEqual({
      id,
      date: '2026-12-17',
      weightKg: 79.4,
      note: 'after run',
      createdAt: NOW.getTime(),
      updatedAt: NOW.getTime(),
    });
    expect(await profileWeight(database)).toBe(79.4);
    expect((await database.profile.get(1))?.updatedAt).toBe(NOW.getTime());
  });

  it('replaces the entry of a day that already has one', async () => {
    const database = freshDb();
    const first = await logWeight({ date: '2026-12-17', weightKg: 80, note: 'morning' }, database, NOW);

    const second = await logWeight({ date: '2026-12-17', weightKg: 79.8 }, database, LATER);

    expect(second).toBe(first);
    expect(await database.bodyWeights.toArray()).toEqual([
      {
        id: first,
        date: '2026-12-17',
        weightKg: 79.8,
        createdAt: NOW.getTime(),
        updatedAt: LATER.getTime(),
      },
    ]);
  });

  it('keeps the profile on the newest date when an older day is logged', async () => {
    const database = freshDb();
    await database.profile.put(PROFILE);
    await logWeight({ date: '2026-12-17', weightKg: 79 }, database, NOW);

    await logWeight({ date: '2026-12-10', weightKg: 81 }, database, NOW);

    expect(await profileWeight(database)).toBe(79);
    expect((await getLatestWeight(database))?.date).toBe('2026-12-17');
  });

  it('works before a profile exists', async () => {
    const database = freshDb();
    await logWeight({ date: '2026-12-17', weightKg: 79 }, database, NOW);
    expect(await database.profile.get(1)).toBeUndefined();
    expect(await database.bodyWeights.count()).toBe(1);
  });
});

describe('recordDayWeight', () => {
  it('keeps the note of the day it replaces', async () => {
    const database = freshDb();
    await logWeight({ date: '2026-12-17', weightKg: 80, note: 'before breakfast' }, database, NOW);

    await recordDayWeight('2026-12-17', 79.5, database, LATER);

    expect(await database.bodyWeights.toArray()).toMatchObject([
      { date: '2026-12-17', weightKg: 79.5, note: 'before breakfast' },
    ]);
  });
});

describe('updateWeightEntry', () => {
  it('moves an entry to a free date and re-syncs the profile', async () => {
    const database = freshDb();
    await database.profile.put(PROFILE);
    await logWeight({ date: '2026-12-10', weightKg: 81 }, database, NOW);
    const newest = await logWeight({ date: '2026-12-17', weightKg: 79 }, database, NOW);

    await updateWeightEntry(newest, { date: '2026-12-05', weightKg: 79 }, database, LATER);

    expect(await database.bodyWeights.get(newest)).toMatchObject({
      date: '2026-12-05',
      createdAt: NOW.getTime(),
      updatedAt: LATER.getTime(),
    });
    expect(await profileWeight(database)).toBe(81);
  });

  it('refuses a date that another entry already has', async () => {
    const database = freshDb();
    await logWeight({ date: '2026-12-10', weightKg: 81 }, database, NOW);
    const id = await logWeight({ date: '2026-12-17', weightKg: 79 }, database, NOW);

    const attempt = updateWeightEntry(id, { date: '2026-12-10', weightKg: 79 }, database, LATER);

    await expect(attempt).rejects.toBeInstanceOf(DuplicateDateError);
    await expect(attempt).rejects.toMatchObject({ date: '2026-12-10' });
    expect((await database.bodyWeights.get(id))?.date).toBe('2026-12-17');
  });

  it('changes the weight and clears the note on the same date', async () => {
    const database = freshDb();
    await database.profile.put(PROFILE);
    const id = await logWeight({ date: '2026-12-17', weightKg: 79, note: 'typo' }, database, NOW);

    await updateWeightEntry(id, { date: '2026-12-17', weightKg: 78.6, note: '' }, database, LATER);

    const entry = await database.bodyWeights.get(id);
    expect(entry).toMatchObject({ weightKg: 78.6 });
    expect(entry).not.toHaveProperty('note');
    expect(await profileWeight(database)).toBe(78.6);
  });

  it('reports an entry that no longer exists', async () => {
    const database = freshDb();
    await expect(
      updateWeightEntry(42, { date: '2026-12-17', weightKg: 79 }, database, NOW),
    ).rejects.toBeInstanceOf(WeightEntryNotFoundError);
  });
});

describe('deleteWeightEntry', () => {
  it('falls back to the previous entry for the profile weight', async () => {
    const database = freshDb();
    await database.profile.put(PROFILE);
    await logWeight({ date: '2026-12-10', weightKg: 81 }, database, NOW);
    const newest = await logWeight({ date: '2026-12-17', weightKg: 79 }, database, NOW);

    await deleteWeightEntry(newest, database, LATER);

    expect(await database.bodyWeights.count()).toBe(1);
    expect(await profileWeight(database)).toBe(81);
  });

  it('leaves the profile weight alone when the log becomes empty', async () => {
    const database = freshDb();
    await database.profile.put(PROFILE);
    const id = await logWeight({ date: '2026-12-17', weightKg: 79 }, database, NOW);

    await deleteWeightEntry(id, database, LATER);

    expect(await database.bodyWeights.count()).toBe(0);
    expect(await profileWeight(database)).toBe(79);
  });
});
