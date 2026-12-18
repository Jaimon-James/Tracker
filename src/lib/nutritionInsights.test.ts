import { describe, expect, it } from 'vitest';
import type { FoodLogEntry, GoalPlan } from '../db/types';
import {
  adherence,
  foodsMissingMacros,
  goalOn,
  macroSplit,
  nutritionByDay,
  summarizePeriod,
  weeklyTrend,
  wholePercents,
} from './nutritionInsights';

const plan = (startDate: string, calorieGoal: number, proteinGoalG: number, createdAt = 0): GoalPlan => ({
  planId: 'moderate_cut',
  startDate,
  bmrFormula: 'mifflin_st_jeor',
  bmrKcal: 1700,
  tdeeKcal: 2500,
  weightKg: 80,
  proteinPerKg: 2,
  calorieGoal,
  proteinGoalG,
  createdAt,
});

let nextId = 1;
const food = (date: string, kcal: number, proteinG: number, extra: Partial<FoodLogEntry> = {}): FoodLogEntry => ({
  id: nextId++,
  date,
  meal: 'lunch',
  productName: 'Food',
  quantity: 100,
  unit: 'g',
  kcal,
  proteinG,
  createdAt: 0,
  updatedAt: 0,
  ...extra,
});

describe('goalOn', () => {
  const plans = [plan('2026-12-10', 2000, 150), plan('2026-12-01', 2200, 140)];

  it('uses the latest plan that started on or before the day', () => {
    expect(goalOn(plans, '2026-12-05')?.calorieGoal).toBe(2200);
    expect(goalOn(plans, '2026-12-10')?.calorieGoal).toBe(2000);
    expect(goalOn(plans, '2026-12-31')?.calorieGoal).toBe(2000);
  });

  it('has no goal before the first plan', () => {
    expect(goalOn(plans, '2026-11-30')).toBeUndefined();
    expect(goalOn([], '2026-12-05')).toBeUndefined();
  });

  it('takes the newer of two plans that start on the same day', () => {
    expect(goalOn([plan('2026-12-01', 1800, 150, 2), plan('2026-12-01', 2000, 150, 1)], '2026-12-02')?.calorieGoal).toBe(1800);
  });
});

describe('nutritionByDay', () => {
  it('adds up each day and attaches the goal of that day', () => {
    const days = nutritionByDay(
      [food('2026-12-01', 500, 30), food('2026-12-01', 700, 40, { carbsG: 80 }), food('2026-12-03', 300, 10)],
      ['2026-12-01', '2026-12-02', '2026-12-03'],
      [plan('2026-12-02', 2000, 150)],
    );
    expect(days.map((day) => [day.date, day.foods, day.totals.kcal, day.goal?.calorieGoal])).toEqual([
      ['2026-12-01', 2, 1200, undefined],
      ['2026-12-02', 0, 0, 2000],
      ['2026-12-03', 1, 300, 2000],
    ]);
    expect(days[0].totals.carbsG).toBe(80);
  });
});

describe('adherence', () => {
  const goal = { calorieGoal: 2000, proteinGoalG: 150 };
  const totals = (kcal: number, proteinG: number) => ({ kcal, proteinG });

  it.each([
    [2000, 150, 'on'],
    [1800, 135, 'on'], // 10% under, exactly 90% protein
    [2200, 200, 'on'], // 10% over
    [1790, 150, 'close'], // just over 10% under
    [2000, 134, 'close'], // protein under 90%
    [1600, 113, 'close'], // 20% under, just over 75% protein
    [1590, 150, 'off'],
    [2000, 110, 'off'],
    [2500, 150, 'off'],
  ] as const)('%d kcal and %d g protein → %s', (kcal, protein, expected) => {
    expect(adherence({ foods: 1, totals: totals(kcal, protein), goal })).toBe(expected);
  });

  it('needs something logged and a goal', () => {
    expect(adherence({ foods: 0, totals: totals(0, 0), goal })).toBe('not_logged');
    expect(adherence({ foods: 2, totals: totals(2000, 150) })).toBe('no_goal');
  });
});

