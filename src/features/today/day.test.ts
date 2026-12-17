import { describe, expect, it } from 'vitest';
import { dayFromQuery, dayPath, dayTitle, logPath, mealFromQuery } from './day';

const TODAY = '2026-12-18';

describe('day helpers', () => {
  it('reads the day from the URL, ignoring bad or future dates', () => {
    expect(dayFromQuery('2026-12-16', TODAY)).toBe('2026-12-16');
    expect(dayFromQuery(null, TODAY)).toBe(TODAY);
    expect(dayFromQuery('2026-12-19', TODAY)).toBe(TODAY);
    expect(dayFromQuery('16/12/2026', TODAY)).toBe(TODAY);
  });

  it('builds paths', () => {
    expect(dayPath(TODAY, TODAY)).toBe('/today');
    expect(dayPath('2026-12-16', TODAY)).toBe('/today?date=2026-12-16');
    expect(logPath(TODAY, TODAY)).toBe('/log');
    expect(logPath('2026-12-16', TODAY, { meal: 'lunch' })).toBe('/log?date=2026-12-16&meal=lunch');
    expect(logPath(TODAY, TODAY, { product: 4 })).toBe('/log?product=4');
  });

  it('names days', () => {
    expect(dayTitle(TODAY, TODAY)).toBe('Today');
    expect(dayTitle('2026-12-17', TODAY)).toBe('Yesterday');
    expect(dayTitle('2026-12-15', TODAY, 'en-GB')).toMatch(/^Tue,? 15 Dec$/);
  });

  it('reads meals', () => {
    expect(mealFromQuery('post_workout')).toBe('post_workout');
    expect(mealFromQuery('brunch')).toBeUndefined();
  });
});
