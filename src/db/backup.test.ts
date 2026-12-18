import { describe, expect, it } from 'vitest';
import { CSV_BOM } from '../lib/csv';
import { setupTestDatabases } from '../test/databases';
import { backupToJson, countRows, createBackup, exportCsvFiles, recordBackup, restoreBackup, tableToCsv } from './backup';
import { parseBackup, type Backup, type BackupTables } from './backupFormat';
import { BACKUP_TABLES, type BackupTable, type TableName } from './backupTables';
import { requireKey, type TrackerDB } from './db';
import { ensureSeedData, getSeedVersion, SEED_VERSION } from './seed';
import { BUILT_IN_TEMPLATES } from './splitTemplates';

const freshDb = setupTestDatabases();

const T = new Date(2026, 11, 1, 8, 0).getTime();
const NOW = new Date(2026, 11, 18, 9, 30);

/** A set-up database with a little of everything. */
async function filled(): Promise<TrackerDB> {
  const database = freshDb();
  await ensureSeedData(database, new Date(T));
  await database.settings.update(1, { onboardingComplete: true, dismissedGoalReview: '2026-12-01' });
  await database.profile.put({ id: 1, name: 'Sam', sex: 'female', age: 31, heightCm: 168, weightKg: 62.5, createdAt: T, updatedAt: T });
  await database.bodyWeights.add({ date: '2026-12-01', weightKg: 62.5, note: 'Morning, before breakfast', createdAt: T, updatedAt: T });
  await database.goalPlans.add({
    planId: 'mild_cut',
    startDate: '2026-12-01',
    bmrFormula: 'mifflin_st_jeor',
    bmrKcal: 1380,
    tdeeKcal: 1900,
    weightKg: 62.5,
    proteinPerKg: 1.8,
    calorieGoal: 1650,
    proteinGoalG: 113,
    createdAt: T,
  });
  const productId = await database.products.add({
    name: '=Oats "jumbo"',
    nameKey: '=oats "jumbo"',
    category: 'food',
    basisAmount: 100,
    basisUnit: 'g',
    kcal: 375,
    proteinG: 11,
    source: 'scan',
    useCount: 1,
    createdAt: T,
    updatedAt: T,
  });
  await database.foodLog.add({
    date: '2026-12-01',
    meal: 'breakfast',
    productId,
    productName: '=Oats "jumbo"',
    quantity: 40,
    unit: 'g',
    kcal: 150,
    proteinG: 4.4,
    createdAt: T,
    updatedAt: T,
  });
  const exercise = await database.exercises.get('barbell-bench-press');
  if (!exercise) throw new Error('The seeded library has no bench press.');
  const sessionId = requireKey(await database.workoutSessions.add({
    date: '2026-12-01',
    title: 'Chest',
    bodyParts: ['chest'],
    status: 'completed',
    startedAt: T,
    endedAt: T + 3_600_000,
    durationSec: 3600,
    restTimerEndsAt: T + 90_000,
    createdAt: T,
    updatedAt: T,
  }));
  const sessionExerciseId = requireKey(await database.sessionExercises.add({
    sessionId,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    position: 1,
    createdAt: T,
  }));
  await database.sets.add({
    sessionId,
    sessionExerciseId,
    exerciseId: exercise.id,
    date: '2026-12-01',
    setNumber: 1,
    setType: 'working',
    weightKg: 40,
    reps: 8,
    createdAt: T,
  });
  await database.warmupEntries.add({ sessionId, kind: 'cardio', name: 'Rowing', durationMin: 5, createdAt: T });
  return database;
}

/** Every table's rows, sorted by key, for comparing two databases. */
async function snapshot(database: TrackerDB): Promise<BackupTables> {
  const entries = await Promise.all(BACKUP_TABLES.map(async (table) => [table.name, await database.table(table.name).toArray()]));
  return Object.fromEntries(entries) as BackupTables;
}

