import { liveQuery } from 'dexie';
import { describe, expect, it } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import { createSession, finishSession } from './workouts';

const freshDb = setupTestDatabases();

/** Waits for the next value of a live query that satisfies `test`. */
function nextValue<T>(query: () => Promise<T>, test: (value: T) => boolean, timeoutMs = 2000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      subscription.unsubscribe();
      reject(new Error('Timed out waiting for the live query to update'));
    }, timeoutMs);
    const subscription = liveQuery(query).subscribe({
      next: (value) => {
        if (test(value)) {
          clearTimeout(timer);
          subscription.unsubscribe();
          resolve(value);
        }
      },
      error: reject,
    });
  });
}

describe('live queries (regression)', () => {
  it('see a finished workout in a sorted, limited list', async () => {
    const database = freshDb();
    const id = await createSession({ date: '2026-12-18', bodyParts: ['chest'] }, database);
    const recent = () => database.workoutSessions.orderBy('date').reverse().limit(30).toArray();

    // A subscriber sees the session in progress…
    await nextValue(recent, (rows) => rows[0]?.status === 'in_progress');
    const updated = nextValue(recent, (rows) => rows[0]?.status === 'completed');
    // …and must see it finished once that is saved.
    await finishSession(id, {}, database);
    expect((await updated)[0].status).toBe('completed');
  });

  it('runs the database without the optimistic query cache', () => {
    const database = freshDb();
    expect((database as unknown as { _options: { cache?: string } })._options.cache).toBe('disabled');
  });
});
