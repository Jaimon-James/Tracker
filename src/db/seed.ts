import { db as appDb, type TrackerDB } from './db';
import { DEFAULT_SETTINGS } from './settings';

/**
 * Built-in data (default settings now; the exercise library and split templates in
 * later milestones) is versioned separately from the schema. When a release ships
 * new built-in data, bump SEED_VERSION and add a step below. Each step runs once,
 * in order, and never overwrites the user's own data.
 */
export const SEED_VERSION = 1;

const SEED_VERSION_KEY = 'seedVersion';

export async function getSeedVersion(database: TrackerDB = appDb): Promise<number> {
  const entry = await database.meta.get(SEED_VERSION_KEY);
  return typeof entry?.value === 'number' ? entry.value : 0;
}

export async function ensureSeedData(database: TrackerDB = appDb): Promise<void> {
  await database.transaction('rw', database.tables, async () => {
    const installed = await getSeedVersion(database);
    if (installed >= SEED_VERSION) return;

    if (installed < 1) {
      // v1: default settings (kept if a settings row already exists).
      if (!(await database.settings.get(1))) {
        await database.settings.put(DEFAULT_SETTINGS);
      }
    }

    await database.meta.put({ key: SEED_VERSION_KEY, value: SEED_VERSION });
  });
}