/** Backs up as the app does (the file is saved, then remembered) and reads the file back. */
async function roundTrip(database: TrackerDB): Promise<Backup> {
  const backup = await createBackup({ appVersion: '0.9.0', now: NOW }, database);
  await recordBackup(backup, database);
  const result = parseBackup(backupToJson(backup), 1);
  if (!result.ok) throw new Error(result.error);
  return result.backup;
}

describe('createBackup', () => {
  it('holds every table, and changes nothing', async () => {
    const database = await filled();
    const backup = await createBackup({ appVersion: '0.9.0', now: NOW }, database);
    expect(backup).toMatchObject({ app: 'tracker', format: 1, schemaVersion: 1, appVersion: '0.9.0', exportedAt: NOW.toISOString() });
    expect(Object.keys(backup.tables).sort()).toEqual(BACKUP_TABLES.map((table) => table.name).sort());
    expect(backup.tables.foodLog).toHaveLength(1);
    expect(backup.tables.exercises.length).toBeGreaterThan(50);
    expect(backup.tables.settings[0].lastBackupAt).toBe(NOW.getTime());
    expect((await database.settings.get(1))?.lastBackupAt).toBeUndefined();
  });

  it('is remembered once saved', async () => {
    const database = await filled();
    await recordBackup(await createBackup({ appVersion: '0.9.0', now: NOW }, database), database);
    expect((await database.settings.get(1))?.lastBackupAt).toBe(NOW.getTime());
  });
});

describe('restoreBackup', () => {
  it('restores everything into an empty database', async () => {
    const source = await filled();
    const backup = await roundTrip(source);
    const target = freshDb();
    await restoreBackup(backup, target);
    expect(await snapshot(target)).toEqual(await snapshot(source));
  });

  it('replaces what was there, keeping the ids', async () => {
    const backup = await roundTrip(await filled());
    const target = await filled();
    await target.foodLog.clear();
    await target.foodLog.add({ date: '2026-12-17', meal: 'lunch', productName: 'Soup', quantity: 1, unit: 'serving', kcal: 200, proteinG: 8, createdAt: T, updatedAt: T });
    await target.bodyWeights.add({ date: '2026-12-17', weightKg: 61, createdAt: T, updatedAt: T });
    await restoreBackup(backup, target);
    const log = await target.foodLog.toArray();
    expect(log.map((entry) => [entry.id, entry.productName])).toEqual([[1, '=Oats "jumbo"']]);
    expect(await target.bodyWeights.count()).toBe(1);
    // New rows never reuse a restored id. (IndexedDB never lowers an auto-increment
    // counter, so the next id may be higher than the largest restored one.)
    const next = await target.foodLog.add({ date: '2026-12-18', meal: 'lunch', productName: 'Soup', quantity: 1, unit: 'serving', kcal: 200, proteinG: 8, createdAt: T, updatedAt: T });
    expect(next).toBeGreaterThan(Math.max(...log.map((entry) => entry.id ?? 0)));
  });

  it('marks the backup date as the last backup', async () => {
    const backup = await roundTrip(await filled());
    const target = freshDb();
    await restoreBackup(backup, target);
    expect((await target.settings.get(1))?.lastBackupAt).toBe(NOW.getTime());
  });

  it('changes nothing when the restore fails', async () => {
    const backup = await roundTrip(await filled());
    // A set added twice (which parseBackup would refuse) fails partway through, after
    // the tables before it were already replaced.
    const broken: Backup = {
      ...backup,
      tables: { ...backup.tables, sets: [...backup.tables.sets, { ...backup.tables.sets[0] }] },
    };
    const target = freshDb();
    await ensureSeedData(target);
    await target.bodyWeights.add({ date: '2026-12-17', weightKg: 61, createdAt: T, updatedAt: T });
    const before = await snapshot(target);
    await expect(restoreBackup(broken, target)).rejects.toMatchObject({ name: 'BulkError' });
    expect(await snapshot(target)).toEqual(before);
  });

  it('adds built-in data that is newer than the backup', async () => {
    const backup = await roundTrip(await filled());
    const older: Backup = {
      ...backup,
      tables: {
        ...backup.tables,
        splitTemplates: backup.tables.splitTemplates.filter((template) => !template.isBuiltIn),
        meta: [{ key: 'seedVersion', value: 2 }],
      },
    };
    const target = freshDb();
    await restoreBackup(older, target);
    expect(await getSeedVersion(target)).toBe(SEED_VERSION);
    expect(await target.splitTemplates.count()).toBe(BUILT_IN_TEMPLATES.length);
  });
});

