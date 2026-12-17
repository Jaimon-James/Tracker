import type { ProductInput } from '../../db/products';
import type { Product, ProductCategory } from '../../db/types';
import { checkNumber, type NumberRule } from '../../lib/validation';
import type { FieldStatus, NutrientKey, ParsedLabel } from '../scan/labelParser';

/** What the nutrient values refer to, as chosen on the form. */
export type BasisChoice = 'per100g' | 'per100ml' | 'serving';

/** The product form as typed: numbers stay text until they are validated. */
export interface ProductFormValues {
  name: string;
  brand: string;
  category: ProductCategory;
  basis: BasisChoice;
  servingSize: string;
  servingUnit: 'g' | 'ml';
  servingLabel: string;
  kcal: string;
  proteinG: string;
  carbsG: string;
  sugarsG: string;
  fatG: string;
  fibreG: string;
  sodiumMg: string;
}

export type ProductField = keyof ProductFormValues;
export type ProductFormErrors = Partial<Record<ProductField, string>>;

/** Fields in screen order, for focusing the first error. */
export const PRODUCT_FIELDS: readonly ProductField[] = [
  'name',
  'brand',
  'category',
  'basis',
  'servingSize',
  'servingLabel',
  'kcal',
  'proteinG',
  'carbsG',
  'sugarsG',
  'fatG',
  'fibreG',
  'sodiumMg',
];

export const NUTRIENT_FIELDS: readonly NutrientKey[] = [
  'kcal',
  'proteinG',
  'carbsG',
  'sugarsG',
  'fatG',
  'fibreG',
  'sodiumMg',
];

export function productFieldId(field: ProductField): string {
  return `product-${field}`;
}

export const NAME_MAX_LENGTH = 60;
export const BRAND_MAX_LENGTH = 40;
export const SERVING_LABEL_MAX_LENGTH = 30;

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: '',
  brand: '',
  category: 'food',
  basis: 'per100g',
  servingSize: '',
  servingUnit: 'g',
  servingLabel: '',
  kcal: '',
  proteinG: '',
  carbsG: '',
  sugarsG: '',
  fatG: '',
  fibreG: '',
  sodiumMg: '',
};

const numberText = (value: number | undefined) => (value === undefined ? '' : String(value));

function basisOf(unit: Product['basisUnit']): BasisChoice {
  if (unit === 'serving') return 'serving';
  return unit === 'ml' ? 'per100ml' : 'per100g';
}

export function productToFormValues(product: Product): ProductFormValues {
  return {
    name: product.name,
    brand: product.brand ?? '',
    category: product.category,
    basis: basisOf(product.basisUnit),
    servingSize: numberText(product.servingSize),
    servingUnit: product.servingUnit ?? 'g',
    servingLabel: product.servingLabel ?? '',
    kcal: numberText(product.kcal),
    proteinG: numberText(product.proteinG),
    carbsG: numberText(product.carbsG),
    sugarsG: numberText(product.sugarsG),
    fatG: numberText(product.fatG),
    fibreG: numberText(product.fibreG),
    sodiumMg: numberText(product.sodiumMg),
  };
}

/** The form after a scan: what the label gave, with everything else empty. */
export function labelToFormValues(label: ParsedLabel): ProductFormValues {
  const { values, serving } = label;
  return {
    ...EMPTY_PRODUCT_FORM,
    basis: basisOf(label.basis.unit),
    servingSize: numberText(serving?.size),
    servingUnit: serving?.unit ?? 'g',
    servingLabel: serving?.label ?? '',
    kcal: numberText(values.kcal),
    proteinG: numberText(values.proteinG),
    carbsG: numberText(values.carbsG),
    sugarsG: numberText(values.sugarsG),
    fatG: numberText(values.fatG),
    fibreG: numberText(values.fibreG),
    sodiumMg: numberText(values.sodiumMg),
  };
}

/** Fields to highlight after a scan, with the message to show. */
export type ProductFlags = Partial<Record<ProductField, string>>;

export function labelFlags(label: ParsedLabel): ProductFlags {
  const flags: ProductFlags = {};
  const messages: Record<Exclude<FieldStatus, 'ok'>, string> = {
    missing: 'Not found. Add it if the label has it.',
    check: 'Check against the label.',
  };
  for (const key of NUTRIENT_FIELDS) {
    const status = label.status[key];
    if (status !== 'ok') flags[key] = messages[status];
  }
  if (label.status.kcal === 'missing' || label.status.proteinG === 'missing') {
    const required = 'Not found. Copy it from the label.';
    if (label.status.kcal === 'missing') flags.kcal = required;
    if (label.status.proteinG === 'missing') flags.proteinG = required;
  }
  if (!label.basisFound) {
    flags.basis = "The label didn't say; check whether the values are per 100 g, per 100 ml or per serving.";
  }
  return flags;
}

