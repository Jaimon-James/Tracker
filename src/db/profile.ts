import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { todayISO } from '../lib/dates';
import { recordDayWeight } from './bodyWeights';
import { db as appDb, type TrackerDB } from './db';
import { updateSettings } from './settings';
import type { Profile, WeightUnit } from './types';

/** The fields of the profile that the user fills in. */
export type ProfileInput = Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>;

export function getProfile(database: TrackerDB = appDb): Promise<Profile | undefined> {
  return database.profile.get(1);
}

/** Builds the stored row. Optional fields left empty are removed, not stored as undefined. */
function buildProfile(input: ProfileInput, existing: Profile | undefined, now: Date): Profile {
  const name = input.name?.trim();
  return {
    id: 1,
    ...(name ? { name } : {}),
    sex: input.sex,
    age: input.age,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    ...(input.bodyFatPct !== undefined ? { bodyFatPct: input.bodyFatPct } : {}),
    ...(input.activityLevel !== undefined ? { activityLevel: input.activityLevel } : {}),
    ...(input.targetWeightKg !== undefined ? { targetWeightKg: input.targetWeightKg } : {}),
    createdAt: existing?.createdAt ?? now.getTime(),
    updatedAt: now.getTime(),
  };
}

/**
 * Finishes first-launch setup in one transaction: saves the profile, logs today's
 * weight as the first body-weight entry, and stores the chosen unit.
 */
export async function completeOnboarding(
  input: ProfileInput,
  weightUnit: WeightUnit,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction(
    'rw',
    [database.profile, database.bodyWeights, database.settings],
    async () => {
      const existing = await database.profile.get(1);
      await database.profile.put(buildProfile(input, existing, now));
      await recordDayWeight(todayISO(now), input.weightKg, database, now);
      await updateSettings({ onboardingComplete: true, weightUnit }, database);
    },
  );
}

/**
 * Saves profile changes. A changed weight is also logged for today, so the
 * body-weight log and the profile stay in step.
 */
export async function saveProfile(
  input: ProfileInput,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<void> {
  await database.transaction('rw', database.profile, database.bodyWeights, async () => {
    const existing = await database.profile.get(1);
    await database.profile.put(buildProfile(input, existing, now));
    if (existing?.weightKg !== input.weightKg) {
      await recordDayWeight(todayISO(now), input.weightKg, database, now);
    }
  });
}

/**
 * The profile, updated live. `loaded` is false until the database has answered;
 * `profile` is undefined before onboarding is finished.
 */
export function useProfileQuery(): { profile: Profile | undefined; loaded: boolean } {
  // Wrapping the row tells "still loading" (undefined) apart from "no profile" ({ row: undefined }).
  const result = useLiveQuery(async () => ({ row: await appDb.profile.get(1) }), []);
  return useMemo(() => ({ profile: result?.row, loaded: result !== undefined }), [result]);
}
