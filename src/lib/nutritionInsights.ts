import type { BodyWeightEntry, FoodLogEntry, GoalPlan, ISODate, Nutrients } from '../db/types';
import { addDays, daysInRange } from './dates';
import { sumNutrients } from './portion';

/*
 * Nutrition insights: day totals against the goal of that day, adherence, period
 * summaries, the macro split and the weekly weight-and-calories trend. Pure functions,
 * so the Insights screen only loads rows and draws.
 */

/** The goals a day is measured against. */
export type DayTargets = Pick<GoalPlan, 'calorieGoal' | 'proteinGoalG'>;

/**
 * The plan in force on `date`: the latest one that started on or before it (the same
 * rule as getGoalForDate in db/goals.ts). `plans` may be in any order.
 */
export function goalOn<T extends Pick<GoalPlan, 'startDate' | 'createdAt'>>(
  plans: readonly T[],
  date: ISODate,
): T | undefined {
  let found: T | undefined;
  for (const plan of plans) {
    if (plan.startDate > date) continue;
    if (
      !found ||
      plan.startDate > found.startDate ||
      (plan.startDate === found.startDate && plan.createdAt >= found.createdAt)
    ) {
      found = plan;
    }
  }
  return found;
}

export interface DayNutrition {
  date: ISODate;
  /** How many foods were logged. */
  foods: number;
  totals: Nutrients;
  goal?: DayTargets;
}

/** Totals for each of `days`, with the goal in force on each day. */
export function nutritionByDay(
  entries: readonly FoodLogEntry[],
  days: readonly ISODate[],
  plans: readonly GoalPlan[],
): DayNutrition[] {
  const byDate = new Map<ISODate, FoodLogEntry[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.date);
    if (list) list.push(entry);
    else byDate.set(entry.date, [entry]);
  }
  return days.map((date) => {
    const logged = byDate.get(date) ?? [];
    const plan = goalOn(plans, date);
    return {
      date,
      foods: logged.length,
      totals: sumNutrients(logged),
      ...(plan ? { goal: { calorieGoal: plan.calorieGoal, proteinGoalG: plan.proteinGoalG } } : {}),
    };
  });
}

/* --------------------------------------------------------------- Adherence */

/**
 * A day is on target when calories are within 10% of the goal (either side) and
 * protein reaches at least 90% of its goal; close within 20% and 75%.
 */
export const ON_TARGET = { calorieTolerance: 0.1, proteinShare: 0.9 } as const;
export const CLOSE_TO_TARGET = { calorieTolerance: 0.2, proteinShare: 0.75 } as const;

export type Adherence = 'not_logged' | 'no_goal' | 'off' | 'close' | 'on';

export const ADHERENCE_LABELS: Record<Adherence, string> = {
  on: 'On target',
  close: 'Close',
  off: 'Off target',
  no_goal: 'No goal',
  not_logged: 'Nothing logged',
};

export function adherence(day: Pick<DayNutrition, 'foods' | 'totals' | 'goal'>): Adherence {
  if (day.foods === 0) return 'not_logged';
  if (!day.goal || day.goal.calorieGoal <= 0 || day.goal.proteinGoalG <= 0) return 'no_goal';
  const calorieGap = Math.abs(day.totals.kcal - day.goal.calorieGoal) / day.goal.calorieGoal;
  const proteinShare = day.totals.proteinG / day.goal.proteinGoalG;
  if (calorieGap <= ON_TARGET.calorieTolerance && proteinShare >= ON_TARGET.proteinShare) return 'on';
  if (calorieGap <= CLOSE_TO_TARGET.calorieTolerance && proteinShare >= CLOSE_TO_TARGET.proteinShare) {
    return 'close';
  }
  return 'off';
}

/* ------------------------------------------------------------ Period summary */

export interface PeriodSummary {
  /** Days in the period, up to today. */
  days: number;
  /** Days with at least one food logged; averages are over these. */
  loggedDays: number;
  /** Logged days that had a goal, so could be on target. */
  goalDays: number;
  onTargetDays: number;
  closeDays: number;
  avgKcal?: number;
  avgProteinG?: number;
  /** Average calorie and protein goal over the logged days that had one. */
  avgCalorieGoal?: number;
  avgProteinGoalG?: number;
  /** The logged days with the most and the fewest calories (the earlier day wins a tie). */
  highest?: DayNutrition;
  lowest?: DayNutrition;
}

