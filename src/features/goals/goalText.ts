import type { BmrFormula, WeightUnit } from '../../db/types';
import { fromKg, roundTo } from '../../lib/units';

export const BMR_FORMULA_LABELS: Record<BmrFormula, string> = {
  mifflin_st_jeor: 'Mifflin-St Jeor',
  katch_mcardle: 'Katch-McArdle, from your body fat %',
};

/** "2,240 kcal" */
export function kcalText(value: number, locale?: string): string {
  return `${new Intl.NumberFormat(locale).format(Math.round(value))} kcal`;
}

/** "−500 kcal", "+250 kcal" or "±0 kcal", with a true minus sign. */
export function kcalChangeText(value: number, locale?: string): string {
  const rounded = Math.round(value);
  if (rounded === 0) return '±0 kcal';
  const amount = new Intl.NumberFormat(locale).format(Math.abs(rounded));
  return `${rounded > 0 ? '+' : '\u2212'}${amount} kcal`;
}

/** "Lose about 0.45 kg a week", "Gain about 0.5 lb a week" or "Keep your weight steady". */
export function weeklyChangeText(kgPerWeek: number, unit: WeightUnit, locale?: string): string {
  const amount = roundTo(fromKg(Math.abs(kgPerWeek), unit), unit === 'kg' ? 2 : 1);
  if (amount === 0) return 'Keep your weight steady';
  const text = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount);
  return `${kgPerWeek < 0 ? 'Lose' : 'Gain'} about ${text} ${unit} a week`;
}

/** "2.0 g per kg" */
export function proteinPerKgText(value: number, locale?: string): string {
  const amount = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
  return `${amount} g per kg`;
}
