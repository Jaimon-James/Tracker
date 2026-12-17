import { describe, expect, it } from 'vitest';
import type { Product } from '../../db/types';
import { parseLabel } from '../scan/labelParser';
import {
  EMPTY_PRODUCT_FORM,
  invalidProductFieldIds,
  labelFlags,
  labelToFormValues,
  productToFormValues,
  validateProductForm,
  type ProductFormValues,
} from './productForm';

const OATS: ProductFormValues = {
  ...EMPTY_PRODUCT_FORM,
  name: ' Rolled oats ',
  brand: ' Quaker ',
  kcal: '389',
  proteinG: '13,2',
  carbsG: '66.3',
  sugarsG: '1',
  fatG: '6.9',
  fibreG: '10.6',
  sodiumMg: '2',
  servingSize: '40',
  servingLabel: ' 1 cup ',
};

describe('validateProductForm', () => {
  it('turns a valid form into a product', () => {
    expect(validateProductForm(OATS, 'manual')).toEqual({
      errors: {},
      input: {
        name: 'Rolled oats',
        brand: 'Quaker',
        category: 'food',
        basisAmount: 100,
        basisUnit: 'g',
        servingSize: 40,
        servingUnit: 'g',
        servingLabel: '1 cup',
        kcal: 389,
        proteinG: 13.2,
        carbsG: 66.3,
        sugarsG: 1,
        fatG: 6.9,
        fibreG: 10.6,
        sodiumMg: 2,
        source: 'manual',
      },
    });
  });

  it('needs a name, energy and protein', () => {
    expect(validateProductForm(EMPTY_PRODUCT_FORM, 'manual').errors).toEqual({
      name: 'Enter the product name.',
      kcal: 'Enter the energy in kcal.',
      proteinG: 'Enter the protein.',
    });
  });

  it('checks per-100 g ranges', () => {
    const { errors } = validateProductForm({ ...OATS, kcal: '1200', fatG: '130', sodiumMg: '-3' }, 'manual');
    expect(errors).toMatchObject({
      kcal: 'Energy must be between 0 and 900 kcal.',
      fatG: 'Fat must be between 0 and 100 g.',
      sodiumMg: "Sodium can't be negative.",
    });
  });

  it('allows larger values per serving, up to the serving size', () => {
    const perServing = { ...OATS, basis: 'serving' as const, servingSize: '250', kcal: '1100', proteinG: '60', carbsG: '120', fatG: '40' };
    expect(validateProductForm(perServing, 'manual').errors).toEqual({});
    expect(validateProductForm({ ...perServing, servingSize: '50' }, 'manual').errors).toMatchObject({
      proteinG: 'Protein must be between 0 and 50 g.',
    });
  });

  it('keeps sugars within carbohydrates', () => {
    expect(validateProductForm({ ...OATS, sugarsG: '70' }, 'manual').errors).toEqual({
      sugarsG: "Sugars are part of carbohydrates, so they can't be more.",
    });
  });

  it('keeps protein, carbs and fat within 100 g per 100 g', () => {
    expect(validateProductForm({ ...OATS, proteinG: '40', carbsG: '60', fatG: '10' }, 'manual').errors).toEqual({
      proteinG: 'Protein, carbohydrates and fat add up to more than 100 g. Check the values.',
    });
    // Liquids can be denser than water, so per 100 ml isn't limited.
    expect(
      validateProductForm({ ...OATS, basis: 'per100ml', proteinG: '0', carbsG: '82', fatG: '0', sugarsG: '82', fibreG: '' }, 'manual').errors,
    ).toEqual({});
  });

  it('checks the serving size and text lengths', () => {
    const { errors } = validateProductForm(
      { ...OATS, servingSize: '0', name: 'x'.repeat(61), servingLabel: 'y'.repeat(31) },
      'manual',
    );
    expect(errors).toMatchObject({
      name: 'Use 60 characters or fewer.',
      servingSize: 'The serving size must be more than 0.',
      servingLabel: 'Use 30 characters or fewer.',
    });
  });

  it('saves per serving with a description and no size', () => {
    const { input } = validateProductForm(
      { ...OATS, basis: 'serving', servingSize: '', servingLabel: '1 bar', kcal: '210', proteinG: '20', carbsG: '22', sugarsG: '2', fatG: '7' },
      'scan',
    );
    expect(input).toMatchObject({ basisAmount: 1, basisUnit: 'serving', servingLabel: '1 bar', source: 'scan' });
    expect(input).not.toHaveProperty('servingSize');
  });

  it('lists invalid fields in screen order', () => {
    expect(invalidProductFieldIds({ proteinG: 'x', name: 'y' })).toEqual(['product-name', 'product-proteinG']);
  });
});

describe('form values', () => {
  it('round-trips a stored product', () => {
    const product: Product = {
      id: 3,
      name: 'Milk',
      nameKey: 'milk|',
      category: 'drink',
      basisAmount: 100,
      basisUnit: 'ml',
      servingSize: 250,
      servingUnit: 'ml',
      kcal: 64,
      proteinG: 3.3,
      fatG: 3.6,
      source: 'manual',
      createdAt: 0,
      updatedAt: 0,
      useCount: 0,
    };
    const values = productToFormValues(product);
    expect(values).toMatchObject({ basis: 'per100ml', servingSize: '250', servingUnit: 'ml', carbsG: '' });
    expect(validateProductForm(values, 'manual').input).toEqual({
      name: 'Milk',
      category: 'drink',
      basisAmount: 100,
      basisUnit: 'ml',
      servingSize: 250,
      servingUnit: 'ml',
      kcal: 64,
      proteinG: 3.3,
      fatG: 3.6,
      source: 'manual',
    });
  });

  it('fills the form from a scan and highlights what to check', () => {
    const label = parseLabel('Per 100 g   Per serve (30 g)\nEnergy (kcal) 387 116\nProtein (g) 10.2 3.1\nFat (g) 6.8 2.0');
    const values = labelToFormValues(label);
    expect(values).toMatchObject({ basis: 'per100g', servingSize: '30', kcal: '387', proteinG: '10.2', fatG: '6.8', carbsG: '' });
    const flags = labelFlags(label);
    expect(Object.keys(flags).sort()).toEqual(['carbsG', 'fibreG', 'sodiumMg', 'sugarsG']);
    expect(flags.carbsG).toBe('Not found. Add it if the label has it.');
  });

  it('flags missing required values and an unknown basis', () => {
    const flags = labelFlags(parseLabel('Fat 3 g'));
    expect(flags.kcal).toBe('Not found. Copy it from the label.');
    expect(flags.proteinG).toBe('Not found. Copy it from the label.');
    expect(flags.basis).toContain("The label didn't say");
  });
});
