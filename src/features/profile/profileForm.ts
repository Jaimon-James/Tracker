import type { ProfileInput } from '../../db/profile';
import type { ActivityLevel, Profile, Sex, WeightUnit } from '../../db/types';
import { toKg, weightToInput } from '../../lib/units';
import { checkNumber, type NumberCheck, type NumberRule } from '../../lib/validation';

/** The profile form as typed: numbers stay text until they are validated. */
export interface ProfileFormValues {
  name: string;
  sex: Sex | undefined;
  age: string;
  heightCm: string;
  /** In the display unit. */
  weight: string;
  bodyFatPct: string;
  activityLevel: ActivityLevel | undefined;
  /** In the display unit. */
  targetWeight: string;
}

export type ProfileField = keyof ProfileFormValues;
export type ProfileFormErrors = Partial<Record<ProfileField, string>>;

export const EMPTY_PROFILE_FORM: ProfileFormValues = {
  name: '',
  sex: undefined,
  age: '',
  heightCm: '',
  weight: '',
  bodyFatPct: '',
  activityLevel: undefined,
  targetWeight: '',
};

/** Fields in the order they appear on screen, for focusing the first error. */
export const PROFILE_FIELDS: readonly ProfileField[] = [
  'name',
  'sex',
  'age',
  'heightCm',
  'weight',
  'bodyFatPct',
  'activityLevel',
  'targetWeight',
];

/** DOM id of a profile field. */
export function profileFieldId(field: ProfileField): string {
  return `profile-${field}`;
}

export const NAME_MAX_LENGTH = 40;

export const AGE_RULE: NumberRule = {
  name: 'age',
  min: 13,
  max: 100,
  unit: 'years',
  integer: true,
  required: true,
};

export const HEIGHT_RULE: NumberRule = {
  name: 'height',
  min: 100,
  max: 250,
  unit: 'cm',
  required: true,
};

export const BODY_FAT_RULE: NumberRule = { name: 'body fat', min: 3, max: 70, unit: '%' };

/** Sensible body-weight range: 30–300 kg, or the same in pounds (rounded). */
const WEIGHT_LIMITS: Record<WeightUnit, { min: number; max: number }> = {
  kg: { min: 30, max: 300 },
  lb: { min: 66, max: 660 },
};

export function weightRule(
  unit: WeightUnit,
  { name = 'weight', required = true }: { name?: string; required?: boolean } = {},
): NumberRule {
  return { name, unit, required, ...WEIGHT_LIMITS[unit] };
}

/**
 * Checks a weight typed in `unit` and converts it to kg. When the text still shows
 * `originalKg` unchanged, the exact stored value is kept, so opening and saving a
 * form never shifts a weight by rounding (or by a kg/lb switch).
 */
export function checkWeight(
  text: string,
  unit: WeightUnit,
  rule: NumberRule,
  originalKg?: number,
): NumberCheck {
  if (originalKg !== undefined && text.trim() === weightToInput(originalKg, unit)) {
    return { value: originalKg };
  }
  const check = checkNumber(text, rule);
  if (check.error !== undefined || check.value === undefined) return check;
  return { value: toKg(check.value, unit) };
}

export function profileToFormValues(profile: Profile, unit: WeightUnit): ProfileFormValues {
  return {
    name: profile.name ?? '',
    sex: profile.sex,
    age: String(profile.age),
    heightCm: String(profile.heightCm),
    weight: weightToInput(profile.weightKg, unit),
    bodyFatPct: profile.bodyFatPct === undefined ? '' : String(profile.bodyFatPct),
    activityLevel: profile.activityLevel,
    targetWeight: weightToInput(profile.targetWeightKg, unit),
  };
}

export interface ProfileFormResult {
  errors: ProfileFormErrors;
  /** The values to save; only present when there are no errors. */
  input?: ProfileInput;
}

/**
 * Validates the whole form. Pass the stored profile as `original` when editing, so
 * untouched weights keep their exact value.
 */
export function validateProfileForm(
  values: ProfileFormValues,
  unit: WeightUnit,
  original?: Profile,
): ProfileFormResult {
  const errors: ProfileFormErrors = {};

  const name = values.name.trim();
  if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Use ${NAME_MAX_LENGTH} characters or fewer.`;
  }
  if (!values.sex) {
    errors.sex = 'Choose one.';
  }

  const age = checkNumber(values.age, AGE_RULE);
  const height = checkNumber(values.heightCm, HEIGHT_RULE);
  const weight = checkWeight(values.weight, unit, weightRule(unit), original?.weightKg);
  const bodyFat = checkNumber(values.bodyFatPct, BODY_FAT_RULE);
  const target = checkWeight(
    values.targetWeight,
    unit,
    weightRule(unit, { name: 'target weight', required: false }),
    original?.targetWeightKg,
  );

  if (age.error) errors.age = age.error;
  if (height.error) errors.heightCm = height.error;
  if (weight.error) errors.weight = weight.error;
  if (bodyFat.error) errors.bodyFatPct = bodyFat.error;
  if (target.error) errors.targetWeight = target.error;

  if (
    Object.keys(errors).length > 0 ||
    !values.sex ||
    age.value === undefined ||
    height.value === undefined ||
    weight.value === undefined
  ) {
    return { errors };
  }

  return {
    errors,
    input: {
      ...(name ? { name } : {}),
      sex: values.sex,
      age: age.value,
      heightCm: height.value,
      weightKg: weight.value,
      ...(bodyFat.value !== undefined ? { bodyFatPct: bodyFat.value } : {}),
      ...(values.activityLevel ? { activityLevel: values.activityLevel } : {}),
      ...(target.value !== undefined ? { targetWeightKg: target.value } : {}),
    },
  };
}

/** The errors of the given fields only, e.g. for one onboarding step. */
export function pickErrors(
  errors: ProfileFormErrors,
  fields: readonly ProfileField[],
): ProfileFormErrors {
  const picked: ProfileFormErrors = {};
  for (const field of fields) {
    if (errors[field]) picked[field] = errors[field];
  }
  return picked;
}

/** The errors without those of the given fields, e.g. once those fields are edited. */
export function withoutErrors(
  errors: ProfileFormErrors,
  fields: readonly ProfileField[],
): ProfileFormErrors {
  return pickErrors(
    errors,
    PROFILE_FIELDS.filter((field) => !fields.includes(field)),
  );
}

/** DOM ids of the fields with errors, in screen order. */
export function invalidFieldIds(errors: ProfileFormErrors): string[] {
  return PROFILE_FIELDS.filter((field) => errors[field]).map(profileFieldId);
}
