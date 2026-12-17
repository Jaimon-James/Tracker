import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db as appDb, type TrackerDB } from './db';
import type { AppSettings } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 1,
  theme: 'system',
  weightUnit: 'kg',
  exerciseTimerEnabled: false,
  restTimerEnabled: false,
  restTimerSeconds: 90,
  restTimerSound: true,
  restTimerVibrate: true,
  onboardingComplete: false,
};

export type SettingsPatch = Partial<Omit<AppSettings, 'id'>>;

export async function getSettings(database: TrackerDB = appDb): Promise<AppSettings> {
  const stored = await database.settings.get(1);
  return { ...DEFAULT_SETTINGS, ...stored, id: 1 };
}

export async function updateSettings(
  patch: SettingsPatch,
  database: TrackerDB = appDb,
): Promise<AppSettings> {
  return database.transaction('rw', database.settings, async () => {
    const next: AppSettings = { ...(await getSettings(database)), ...patch, id: 1 };
    await database.settings.put(next);
    return next;
  });
}

/**
 * Current settings, updated live. `loaded` is false until the database has answered;
 * until then `settings` holds the defaults.
 */
export function useSettingsQuery(): { settings: AppSettings; loaded: boolean } {
  // Wrapping the row tells "still loading" (undefined) apart from "no row yet" ({ row: undefined }).
  const result = useLiveQuery(async () => ({ row: await appDb.settings.get(1) }), []);
  return useMemo(
    () => ({
      settings: { ...DEFAULT_SETTINGS, ...result?.row, id: 1 },
      loaded: result !== undefined,
    }),
    [result],
  );
}

/** Current settings, updated live. Defaults are returned while the database loads. */
export function useSettings(): AppSettings {
  return useSettingsQuery().settings;
}
