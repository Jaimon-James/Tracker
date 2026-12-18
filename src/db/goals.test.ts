import { describe, expect, it } from 'vitest';
import { calculateGoal, type BodyStats } from '../lib/goalPlans';
import { setupTestDatabases } from '../test/databases';
import { applyGoalPlan, getGoalForDate } from './goals';
import { DEFAULT_SETTINGS } from './settings';
import type { GoalPlan } from './types';

const freshDb = setupTestDatabases();

const at = (day: number, hour = 9) => new Date(2026, 11, day, hour, 0);
const STATS: BodyStats = { sex: 'male', age: 30, heightCm: 178, weightKg: 80, activityLevel: 'moderate' };

const plan = (startDate: string, calorieGoal: number): GoalPlan => ({
  planId: 'moderate_cut',
  startDate,
  bmrFormula: 'mifflin_st_jeor',
  bmrKcal: 1700,
  tdeeKcal: 2400,
  weightKg: 80,
  proteinPerKg: 2,
  calorieGoal,
  proteinGoalG: 160,
  createdAt: 0,
});

describe('getGoalForDate', () => {
  it('uses the latest plan that started on or before the day', async () => {
    const database = freshDb();
    expect(await getGoalForDate('2026-12-18', database)).toBeUndefined();
    await database.goalPlans.bulkAdd([plan('2026-12-01', 1900), plan('2026-12-15', 2000)]);
    expect(await getGoalForDate('2026-11-30', database)).toBeUndefined();
    expect((await getGoalForDate('2026-12-10', database))?.calorieGoal).toBe(1900);
    expect((await getGoalForDate('2026-12-15', database))?.calorieGoal).toBe(2000);
    expect((await getGoalForDate('2026-12-31', database))?.calorieGoal).toBe(2000);
  });
});

describe('applyGoalPlan', () => {
  it('starts the plan today, replacing one started today and keeping older ones', async () => {
    const database = freshDb();
    await applyGoalPlan(calculateGoal(STATS, 'maintenance'), database, at(10));
    await applyGoalPlan(calculateGoal(STATS, 'bulk'), database, at(18, 8));
    await database.settings.put({ ...DEFAULT_SETTINGS, dismissedGoalReview: 'moderate_cut:2180:152' });

    await applyGoalPlan(calculateGoal(STATS, 'moderate_cut'), database, at(18, 9));

    const plans = await database.goalPlans.orderBy('startDate').toArray();
    expect(plans.map((saved) => [saved.startDate, saved.planId])).toEqual([
      ['2026-12-10', 'maintenance'],
      ['2026-12-18', 'moderate_cut'],
    ]);
    expect((await getGoalForDate('2026-12-15', database))?.planId).toBe('maintenance');
    expect(await getGoalForDate('2026-12-18', database)).toMatchObject({
      calorieGoal: 2240,
      proteinGoalG: 160,
      createdAt: at(18, 9).getTime(),
    });
    expect((await database.settings.get(1))?.dismissedGoalReview).toBeUndefined();
  });
});
