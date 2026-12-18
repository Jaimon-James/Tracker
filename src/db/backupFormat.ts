import { isISODate } from '../lib/dates';
import { BACKUP_TABLES, type BackupTable, type TableName } from './backupTables';

/*
 * The JSON backup file: every table's rows as they are stored, plus what is needed to
 * check the file before restoring it.
 *
 *   {
 *     "app": "tracker",
 *     "format": 1,                 // this file layout
 *     "schemaVersion": 1,          // the database schema the rows follow
 *     "appVersion": "0.9.0",
 *     "exportedAt": "2026-12-18T09:30:00.000Z",
 *     "tables": { "profile": [ … ], "foodLog": [ … ], … }
 *   }
 *
 * A file is checked completely before anything is restored, so a damaged or
 * hand-edited file is refused with a message saying what is wrong and where.
 */

export const BACKUP_APP = 'tracker';
export const BACKUP_FORMAT = 1;

/** The largest file the app reads as a backup: far more than years of daily logging. */
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

export type Row = Record<string, unknown>;
export type BackupTables = Record<TableName, Row[]>;

export interface Backup {
  app: typeof BACKUP_APP;
  format: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  tables: BackupTables;
}

export type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

/** Fields checked on each row, beyond its key. */
interface RowRules {
  /** Local dates, "2026-12-18". */
  dates?: readonly string[];
  /** Text that must be present. */
  texts?: readonly string[];
  /** Numbers that must be present, finite and not negative. */
  numbers?: readonly string[];
  /** Optional numbers: when present, finite and not negative. */
  optionalNumbers?: readonly string[];
  /** Fields with a unique index: no two rows may share a value. */
  unique?: readonly string[];
}

const RULES: Record<TableName, RowRules> = {
  profile: { numbers: ['age', 'heightCm', 'weightKg'] },
  bodyWeights: { dates: ['date'], numbers: ['weightKg'], unique: ['date'] },
  goalPlans: { dates: ['startDate'], texts: ['planId'], numbers: ['calorieGoal', 'proteinGoalG'] },
  products: { texts: ['name', 'nameKey'], numbers: ['kcal', 'proteinG', 'basisAmount'], unique: ['nameKey'] },
  foodLog: { dates: ['date'], texts: ['productName', 'meal'], numbers: ['kcal', 'proteinG', 'quantity'], optionalNumbers: ['productId'] },
  exercises: { texts: ['name', 'bodyPart'] },
  splitTemplates: { texts: ['name'] },
  workoutSessions: { dates: ['date'], texts: ['status'] },
  sessionExercises: { texts: ['exerciseId'], numbers: ['sessionId', 'position'] },
  sets: { dates: ['date'], texts: ['exerciseId', 'setType'], numbers: ['sessionId', 'sessionExerciseId'] },
  warmupEntries: { texts: ['name'], numbers: ['sessionId'] },
  settings: {},
  meta: {},
};

const isRecord = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

class BackupError extends Error {}

/** The key of a row, if it is valid for the table. */
function rowKey(table: BackupTable, row: Row): string | number | undefined {
  switch (table.key) {
    case 'single':
      return row.id === 1 ? 1 : undefined;
    case 'auto':
      return Number.isInteger(row.id) && (row.id as number) > 0 ? (row.id as number) : undefined;
    case 'text':
      return typeof row.id === 'string' && row.id.length > 0 ? row.id : undefined;
    case 'meta':
      return typeof row.key === 'string' && row.key.length > 0 ? row.key : undefined;
  }
}