export function summarizePeriod(days: readonly DayNutrition[]): PeriodSummary {
  const logged = days.filter((day) => day.foods > 0);
  const withGoal = logged.filter((day) => day.goal);
  const levels = logged.map(adherence);
  const mean = (values: number[]) =>
    values.length > 0 ? values.reduce((total, value) => total + value, 0) / values.length : undefined;

  let highest: DayNutrition | undefined;
  let lowest: DayNutrition | undefined;
  for (const day of logged) {
    if (!highest || day.totals.kcal > highest.totals.kcal) highest = day;
    if (!lowest || day.totals.kcal < lowest.totals.kcal) lowest = day;
  }

  const summary: PeriodSummary = {
    days: days.length,
    loggedDays: logged.length,
    goalDays: withGoal.length,
    onTargetDays: levels.filter((level) => level === 'on').length,
    closeDays: levels.filter((level) => level === 'close').length,
  };
  const avgKcal = mean(logged.map((day) => day.totals.kcal));
  const avgProteinG = mean(logged.map((day) => day.totals.proteinG));
  const avgCalorieGoal = mean(withGoal.map((day) => day.goal?.calorieGoal ?? 0));
  const avgProteinGoalG = mean(withGoal.map((day) => day.goal?.proteinGoalG ?? 0));
  if (avgKcal !== undefined) summary.avgKcal = avgKcal;
  if (avgProteinG !== undefined) summary.avgProteinG = avgProteinG;
  if (avgCalorieGoal !== undefined) summary.avgCalorieGoal = avgCalorieGoal;
  if (avgProteinGoalG !== undefined) summary.avgProteinGoalG = avgProteinGoalG;
  if (highest) summary.highest = highest;
  if (lowest) summary.lowest = lowest;
  return summary;
}

/* --------------------------------------------------------------- Macro split */

/** Energy per gram (Atwater factors). */
export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 } as const;

export type Macro = keyof typeof KCAL_PER_GRAM;

export const MACRO_LABELS: Record<Macro, string> = { protein: 'Protein', carbs: 'Carbs', fat: 'Fat' };

export interface MacroPart {
  macro: Macro;
  grams: number;
  kcal: number;
  /** Whole percent of the energy from the three macros; the parts add up to 100. */
  percent: number;
}

/**
 * Where the energy from protein, carbs and fat comes from. Undefined when there is
 * nothing to split.
 */
export function macroSplit(totals: Nutrients): MacroPart[] | undefined {
  const grams: Record<Macro, number> = {
    protein: totals.proteinG,
    carbs: totals.carbsG ?? 0,
    fat: totals.fatG ?? 0,
  };
  const macros = Object.keys(KCAL_PER_GRAM) as Macro[];
  const kcal = macros.map((macro) => grams[macro] * KCAL_PER_GRAM[macro]);
  const total = kcal.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return undefined;
  const percents = wholePercents(kcal.map((value) => (value / total) * 100));
  return macros.map((macro, index) => ({
    macro,
    grams: grams[macro],
    kcal: kcal[index],
    percent: percents[index],
  }));
}

/**
 * Rounds shares to whole numbers that still add up to 100, giving the leftover points
 * to the largest remainders.
 */
export function wholePercents(shares: readonly number[]): number[] {
  const floors = shares.map(Math.floor);
  let left = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = shares
    .map((share, index) => ({ index, remainder: share - Math.floor(share) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] += 1;
    left -= 1;
  }
  return floors;
}

/** Foods logged without carbs or fat on record: the split can't count what they hold. */
export function foodsMissingMacros(entries: readonly Pick<Nutrients, 'carbsG' | 'fatG'>[]): number {
  return entries.filter((entry) => entry.carbsG === undefined || entry.fatG === undefined).length;
}

/* ------------------------------------------------------- Weight and calories */

export interface WeekTrend {
  /** Monday of the week. */
  weekStart: ISODate;
  /** Average calories over the days of the week with food logged. */
  avgKcal?: number;
  loggedDays: number;
  /** Average of the week's weigh-ins. */
  avgWeightKg?: number;
  weighIns: number;
}

/**
 * Week-by-week average calories and body weight for `weeks` weeks from `firstMonday`,
 * counting only days up to `lastDay` (today).
 */
export function weeklyTrend(
  entries: readonly Pick<FoodLogEntry, 'date' | 'kcal'>[],
  weights: readonly Pick<BodyWeightEntry, 'date' | 'weightKg'>[],
  firstMonday: ISODate,
  weeks: number,
  lastDay: ISODate,
): WeekTrend[] {
  const kcalByDay = new Map<ISODate, number>();
  for (const entry of entries) kcalByDay.set(entry.date, (kcalByDay.get(entry.date) ?? 0) + entry.kcal);

  return Array.from({ length: weeks }, (_, index) => {
    const weekStart = addDays(firstMonday, index * 7);
    const weekEnd = addDays(weekStart, 6);
    const days = daysInRange(weekStart, weekEnd < lastDay ? weekEnd : lastDay);
    const dayKcal = days.flatMap((day) => {
      const kcal = kcalByDay.get(day);
      return kcal === undefined ? [] : [kcal];
    });
    const weekWeights = weights.filter((entry) => entry.date >= weekStart && entry.date <= weekEnd && entry.date <= lastDay);
    const trend: WeekTrend = { weekStart, loggedDays: dayKcal.length, weighIns: weekWeights.length };
    if (dayKcal.length > 0) trend.avgKcal = dayKcal.reduce((sum, value) => sum + value, 0) / dayKcal.length;
    if (weekWeights.length > 0) {
      trend.avgWeightKg = weekWeights.reduce((sum, entry) => sum + entry.weightKg, 0) / weekWeights.length;
    }
    return trend;
  });
}
