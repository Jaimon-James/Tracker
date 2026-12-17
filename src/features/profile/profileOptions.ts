import type { RadioOption } from '../../components/fields';
import type { ActivityLevel, Sex, WeightUnit } from '../../db/types';

export const WEIGHT_UNIT_OPTIONS = [
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'lb', label: 'Pounds (lb)' },
] as const satisfies readonly { value: WeightUnit; label: string }[];

export const SEX_OPTIONS: readonly RadioOption<Sex>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

export interface ActivityLevelOption extends RadioOption<ActivityLevel> {
  description: string;
  /** TDEE = BMR × multiplier (used by the goal plans). */
  multiplier: number;
}

export const ACTIVITY_LEVELS: readonly ActivityLevelOption[] = [
  {
    value: 'sedentary',
    label: 'Sedentary',
    description: 'Desk job, little or no exercise',
    multiplier: 1.2,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Light exercise or sport 1–3 days a week',
    multiplier: 1.375,
  },
  {
    value: 'moderate',
    label: 'Moderate',
    description: 'Moderate exercise or sport 3–5 days a week',
    multiplier: 1.55,
  },
  {
    value: 'active',
    label: 'Active',
    description: 'Hard exercise or sport 6–7 days a week',
    multiplier: 1.725,
  },
  {
    value: 'very_active',
    label: 'Very active',
    description: 'Very hard training, or a physical job as well as exercise',
    multiplier: 1.9,
  },
];

export function sexLabel(sex: Sex): string {
  return SEX_OPTIONS.find((option) => option.value === sex)?.label ?? sex;
}

export function activityLabel(level: ActivityLevel): string {
  return ACTIVITY_LEVELS.find((option) => option.value === level)?.label ?? level;
}
