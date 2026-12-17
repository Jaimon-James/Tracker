/**
 * Parsing and validation of numbers typed by the user. Inputs are kept as text while
 * typing and only turned into numbers here, so the messages can be specific.
 */

export type ParsedNumber =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  /** A well-formed number with a minus sign; never valid here, but worth its own message. */
  | { kind: 'negative' }
  | { kind: 'number'; value: number };

const DECIMAL_RE = /^(\d+(\.\d*)?|\.\d+)$/;

/**
 * Parses a non-negative decimal. Accepts "72.5", "72,5" (comma as decimal separator)
 * and surrounding spaces. Rejects negatives, exponents and anything else.
 */
export function parseDecimal(input: string): ParsedNumber {
  const text = input.trim().replace(',', '.');
  if (text === '') return { kind: 'empty' };
  if (text.startsWith('-') && DECIMAL_RE.test(text.slice(1).trim())) return { kind: 'negative' };
  if (!DECIMAL_RE.test(text)) return { kind: 'invalid' };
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
  /** Message when a required value is empty; default "Enter your <name>." */
  requiredMessage?: string;
}

/** `value` is undefined when an optional field is left empty. */
export type NumberCheck =
  | { value: number | undefined; error?: undefined }
  | { value?: undefined; error: string };

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function checkNumber(input: string, rule: NumberRule): NumberCheck {
  const parsed = parseDecimal(input);
  if (parsed.kind === 'empty') {
    if (!rule.required) return { value: undefined };
    return { error: rule.requiredMessage ?? `Enter your ${rule.name}.` };
  }
  if (parsed.kind === 'negative') {
    return { error: `${capitalise(rule.name)} can't be negative.` };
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
