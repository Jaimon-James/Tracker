import { describe, expect, it } from 'vitest';
import { RAW_EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import { setupTestDatabases } from '../test/databases';
import { SCHEMA_V1 } from './db';
import { ensureSeedData, getSeedVersion, SEED_VERSION } from './seed';
import { DEFAULT_SETTINGS, getSettings, updateSettings } from './settings';
import type { Product } from './types';

const freshDb = setupTestDatabases();

const sampleProduct: Product = {
  name: 'Whey Protein',
  brand: 'Acme',
  nameKey: 'whey protein|acme',
  category: 'supplement',
  basisAmount: 100,
  basisUnit: 'g',
  kcal: 400,
  proteinG: 80,
  servingSize: 30,
  servingUnit: 'g',
  servingLabel: '1 scoop',
  source: 'manual',
  createdAt: 0,
  updatedAt: 0,
  useCount: 0,
};

describe('TrackerDB schema', () => {
  it('opens at version 1 with every table', async () => {
    const database = freshDb();
    await database.open();
    expect(database.verno).toBe(1);
    expect(database.tables.map((table) => table.name).sort()).toEqual(
      Object.keys(SCHEMA_V1).sort(),
    );
  });

  it('blocks a second product with the same name and brand', async () => {
    const database = freshDb();
    await database.products.add({ ...sampleProduct });
    await expect(database.products.add({ ...sampleProduct })).rejects.toMatchObject({
      name: 'ConstraintError',
    });
  });

  it('allows the same name with a different brand', async () => {
    const database = freshDb();
    await database.products.add({ ...sampleProduct });
    await database.products.add({ ...sampleProduct, brand: 'Other', nameKey: 'whey protein|other' });
    expect(await database.products.count()).toBe(2);
  });

  it('keeps one body-weight entry per day', async () => {
    const database = freshDb();
    await database.bodyWeights.add({ date: '2026-12-17', weightKg: 80, createdAt: 0, updatedAt: 0 });
    await expect(
      database.bodyWeights.add({ date: '2026-12-17', weightKg: 81, createdAt: 0, updatedAt: 0 }),
    ).rejects.toMatchObject({ name: 'ConstraintError' });
  });

  it('finds food-log entries by date and meal', async () => {
    const database = freshDb();
    const entry = {
      productName: 'Oats',
      quantity: 50,
      unit: 'g' as const,
      kcal: 190,
      proteinG: 6.5,
      createdAt: 0,
      updatedAt: 0,
    };
    await database.foodLog.bulkAdd([
      { ...entry, date: '2026-12-17', meal: 'breakfast' },
      { ...entry, date: '2026-12-17', meal: 'dinner' },
      { ...entry, date: '2026-12-16', meal: 'breakfast' },
    ]);
    const breakfast = await database.foodLog
      .where('[date+meal]')
      .equals(['2026-12-17', 'breakfast'])
      .toArray();
    expect(breakfast).toHaveLength(1);
    expect(await database.foodLog.where('date').equals('2026-12-17').count()).toBe(2);
  });
});

describe('seed data', () => {
  it('creates the default settings and records the seed version', async () => {
    const database = freshDb();
    await ensureSeedData(database);
    expect(await getSeedVersion(database)).toBe(SEED_VERSION);
    expect(await database.settings.get(1)).toEqual(DEFAULT_SETTINGS);
  });

  it('never overwrites settings the user already has', async () => {
    const database = freshDb();
    await database.settings.put({ ...DEFAULT_SETTINGS, theme: 'dark', weightUnit: 'lb' });
    await ensureSeedData(database);
    expect(await getSettings(database)).toMatchObject({ theme: 'dark', weightUnit: 'lb' });
  });

  it('can run repeatedly without duplicating anything', async () => {
    const database = freshDb();
    await ensureSeedData(database);
    await ensureSeedData(database);
    expect(await database.settings.count()).toBe(1);
    expect(await database.meta.count()).toBe(1);
    expect(await database.exercises.count()).toBe(RAW_EXERCISE_LIBRARY.length);
  });

  it('installs the built-in exercise library', async () => {
    const database = freshDb();
    await ensureSeedData(database, new Date(5));
    expect(await database.exercises.get('barbell-bench-press')).toMatchObject({
      name: 'Barbell bench press',
      bodyPart: 'chest',
      isCustom: false,
      createdAt: 5,
    });
  });

  it('adds the library when upgrading from version 1, keeping custom exercises', async () => {
    const database = freshDb();
    await database.settings.put({ ...DEFAULT_SETTINGS, theme: 'light' });
    await database.meta.put({ key: 'seedVersion', value: 1 });
    await database.exercises.put({
      id: 'custom-my-row-1',
      name: 'My row',
      bodyPart: 'back',
      primaryMuscle: 'Upper back',
      secondaryMuscles: [],
      equipment: 'cable',
      difficulty: 'beginner',
      type: 'compound',
      tracking: 'weight_reps',
      purpose: '',
      formCues: [],
      commonMistakes: [],
      isCustom: true,
      createdAt: 1,
      updatedAt: 1,
    });

    await ensureSeedData(database);

    expect(await getSeedVersion(database)).toBe(SEED_VERSION);
    expect(await database.splitTemplates.count()).toBe(14);
    expect(await database.exercises.count()).toBe(RAW_EXERCISE_LIBRARY.length + 1);
    expect((await database.exercises.get('custom-my-row-1'))?.name).toBe('My row');
    expect((await getSettings(database)).theme).toBe('light');
  });
});

describe('settings', () => {
  it('returns the defaults when nothing is stored', async () => {
    expect(await getSettings(freshDb())).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps the exercise timer off by default', () => {
    expect(DEFAULT_SETTINGS.exerciseTimerEnabled).toBe(false);
  });

  it('merges successive updates', async () => {
    const database = freshDb();
    await updateSettings({ weightUnit: 'lb' }, database);
    await updateSettings({ theme: 'light' }, database);
    expect(await getSettings(database)).toEqual({
      ...DEFAULT_SETTINGS,
      weightUnit: 'lb',
      theme: 'light',
    });
  });
});
