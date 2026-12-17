import { describe, expect, it, vi } from 'vitest';
import { setupTestDatabases } from '../test/databases';
import { logWeight } from './bodyWeights';
import { completeOnboarding, getProfile, saveProfile, type ProfileInput } from './profile';
import { getSettings } from './settings';

const freshDb = setupTestDatabases();

const NOW = new Date(2026, 11, 17, 9, 30);
const LATER = new Date(2026, 11, 20, 8, 0);

const FULL_INPUT: ProfileInput = {
  name: ' Asha ',
  sex: 'female',
  age: 28,
  heightCm: 165,
  weightKg: 62.5,
  bodyFatPct: 24,
  activityLevel: 'moderate',
  targetWeightKg: 58,
};

const REQUIRED_ONLY: ProfileInput = { sex: 'male', age: 34, heightCm: 178, weightKg: 84 };

describe('completeOnboarding', () => {
  it('saves the profile, logs the first weight and finishes setup', async () => {
    const database = freshDb();

    await completeOnboarding(FULL_INPUT, 'lb', database, NOW);

    expect(await getProfile(database)).toEqual({
      id: 1,
      name: 'Asha',
      sex: 'female',
      age: 28,
      heightCm: 165,
      weightKg: 62.5,
      bodyFatPct: 24,
      activityLevel: 'moderate',
      targetWeightKg: 58,
      createdAt: NOW.getTime(),
      updatedAt: NOW.getTime(),
    });
    expect(await database.bodyWeights.toArray()).toMatchObject([
      { date: '2026-12-17', weightKg: 62.5 },
    ]);
    expect(await getSettings(database)).toMatchObject({
      onboardingComplete: true,
      weightUnit: 'lb',
    });
  });

  it('stores no keys for optional fields left empty', async () => {
    const database = freshDb();
    await completeOnboarding({ ...REQUIRED_ONLY, name: '   ' }, 'kg', database, NOW);
    expect(Object.keys((await getProfile(database)) ?? {}).sort()).toEqual(
      ['age', 'createdAt', 'heightCm', 'id', 'sex', 'updatedAt', 'weightKg'].sort(),
    );
  });

  it('saves nothing when a step fails', async () => {
    const database = freshDb();
    await database.open();
    vi.spyOn(database.settings, 'put').mockRejectedValueOnce(new Error('disk full'));

    await expect(completeOnboarding(FULL_INPUT, 'kg', database, NOW)).rejects.toThrow('disk full');

    expect(await getProfile(database)).toBeUndefined();
    expect(await database.bodyWeights.count()).toBe(0);
    expect((await getSettings(database)).onboardingComplete).toBe(false);
  });
});

describe('saveProfile', () => {
  it('logs a changed weight for today and keeps the creation time', async () => {
    const database = freshDb();
    await completeOnboarding(REQUIRED_ONLY, 'kg', database, NOW);

    await saveProfile({ ...REQUIRED_ONLY, weightKg: 82.6 }, database, LATER);

    expect(await getProfile(database)).toMatchObject({
      weightKg: 82.6,
      createdAt: NOW.getTime(),
      updatedAt: LATER.getTime(),
    });
    expect(await database.bodyWeights.orderBy('date').toArray()).toMatchObject([
      { date: '2026-12-17', weightKg: 84 },
      { date: '2026-12-20', weightKg: 82.6 },
    ]);
  });

  it('logs nothing when the weight is unchanged', async () => {
    const database = freshDb();
    await completeOnboarding(REQUIRED_ONLY, 'kg', database, NOW);

    await saveProfile({ ...REQUIRED_ONLY, age: 35 }, database, LATER);

    expect((await getProfile(database))?.age).toBe(35);
    expect(await database.bodyWeights.count()).toBe(1);
  });

  it('removes optional fields that were cleared', async () => {
    const database = freshDb();
    await completeOnboarding(FULL_INPUT, 'kg', database, NOW);

    await saveProfile({ ...FULL_INPUT, name: '', bodyFatPct: undefined }, database, LATER);

    const profile = await getProfile(database);
    expect(profile).not.toHaveProperty('name');
    expect(profile).not.toHaveProperty('bodyFatPct');
    expect(profile).toMatchObject({ activityLevel: 'moderate', targetWeightKg: 58 });
  });

  it('follows the body-weight log after saving', async () => {
    const database = freshDb();
    await completeOnboarding(REQUIRED_ONLY, 'kg', database, NOW);
    await logWeight({ date: '2026-12-20', weightKg: 83 }, database, LATER);

    expect((await getProfile(database))?.weightKg).toBe(83);
  });
});