function checkTable(table: BackupTable, value: unknown): Row[] {
  if (value === undefined) return []; // a table this backup didn't have yet
  if (!Array.isArray(value)) throw new BackupError(`${table.label}: the rows are not a list.`);
  const rules = RULES[table.name];
  const keys = new Set<string | number>();
  const uniqueValues = new Map<string, Set<unknown>>((rules.unique ?? []).map((field) => [field, new Set()]));

  return value.map((row, index) => {
    const where = `${table.label}, row ${index + 1}`;
    if (!isRecord(row)) throw new BackupError(`${where} is not a record.`);
    const key = rowKey(table, row);
    if (key === undefined) throw new BackupError(`${where}: its ${table.key === 'meta' ? 'key' : 'id'} is missing or not valid.`);
    if (keys.has(key)) throw new BackupError(`${where}: the id ${String(key)} is used twice.`);
    keys.add(key);

    for (const field of rules.dates ?? []) {
      if (typeof row[field] !== 'string' || !isISODate(row[field])) {
        throw new BackupError(`${where}: “${field}” is missing or not a valid date.`);
      }
    }
    for (const field of rules.texts ?? []) {
      if (typeof row[field] !== 'string' || row[field] === '') throw new BackupError(`${where}: “${field}” is missing.`);
    }
    const numberOk = (field: string) =>
      typeof row[field] === 'number' && Number.isFinite(row[field]) && (row[field] as number) >= 0;
    for (const field of rules.numbers ?? []) {
      if (!numberOk(field)) throw new BackupError(`${where}: “${field}” is missing or not a valid number.`);
    }
    for (const field of rules.optionalNumbers ?? []) {
      if (row[field] !== undefined && !numberOk(field)) throw new BackupError(`${where}: “${field}” is not a valid number.`);
    }
    for (const [field, seen] of uniqueValues) {
      if (seen.has(row[field])) throw new BackupError(`${where}: another row has the same “${field}” (${String(row[field])}).`);
      seen.add(row[field]);
    }
    return row;
  });
}

/**
 * Reads and checks a backup file's text. `schemaVersion` is the database schema this
 * app uses; backups from a newer schema or file format are refused.
 */
export function parseBackup(text: string, schemaVersion: number): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not a Tracker backup: it is not valid JSON.' };
  }
  if (!isRecord(data) || data.app !== BACKUP_APP || !isRecord(data.tables)) {
    return { ok: false, error: 'This file is not a Tracker backup.' };
  }
  if (!Number.isInteger(data.format) || !Number.isInteger(data.schemaVersion)) {
    return { ok: false, error: 'This backup is damaged: its version is missing.' };
  }
  if ((data.format as number) > BACKUP_FORMAT || (data.schemaVersion as number) > schemaVersion) {
    return {
      ok: false,
      error: `This backup was made by a newer version of Tracker${typeof data.appVersion === 'string' ? ` (${data.appVersion})` : ''}. Update the app, then restore it.`,
    };
  }
  if (typeof data.exportedAt !== 'string' || Number.isNaN(Date.parse(data.exportedAt))) {
    return { ok: false, error: 'This backup is damaged: the date it was made is missing.' };
  }

  try {
    const tables = Object.fromEntries(
      BACKUP_TABLES.map((table) => [table.name, checkTable(table, (data.tables as Row)[table.name])]),
    ) as BackupTables;
    if (tables.settings.length !== 1) throw new BackupError('Settings: the backup has no settings.');
    if (tables.settings[0].onboardingComplete === true && tables.profile.length !== 1) {
      throw new BackupError('Profile: the backup has no profile.');
    }
    return {
      ok: true,
      backup: {
        app: BACKUP_APP,
        format: data.format as number,
        schemaVersion: data.schemaVersion as number,
        appVersion: typeof data.appVersion === 'string' ? data.appVersion : 'unknown',
        exportedAt: data.exportedAt,
        tables,
      },
    };
  } catch (error) {
    if (error instanceof BackupError) return { ok: false, error: `This backup is damaged. ${error.message}` };
    throw error;
  }
}

/** How many rows each table of a backup holds. */
export function tableCounts(tables: BackupTables): Record<TableName, number> {
  return Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length])) as Record<TableName, number>;
}

/** What a backup holds, in words, for the restore screen: "412 foods logged", … */
export function backupContents(counts: Readonly<Partial<Record<TableName, number>>>): string[] {
  const parts: [TableName, string, string][] = [
    ['foodLog', 'food logged', 'foods logged'],
    ['products', 'product', 'products'],
    ['workoutSessions', 'workout', 'workouts'],
    ['sets', 'set', 'sets'],
    ['bodyWeights', 'weigh-in', 'weigh-ins'],
    ['goalPlans', 'goal plan', 'goal plans'],
  ];
  return parts.map(([table, one, many]) => {
    const count = counts[table] ?? 0;
    return `${new Intl.NumberFormat().format(count)} ${count === 1 ? one : many}`;
  });
}

/** "tracker-backup-2026-12-18.json" */
export function backupFileName(date: string): string {
  return `tracker-backup-${date}.json`;
}
