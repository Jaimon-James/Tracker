import type { ISODate } from '../../db/types';
import { parseISODate } from '../../lib/dates';
import { CLOSE_TO_TARGET, ON_TARGET, type DayNutrition } from '../../lib/nutritionInsights';

/** Whole calories with grouping: "1,850". */
export const kcalNumber = (value: number, locale?: string) => new Intl.NumberFormat(locale).format(Math.round(value));

export const kcalText = (value: number, locale?: string) => `${kcalNumber(value, locale)} kcal`;

/** Whole grams: "142 g". */
export const gramsText = (value: number, locale?: string) => `${new Intl.NumberFormat(locale).format(Math.round(value))} g`;

/** Short weekday, for a week's axis: "Mon". */
export const weekdayShort = (date: ISODate, locale?: string) =>
  new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(parseISODate(date));

/** Day of the month, for a month's axis: "15". */
export const dayNumber = (date: ISODate) => String(Number(date.slice(8, 10)));

/** "5 days" / "1 day". */
export const daysText = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

/** How far a total is from its goal: "250 kcal under", "40 g over" or "on the goal". */
export function gapText(value: number, goal: number, format: (value: number) => string): string {
  const gap = Math.round(value) - Math.round(goal);
  if (gap === 0) return 'on the goal';
  return `${format(Math.abs(gap))} ${gap > 0 ? 'over' : 'under'}`;
}

/** "1,850 of 2,100 kcal · 142 of 150 g protein", or plain totals without a goal. */
export function dayTotalsText(day: Pick<DayNutrition, 'totals' | 'goal'>, locale?: string): string {
  const { totals, goal } = day;
  const kcal = goal
    ? `${kcalNumber(totals.kcal, locale)} of ${kcalText(goal.calorieGoal, locale)}`
    : kcalText(totals.kcal, locale);
  const protein = goal
    ? `${Math.round(totals.proteinG)} of ${gramsText(goal.proteinGoalG, locale)} protein`
    : `${gramsText(totals.proteinG, locale)} protein`;
  return `${kcal} · ${protein}`;
}

/** How a day on target is counted, in words. */
export const ADHERENCE_RULE =
  `On target: calories within ${ON_TARGET.calorieTolerance * 100}% of the goal and at least ` +
  `${ON_TARGET.proteinShare * 100}% of the protein goal. Close: within ` +
  `${CLOSE_TO_TARGET.calorieTolerance * 100}% and ${CLOSE_TO_TARGET.proteinShare * 100}%.`;
