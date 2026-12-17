import type { Nutrients, Product, ProductCategory } from '../../db/types';
import { formatDecimal } from '../../lib/units';
import type { NutrientKey } from '../scan/labelParser';

export const CATEGORY_OPTIONS = [
  { value: 'food', label: 'Food' },
  { value: 'drink', label: 'Drink' },
  { value: 'supplement', label: 'Supplement' },
] as const satisfies readonly { value: ProductCategory; label: string }[];

export function categoryLabel(category: ProductCategory): string {
  return CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category;
}

export const NUTRIENT_INFO: Record<NutrientKey, { label: string; unit: 'kcal' | 'g' | 'mg' }> = {
  kcal: { label: 'Energy', unit: 'kcal' },
  proteinG: { label: 'Protein', unit: 'g' },
  carbsG: { label: 'Carbohydrates', unit: 'g' },
  sugarsG: { label: 'of which sugars', unit: 'g' },
  fatG: { label: 'Fat', unit: 'g' },
  fibreG: { label: 'Fibre', unit: 'g' },
  sodiumMg: { label: 'Sodium', unit: 'mg' },
};

/** e.g. "116 kcal", "3.1 g", "54 mg"; whole kcal, one decimal otherwise. */
export function formatNutrient(key: NutrientKey, value: number, locale?: string): string {
  const { unit } = NUTRIENT_INFO[key];
  const shown = unit === 'kcal' ? Math.round(value) : value;
  return `${formatDecimal(shown, locale)} ${unit}`;
}

/** "30 g serving", "1 scoop (33 g)", "1 bar", or "1 serving". */
export function servingText(product: Pick<Product, 'servingSize' | 'servingUnit' | 'servingLabel'>): string {
  const size =
    product.servingSize !== undefined
      ? `${formatDecimal(product.servingSize)} ${product.servingUnit ?? 'g'}`
      : undefined;
  if (product.servingLabel) return size ? `${product.servingLabel} (${size})` : product.servingLabel;
  return size ? `${size} serving` : '1 serving';
}

/** What the stored values are for: "per 100 g", "per 100 ml" or "per 1 scoop (33 g)". */
export function basisText(product: Pick<Product, 'basisUnit' | 'servingSize' | 'servingUnit' | 'servingLabel'>): string {
  if (product.basisUnit === 'serving') return `per ${servingText(product)}`;
  return `per 100 ${product.basisUnit}`;
}

/**
 * The values for one serving, when the product's values are per 100 g/ml and the
 * serving is weighed in the same unit.
 */
export function perServing(product: Product): Partial<Nutrients> | undefined {
  if (product.basisUnit === 'serving') return undefined;
  if (product.servingSize === undefined || (product.servingUnit ?? 'g') !== product.basisUnit) {
    return undefined;
  }
  const factor = product.servingSize / product.basisAmount;
  const scaled: Partial<Nutrients> = {};
  for (const key of Object.keys(NUTRIENT_INFO) as NutrientKey[]) {
    const value = product[key];
    if (value !== undefined) scaled[key] = value * factor;
  }
  return scaled;
}

/** The headline of a product in lists: "387 kcal · 10.2 g protein per 100 g". */
export function productSummary(product: Product): string {
  return `${formatNutrient('kcal', product.kcal)} · ${formatNutrient('proteinG', product.proteinG)} protein ${basisText(product)}`;
}
