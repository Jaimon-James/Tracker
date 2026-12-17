import { describe, expect, it } from 'vitest';
import {
  convertQuantity,
  defaultPortion,
  loggableUnits,
  mealForTime,
  nutrientsForPortion,
  portionText,
  remainingText,
  sumNutrients,
  type PortionProduct,
} from './portion';

const OATS: PortionProduct = {
  basisAmount: 100,
  basisUnit: 'g',
  servingSize: 40,
  servingUnit: 'g',
  servingLabel: '1 cup',
  kcal: 389,
  proteinG: 13.2,
  carbsG: 66.3,
  fatG: 6.9,
};

const MILK: PortionProduct = { basisAmount: 100, basisUnit: 'ml', kcal: 64, proteinG: 3.3, fatG: 3.6 };

const WHEY: PortionProduct = {
  basisAmount: 1,
  basisUnit: 'serving',
  servingSize: 33,
  servingUnit: 'g',
  servingLabel: '1 scoop',
  kcal: 132,
  proteinG: 25,
  sodiumMg: 150,
};

const BAR: PortionProduct = { basisAmount: 1, basisUnit: 'serving', servingLabel: '1 bar', kcal: 210, proteinG: 20 };

describe('loggableUnits', () => {
  it('offers servings when the serving size is in the same unit', () => {
    expect(loggableUnits(OATS)).toEqual(['g', 'serving']);
    expect(loggableUnits(MILK)).toEqual(['ml']);
    expect(loggableUnits({ ...MILK, servingSize: 250, servingUnit: 'ml' })).toEqual(['ml', 'serving']);
    expect(loggableUnits({ ...OATS, servingUnit: 'ml' })).toEqual(['g']);
  });

  it('offers grams for per-serving products with a weighed serving', () => {
    expect(loggableUnits(WHEY)).toEqual(['serving', 'g']);
    expect(loggableUnits(BAR)).toEqual(['serving']);
  });
});

describe('nutrientsForPortion', () => {
  it('scales per-100 g values by weight', () => {
    expect(nutrientsForPortion(OATS, 50, 'g')).toEqual({ kcal: 194.5, proteinG: 6.6, carbsG: 33.15, fatG: 3.45 });
  });

  it('converts servings to weight', () => {
    expect(nutrientsForPortion(OATS, 1.5, 'serving')).toEqual({ kcal: 233.4, proteinG: 7.92, carbsG: 39.78, fatG: 4.14 });
  });

  it('scales per-serving values, also by weight', () => {
    expect(nutrientsForPortion(WHEY, 2, 'serving')).toEqual({ kcal: 264, proteinG: 50, sodiumMg: 300 });
    expect(nutrientsForPortion(WHEY, 16.5, 'g')).toEqual({ kcal: 66, proteinG: 12.5, sodiumMg: 75 });
  });

  it('refuses a unit the product cannot be converted to', () => {
    expect(nutrientsForPortion(MILK, 1, 'serving')).toBeUndefined();
    expect(nutrientsForPortion(BAR, 50, 'g')).toBeUndefined();
    expect(nutrientsForPortion(OATS, 100, 'ml')).toBeUndefined();
  });
});

describe('defaultPortion', () => {
  it('suggests the last portion, one serving, or 100 g/ml', () => {
    expect(defaultPortion(OATS, { quantity: 60, unit: 'g' })).toEqual({ quantity: 60, unit: 'g' });
    expect(defaultPortion(OATS)).toEqual({ quantity: 1, unit: 'serving' });
    expect(defaultPortion(MILK)).toEqual({ quantity: 100, unit: 'ml' });
    expect(defaultPortion(MILK, { quantity: 2, unit: 'serving' })).toEqual({ quantity: 100, unit: 'ml' });
  });
});

describe('convertQuantity', () => {
  it('converts between servings and the serving unit', () => {
    expect(convertQuantity(OATS, 1.5, 'serving', 'g')).toBe(60);
    expect(convertQuantity(OATS, 50, 'g', 'serving')).toBe(1.25);
    expect(convertQuantity(WHEY, 2, 'serving', 'g')).toBe(66);
    expect(convertQuantity(OATS, 50, 'g', 'g')).toBe(50);
  });

  it('cannot convert without a serving size in that unit', () => {
    expect(convertQuantity(MILK, 200, 'ml', 'serving')).toBeUndefined();
    expect(convertQuantity(OATS, 1, 'serving', 'ml')).toBeUndefined();
  });
});

describe('sumNutrients', () => {
  it('adds up entries, keeping optional values that appear anywhere', () => {
    expect(
      sumNutrients([
        { kcal: 194.5, proteinG: 6.6, carbsG: 33.15 },
        { kcal: 264, proteinG: 50, sodiumMg: 300 },
      ]),
    ).toEqual({ kcal: 458.5, proteinG: 56.6, carbsG: 33.15, sodiumMg: 300 });
    expect(sumNutrients([])).toEqual({ kcal: 0, proteinG: 0 });
  });
});

describe('text', () => {
  it('describes portions', () => {
    expect(portionText(40, 'g', undefined, 'en-US')).toBe('40 g');
    expect(portionText(1, 'serving', '1 scoop')).toBe('1 scoop');
    expect(portionText(2, 'serving', '1 scoop', 'en-US')).toBe('2 × 1 scoop');
    expect(portionText(1.5, 'serving', undefined, 'en-US')).toBe('1.5 servings');
  });

  it('describes what is left of a goal', () => {
    expect(remainingText(1488.4, 2000, 'kcal', 'en-US')).toBe('512 kcal left');
    expect(remainingText(2120, 2000, 'kcal', 'en-US')).toBe('120 kcal over');
    expect(remainingText(150, 150, 'g', 'en-US')).toBe('Goal reached exactly');
  });

  it('picks a meal for the time of day', () => {
    const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m);
    expect([at(7), at(10, 29), at(10, 30), at(14, 59), at(16), at(20)].map(mealForTime)).toEqual([
      'breakfast',
      'breakfast',
      'lunch',
      'lunch',
      'snack',
      'dinner',
    ]);
  });
});
