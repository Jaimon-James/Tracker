import { parseExerciseLibrary, toExerciseRows } from '../lib/exercises';
import { db as appDb, type TrackerDB } from './db';
import { DEFAULT_SETTINGS } from './settings';
import { BUILT_IN_TEMPLATES } from './splitTemplates';

/**
 * Built-in data is versioned separately from the schema. When a release ships new
 * built-in data, bump SEED_VERSION and add a step below. Each step runs once, in
 * order, and never touches the user's own data.
 *
 * - v1: default settings
 * - v2: the built-in exercise library (src/data/exercises/*.json)
 * - v3: the built-in split templates (Push/Pull/Legs, Bro split, Upper/Lower…)
 */
export const SEED_VERSION = 3;

const SEED_VERSION_KEY = 'seedVersion';

export async function getSeedVersion(database: TrackerDB = appDb): Promise<number> {
  const entry = await database.meta.get(SEED_VERSION_KEY);
  return typeof entry?.value === 'number' ? entry.value : 0;
}

/** The library JSON, loaded only when it has to be installed (its own small chunk). */
async function loadExerciseLibrary() {
  const { RAW_EXERCISE_LIBRARY } = await import('../data/exerciseLibrary');
  return parseExerciseLibrary(RAW_EXERCISE_LIBRARY);
}

export async function ensureSeedData(database: TrackerDB = appDb, now: Date = new Date()): Promise<void> {
  const installed = await getSeedVersion(database);
  if (installed >= SEED_VERSION) return;
  // Loaded before the transaction: awaiting anything but the database inside it would
  // end the transaction early.
  const library = installed < 2 ? await loadExerciseLibrary() : [];

  await database.transaction('rw', database.tables, async () => {
    // Checked again: another tab may have seeded in the meantime.
    const current = await getSeedVersion(database);
    if (current >= SEED_VERSION) return;

    if (current < 1) {
      // Default settings, kept if a settings row already exists.
      if (!(await database.settings.get(1))) {
        await database.settings.put(DEFAULT_SETTINGS);
      }
    }

    if (current < 2) {
      // Built-in exercises have slug ids; custom ones start with "custom-", so they
      // never collide.
      await database.exercises.bulkPut(toExerciseRows(library, now));
    }

    if (current < 3) {
      // The user's own templates are kept; built-in ones are added alongside.
      await database.splitTemplates.bulkAdd(
        BUILT_IN_TEMPLATES.map((template) => ({
          ...template,
          bodyParts: [...template.bodyParts],
          isBuiltIn: true,
          createdAt: now.getTime(),
        })),
      );
    }

    await database.meta.put({ key: SEED_VERSION_KEY, value: SEED_VERSION });
  });
}
