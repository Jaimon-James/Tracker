import { describe, expect, it } from 'vitest';
import {
  anchorForView,
  insightsFromQuery,
  insightsPath,
  periodOf,
  recentMonths,
  shiftPeriod,
  type InsightsState,
} from './insightsRoute';

const TODAY = '2026-12-17'; // a Thursday

const state = (overrides: Partial<InsightsState> = {}): InsightsState => ({
  tab: 'nutrition',
  view: 'week',
  date: TODAY,
  month: '2026-12',
  ...overrides,
});

describe('insightsFromQuery', () => {
  it('defaults to this week of nutrition', () => {
    expect(insightsFromQuery(new URLSearchParams(), TODAY)).toEqual(state());
  });

  it('reads the tab, view, date and month', () => {
    expect(insightsFromQuery(new URLSearchParams('tab=workouts&month=2026-10'), TODAY)).toMatchObject({
      tab: 'workouts',
      month: '2026-10',
    });
    expect(insightsFromQuery(new URLSearchParams('view=month&date=2026-11-01'), TODAY)).toMatchObject({
      view: 'month',
      date: '2026-11-01',
    });
  });

  it('ignores invalid and future values', () => {
    expect(insightsFromQuery(new URLSearchParams('tab=x&view=year&date=2027-01-01&month=2027-01'), TODAY)).toEqual(state());
    expect(insightsFromQuery(new URLSearchParams('date=2026-02-30&month=2026-13'), TODAY)).toEqual(state());
  });
});

describe('insightsPath', () => {
  it('leaves out defaults', () => {
    expect(insightsPath(state(), TODAY)).toBe('/insights');
    expect(insightsPath(state({ date: '2026-12-14' }), TODAY)).toBe('/insights'); // same week
    expect(insightsPath(state({ tab: 'workouts' }), TODAY)).toBe('/insights?tab=workouts');
  });

  it('keeps what differs', () => {
    expect(insightsPath(state({ view: 'month', date: '2026-11-01' }), TODAY)).toBe('/insights?view=month&date=2026-11-01');
    expect(insightsPath(state({ view: 'day', date: TODAY }), TODAY)).toBe('/insights?view=day');
    expect(insightsPath(state({ tab: 'workouts', month: '2026-09' }), TODAY)).toBe('/insights?tab=workouts&month=2026-09');
  });

  it('round-trips through the query', () => {
    const original = state({ view: 'day', date: '2026-12-03' });
    const path = insightsPath(original, TODAY);
    expect(insightsFromQuery(new URLSearchParams(path.split('?')[1]), TODAY)).toEqual(original);
  });
});

describe('periodOf', () => {
  it('finds the day, week (Monday to Sunday) or month, up to today', () => {
    expect(periodOf('day', '2026-12-03', TODAY)).toEqual({ start: '2026-12-03', last: '2026-12-03', end: '2026-12-03' });
    expect(periodOf('week', TODAY, TODAY)).toEqual({ start: '2026-12-14', last: '2026-12-20', end: TODAY });
    expect(periodOf('week', '2026-12-09', TODAY)).toEqual({ start: '2026-12-07', last: '2026-12-13', end: '2026-12-13' });
    expect(periodOf('month', TODAY, TODAY)).toEqual({ start: '2026-12-01', last: '2026-12-31', end: TODAY });
    expect(periodOf('month', '2026-02-10', TODAY)).toEqual({ start: '2026-02-01', last: '2026-02-28', end: '2026-02-28' });
  });
});

describe('shiftPeriod', () => {
  it('moves by a day, a week or a month', () => {
    expect(shiftPeriod('day', '2026-12-01', -1, TODAY)).toBe('2026-11-30');
    expect(shiftPeriod('week', TODAY, -1, TODAY)).toBe('2026-12-07');
    expect(shiftPeriod('week', '2026-12-09', 1, TODAY)).toBe('2026-12-14');
    expect(shiftPeriod('month', TODAY, -1, TODAY)).toBe('2026-11-01');
    expect(shiftPeriod('month', '2026-01-20', -1, TODAY)).toBe('2025-12-01');
  });

  it('never moves into the future', () => {
    expect(shiftPeriod('day', TODAY, 1, TODAY)).toBeUndefined();
    expect(shiftPeriod('week', TODAY, 1, TODAY)).toBeUndefined();
    expect(shiftPeriod('month', TODAY, 1, TODAY)).toBeUndefined();
    expect(shiftPeriod('month', '2026-11-05', 1, TODAY)).toBe('2026-12-01');
  });
});

describe('anchorForView', () => {
  it('stays on today when the current period includes it', () => {
    expect(anchorForView('day', state({ view: 'month', date: '2026-12-01' }), TODAY)).toBe(TODAY);
  });

  it('otherwise opens the first day of the period, or keeps the date for a longer view', () => {
    expect(anchorForView('day', state({ view: 'month', date: '2026-10-01' }), TODAY)).toBe('2026-10-01');
    expect(anchorForView('day', state({ view: 'week', date: '2026-10-07' }), TODAY)).toBe('2026-10-05');
    expect(anchorForView('month', state({ view: 'week', date: '2026-10-07' }), TODAY)).toBe('2026-10-07');
  });
});

describe('recentMonths', () => {
  it('lists months back from this one', () => {
    expect(recentMonths(TODAY, 3)).toEqual(['2026-12', '2026-11', '2026-10']);
  });
});
