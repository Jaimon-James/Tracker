import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db as appDb, type TrackerDB } from './db';
import type { GoalPlan, ISODate } from './types';

/**
 * The goals for a day come from the latest plan that started on or before it, so past
 * days keep the goals they had. Plans are created in Settings (milestone 5).
 */
export function getGoalForDate(date: ISODate, database: TrackerDB = appDb): Promise<GoalPlan | undefined> {
  return database.goalPlans.where('startDate').belowOrEqual(date).last();
}

export function useGoalForDate(date: ISODate): { goal: GoalPlan | undefined; loaded: boolean } {
  const result = useLiveQuery(async () => ({ row: await getGoalForDate(date) }), [date]);
  return useMemo(() => ({ goal: result?.row, loaded: result !== undefined }), [result]);
}
