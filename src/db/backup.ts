import { useLiveQuery } from 'dexie-react-hooks';
import { formatTimestamp, guardFormula, toCsv } from '../lib/csv';
import { BACKUP_APP, BACKUP_FORMAT, type Backup, type BackupTables, type Row } from './backupFormat';
import { BACKUP_TABLES, TIMESTAMP_COLUMNS, type BackupTable, type TableName } from './backupTables';
import { db as appDb, type TrackerDB } from './db';
import { ensureSeedData } from './seed';

/*
 * Backup, restore and CSV export. See backupFormat.ts for the file layout and checks.
 */

/** Every table's rows, read in one transaction so they are consistent with each other. */
async function readAllTables(database: TrackerDB): Promise<BackupTables> {
  return database.transaction('r', database.tables, async () => {
    const entries = await Promise.all(
      BACKUP_TABLES.map(async (table) => [table.name, (await database.table(table.name).toArray()) as Row[]] as const),
    );
    return Object.fromEntries(entries) as BackupTables;
  });
}

/**
 * A full backup of the database, made at `now`. It changes nothing: call recordBackup
 * once the file has been saved or shared.
 */
export async function createBackup(
  options: { appVersion: string; now?: Date },
  database: TrackerDB = appDb,
): Promise<Backup> {
  const now = options.now ?? new Date();
  const tables = await readAllTables(database);
  // The file's own copy of the settings says when it was made.
  tables.settings = tables.settings.map((row) => ({ ...row, lastBackupAt: now.getTime() }));
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schemaVersion: database.verno,
    appVersion: options.appVersion,
    exportedAt: now.toISOString(),
    tables,
  };
}

/** Remembers when the last backup was saved, for the reminder in Settings. */
export async function recordBackup(backup: Backup, database: TrackerDB = appDb): Promise<void> {
  await database.settings.update(1, { lastBackupAt: Date.parse(backup.exportedAt) });
}

/** The backup as the text of a .json file. */
export function backupToJson(backup: Backup): string {
  return JSON.stringify(backup, null, 1);
}

/**
 * Replaces everything in the database with a checked backup (see parseBackup). It all
 * happens in one transaction: if anything fails, nothing changes. Built-in data that
 * is newer than the backup (e.g. new exercises) is added afterwards.
 */
export async function restoreBackup(backup: Backup, database: TrackerDB = appDb): Promise<void> {
  const exportedAt = Date.parse(backup.exportedAt);
  await database.transaction('rw', database.tables, async () => {
    for (const table of BACKUP_TABLES) {
      const store = database.table(table.name);
      await store.clear();
      let rows = backup.tables[table.name];
      if (table.name === 'settings') rows = rows.map((row) => ({ ...row, lastBackupAt: exportedAt }));
      if (rows.length > 0) await store.bulkAdd(rows);
    }
  });
  await ensureSeedData(database);
}

/** How many rows each table holds. */
export async function countRows(database: TrackerDB = appDb): Promise<Record<TableName, number>> {
  const counts = await Promise.all(BACKUP_TABLES.map(async (table) => [table.name, await database.table(table.name).count()] as const));
  return Object.fromEntries(counts) as Record<TableName, number>;
}

export function useRowCounts(): Record<TableName, number> | undefined {
  return useLiveQuery(() => countRows(), []);
}

/* --------------------------------------------------------------------- CSV */

/** One cell: timestamps as local date and time, lists joined with "; ", text guarded. */
function csvCell(value: unknown, column: string): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'number') return TIMESTAMP_COLUMNS.has(column) ? formatTimestamp(value) : String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return guardFormula(value.map(String).join('; '));
  if (typeof value === 'object') return guardFormula(JSON.stringify(value));
  return guardFormula(String(value));
}

/** A table's rows as CSV: the listed columns first, then any other fields the rows have. */
export function tableToCsv(table: BackupTable, rows: readonly Row[]): string {
  const omit = new Set(table.csvOmit ?? []);
  const columns = [...(table.csvColumns ?? [])];
  for (const row of rows) {
    for (const field of Object.keys(row)) {
      if (!omit.has(field) && !columns.includes(field)) columns.push(field);
    }
  }
  return toCsv(
    columns,
    rows.map((row) => columns.map((column) => csvCell(row[column], column))),
  );
}

export interface CsvFile {
  table: TableName;
  label: string;
  /** e.g. "food_log.csv" */
  fileName: string;
  rows: number;
  csv: string;
}

/** A CSV file for every table that has one, from one consistent read. */
export async function exportCsvFiles(database: TrackerDB = appDb): Promise<CsvFile[]> {
  const tables = await readAllTables(database);
  return BACKUP_TABLES.flatMap((table) =>
    table.csvFile
      ? [
          {
            table: table.name,
            label: table.label,
            fileName: `${table.csvFile}.csv`,
            rows: tables[table.name].length,
            csv: tableToCsv(table, tables[table.name]),
          },
        ]
      : [],
  );
}
