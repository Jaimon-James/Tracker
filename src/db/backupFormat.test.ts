import { describe, expect, it } from 'vitest';
import { backupContents, backupFileName, parseBackup, tableCounts } from './backupFormat';
import { BACKUP_TABLES } from './backupTables';
import { SCHEMA_V1 } from './db';

const settings = { id: 1, theme: 'system', weightUnit: 'kg', onboardingComplete: true };
const profile = { id: 1, sex: 'male', age: 30, heightCm: 178, weightKg: 80, createdAt: 0, updatedAt: 0 };

const file = (tables: Record<string, unknown> = {}, top: Record<string, unknown> = {}) =>
  JSON.stringify({
    app: 'tracker',
    format: 1,
    schemaVersion: 1,
    appVersion: '0.9.0',
    exportedAt: '2026-12-18T09:30:00.000Z',
    tables: { settings: [settings], profile: [profile], ...tables },
    ...top,
  });

const errorOf = (text: string) => {
  const result = parseBackup(text, 1);
  return result.ok ? undefined : result.error;
};

describe('BACKUP_TABLES', () => {
  it('covers every table in the database', () => {
    expect(BACKUP_TABLES.map((table) => table.name).sort()).toEqual(Object.keys(SCHEMA_V1).sort());
  });
});

describe('parseBackup', () => {
  it('reads a valid backup, with missing tables as empty', () => {
    const result = parseBackup(
      file({ foodLog: [{ id: 3, date: '2026-12-18', meal: 'lunch', productName: 'Oats', quantity: 40, kcal: 150, proteinG: 5 }] }),
      1,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.appVersion).toBe('0.9.0');
    expect(result.backup.tables.foodLog).toHaveLength(1);
    expect(result.backup.tables.sets).toEqual([]);
    expect(tableCounts(result.backup.tables)).toMatchObject({ foodLog: 1, sets: 0, settings: 1, profile: 1 });
    expect(Object.keys(result.backup.tables).sort()).toEqual(Object.keys(SCHEMA_V1).sort());
  });

  it('refuses files that are not backups', () => {
    expect(errorOf('not json')).toMatch(/not valid JSON/);
    expect(errorOf('[]')).toBe('This file is not a Tracker backup.');
    expect(errorOf(JSON.stringify({ app: 'other', tables: {} }))).toBe('This file is not a Tracker backup.');
    expect(errorOf(file({}, { tables: [] }))).toBe('This file is not a Tracker backup.');
  });

  it('refuses backups from a newer version', () => {
    expect(errorOf(file({}, { format: 2 }))).toMatch(/newer version of Tracker \(0\.9\.0\)\. Update the app/);
    expect(errorOf(file({}, { schemaVersion: 2 }))).toMatch(/newer version/);
    expect(errorOf(file({}, { format: '1' }))).toMatch(/version is missing/);
    expect(errorOf(file({}, { exportedAt: 'yesterday' }))).toMatch(/date it was made/);
  });

  it('says what is wrong and where', () => {
    expect(errorOf(file({ foodLog: { id: 1 } }))).toBe('This backup is damaged. Food log: the rows are not a list.');
    expect(errorOf(file({ foodLog: ['x'] }))).toBe('This backup is damaged. Food log, row 1 is not a record.');
    expect(errorOf(file({ bodyWeights: [{ date: '2026-12-01', weightKg: 80 }] }))).toBe(
      'This backup is damaged. Body weight, row 1: its id is missing or not valid.',
    );
    expect(
      errorOf(
        file({
          bodyWeights: [
            { id: 1, date: '2026-12-01', weightKg: 80 },
            { id: 2, date: '2026-12-31', weightKg: 80 },
            { id: 3, date: '2026-02-30', weightKg: 80 },
          ],
        }),
      ),
    ).toBe('This backup is damaged. Body weight, row 3: “date” is missing or not a valid date.');
    expect(errorOf(file({ products: [{ id: 1, name: 'Oats', nameKey: 'oats', kcal: -5, proteinG: 1, basisAmount: 100 }] }))).toMatch(
      /Products, row 1: “kcal” is missing or not a valid number/,
    );
    expect(errorOf(file({ exercises: [{ id: '', name: 'X', bodyPart: 'chest' }] }))).toMatch(/Exercises, row 1: its id/);
    expect(errorOf(file({ meta: [{ value: 3 }] }))).toMatch(/App data, row 1: its key/);
  });

  it('refuses duplicate ids and duplicate unique values', () => {
    const weight = (id: number, date: string) => ({ id, date, weightKg: 80 });
    expect(errorOf(file({ bodyWeights: [weight(1, '2026-12-01'), weight(1, '2026-12-02')] }))).toMatch(/row 2: the id 1 is used twice/);
    expect(errorOf(file({ bodyWeights: [weight(1, '2026-12-01'), weight(2, '2026-12-01')] }))).toMatch(
      /row 2: another row has the same “date” \(2026-12-01\)/,
    );
  });

  it('needs the settings, and a profile once set up', () => {
    expect(errorOf(file({ settings: [] }))).toMatch(/Settings: the backup has no settings/);
    expect(errorOf(file({ profile: [] }))).toMatch(/Profile: the backup has no profile/);
    expect(errorOf(file({ profile: [], settings: [{ ...settings, onboardingComplete: false }] }))).toBeUndefined();
    expect(errorOf(file({ profile: [{ ...profile, id: 2 }] }))).toMatch(/Profile, row 1: its id/);
  });
});

describe('backupContents', () => {
  it('describes what a backup holds', () => {
    expect(backupContents({ foodLog: 1200, products: 1, workoutSessions: 2, sets: 0, bodyWeights: 1 })).toEqual([
      `${new Intl.NumberFormat().format(1200)} foods logged`,
      '1 product',
      '2 workouts',
      '0 sets',
      '1 weigh-in',
      '0 goal plans',
    ]);
  });
});

describe('backupFileName', () => {
  it('names the file by date', () => {
    expect(backupFileName('2026-12-18')).toBe('tracker-backup-2026-12-18.json');
  });
});
