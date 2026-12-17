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
