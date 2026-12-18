import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysBetween,
  daysInRange,
  describeDay,
  formatDateRange,
  formatDayMonth,
  formatMonth,
  formatMonthShort,
  formatShortDate,
  isISODate,
  isISOMonth,
  monthEnd,
  monthOf,
  monthStart,
  parseISODate,
  startOfWeek,
  toISODate,
} from './dates';

describe('toISODate', () => {
  it('uses the local calendar day, even late in the evening', () => {
    expect(toISODate(new Date(2026, 11, 17, 23, 30))).toBe('2026-12-17');
  });

  it('pads months and days', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-17', 0, '2026-12-17'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-12-17', -17, '2026-11-30'],
    ['2026-03-28', 7, '2026-04-04'],
  ])('%s %+d days → %s', (start, days, expected) => {
    expect(addDays(start, days)).toBe(expected);
  });
});

describe('isISODate', () => {
  it('accepts real calendar dates', () => {
    expect(isISODate('2026-12-17')).toBe(true);
    expect(isISODate('2028-02-29')).toBe(true);
  });

  it.each(['', '2026-02-30', '2026-13-01', '17-12-2026', '2026-1-5'])('rejects %j', (value) => {
    expect(isISODate(value)).toBe(false);
  });
});

describe('parseISODate', () => {
  it('returns local midnight', () => {
    const date = parseISODate('2026-12-17');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 11, 17, 0,
    ]);
  });

  it('throws on a malformed date', () => {
    expect(() => parseISODate('17/12/2026')).toThrow();
  });
});

describe('formatShortDate', () => {
  // Punctuation varies between ICU versions ("Tue 15 Dec" / "Tue, 15 Dec"), so match the parts.
  it('leaves out the current year', () => {
    expect(formatShortDate('2026-12-15', '2026-12-17', 'en-GB')).toMatch(/^Tue,? 15 Dec$/);
  });

  it('shows another year', () => {
    expect(formatShortDate('2025-12-15', '2026-12-17', 'en-GB')).toMatch(/^Mon,? 15 Dec 2025$/);
  });
});

describe('describeDay', () => {
  it('names today and yesterday', () => {
    expect(describeDay('2026-12-17', '2026-12-17')).toBe('today');
    expect(describeDay('2026-12-16', '2026-12-17')).toBe('yesterday');
  });

  it('knows yesterday across a year end', () => {
    expect(describeDay('2026-12-31', '2027-01-01')).toBe('yesterday');
  });

  it('shows older days as a short date', () => {
    expect(describeDay('2026-12-15', '2026-12-17', 'en-GB')).toMatch(/^Tue,? 15 Dec$/);
  });
});

describe('months', () => {
  it('validates months', () => {
    expect(isISOMonth('2026-12')).toBe(true);
    expect(isISOMonth('2026-13')).toBe(false);
    expect(isISOMonth('2026-00')).toBe(false);
    expect(isISOMonth('2026-12-01')).toBe(false);
  });

  it('finds the first and last day', () => {
    expect(monthOf('2026-12-17')).toBe('2026-12');
    expect(monthStart('2026-12')).toBe('2026-12-01');
    expect(monthEnd('2026-12')).toBe('2026-12-31');
    expect(monthEnd('2028-02')).toBe('2028-02-29');
    expect(monthEnd('2026-02')).toBe('2026-02-28');
    expect(monthEnd('2026-04')).toBe('2026-04-30');
  });

  it.each([
    ['2026-12', 1, '2027-01'],
    ['2026-01', -1, '2025-12'],
    ['2026-06', -12, '2025-06'],
    ['2026-06', 0, '2026-06'],
    ['2026-11', 14, '2028-01'],
  ])('%s %+d months → %s', (month, months, expected) => {
    expect(addMonths(month, months)).toBe(expected);
  });

  it('formats months', () => {
    expect(formatMonth('2026-12', 'en-GB')).toBe('December 2026');
    expect(formatMonthShort('2026-12', 'en-GB')).toBe('Dec');
  });
});

describe('weeks and ranges', () => {
  it.each([
    ['2026-12-14', '2026-12-14'], // Monday
    ['2026-12-17', '2026-12-14'], // Thursday
    ['2026-12-20', '2026-12-14'], // Sunday
    ['2027-01-01', '2026-12-28'], // across a year end
  ])('the week of %s starts on %s', (day, monday) => {
    expect(startOfWeek(day)).toBe(monday);
  });

  it('counts days between dates, across daylight-saving changes', () => {
    expect(daysBetween('2026-12-14', '2026-12-20')).toBe(6);
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-20', '2026-11-03')).toBe(14);
    expect(daysBetween('2026-12-20', '2026-12-14')).toBe(-6);
  });

  it('lists the days of a range', () => {
    expect(daysInRange('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(daysInRange('2026-12-17', '2026-12-17')).toEqual(['2026-12-17']);
    expect(daysInRange('2026-12-18', '2026-12-17')).toEqual([]);
  });

  it('formats days and ranges', () => {
    expect(formatDayMonth('2026-12-14', 'en-GB')).toBe('14 Dec');
    expect(formatDateRange('2026-12-14', '2026-12-20', 'en-GB')).toMatch(/^14\s?[–-]\s?20 Dec 2026$/);
  });
});
