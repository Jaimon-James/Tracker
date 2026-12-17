import { afterEach } from 'vitest';
import { TrackerDB } from '../db/db';

let counter = 0;

/**
 * Call once at the top of a test file. Returns a function that creates an empty,
 * uniquely named database; every database it created is deleted after each test.
 */
export function setupTestDatabases(): () => TrackerDB {
  const open: TrackerDB[] = [];

  afterEach(async () => {
    await Promise.all(open.splice(0).map((database) => database.delete()));
  });

  return () => {
    counter += 1;
    const database = new TrackerDB(`tracker-test-${counter}`);
    open.push(database);
    return database;
  };
}
