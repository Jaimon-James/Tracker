import type { WeightUnit } from '../db/types';

/**
 * Weight units. Weights are always stored in kilograms; the kg/lb setting only changes
 * what the user sees and types.
 */

/** Exact definition of the international pound. */
export const KG_PER_LB = 0.45359237;

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Converts a weight typed in `unit` into kilograms for storage. */
export function toKg(value: number, unit: WeightUnit): number {
  // Pounds keep 3 decimals in kg, so 180 lb still reads 180.0 lb when shown again.
  return unit === 'kg' ? roundTo(value, 2) : roundTo(value * KG_PER_LB, 3);
}

/** Converts a stored kilogram value into `unit`, without rounding. */
export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB;
}

/** A number with at most one decimal, in the device's locale: "165.5" or "165,5". */
export function formatDecimal(value: number, locale?: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1, useGrouping: false }).format(
    value,
  );
}

/** A stored weight as text for an input field, e.g. "80" or "80.5" (no unit). */
export function weightToInput(kg: number | undefined, unit: WeightUnit): string {
  return kg === undefined ? '' : String(roundTo(fromKg(kg, unit), 1));
}

/** e.g. "80.5 kg" or "177.5 lb". */
export function formatWeight(kg: number, unit: WeightUnit, locale?: string): string {
  return `${formatDecimal(roundTo(fromKg(kg, unit), 1), locale)} ${unit}`;
}

/** A change in weight with its sign: "+0.4 kg", "−0.6 kg" (true minus sign), or "0 kg". */
export function formatWeightChange(deltaKg: number, unit: WeightUnit, locale?: string): string {
  const size = roundTo(fromKg(Math.abs(deltaKg), unit), 1);
  if (size === 0) return `0 ${unit}`;
  return `${deltaKg > 0 ? '+' : '−'}${formatDecimal(size, locale)} ${unit}`;
}
