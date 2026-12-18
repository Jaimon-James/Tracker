import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { todayISO } from '../lib/dates';
import { toGoalPlanFields, type GoalCalculation } from '../lib/goalPlans';
import { db as appDb, requireKey, type TrackerDB } from './db';
import type { GoalPlan, ISODate } from './types';

/**
 * Goal plans keep their history: applying a plan starts it today, and the goals for
 * any day come from the latest plan that started on or before it, so past days keep
 * the goals they had.
 */
export function getGoalForDate(date: ISODate, database: TrackerDB = appDb): Promise<GoalPlan | undefined> {
  return database.goalPlans.where('startDate').belowOrEqual(date).last();
}

/**
 * Starts a plan today. A plan already started today is replaced rather than kept,
 * since it never applied to a finished day. Returns the plan's id.
 */
export async function applyGoalPlan(
  calculation: GoalCalculation,
  database: TrackerDB = appDb,
  now: Date = new Date(),
): Promise<number> {
  const startDate = todayISO(now);
  return database.transaction('rw', database.goalPlans, database.settings, async () => {
    const startedToday = await database.goalPlans.where('startDate').equals(startDate).toArray();
    await database.goalPlans.bulkDelete(startedToday.map((plan) => plan.id ?? -1));
    const id = requireKey(
      await database.goalPlans.add({
        ...toGoalPlanFields(calculation),
        startDate,
        createdAt: now.getTime(),
      }),
    );
    // A new plan answers any pending "update your goals?" question.
    await database.settings.update(1, { dismissedGoalReview: undefined });
    return id;
  });
}

/** Every plan, newest first (for history). */
export function getGoalHistory(database: TrackerDB = appDb): Promise<GoalPlan[]> {
  return database.goalPlans.orderBy('startDate').reverse().toArray();
}

export function useGoalForDate(date: ISODate): { goal: GoalPlan | undefined; loaded: boolean } {
  const result = useLiveQuery(async () => ({ row: await getGoalForDate(date) }), [date]);
  return useMemo(() => ({ goal: result?.row, loaded: result !== undefined }), [result]);
}
