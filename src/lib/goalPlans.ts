import type { ActivityLevel, BmrFormula, GoalPlan, PlanId, Profile } from '../db/types';

/*
 * Energy maths for the goal plans: BMR, TDEE, the six plans and their safety checks.
 * General guidance, not medical advice; the plan screen says so.
 */

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/** Energy in 1 kg of body fat, roughly, used for the expected rate of change. */
export const KCAL_PER_KG = 7700;

export const PROTEIN_PER_KG_MIN = 1.6;
export const PROTEIN_PER_KG_MAX = 2.2;

export type PlanDirection = 'cut' | 'maintain' | 'gain';

export interface PlanInfo {
  id: PlanId;
  label: string;
  direction: PlanDirection;
  /** Change from TDEE: a fraction (−0.25) or a fixed amount in kcal (−500). */
  adjustment: { percent: number } | { kcal: number };
  /** How the adjustment reads, e.g. "about 500 kcal a day below what you use". */
  summary: string;
  whatItIs: string;
  whoItSuits: string;
  /** What to expect besides the rate, e.g. hunger. */
  expect: string;
  defaultProteinPerKg: number;
}

export const PLANS: readonly PlanInfo[] = [
  {
    id: 'aggressive_cut',
    label: 'Aggressive cut',
    direction: 'cut',
    adjustment: { percent: -0.25 },
    summary: 'About 25% below what you use each day',
    whatItIs: 'A large calorie deficit, for losing fat quickly over a short period.',
    whoItSuits:
      'People with a fair amount of fat to lose who want fast results for a few weeks, and who keep protein high and keep strength training.',
    expect:
      'Hunger and tiredness are likely, training may feel harder, and more muscle can be lost than on a smaller deficit. Best kept short.',
    defaultProteinPerKg: 2.0,
  },
  {
    id: 'moderate_cut',
    label: 'Moderate cut',
    direction: 'cut',
    adjustment: { kcal: -500 },
    summary: 'About 500 kcal a day below what you use',
    whatItIs: 'A steady calorie deficit, the usual choice for losing fat.',
    whoItSuits: 'Most people who want to lose fat at a pace they can keep up for months.',
    expect: 'Some hunger at times; energy and training mostly hold up.',
    defaultProteinPerKg: 2.0,
  },
  {
    id: 'mild_cut',
    label: 'Mild cut',
    direction: 'cut',
    adjustment: { kcal: -250 },
    summary: 'About 250 kcal a day below what you use',
    whatItIs: 'A small calorie deficit for slow, gentle fat loss.',
    whoItSuits:
      'People who are already fairly lean, or who want to lose a little while keeping training performance high.',
    expect: 'Little hunger, but progress is slow and harder to see week to week.',
    defaultProteinPerKg: 2.0,
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    direction: 'maintain',
    adjustment: { kcal: 0 },
    summary: 'About what you use each day',
    whatItIs: 'Eating about as much as you use, to keep your weight steady.',
    whoItSuits:
      'Keeping your weight, a break between a cut and a bulk, or beginners building muscle while slowly losing fat.',
    expect: 'Weight goes up and down a little from day to day but stays about the same.',
    defaultProteinPerKg: 1.8,
  },
  {
    id: 'lean_bulk',
    label: 'Lean bulk',
    direction: 'gain',
    adjustment: { kcal: 250 },
    summary: 'About 250 kcal a day above what you use',
    whatItIs: 'A small calorie surplus for building muscle while limiting fat gain.',
    whoItSuits: 'Most people who train regularly and want to add muscle.',
    expect: 'Slow weight gain; most of it should be muscle if you train hard.',
    defaultProteinPerKg: 1.8,
  },
  {
    id: 'bulk',
    label: 'Bulk',
    direction: 'gain',
    adjustment: { kcal: 500 },
    summary: 'About 500 kcal a day above what you use',
    whatItIs: 'A larger calorie surplus for gaining weight faster.',
    whoItSuits:
      'Beginners, and people who find it hard to gain weight, who want to build size quickly.',
    expect: 'Faster weight gain, with more of it as fat than on a lean bulk.',
    defaultProteinPerKg: 1.8,
  },
];

export function planInfo(id: PlanId): PlanInfo {
  const plan = PLANS.find((candidate) => candidate.id === id);
  if (!plan) throw new Error(`Unknown plan: ${id}`);
  return plan;
}

export type BodyStats = Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'bodyFatPct' | 'activityLevel'>;

/**
 * Basal metabolic rate: the energy used at rest. Mifflin-St Jeor by default;
 * Katch-McArdle (based on lean mass) when body fat % is known.
 */
