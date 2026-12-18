import type { ISODate } from '../../db/types';
import {
  addDays,
  addMonths,
  isISODate,
  isISOMonth,
  monthEnd,
  monthOf,
  monthStart,
  startOfWeek,
  type ISOMonth,
} from '../../lib/dates';

/*
 * What the Insights screen shows lives in its URL, so Back and reloads keep it:
 *   #/insights                                  nutrition, this week
 *   #/insights?view=month&date=2026-11-01       nutrition, November 2026
 *   #/insights?view=day&date=2026-12-15         nutrition, one day
 *   #/insights?tab=workouts&month=2026-11       workouts, November 2026
 */

export type InsightsTab = 'nutrition' | 'workouts';
export type NutritionView = 'day' | 'week' | 'month';

export interface InsightsState {
  tab: InsightsTab;
  view: NutritionView;
  /** A day in the nutrition period shown. */
  date: ISODate;
  /** The month of the workout summary. */
  month: ISOMonth;
}

const VIEWS: readonly NutritionView[] = ['day', 'week', 'month'];

export function insightsFromQuery(query: URLSearchParams, today: ISODate): InsightsState {
  const tab = query.get('tab') === 'workouts' ? 'workouts' : 'nutrition';
  const viewText = query.get('view');
  const view = VIEWS.find((value) => value === viewText) ?? 'week';
  const dateText = query.get('date');
  const date = dateText && isISODate(dateText) && dateText <= today ? dateText : today;
  const monthText = query.get('month');
  const month = monthText && isISOMonth(monthText) && monthText <= monthOf(today) ? monthText : monthOf(today);
  return { tab, view, date, month };
}

/** The path for a state, leaving out what is already the default. */
export function insightsPath(state: InsightsState, today: ISODate): string {
  const params = new URLSearchParams();
  if (state.tab === 'workouts') {
    params.set('tab', 'workouts');
    if (state.month !== monthOf(today)) params.set('month', state.month);
  } else {
    if (state.view !== 'week') params.set('view', state.view);
    if (!isInPeriod(today, periodOf(state.view, state.date, today))) params.set('date', state.date);
  }
  const text = params.toString();
  return text ? `/insights?${text}` : '/insights';
}

export interface Period {
  start: ISODate;
  /** Last day of the period. */
  last: ISODate;
  /** Last day with data so far: the last day, or today for the current period. */
  end: ISODate;
}

export function periodOf(view: NutritionView, date: ISODate, today: ISODate): Period {
  let start: ISODate;
  let last: ISODate;
  if (view === 'day') {
    start = date;
    last = date;
  } else if (view === 'week') {
    start = startOfWeek(date);
    last = addDays(start, 6);
  } else {
    start = monthStart(monthOf(date));
    last = monthEnd(monthOf(date));
  }
  return { start, last, end: last < today ? last : today };
}

export function isInPeriod(date: ISODate, period: Pick<Period, 'start' | 'last'>): boolean {
  return date >= period.start && date <= period.last;
}

/** The first day of the period before (-1) or after (+1); undefined when it would be in the future. */
export function shiftPeriod(view: NutritionView, date: ISODate, direction: -1 | 1, today: ISODate): ISODate | undefined {
  const { start } = periodOf(view, date, today);
  const next =
    view === 'day'
      ? addDays(start, direction)
      : view === 'week'
        ? addDays(start, 7 * direction)
        : monthStart(addMonths(monthOf(start), direction));
  return next > today ? undefined : next;
}

/** When switching view, stay on today if it is in the current period, else on its first day. */
export function anchorForView(view: NutritionView, state: InsightsState, today: ISODate): ISODate {
  const period = periodOf(state.view, state.date, today);
  if (isInPeriod(today, period)) return today;
  return view === 'day' ? period.start : state.date;
}

/** The months offered by the month picker, newest first. */
export function recentMonths(today: ISODate, count = 24): ISOMonth[] {
  return Array.from({ length: count }, (_, index) => addMonths(monthOf(today), -index));
}
