import { describe, expect, it } from 'vitest';
import type { GoalPlan } from '../db/types';
import {
  basalMetabolicRate,
  calculateGoal,
  calorieGoal,
  clampProteinPerKg,
  dailyEnergyUse,
  goalReview,
  PLANS,
  planInfo,
  reviewKey,
  toGoalPlanFields,
  weeklyChangeKg,
  type BodyStats,
} from './goalPlans';

const MAN: BodyStats = { sex: 'male', age: 30, heightCm: 178, weightKg: 80, activityLevel: 'moderate' };
const WOMAN: BodyStats = { sex: 'female', age: 28, heightCm: 165, weightKg: 62.5 };

describe('BMR and TDEE', () => {
  it('uses Mifflin-St Jeor by default', () => {
    // 10×80 + 6.25×178 − 5×30 + 5 = 1767.5
    expect(basalMetabolicRate(MAN)).toEqual({ kcal: 1768, formula: 'mifflin_st_jeor' });
    // 10×62.5 + 6.25×165 − 5×28 − 161 = 1355.25
    expect(basalMetabolicRate(WOMAN)).toEqual({ kcal: 1355, formula: 'mifflin_st_jeor' });
  });

  it('uses Katch-McArdle when body fat is known', () => {
    // Lean mass 80 × 0.8 = 64 kg; 370 + 21.6 × 64 = 1752.4
    expect(basalMetabolicRate({ ...MAN, bodyFatPct: 20 })).toEqual({ kcal: 1752, formula: 'katch_mcardle' });
  });

  it('multiplies by the activity level, sedentary when unknown', () => {
    expect(dailyEnergyUse(1768, 'moderate')).toBe(2740);
    expect(dailyEnergyUse(1355, undefined)).toBe(1626);
    expect(dailyEnergyUse(1000, 'very_active')).toBe(1900);
  });
});

describe('plans', () => {
  it('has six plans from aggressive cut to bulk', () => {
    expect(PLANS.map((plan) => plan.id)).toEqual([
      'aggressive_cut',
      'moderate_cut',
      'mild_cut',
      'maintenance',
      'lean_bulk',
      'bulk',
    ]);
  });

  it('sets calories from TDEE, rounded to 10 kcal', () => {
    expect(PLANS.map((plan) => calorieGoal(2740, plan))).toEqual([2060, 2240, 2490, 2740, 2990, 3240]);
  });

  it('estimates the weekly change', () => {
    expect(weeklyChangeKg(2240, 2740)).toBeCloseTo(-0.4545, 3);
    expect(weeklyChangeKg(2990, 2740)).toBeCloseTo(0.2273, 3);
  });

  it('keeps protein within 1.6–2.2 g/kg', () => {
    expect(clampProteinPerKg(1.2)).toBe(1.6);
    expect(clampProteinPerKg(2.5)).toBe(2.2);
    expect(clampProteinPerKg(1.85)).toBe(1.9);
  });
});

describe('calculateGoal', () => {
  it('works out a moderate cut with 2 g/kg protein', () => {
    const goal = calculateGoal(MAN, 'moderate_cut');
    expect(goal).toMatchObject({
      bmrKcal: 1768,
      bmrFormula: 'mifflin_st_jeor',
      tdeeKcal: 2740,
      activityAssumed: false,
      calorieGoal: 2240,
      proteinPerKg: 2,
      proteinGoalG: 160,
      warnings: { belowBmr: false, fastLoss: false },
    });
    expect(toGoalPlanFields(goal)).toEqual({
      planId: 'moderate_cut',
      bmrFormula: 'mifflin_st_jeor',
      bmrKcal: 1768,
      tdeeKcal: 2740,
      weightKg: 80,
      proteinPerKg: 2,
      calorieGoal: 2240,
      proteinGoalG: 160,
    });
  });

  it('defaults to 1.8 g/kg on a bulk, and takes a chosen amount', () => {
    expect(calculateGoal(MAN, 'bulk').proteinGoalG).toBe(144);
    expect(calculateGoal(MAN, 'bulk', 2.2).proteinGoalG).toBe(176);
  });

  it('warns below BMR and for fast loss', () => {
    // Sedentary woman: TDEE 1626; aggressive cut 1220 < BMR 1355; −406 kcal/day ≈ 0.37 kg/week.
    const aggressive = calculateGoal(WOMAN, 'aggressive_cut');
    expect(aggressive).toMatchObject({ calorieGoal: 1220, activityAssumed: true, warnings: { belowBmr: true, fastLoss: false } });
    // A light person on a moderate cut: 500 kcal/day ≈ 0.45 kg/week > 1% of 42 kg.
    const light = calculateGoal({ ...WOMAN, weightKg: 42, activityLevel: 'active' }, 'moderate_cut');
    expect(light.warnings.fastLoss).toBe(true);
  });
});

describe('goalReview', () => {
  const saved = (stats: BodyStats): GoalPlan => ({
    ...toGoalPlanFields(calculateGoal(stats, 'moderate_cut')),
    startDate: '2026-12-01',
    createdAt: 0,
  });

  it('proposes new goals when the weight has changed enough', () => {
    const proposal = goalReview(saved(MAN), { ...MAN, weightKg: 76 });
    expect(proposal).toMatchObject({ calorieGoal: 2180, proteinGoalG: 152, weightKg: 76 });
    expect(reviewKey(proposal!)).toBe('moderate_cut:2180:152');
  });

  it('stays quiet for small changes', () => {
    expect(goalReview(saved(MAN), { ...MAN, weightKg: 80.4 })).toBeNull();
  });

  it('keeps the chosen protein per kg and plan', () => {
    const plan = { ...saved(MAN), proteinPerKg: 2.2, proteinGoalG: 176 };
    expect(goalReview(plan, { ...MAN, activityLevel: 'active' })).toMatchObject({
      plan: planInfo('moderate_cut'),
      proteinPerKg: 2.2,
      proteinGoalG: 176,
      tdeeKcal: 3050,
    });
  });
});
