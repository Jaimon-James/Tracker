import { describe, expect, it } from 'vitest';
import { ADHERENCE_RULE, dayNumber, dayTotalsText, daysText, gapText, gramsText, kcalText, weekdayShort } from './format';

describe('insight formatting', () => {
  it('formats calories and grams as whole numbers', () => {
    expect(kcalText(1849.6, 'en-GB')).toBe('1,850 kcal');
    expect(gramsText(141.5, 'en-GB')).toBe('142 g');
  });

  it('labels axes', () => {
    expect(weekdayShort('2026-12-14', 'en-GB')).toBe('Mon');
    expect(dayNumber('2026-12-05')).toBe('5');
    expect(daysText(1)).toBe('1 day');
    expect(daysText(3)).toBe('3 days');
  });

  it('describes the gap to a goal', () => {
    const kcal = (value: number) => kcalText(value, 'en-GB');
    expect(gapText(1850, 2100, kcal)).toBe('250 kcal under');
    expect(gapText(2140.4, 2100, kcal)).toBe('40 kcal over');
    expect(gapText(2100.3, 2100, kcal)).toBe('on the goal');
  });

  it('summarises a day', () => {
    const totals = { kcal: 1850, proteinG: 142.4 };
    expect(dayTotalsText({ totals, goal: { calorieGoal: 2100, proteinGoalG: 150 } }, 'en-GB')).toBe(
      '1,850 of 2,100 kcal · 142 of 150 g protein',
    );
    expect(dayTotalsText({ totals }, 'en-GB')).toBe('1,850 kcal · 142 g protein');
  });

  it('explains the adherence rule with the real thresholds', () => {
    expect(ADHERENCE_RULE).toBe(
      'On target: calories within 10% of the goal and at least 90% of the protein goal. Close: within 20% and 75%.',
    );
  });
});
