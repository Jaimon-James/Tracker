import type { ISODate, MealType } from '../../db/types';
import { addDays, formatShortDate, isISODate } from '../../lib/dates';
import { MEALS } from '../../lib/portion';

/*
 * The Today screen can show any past day: #/today?date=2026-12-16. Today itself is
 * plain #/today.
 */

/** The day to show: a valid date from the URL that isn't in the future, else today. */
export function dayFromQuery(value: string | null, today: ISODate): ISODate {
  return value && isISODate(value) && value <= today ? value : today;
}

export function dayPath(date: ISODate, today: ISODate): string {
  return date === today ? '/today' : `/today?date=${date}`;
}

/** "Today", "Yesterday" or a short date such as "Tue 15 Dec". */
export function dayTitle(date: ISODate, today: ISODate, locale?: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  return formatShortDate(date, today, locale);
}

/** The Log food screen for a day and, optionally, a meal or a product. */
export function logPath(date: ISODate, today: ISODate, options: { meal?: MealType; product?: number } = {}): string {
  const params = new URLSearchParams();
  if (date !== today) params.set('date', date);
  if (options.meal) params.set('meal', options.meal);
  if (options.product !== undefined) params.set('product', String(options.product));
  const text = params.toString();
  return text ? `/log?${text}` : '/log';
}

export function mealFromQuery(value: string | null): MealType | undefined {
  return MEALS.find((meal) => meal.value === value)?.value;
}