/** Plausible ranges, which depend on what the values are for. */
function rules(values: ProductFormValues, servingSize: number | undefined) {
  const per100 = values.basis !== 'serving';
  // Grams a nutrient can weigh in the amount the values are for.
  const maxGrams = per100 ? 100 : (servingSize ?? 1000);
  const gram = (name: string): NumberRule => ({ name, min: 0, max: maxGrams, unit: 'g' });
  return {
    kcal: {
      name: 'energy',
      min: 0,
      max: per100 ? 900 : 5000,
      unit: 'kcal',
      required: true,
      requiredMessage: 'Enter the energy in kcal.',
    } satisfies NumberRule,
    proteinG: { ...gram('protein'), required: true, requiredMessage: 'Enter the protein.' },
    carbsG: gram('carbohydrates'),
    sugarsG: gram('sugars'),
    fatG: gram('fat'),
    fibreG: gram('fibre'),
    sodiumMg: { name: 'sodium', min: 0, max: per100 ? 40000 : 100000, unit: 'mg' } satisfies NumberRule,
  };
}

const SERVING_RULE: NumberRule = { name: 'serving size', min: 0, max: 5000 };

export interface ProductFormResult {
  errors: ProductFormErrors;
  /** The values to save; only present when there are no errors. */
  input?: ProductInput;
}

export function validateProductForm(
  values: ProductFormValues,
  source: ProductInput['source'],
): ProductFormResult {
  const errors: ProductFormErrors = {};

  const name = values.name.trim();
  const brand = values.brand.trim();
  const servingLabel = values.servingLabel.trim();
  if (!name) errors.name = 'Enter the product name.';
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Use ${NAME_MAX_LENGTH} characters or fewer.`;
  if (brand.length > BRAND_MAX_LENGTH) errors.brand = `Use ${BRAND_MAX_LENGTH} characters or fewer.`;
  if (servingLabel.length > SERVING_LABEL_MAX_LENGTH) {
    errors.servingLabel = `Use ${SERVING_LABEL_MAX_LENGTH} characters or fewer.`;
  }

  const serving = checkNumber(values.servingSize, { ...SERVING_RULE, unit: values.servingUnit });
  if (serving.error) errors.servingSize = serving.error;
  if (serving.value === 0) errors.servingSize = 'The serving size must be more than 0.';

  // Gram limits per serving only make sense when the serving is weighed in grams.
  const servingGrams = values.servingUnit === 'g' ? serving.value : undefined;
  const limits = rules(values, servingGrams);
  const nutrients: Partial<Record<NutrientKey, number>> = {};
  for (const key of NUTRIENT_FIELDS) {
    const check = checkNumber(values[key], limits[key]);
    if (check.error) errors[key] = check.error;
    else if (check.value !== undefined) nutrients[key] = check.value;
  }

  const { proteinG, carbsG, sugarsG, fatG } = nutrients;
  if (sugarsG !== undefined && carbsG !== undefined && sugarsG > carbsG && !errors.sugarsG) {
    errors.sugarsG = "Sugars are part of carbohydrates, so they can't be more.";
  }
  const macroLimit = values.basis === 'per100g' ? 100 : values.basis === 'serving' ? servingGrams : undefined;
  const macroTotal = (proteinG ?? 0) + (carbsG ?? 0) + (fatG ?? 0);
  if (macroLimit !== undefined && macroTotal > macroLimit * 1.02 && !errors.proteinG) {
    errors.proteinG =
      values.basis === 'per100g'
        ? 'Protein, carbohydrates and fat add up to more than 100 g. Check the values.'
        : `Protein, carbohydrates and fat add up to more than the ${macroLimit} g serving. Check the values.`;
  }

  if (Object.keys(errors).length > 0 || nutrients.kcal === undefined || proteinG === undefined) {
    return { errors };
  }

  const basisUnit = values.basis === 'serving' ? 'serving' : values.basis === 'per100ml' ? 'ml' : 'g';
  return {
    errors,
    input: {
      name,
      ...(brand ? { brand } : {}),
      category: values.category,
      basisAmount: basisUnit === 'serving' ? 1 : 100,
      basisUnit,
      ...(serving.value !== undefined
        ? { servingSize: serving.value, servingUnit: values.servingUnit }
        : {}),
      ...(servingLabel ? { servingLabel } : {}),
      kcal: nutrients.kcal,
      proteinG,
      ...(carbsG !== undefined ? { carbsG } : {}),
      ...(sugarsG !== undefined ? { sugarsG } : {}),
      ...(fatG !== undefined ? { fatG } : {}),
      ...(nutrients.fibreG !== undefined ? { fibreG: nutrients.fibreG } : {}),
      ...(nutrients.sodiumMg !== undefined ? { sodiumMg: nutrients.sodiumMg } : {}),
      source,
    },
  };
}

/** DOM ids of the fields with errors, in screen order. */
export function invalidProductFieldIds(errors: ProductFormErrors): string[] {
  return PRODUCT_FIELDS.filter((field) => errors[field]).map(productFieldId);
}
