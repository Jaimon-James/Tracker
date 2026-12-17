import { describe, expect, it } from 'vitest';
import {
  addDays,
  describeDay,
  formatShortDate,
  isISODate,
  parseISODate,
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
