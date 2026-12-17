import type { MealType, Nutrients, Product, QuantityUnit } from '../db/types';
import { formatDecimal } from './units';

/*
 * Portions: how much of a product was eaten, and the nutrients that amount contains.
 * A product's values are per 100 g, per 100 ml or per serving; a portion can be logged
 * in grams/ml or in servings whenever the product's serving size makes that possible.
 */

export const MEALS: readonly { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'snack', label: 'Snack' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'pre_workout', label: 'Pre-workout' },
  { value: 'post_workout', label: 'Post-workout' },
];

export function mealLabel(meal: MealType): string {
  return MEALS.find((option) => option.value === meal)?.label ?? meal;
}

/** The likely meal at this time: breakfast until 10:30, lunch until 15:00, snack until 18:00, then dinner. */
export function mealForTime(now: Date): MealType {
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < 10 * 60 + 30) return 'breakfast';
  if (minutes < 15 * 60) return 'lunch';
  if (minutes < 18 * 60) return 'snack';
  return 'dinner';
}

export type PortionProduct = Pick<
  Product,
  | 'basisAmount'
  | 'basisUnit'
  | 'servingSize'
  | 'servingUnit'
  | 'servingLabel'
  | 'kcal'
  | 'proteinG'
  | 'carbsG'
  | 'sugarsG'
  | 'fatG'
  | 'fibreG'
  | 'sodiumMg'
>;

/** Units a product can be logged in: its own unit, and servings when they can be converted. */
export function loggableUnits(product: PortionProduct): QuantityUnit[] {
  const servingUnit = product.servingUnit ?? 'g';
  if (product.basisUnit === 'serving') {
    return product.servingSize !== undefined ? ['serving', servingUnit] : ['serving'];
  }
  const units: QuantityUnit[] = [product.basisUnit];
  if (product.servingSize !== undefined && servingUnit === product.basisUnit) units.push('serving');
  return units;
}

/** How many times the product's basis a portion is, or undefined when the unit can't be used. */
function basisFactor(product: PortionProduct, quantity: number, unit: QuantityUnit): number | undefined {
  const servingUnit = product.servingUnit ?? 'g';
  if (product.basisUnit === 'serving') {
    if (unit === 'serving') return quantity;
    if (product.servingSize !== undefined && servingUnit === unit) return quantity / product.servingSize;
    return undefined;
  }
  if (unit === product.basisUnit) return quantity / product.basisAmount;
  if (unit === 'serving' && product.servingSize !== undefined && servingUnit === product.basisUnit) {
    return (quantity * product.servingSize) / product.basisAmount;
  }
  return undefined;
}

const OPTIONAL_KEYS = ['carbsG', 'sugarsG', 'fatG', 'fibreG', 'sodiumMg'] as const;

const round = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/** Nutrients multiplied by `factor`, keeping only the optional values that are known. */
export function scaleNutrients(nutrients: Nutrients, factor: number): Nutrients {
  const scaled: Nutrients = {
    kcal: round(nutrients.kcal * factor, 1),
    proteinG: round(nutrients.proteinG * factor, 2),
  };
  for (const key of OPTIONAL_KEYS) {
    const value = nutrients[key];
    if (value !== undefined) scaled[key] = round(value * factor, key === 'sodiumMg' ? 1 : 2);
  }
  return scaled;
}

/** The nutrients in a portion, or undefined when the product can't be logged in that unit. */
export function nutrientsForPortion(
  product: PortionProduct,
  quantity: number,
  unit: QuantityUnit,
): Nutrients | undefined {
  const factor = basisFactor(product, quantity, unit);
  return factor === undefined ? undefined : scaleNutrients(product, factor);
}

/**
 * The same portion in another unit, e.g. 1 serving of a 40 g cup → 40 g. Returns
 * undefined when the units can't be converted.
 */
export function convertQuantity(
  product: PortionProduct,
  quantity: number,
  from: QuantityUnit,
  to: QuantityUnit,
): number | undefined {
  if (from === to) return quantity;
  const size = product.servingSize;
  if (size === undefined || (product.servingUnit ?? 'g') !== (from === 'serving' ? to : from)) return undefined;
  return from === 'serving' ? round(quantity * size, 1) : round(quantity / size, 2);
}

export interface Portion {
  quantity: number;
  unit: QuantityUnit;
}

/**
 * The portion to suggest: the one logged last time, else one serving when the product
 * has servings, else 100 g or 100 ml.
 */
export function defaultPortion(product: PortionProduct, last?: Portion): Portion {
  const units = loggableUnits(product);
  if (last && units.includes(last.unit)) return last;
  if (units.includes('serving')) return { quantity: 1, unit: 'serving' };
  return { quantity: 100, unit: units[0] };
}

/** Totals of several entries. Optional values are summed over the entries that have them. */
export function sumNutrients(items: readonly Nutrients[]): Nutrients {
  const total: Nutrients = { kcal: 0, proteinG: 0 };
  for (const item of items) {
    total.kcal += item.kcal;
    total.proteinG += item.proteinG;
    for (const key of OPTIONAL_KEYS) {
      const value = item[key];
      if (value !== undefined) total[key] = (total[key] ?? 0) + value;
    }
  }
  return scaleNutrients(total, 1);
}

/** "40 g", "250 ml", "1 scoop", "2 × 1 scoop" or "1.5 servings". */
export function portionText(quantity: number, unit: QuantityUnit, servingLabel?: string, locale?: string): string {
  const amount = formatDecimal(quantity, locale);
  if (unit !== 'serving') return `${amount} ${unit}`;
  if (servingLabel) return quantity === 1 ? servingLabel : `${amount} × ${servingLabel}`;
  return quantity === 1 ? '1 serving' : `${amount} servings`;
}

/** How a day's total compares with its goal: "512 kcal left" or "120 kcal over". */
export function remainingText(eaten: number, goal: number, unit: string, locale?: string): string {
  const difference = Math.round(goal - eaten);
  const amount = new Intl.NumberFormat(locale).format(Math.abs(difference));
  if (difference === 0) return 'Goal reached exactly';
  return difference > 0 ? `${amount} ${unit} left` : `${amount} ${unit} over`;
}