describe('countRows', () => {
  it('counts every table', async () => {
    const counts = await countRows(await filled());
    expect(counts).toMatchObject({ profile: 1, foodLog: 1, products: 1, sets: 1, workoutSessions: 1, settings: 1, meta: 1 });
    expect(Object.keys(counts)).toHaveLength(BACKUP_TABLES.length);
  });
});

describe('CSV', () => {
  const table = (name: TableName): BackupTable => {
    const found = BACKUP_TABLES.find((entry) => entry.name === name);
    if (!found) throw new Error(name);
    return found;
  };

  it('writes the listed columns first, then any others, without internal ones', () => {
    const csv = tableToCsv(table('products'), [
      { id: 1, name: 'Oats', nameKey: 'oats', kcal: 375, extra: 'kept' },
    ]);
    const [header, row] = csv.split('\r\n');
    const columns = header.split(',');
    expect(columns.slice(0, 3)).toEqual(['id', 'name', 'brand']);
    expect(columns.at(-1)).toBe('extra');
    expect(columns).not.toContain('nameKey');
    expect(row.split(',')[columns.indexOf('extra')]).toBe('kept');
  });

  it('writes timestamps, lists, booleans and guarded text', () => {
    const csv = tableToCsv(table('workoutSessions'), [
      {
        id: 1,
        date: '2026-12-01',
        title: '+Push, heavy',
        bodyParts: ['chest', 'triceps'],
        status: 'completed',
        startedAt: new Date(2026, 11, 1, 7, 5, 9).getTime(),
        durationSec: 3600,
        restTimerEndsAt: 1,
        createdAt: T,
        updatedAt: T,
      },
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('id,date,title,bodyParts,templateId,status,startedAt,endedAt,durationSec,notes,createdAt,updatedAt');
    expect(lines[1]).toBe(`1,2026-12-01,"'+Push, heavy",chest; triceps,,completed,2026-12-01 07:05:09,,3600,,2026-12-01 08:00:00,2026-12-01 08:00:00`);
    expect(lines[2]).toBe('');
    expect(tableToCsv(table('settings'), [{ id: 1, onboardingComplete: true, dismissedGoalReview: 'x' }])).not.toContain('dismissed');
    expect(tableToCsv(table('settings'), [{ id: 1, onboardingComplete: true }]).split('\r\n')[1]).toContain(',true,');
  });

  it('exports a file for every table but the app data', async () => {
    const files = await exportCsvFiles(await filled());
    expect(files.map((file) => file.fileName)).toEqual([
      'profile.csv',
      'body_weights.csv',
      'goal_plans.csv',
      'products.csv',
      'food_log.csv',
      'exercises.csv',
      'split_templates.csv',
      'workout_sessions.csv',
      'session_exercises.csv',
      'sets.csv',
      'warmup_entries.csv',
      'settings.csv',
    ]);
    const food = files.find((file) => file.table === 'foodLog');
    expect(food?.rows).toBe(1);
    expect(food?.csv.startsWith(CSV_BOM)).toBe(false);
    expect(food?.csv.split('\r\n')[1]).toContain(`,"'=Oats ""jumbo""",`);
  });
});
