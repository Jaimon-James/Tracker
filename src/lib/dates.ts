import type { ISODate } from '../db/types';

/**
 * Dates are handled as local calendar days ("2026-12-17"), never as UTC timestamps,
 * so food logged at 11 pm still counts for that day.
 */

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Local calendar date of `date` as "YYYY-MM-DD". */
export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now);
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toISODate(date) === value;
}

/** Midnight (local time) at the start of the given day. */
export function parseISODate(value: ISODate): Date {
  const match = ISO_DATE_RE.exec(value);
  if (!match) throw new Error(`Not an ISO date: "${value}"`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Adds whole calendar days. Safe across month ends and daylight-saving changes. */
export function addDays(value: ISODate, days: number): ISODate {
  const date = parseISODate(value);
  return toISODate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** e.g. "Thu, 17 Dec 2026" (in the device's locale). */
export function formatLongDate(value: ISODate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseISODate(value));
}

/** e.g. "Tue, 15 Dec", with the year added when it isn't the current one. */
export function formatShortDate(value: ISODate, today: ISODate = todayISO(), locale?: string): string {
  const sameYear = value.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(parseISODate(value));
}

/** "today", "yesterday", or a short date such as "Tue, 15 Dec". */
export function describeDay(value: ISODate, today: ISODate = todayISO(), locale?: string): string {
  if (value === today) return 'today';
  if (value === addDays(today, -1)) return 'yesterday';
  return formatShortDate(value, today, locale);
}

/* ------------------------------------------------------ Weeks and months */

/** A calendar month as "YYYY-MM", e.g. "2026-12". */
export type ISOMonth = string;

const ISO_MONTH_RE = /^(\d{4})-(\d{2})$/;

export function isISOMonth(value: string): boolean {
  const match = ISO_MONTH_RE.exec(value);
  return match !== null && Number(match[2]) >= 1 && Number(match[2]) <= 12;
}

/** The month a day belongs to: "2026-12-17" → "2026-12". */
export function monthOf(date: ISODate): ISOMonth {
  return date.slice(0, 7);
}

export function monthStart(month: ISOMonth): ISODate {
  return `${month}-01`;
}

export function monthEnd(month: ISOMonth): ISODate {
  const [year, monthNumber] = month.split('-').map(Number);
  // Day 0 of the next month is the last day of this one.
  return toISODate(new Date(year, monthNumber, 0));
}

export function addMonths(month: ISOMonth, months: number): ISOMonth {
  const [year, monthNumber] = month.split('-').map(Number);
  return toISODate(new Date(year, monthNumber - 1 + months, 1)).slice(0, 7);
}

/** The Monday on or before `date`: weeks run Monday to Sunday. */
export function startOfWeek(date: ISODate): ISODate {
  const weekday = parseISODate(date).getDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: ISODate, to: ISODate): number {
  // Calendar arithmetic on UTC dates, so a daylight-saving change can't shift the count.
  const utc = (value: ISODate) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** Every day from `start` to `end`, both included. Empty when `end` is before `start`. */
export function daysInRange(start: ISODate, end: ISODate): ISODate[] {
  const days: ISODate[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

/** e.g. "December 2026". */
export function formatMonth(month: ISOMonth, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
    parseISODate(monthStart(month)),
  );
}

/** e.g. "Dec", for chart axes. */
export function formatMonthShort(month: ISOMonth, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'short' }).format(parseISODate(monthStart(month)));
}

/** e.g. "14 Dec". */
export function formatDayMonth(date: ISODate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(parseISODate(date));
}

/** A span of days, e.g. "14 – 20 Dec 2026" (the exact form follows the locale). */
export function formatDateRange(start: ISODate, end: ISODate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).formatRange(
    parseISODate(start),
    parseISODate(end),
  );
}
