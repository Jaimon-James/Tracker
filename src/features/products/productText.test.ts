import { describe, expect, it } from 'vitest';
import type { Product } from '../../db/types';
import { basisText, formatNutrient, perServing, productSummary, servingText } from './productText';

const WHEY: Product = {
  name: 'Whey',
  nameKey: 'whey|',
  category: 'supplement',
  basisAmount: 100,
  basisUnit: 'g',
  servingSize: 33,
  servingUnit: 'g',
  servingLabel: '1 scoop',
  kcal: 400,
  proteinG: 75.8,
  sodiumMg: 455,
  source: 'scan',
  createdAt: 0,
  updatedAt: 0,
  useCount: 0,
};

describe('product text', () => {
  it('describes servings and the basis', () => {
    expect(servingText(WHEY)).toBe('1 scoop (33 g)');
    expect(servingText({ servingSize: 30, servingUnit: 'g' })).toBe('30 g serving');
    expect(servingText({ servingLabel: '1 bar' })).toBe('1 bar');
    expect(servingText({})).toBe('1 serving');
    expect(basisText(WHEY)).toBe('per 100 g');
    expect(basisText({ ...WHEY, basisUnit: 'serving' })).toBe('per 1 scoop (33 g)');
  });

  it('formats nutrients', () => {
    expect(formatNutrient('kcal', 132.4, 'en-US')).toBe('132 kcal');
    expect(formatNutrient('proteinG', 25.014, 'en-US')).toBe('25 g');
    expect(formatNutrient('sodiumMg', 150.15, 'en-US')).toBe('150.2 mg');
  });

  it('works out one serving from per-100 g values', () => {
    expect(perServing(WHEY)).toEqual({ kcal: 132, proteinG: 25.014, sodiumMg: 150.15 });
    expect(perServing({ ...WHEY, servingUnit: 'ml' })).toBeUndefined();
    expect(perServing({ ...WHEY, basisUnit: 'serving' })).toBeUndefined();
  });

  it('summarises a product for lists', () => {
    expect(productSummary(WHEY)).toBe('400 kcal · 75.8 g protein per 100 g');
  });
});
