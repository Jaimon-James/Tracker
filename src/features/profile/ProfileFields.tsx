import type { ReactNode } from 'react';
import { NumberField, RadioCards, TextField } from '../../components/fields';
import type { WeightUnit } from '../../db/types';
import { ACTIVITY_LEVELS, SEX_OPTIONS } from './profileOptions';
import {
  NAME_MAX_LENGTH,
  profileFieldId,
  type ProfileField,
  type ProfileFormErrors,
  type ProfileFormValues,
} from './profileForm';

/*
 * The profile fields in three groups. Onboarding shows one group per step; the
 * Settings → Profile screen shows all three.
 */

export interface ProfileFieldsProps {
  values: ProfileFormValues;
  errors: ProfileFormErrors;
  unit: WeightUnit;
  onChange: <K extends ProfileField>(field: K, value: ProfileFormValues[K]) => void;
}

export function AboutYouFields({ values, errors, onChange }: ProfileFieldsProps) {
  return (
    <>
      <TextField
        id={profileFieldId('name')}
        label="Name"
        optional
        value={values.name}
        onChange={(value) => onChange('name', value)}
        maxLength={NAME_MAX_LENGTH}
        autoComplete="given-name"
        hint="Only used to greet you."
        error={errors.name}
      />
      <RadioCards
        id={profileFieldId('sex')}
        name="profile-sex"
        label="Sex"
        columns={2}
        options={SEX_OPTIONS}
        value={values.sex}
        onChange={(value) => onChange('sex', value)}
        hint="Used by the formula that estimates your calorie needs."
        error={errors.sex}
      />
      <NumberField
        id={profileFieldId('age')}
        label="Age"
        suffix="years"
        wholeNumber
        value={values.age}
        onChange={(value) => onChange('age', value)}
        error={errors.age}
      />
    </>
  );
}

export function BodyFields({
  values,
  errors,
  unit,
  onChange,
  weightHint,
}: ProfileFieldsProps & { weightHint?: ReactNode }) {
  return (
    <>
      <NumberField
        id={profileFieldId('heightCm')}
        label="Height"
        suffix="cm"
        value={values.heightCm}
        onChange={(value) => onChange('heightCm', value)}
        error={errors.heightCm}
      />
      <NumberField
        id={profileFieldId('weight')}
        label="Weight"
        suffix={unit}
        value={values.weight}
        onChange={(value) => onChange('weight', value)}
        hint={weightHint}
        error={errors.weight}
      />
      <NumberField
        id={profileFieldId('bodyFatPct')}
        label="Body fat"
        suffix="%"
        optional
        value={values.bodyFatPct}
        onChange={(value) => onChange('bodyFatPct', value)}
        hint="Leave it empty if you don't know it. With it, calorie needs are estimated more precisely."
        error={errors.bodyFatPct}
      />
    </>
  );
}

export function ActivityGoalFields({ values, errors, unit, onChange }: ProfileFieldsProps) {
  return (
    <>
      <RadioCards
        id={profileFieldId('activityLevel')}
        name="profile-activity"
        label="Activity level"
        optional
        options={ACTIVITY_LEVELS}
        value={values.activityLevel}
        onChange={(value) => onChange('activityLevel', value)}
        onClear={() => onChange('activityLevel', undefined)}
        hint="Think of a typical week, including exercise. Used to estimate the calories you burn."
        error={errors.activityLevel}
      />
      <NumberField
        id={profileFieldId('targetWeight')}
        label="Target weight"
        suffix={unit}
        optional
        value={values.targetWeight}
        onChange={(value) => onChange('targetWeight', value)}
        hint="The weight you are aiming for."
        error={errors.targetWeight}
      />
    </>
  );
}
