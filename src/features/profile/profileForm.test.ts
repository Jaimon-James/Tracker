import { describe, expect, it } from 'vitest';
import type { Profile } from '../../db/types';
import {
  checkWeight,
  EMPTY_PROFILE_FORM,
  invalidFieldIds,
  pickErrors,
  profileToFormValues,
  validateProfileForm,
  weightRule,
  type ProfileFormValues,
} from './profileForm';

const VALID: ProfileFormValues = {
  name: '  Asha ',
  sex: 'female',
  age: '28',
  heightCm: '165,5',
  weight: '62.5',
  bodyFatPct: '',
  activityLevel: undefined,
  targetWeight: '',
};

const STORED: Profile = {
  id: 1,
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80.46,
  targetWeightKg: 75.123,
  createdAt: 0,
  updatedAt: 0,
};

describe('validateProfileForm', () => {
  it('converts a valid form into a profile', () => {
    expect(validateProfileForm(VALID, 'kg')).toEqual({
      errors: {},
      input: { name: 'Asha', sex: 'female', age: 28, heightCm: 165.5, weightKg: 62.5 },
    });
  });

  it('converts pounds to kilograms', () => {
    const result = validateProfileForm(
      { ...VALID, weight: '180', targetWeight: '165', bodyFatPct: '22', activityLevel: 'light' },
      'lb',
    );
    expect(result.input).toMatchObject({
      weightKg: 81.647,
      targetWeightKg: 74.843,
      bodyFatPct: 22,
      activityLevel: 'light',
    });
  });

  it('lists every problem of an empty form', () => {
    const { errors, input } = validateProfileForm(EMPTY_PROFILE_FORM, 'kg');
    expect(input).toBeUndefined();
    expect(errors).toEqual({
      sex: 'Choose one.',
      age: 'Enter your age.',
      heightCm: 'Enter your height.',
      weight: 'Enter your weight.',
    });
  });

  it('explains out-of-range and malformed values', () => {
    const { errors } = validateProfileForm(
      { ...VALID, age: '8', heightCm: '2.5', weight: '-70', bodyFatPct: '80', targetWeight: '700' },
      'lb',
    );
    expect(errors).toEqual({
      age: 'Age must be between 13 and 100 years.',
      heightCm: 'Height must be between 100 and 250 cm.',
      weight: "Weight can't be negative.",
      bodyFatPct: 'Body fat must be between 3 and 70%.',
      targetWeight: 'Target weight must be between 66 and 660 lb.',
    });
  });

  it('limits the name length', () => {
    expect(validateProfileForm({ ...VALID, name: 'x'.repeat(41) }, 'kg').errors).toEqual({
      name: 'Use 40 characters or fewer.',
    });
  });

  it('keeps stored weights exactly when the text is unchanged', () => {
    for (const unit of ['kg', 'lb'] as const) {
      const values = profileToFormValues(STORED, unit);
      expect(validateProfileForm(values, unit, STORED).input).toMatchObject({
        weightKg: 80.46,
        targetWeightKg: 75.123,
      });
    }
  });

  it('uses the new value when a weight is edited', () => {
    const values = { ...profileToFormValues(STORED, 'kg'), weight: '79.9', targetWeight: '' };
    const { input } = validateProfileForm(values, 'kg', STORED);
    expect(input?.weightKg).toBe(79.9);
    expect(input).not.toHaveProperty('targetWeightKg');
  });
});

describe('profileToFormValues', () => {
  it('shows stored values in the chosen unit', () => {
    expect(profileToFormValues(STORED, 'lb')).toEqual({
      name: '',
      sex: 'male',
      age: '30',
      heightCm: '180',
      weight: '177.4',
      bodyFatPct: '',
      activityLevel: undefined,
      targetWeight: '165.6',
    });
  });
});

describe('checkWeight', () => {
  it('validates against the range of the unit', () => {
    expect(checkWeight('20', 'kg', weightRule('kg'))).toEqual({
      error: 'Weight must be between 30 and 300 kg.',
    });
    expect(checkWeight('', 'kg', weightRule('kg', { required: false }))).toEqual({
      value: undefined,
    });
  });
});

describe('pickErrors / invalidFieldIds', () => {
  const errors = { age: 'a', weight: 'w', sex: 's' };

  it('keeps only the requested fields', () => {
    expect(pickErrors(errors, ['name', 'sex', 'age'])).toEqual({ sex: 's', age: 'a' });
  });

  it('lists invalid fields in screen order', () => {
    expect(invalidFieldIds(errors)).toEqual(['profile-sex', 'profile-age', 'profile-weight']);
  });
});
