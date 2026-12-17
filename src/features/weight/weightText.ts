import type { WeightUnit } from '../../db/types';
import { formatWeight, fromKg } from '../../lib/units';

/** How far the current weight is from the target, e.g. "2.5 kg to lose to reach 75 kg". */
export function describeTarget(
  currentKg: number,
  targetKg: number,
  unit: WeightUnit,
  locale?: string,
): string {
  const target = formatWeight(targetKg, unit, locale);
  const difference = currentKg - targetKg;
  // Within what the display rounds away (0.05 of the unit), the target is reached.
  if (Math.abs(fromKg(difference, unit)) < 0.05) return `You're at your target of ${target}.`;
  const amount = formatWeight(Math.abs(difference), unit, locale);
  return difference > 0 ? `${amount} to lose to reach ${target}` : `${amount} to gain to reach ${target}`;
}