describe('summarizePeriod', () => {
  const plans = [plan('2026-12-01', 2000, 150)];
  const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];

  it('averages over logged days and finds the highest and lowest', () => {
    const summary = summarizePeriod(
      nutritionByDay(
        [
          food('2026-11-30', 1500, 100), // no goal yet
          food('2026-12-01', 2000, 150), // on
          food('2026-12-02', 2600, 120), // off
          food('2026-12-04', 1500, 120), // off (25% under)
          food('2026-12-04', 300, 0), // → 1800 kcal, 120 g: close
        ],
        days,
        plans,
      ),
    );
    expect(summary).toMatchObject({
      days: 5,
      loggedDays: 4,
      goalDays: 3,
      onTargetDays: 1,
      closeDays: 1,
      avgKcal: (1500 + 2000 + 2600 + 1800) / 4,
      avgProteinG: (100 + 150 + 120 + 120) / 4,
      avgCalorieGoal: 2000,
      avgProteinGoalG: 150,
    });
    expect(summary.highest?.date).toBe('2026-12-02');
    expect(summary.lowest?.date).toBe('2026-11-30');
  });

  it('leaves averages out when nothing was logged', () => {
    const summary = summarizePeriod(nutritionByDay([], days, plans));
    expect(summary).toEqual({ days: 5, loggedDays: 0, goalDays: 0, onTargetDays: 0, closeDays: 0 });
  });

  it('keeps the earlier day on a tie', () => {
    const summary = summarizePeriod(
      nutritionByDay([food('2026-12-01', 2000, 150), food('2026-12-02', 2000, 150)], days, plans),
    );
    expect(summary.highest?.date).toBe('2026-12-01');
    expect(summary.lowest?.date).toBe('2026-12-01');
  });
});

describe('macroSplit', () => {
  it('splits the energy from protein, carbs and fat', () => {
    const split = macroSplit({ kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 });
    // 600 + 800 + 540 = 1940 kcal
    expect(split?.map((part) => [part.macro, part.grams, part.kcal, part.percent])).toEqual([
      ['protein', 150, 600, 31],
      ['carbs', 200, 800, 41],
      ['fat', 60, 540, 28],
    ]);
  });

  it('counts missing carbs and fat as zero', () => {
    expect(macroSplit({ kcal: 400, proteinG: 25 })?.map((part) => part.percent)).toEqual([100, 0, 0]);
  });

  it('has nothing to split without macros', () => {
    expect(macroSplit({ kcal: 0, proteinG: 0 })).toBeUndefined();
  });
});

describe('wholePercents', () => {
  it('always adds up to 100', () => {
    expect(wholePercents([33.33, 33.33, 33.34])).toEqual([33, 33, 34]);
    expect(wholePercents([30.9, 41.2, 27.9])).toEqual([31, 41, 28]);
    expect(wholePercents([50, 50, 0])).toEqual([50, 50, 0]);
  });
});

describe('foodsMissingMacros', () => {
  it('counts foods without carbs or fat', () => {
    expect(foodsMissingMacros([{ carbsG: 1, fatG: 1 }, { carbsG: 1 }, {}, { fatG: 0, carbsG: 0 }])).toBe(2);
  });
});

describe('weeklyTrend', () => {
  it('averages calories over logged days and weight over weigh-ins, week by week', () => {
    const weeks = weeklyTrend(
      [
        { date: '2026-11-30', kcal: 1800 },
        { date: '2026-12-01', kcal: 1000 },
        { date: '2026-12-01', kcal: 1200 },
        { date: '2026-12-09', kcal: 2500 },
        { date: '2026-12-15', kcal: 3000 }, // after lastDay
      ],
      [
        { date: '2026-12-02', weightKg: 80 },
        { date: '2026-12-05', weightKg: 79 },
        { date: '2026-12-15', weightKg: 78 }, // after lastDay
      ],
      '2026-11-30',
      3,
      '2026-12-14',
    );
    expect(weeks).toEqual([
      { weekStart: '2026-11-30', loggedDays: 2, avgKcal: 2000, weighIns: 2, avgWeightKg: 79.5 },
      { weekStart: '2026-12-07', loggedDays: 1, avgKcal: 2500, weighIns: 0 },
      { weekStart: '2026-12-14', loggedDays: 0, weighIns: 0 },
    ]);
  });
});