export function basalMetabolicRate(stats: BodyStats): { kcal: number; formula: BmrFormula } {
  if (stats.bodyFatPct !== undefined) {
    const leanMassKg = stats.weightKg * (1 - stats.bodyFatPct / 100);
    return { kcal: Math.round(370 + 21.6 * leanMassKg), formula: 'katch_mcardle' };
  }
  const base = 10 * stats.weightKg + 6.25 * stats.heightCm - 5 * stats.age;
  return { kcal: Math.round(base + (stats.sex === 'male' ? 5 : -161)), formula: 'mifflin_st_jeor' };
}

/** Total daily energy expenditure: BMR × activity. Without an activity level, sedentary is assumed. */
export function dailyEnergyUse(bmrKcal: number, activity: ActivityLevel | undefined): number {
  return Math.round(bmrKcal * ACTIVITY_MULTIPLIERS[activity ?? 'sedentary']);
}

/** The plan's daily calorie goal, rounded to 10 kcal. */
export function calorieGoal(tdeeKcal: number, plan: PlanInfo): number {
  const change = 'percent' in plan.adjustment ? tdeeKcal * plan.adjustment.percent : plan.adjustment.kcal;
  return Math.round((tdeeKcal + change) / 10) * 10;
}

/** Expected change in body weight per week, in kg (negative = loss). */
export function weeklyChangeKg(calorieGoalKcal: number, tdeeKcal: number): number {
  return ((calorieGoalKcal - tdeeKcal) * 7) / KCAL_PER_KG;
}

export function clampProteinPerKg(value: number): number {
  return Math.round(Math.min(PROTEIN_PER_KG_MAX, Math.max(PROTEIN_PER_KG_MIN, value)) * 10) / 10;
}

export interface GoalWarnings {
  /** The calorie goal is below BMR; applying it needs an explicit "I understand". */
  belowBmr: boolean;
  /** Projected loss is more than about 1% of body weight a week. */
  fastLoss: boolean;
}

/** A plan worked out for a person, ready to show and to save. */
export interface GoalCalculation {
  plan: PlanInfo;
  bmrKcal: number;
  bmrFormula: BmrFormula;
  tdeeKcal: number;
  /** Activity level was not set, so sedentary was used. */
  activityAssumed: boolean;
  weightKg: number;
  proteinPerKg: number;
  calorieGoal: number;
  proteinGoalG: number;
  weeklyChangeKg: number;
  warnings: GoalWarnings;
}

export function calculateGoal(stats: BodyStats, planId: PlanId, proteinPerKg?: number): GoalCalculation {
  const plan = planInfo(planId);
  const bmr = basalMetabolicRate(stats);
  const tdeeKcal = dailyEnergyUse(bmr.kcal, stats.activityLevel);
  const goal = calorieGoal(tdeeKcal, plan);
  const weekly = weeklyChangeKg(goal, tdeeKcal);
  const perKg = clampProteinPerKg(proteinPerKg ?? plan.defaultProteinPerKg);
  return {
    plan,
    bmrKcal: bmr.kcal,
    bmrFormula: bmr.formula,
    tdeeKcal,
    activityAssumed: stats.activityLevel === undefined,
    weightKg: stats.weightKg,
    proteinPerKg: perKg,
    calorieGoal: goal,
    proteinGoalG: Math.round(stats.weightKg * perKg),
    weeklyChangeKg: weekly,
    warnings: {
      belowBmr: goal < bmr.kcal,
      fastLoss: -weekly > stats.weightKg * 0.01,
    },
  };
}

/** The fields of a saved plan that come from a calculation. */
export function toGoalPlanFields(calculation: GoalCalculation): Omit<GoalPlan, 'id' | 'startDate' | 'createdAt'> {
  return {
    planId: calculation.plan.id,
    bmrFormula: calculation.bmrFormula,
    bmrKcal: calculation.bmrKcal,
    tdeeKcal: calculation.tdeeKcal,
    weightKg: calculation.weightKg,
    proteinPerKg: calculation.proteinPerKg,
    calorieGoal: calculation.calorieGoal,
    proteinGoalG: calculation.proteinGoalG,
  };
}

/** Changes smaller than these don't prompt an update. */
const REVIEW_KCAL = 20;
const REVIEW_PROTEIN_G = 2;

/**
 * New goals for the current plan when the profile (weight, age, activity…) has changed
 * enough to matter, or null. The user is asked before they are applied.
 */
export function goalReview(current: GoalPlan, stats: BodyStats): GoalCalculation | null {
  const fresh = calculateGoal(stats, current.planId, current.proteinPerKg);
  const changed =
    Math.abs(fresh.calorieGoal - current.calorieGoal) >= REVIEW_KCAL ||
    Math.abs(fresh.proteinGoalG - current.proteinGoalG) >= REVIEW_PROTEIN_G;
  return changed ? fresh : null;
}

/** Identifies a proposed update, so "Keep current goals" isn't asked again for the same one. */
export function reviewKey(proposal: GoalCalculation): string {
  return `${proposal.plan.id}:${proposal.calorieGoal}:${proposal.proteinGoalG}`;
}
