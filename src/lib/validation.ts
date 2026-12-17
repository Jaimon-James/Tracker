/**
 * Parsing and validation of numbers typed by the user. Inputs are kept as text while
 * typing and only turned into numbers here, so the messages can be specific.
 */

export type ParsedNumber =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'number'; value: number };

/**
 * Parses a non-negative decimal. Accepts "72.5", "72,5" (comma as decimal separator)
 * and surrounding spaces. Rejects negatives, exponents and anything else.
 */
export function parseDecimal(input: string): ParsedNumber {
  const text = input.trim().replace(',', '.');
  if (text === '') return { kind: 'empty' };
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text)) return { kind: 'invalid' };
  return { kind: 'number', value: Number(text) };
}

export interface NumberRule {
  /** Lower-case name used in messages, e.g. "age" or "target weight". */
  name: string;
  min: number;
  max: number;
  /** Unit shown in the range message, e.g. "cm", "kg", "%". */
  unit?: string;
  integer?: boolean;
  required?: boolean;
}

/** `value` is undefined when an optional field is left empty. */
export type NumberCheck = { value: number | undefined; error?: undefined } | { error: string };

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function checkNumber(input: string, rule: NumberRule): NumberCheck {
  const parsed = parseDecimal(input);
  if (parsed.kind === 'empty') {
    return rule.required ? { error: `Enter your ${rule.name}.` } : { value: undefined };
  }
  if (parsed.kind === 'invalid' || (rule.integer && !Number.isInteger(parsed.value))) {
    return { error: rule.integer ? 'Enter a whole number, like 30.' : 'Enter a number, like 72.5.' };
  }
  if (parsed.value < rule.min || parsed.value > rule.max) {
    const unit = !rule.unit ? '' : rule.unit === '%' ? '%' : ` ${rule.unit}`;
    return {
      error: `${capitalise(rule.name)} must be between ${rule.min} and ${rule.max}${unit}.`,
    };
  }
  return { value: parsed.value };
}
