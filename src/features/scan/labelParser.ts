/**
 * Turns the text that OCR reads from a nutrition label into nutrient values.
 *
 * Pure functions only (no DOM), so every layout is covered by unit tests built from
 * sample OCR text. It handles:
 * - Indian, EU, US and Australian layouts: "Energy (kcal)", "Protein (g)", "Calories",
 *   "of which sugars", "Fat, total", "Salt", "Avg Qty per Serving" and so on;
 * - tables with columns such as per 100 g | per serving | %RDA, in either order;
 * - energy in kcal, kJ or both (1 kcal = 4.184 kJ), on one line or two;
 * - decimal commas, thousands separators and common OCR slips ("1O.2", "l0", "|").
 *
 * The result says, for each nutrient, whether it was read, needs checking, or is missing,
 * so the review form can highlight what the user should look at.
 */

export const NUTRIENT_KEYS = [
  'kcal',
  'proteinG',
  'carbsG',
  'sugarsG',
  'fatG',
  'fibreG',
  'sodiumMg',
] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

/** ok: read and plausible · check: read, but worth a look · missing: not found. */
export type FieldStatus = 'ok' | 'check' | 'missing';

export interface LabelBasis {
  amount: number;
  unit: 'g' | 'ml' | 'serving';
}

export interface ServingInfo {
  size: number;
  unit: 'g' | 'ml';
  /** How the label describes one serving, e.g. "1 scoop" or "2/3 cup". */
  label?: string;
}

export interface ParsedLabel {
  /** What the values are for: per 100 g, per 100 ml or per 1 serving. */
  basis: LabelBasis;
  /** False when the label didn't say and per 100 g was assumed. */
  basisFound: boolean;
  serving?: ServingInfo;
  values: Partial<Record<NutrientKey, number>>;
  status: Record<NutrientKey, FieldStatus>;
  /** Plain-language notes for the user, e.g. that energy was converted from kJ. */
  notes: string[];
}

const KJ_PER_KCAL = 4.184;
/** Sodium is 40% of salt by weight: 1 g salt = 400 mg sodium. */
const SODIUM_MG_PER_G_SALT = 400;

/* ------------------------------------------------------------- Normalising */

/** Fixes characters OCR commonly gets wrong, and decimal commas. */
export function normalizeLine(line: string): string {
  return (
    line
      .replace(/[\u00a0\t]/g, ' ')
      // Table rules read as characters.
      .replace(/[|¦]/g, ' ')
      .replace(/[–—]/g, '-')
      // Units in brackets misread as digits or letters: "(9)" for "(g)", "(rng)" for "(mg)".
      .replace(/\(\s*9\s*\)/g, '(g)')
      .replace(/\(\s*(?:rng|mq|m9|rnq)\s*\)/gi, '(mg)')
      // Letter O for zero next to digits: "1O.2", "2O mg", "O.5".
      .replace(/(\d)[oO](?![a-zA-Z])/g, '$10')
      .replace(/(\d[.,])[oO](?![a-zA-Z])/g, '$10')
      .replace(/(?<![a-zA-Z])[oO](?=[.,]?\d)/g, '0')
      // Letter l or I for one at the start of a number: "l0.2".
      .replace(/(?<![a-zA-Z])[lI](?=\d)/g, '1')
      // Thousands separators ("1,620 kJ") and decimal commas ("6,8 g").
      .replace(/(?<![\d.])0,(\d+)/g, '0.$1')
      .replace(/([1-9]\d{0,2}),(\d{3})(?!\d)/g, '$1$2')
      .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
      // A space inside a decimal: "12. 5" or "12 .5".
      .replace(/(\d)\s?\.\s(\d)/g, '$1.$2')
      .replace(/(\d)\s\.(\d)/g, '$1.$2')
  );
}

/* ------------------------------------------------------------------ Tokens */

type TokenUnit = 'kcal' | 'kj' | 'g' | 'mg' | 'mcg' | 'ml' | '%';

interface Token {
  value: number;
  unit?: TokenUnit;
}

const TOKEN_RE =
  /(?:<\s*)?(?<![\d.])(\d+(?:\.\d+)?)(?![\d.])\s*(kcal|kj|cal|mcg|µg|ug|mg|gms?|grams?|g|ml|%)?/gi;

function toUnit(raw: string | undefined): TokenUnit | undefined {
  if (!raw) return undefined;
  const unit = raw.toLowerCase();
  if (unit === 'cal') return 'kcal';
  if (unit === 'µg' || unit === 'ug') return 'mcg';
  if (unit.startsWith('g')) return 'g';
  return unit as TokenUnit;
}

function readTokens(text: string): Token[] {
  const raw = [...text.matchAll(TOKEN_RE)].map((match) => ({
    digits: match[1],
    unit: toUnit(match[2]),
  }));
  // OCR often reads a "g" stuck to a number as a 9: "0.45g" → "0.459". When other values
  // on the row are in g, a unit-less number with 2+ decimals ending in 9 is taken as "…g".
  const rowInGrams = raw.some((token) => token.unit === 'g');
  return raw.map(({ digits, unit }) =>
    rowInGrams && !unit && /\.\d{2,}$/.test(digits) && digits.endsWith('9')
      ? { value: Number(digits.slice(0, -1)), unit: 'g' }
      : { value: Number(digits), unit },
  );
}

/* --------------------------------------------------------------- Nutrients */

type LineNutrient = 'energy' | Exclude<NutrientKey, 'kcal' | 'sodiumMg'> | 'sodium' | 'salt';

/** Lines about things we don't track, which would otherwise match "fat" or "sugar". */
const SKIP_RE =
  /saturat|trans\b|trans[\s-]?fat|mono|poly|unsaturat|cholesterol|added\s*sugar|sugar\s*alcohol|polyol|from\s*fat|starch|lactose|omega|vitamin|calcium|iron|potassium|caffeine/;

const NUTRIENT_RULES: readonly { key: LineNutrient; re: RegExp }[] = [
  { key: 'energy', re: /\benergy\b|\bcalories\b|\bcalorie\b|\bkcal\b|\bkj\b/ },
  { key: 'proteinG', re: /\bprotein/ },
  { key: 'sugarsG', re: /\bsugars?\b/ },
  { key: 'fibreG', re: /\bfib(?:re|er)s?\b|dietary\s*fib/ },
  { key: 'carbsG', re: /carbo\s*hydrates?|\bcarbs?\b|carbohyd/ },
  { key: 'fatG', re: /\bfats?\b|\blipids?\b/ },
  { key: 'sodium', re: /\bsodium\b/ },
  { key: 'salt', re: /\bsalt\b/ },
];

interface NutrientLine {
  key: LineNutrient;
  /** Unit written in the name, e.g. "Protein (g)" or "Energy (kcal)". */
  declaredUnit?: TokenUnit;
  /** The text after the name. */
  rest: string;
  /** The name mentions both kJ and kcal, e.g. "Energy kJ/kcal". */
  mentionsBoth: boolean;
}

function findNutrient(line: string): NutrientLine | null {
  const lower = line.toLowerCase();
  const isEnergy = NUTRIENT_RULES[0].re.test(lower) && !/from\s*fat/.test(lower);
  if (!isEnergy && SKIP_RE.test(lower)) return null;

  for (const rule of NUTRIENT_RULES) {
    const match = rule.re.exec(lower);
    if (!match) continue;
    const firstDigit = lower.search(/\d/);
    const nameEnd = firstDigit === -1 ? lower.length : firstDigit;
    const name = lower.slice(0, nameEnd);
    const rest = lower
      .slice(rule.key === 'energy' ? Math.min(match.index, nameEnd) : match.index + match[0].length)
      .replace(/per\s*100\s*(?:g|gm|ml)\b/g, ' ');
    return {
      key: rule.key,
      declaredUnit: declaredUnit(name),
      rest,
      mentionsBoth: /kj/.test(name) && /kcal|cal/.test(name),
    };
  }
  return null;
}

function declaredUnit(name: string): TokenUnit | undefined {
  if (/\bkcal\b|\bcalories\b|\bcal\b/.test(name) && !/\bkj\b/.test(name)) return 'kcal';
  if (/\bkj\b/.test(name) && !/kcal/.test(name)) return 'kj';
  if (/\(\s*mg\s*\)|\bmg\b/.test(name)) return 'mg';
  if (/\(\s*mcg\s*\)|\bmcg\b|µg/.test(name)) return 'mcg';
  if (/\(\s*g\s*\)|\bin\s*g\b|\bgrams?\b/.test(name)) return 'g';
  return undefined;
}

/* ----------------------------------------------------------------- Columns */

type ColumnKind = 'per100g' | 'per100ml' | 'serving' | 'percent';

/** Lines such as "Serving size: 30 g" or "Servings per pack: 10", which aren't column headings. */
const SERVING_LINE_RE =
  /serv(?:ing|e)s?\s*size|servings\s*per|serves\s*per|no\.?\s*of\s*serv|number\s*of\s*serv/;

/** The column headings of a line, in reading order. */
function columnsOfLine(lower: string): { kinds: ColumnKind[]; servingFromHeading?: ServingInfo } {
  let heading = lower;
  let servingFromHeading: ServingInfo | undefined;
  heading = heading.replace(
    /(?:%\s*(?:rda|dv|gda|ri)\b|\b(?:rda|gda|ri)\s*%|%?\s*daily\s*value|reference\s*intakes?|%\s*rdi)(?:\s*\**\s*(?:per|for)\s*serv(?:e|ings?)\b)?(?:\s*\([^)]*\))?\**/g,
    ' @P ',
  );
  heading = heading.replace(/(?:per\s*)?100\s*(?:g|gm|gms|grams?)\b/g, ' @G ');
  heading = heading.replace(/(?:per\s*)?100\s*ml\b/g, ' @M ');
  heading = heading.replace(/per\s*(\d+(?:\.\d+)?)\s*(g|ml)\b(?:\s*serv(?:e|ing))?/g, (_m, size, unit) => {
    servingFromHeading ??= { size: Number(size), unit: unit as 'g' | 'ml' };
    return ' @S ';
  });
  heading = heading.replace(/(?:per|each)\s*serv(?:e|ings?)\b|\bserv(?:e|ings?)\b/g, ' @S ');

  const kinds: ColumnKind[] = [];
  for (const match of heading.matchAll(/@([PGMS])/g)) {
    const kind = { P: 'percent', G: 'per100g', M: 'per100ml', S: 'serving' }[match[1]] as ColumnKind;
    kinds.push(kind);
  }
  return { kinds, servingFromHeading };
}

/* ----------------------------------------------------------------- Serving */

function findServing(lines: readonly string[]): ServingInfo | undefined {
  for (const line of lines) {
    const lower = line.toLowerCase();
    const sizeMatch = /serv(?:ing|e)\s*size\s*[:\-=]?\s*(.*)$/.exec(lower);
    if (sizeMatch) {
      const rest = line.slice(line.length - sizeMatch[1].length);
      const inParens = /\(\s*(\d+(?:\.\d+)?)\s*(g|gm|ml)\b[^)]*\)/i.exec(rest);
      const plain = /(\d+(?:\.\d+)?)\s*(g|gm|ml)\b/i.exec(rest);
      const found = inParens ?? plain;
      if (found) {
        const before = rest.slice(0, found.index).replace(/[:\-=,]+$/, '').trim();
        const label = /[a-z]/i.test(before) ? before : undefined;
        return {
          size: Number(found[1]),
          unit: found[2].toLowerCase() === 'ml' ? 'ml' : 'g',
          ...(label ? { label } : {}),
        };
      }
    }
  }
  for (const line of lines) {
    const lower = line.toLowerCase();
    const perServe = /per\s*serv(?:e|ing)\s*[:(]?\s*(\d+(?:\.\d+)?)\s*(g|gm|ml)\b/.exec(lower);
    const sizeFirst = /(\d+(?:\.\d+)?)\s*(g|gm|ml)\s*(?:serv(?:e|ing)|portion)/.exec(lower);
    const found = perServe ?? sizeFirst;
    if (found) return { size: Number(found[1]), unit: found[2] === 'ml' ? 'ml' : 'g' };
  }
  return undefined;
}

/* ------------------------------------------------------------------ Parser */

interface Cell {
  token: Token;
  /** Fewer numbers than columns were found, so the column is a guess. */
  unsure: boolean;
}

/** A line's numbers, one per data column (percent columns and values removed). */
function cellsPerColumn(tokens: Token[], columns: ColumnKind[]): (Cell | undefined)[] {
  const dataColumns = columns.filter((kind) => kind !== 'percent');
  let numbers = tokens.filter((token) => token.unit !== '%');
  // As many numbers as columns: the numbers under percent columns are percentages
  // even without a % sign.
  if (tokens.length === columns.length && columns.includes('percent')) {
    numbers = tokens.filter((token, index) => columns[index] !== 'percent' && token.unit !== '%');
  }
  const unsure = numbers.length < dataColumns.length;
  return dataColumns.map((_kind, index) =>
    numbers[index] ? { token: numbers[index], unsure } : undefined,
  );
}

function toGrams(token: Token, fallback: TokenUnit): number {
  const unit = token.unit ?? fallback;
  if (unit === 'mg') return token.value / 1000;
  if (unit === 'mcg') return token.value / 1_000_000;
  return token.value;
}

function toMilligrams(token: Token, fallback: TokenUnit): number {
  const unit = token.unit ?? fallback;
  if (unit === 'g') return token.value * 1000;
  if (unit === 'mcg') return token.value / 1000;
  return token.value;
}

const round = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/** A line's energy numbers in kcal; `columnCount` is the number of data columns. */
function energyTokens(
  line: NutrientLine,
  tokens: Token[],
  columnCount: number,
): { kcal: Token[]; fromKj: boolean } {
  const kcalTokens = (list: Token[]) => list.map((token) => ({ value: token.value, unit: 'kcal' as const }));
  const fromKj = (list: Token[]) =>
    list.map((token) => ({ value: token.value / KJ_PER_KCAL, unit: 'kcal' as const }));

  const numbers = tokens.filter((token) => token.unit !== '%');
  const kcal = numbers.filter((token) => token.unit === 'kcal');
  const kj = numbers.filter((token) => token.unit === 'kj');
  if (kcal.length > 0) {
    // "387 116 kcal": with no kJ on the line, the unit applies to every number.
    return { kcal: kj.length > 0 ? kcal : kcalTokens(numbers.filter((token) => !token.unit || token.unit === 'kcal')), fromKj: false };
  }
  if (kj.length > 0 && kj.length === numbers.length) return { kcal: fromKj(kj), fromKj: true };

  // Pairs such as "1620/387": the kJ figure is about 4.184 times the kcal one. Only when
  // the name says "kJ/kcal" or there are two numbers per column: per 100 g ÷ per 25 g
  // serving is also 4.
  const pairs =
    line.mentionsBoth || (!line.declaredUnit && numbers.length >= 2 * Math.max(columnCount, 1));
  if (pairs && numbers.length >= 2) {
    const ratio = numbers[0].value / numbers[1].value;
    if (ratio > 3.9 && ratio < 4.5) {
      return { kcal: kcalTokens(numbers.filter((_t, index) => index % 2 === 1)), fromKj: false };
    }
    if (ratio > 1 / 4.5 && ratio < 1 / 3.9) {
      return { kcal: kcalTokens(numbers.filter((_t, index) => index % 2 === 0)), fromKj: false };
    }
  }
  if (line.declaredUnit === 'kj' && !line.mentionsBoth) return { kcal: fromKj(numbers), fromKj: true };
  return { kcal: kcalTokens(numbers), fromKj: false };
}

export function parseLabel(text: string): ParsedLabel {
  const lines = text
    .split(/\r?\n/)
    .map((line) => normalizeLine(line).trim())
    .filter(Boolean);

  const notes: string[] = [];

  // Column headings: lines before the first nutrient, except serving-size lines.
  const columns: ColumnKind[] = [];
  let servingFromHeading: ServingInfo | undefined;
  for (const line of lines) {
    if (findNutrient(line)) break;
    const lower = line.toLowerCase();
    if (SERVING_LINE_RE.test(lower)) continue;
    const found = columnsOfLine(lower);
    columns.push(...found.kinds);
    servingFromHeading ??= found.servingFromHeading;
  }
  const serving = findServing(lines) ?? servingFromHeading;

  let basisFound = columns.some((kind) => kind !== 'percent');
  if (!basisFound) {
    // No headings (e.g. US labels): values are per serving when a serving size is printed.
    columns.unshift(serving ? 'serving' : 'per100g');
    basisFound = Boolean(serving);
  }
  const dataColumns = columns.filter((kind) => kind !== 'percent');
  const per100Index = dataColumns.findIndex((kind) => kind === 'per100g' || kind === 'per100ml');
  const basisIndex = per100Index === -1 ? 0 : per100Index;
  const basis: LabelBasis =
    dataColumns[basisIndex] === 'per100ml'
      ? { amount: 100, unit: 'ml' }
      : dataColumns[basisIndex] === 'serving'
        ? { amount: 1, unit: 'serving' }
        : { amount: 100, unit: 'g' };
  const servingIndex = dataColumns.indexOf('serving');

  /**
   * The value for the basis column. When only the per-serving value was read, it is
   * scaled to per 100 g/ml using the serving size, and marked as unsure.
   */
  const pick = (
    cells: (Cell | undefined)[],
    convert: (token: Token) => number,
  ): { value: number; unsure: boolean } | undefined => {
    const cell = cells[basisIndex];
    if (cell) return { value: convert(cell.token), unsure: cell.unsure };
    const servingCell = servingIndex === -1 ? undefined : cells[servingIndex];
    if (servingCell && serving && basis.unit !== 'serving') {
      return { value: (convert(servingCell.token) * basis.amount) / serving.size, unsure: true };
    }
    return undefined;
  };

  const values: Partial<Record<NutrientKey, number>> = {};
  const unsure = new Set<NutrientKey>();
  const store = (key: NutrientKey, picked: { value: number; unsure: boolean } | undefined, decimals: number) => {
    if (!picked) return false;
    values[key] = round(picked.value, decimals);
    if (picked.unsure) unsure.add(key);
    else unsure.delete(key);
    return true;
  };

  let energyFromKj = false;
  let sodiumFromSalt = false;

  for (let index = 0; index < lines.length; index += 1) {
    const nutrient = findNutrient(lines[index]);
    if (!nutrient) continue;
    let tokens = readTokens(nutrient.rest);
    // Values on the next line, e.g. "Total Carbohydrate" then "37g 13%".
    const next = lines[index + 1];
    if (tokens.length === 0 && next && !findNutrient(next)) tokens = readTokens(next.toLowerCase());
    if (tokens.length === 0) continue;

    switch (nutrient.key) {
      case 'energy': {
        const energy = energyTokens(nutrient, tokens, dataColumns.length);
        // A kcal figure wins over one converted from kJ, whichever line comes first.
        if (values.kcal !== undefined && (energy.fromKj || !energyFromKj)) break;
        const picked = pick(cellsPerColumn(energy.kcal, dataColumns), (token) => token.value);
        if (store('kcal', picked, 0)) energyFromKj = energy.fromKj;
        break;
      }
      case 'sodium': {
        if (values.sodiumMg !== undefined && !sodiumFromSalt) break;
        const fallback = nutrient.declaredUnit ?? 'mg';
        const picked = pick(cellsPerColumn(tokens, columns), (token) => toMilligrams(token, fallback));
        if (store('sodiumMg', picked, 1)) sodiumFromSalt = false;
        break;
      }
      case 'salt': {
        if (values.sodiumMg !== undefined) break;
        const fallback = nutrient.declaredUnit ?? 'g';
        const picked = pick(
          cellsPerColumn(tokens, columns),
          (token) => toGrams(token, fallback) * SODIUM_MG_PER_G_SALT,
        );
        if (store('sodiumMg', picked, 1)) sodiumFromSalt = true;
        break;
      }
      default: {
        const key = nutrient.key;
        if (values[key] !== undefined) break;
        const fallback = nutrient.declaredUnit ?? 'g';
        store(key, pick(cellsPerColumn(tokens, columns), (token) => toGrams(token, fallback)), 2);
      }
    }
  }

  if (energyFromKj) notes.push('Energy was printed in kJ only and has been converted to kcal.');
  if (sodiumFromSalt) notes.push('Sodium has been worked out from salt (salt ÷ 2.5).');
  if (!basisFound) {
    notes.push("The label didn't say what the values are per, so per 100 g was assumed.");
  }

  return {
    basis,
    basisFound,
    ...(serving ? { serving } : {}),
    values,
    status: checkValues(values, basis, serving, unsure, notes),
    notes,
  };
}

/* ------------------------------------------------------------ Plausibility */

const GRAM_KEYS = ['proteinG', 'carbsG', 'sugarsG', 'fatG', 'fibreG'] as const;

function checkValues(
  values: Partial<Record<NutrientKey, number>>,
  basis: LabelBasis,
  serving: ServingInfo | undefined,
  unsure: Set<NutrientKey>,
  notes: string[],
): Record<NutrientKey, FieldStatus> {
  const check = new Set<NutrientKey>(unsure);

  // Most a nutrient can weigh in the amount the values are for.
  const amountG =
    basis.unit === 'serving' ? (serving ? serving.size : undefined) : basis.amount;
  const maxGrams = amountG ?? 500;
  for (const key of GRAM_KEYS) {
    const value = values[key];
    if (value !== undefined && value > maxGrams) check.add(key);
  }
  if (values.kcal !== undefined && values.kcal > (amountG ? amountG * 9 + 5 : 3000)) check.add('kcal');
  if (values.sodiumMg !== undefined && values.sodiumMg > (amountG ? amountG * 400 : 40000)) {
    check.add('sodiumMg');
  }
  if (
    values.sugarsG !== undefined &&
    values.carbsG !== undefined &&
    values.sugarsG > values.carbsG + 0.5
  ) {
    check.add('sugarsG');
    check.add('carbsG');
  }
  const { kcal, proteinG, carbsG, fatG } = values;
  if (kcal !== undefined && proteinG !== undefined && carbsG !== undefined && fatG !== undefined) {
    const estimate = 4 * proteinG + 4 * carbsG + 9 * fatG;
    if (Math.abs(kcal - estimate) > Math.max(kcal * 0.25, 25)) {
      check.add('kcal');
      notes.push(
        `Energy (${kcal} kcal) doesn't match protein, carbs and fat (about ${Math.round(estimate)} kcal). Check these values.`,
      );
    }
  }

  const status = {} as Record<NutrientKey, FieldStatus>;
  for (const key of NUTRIENT_KEYS) {
    status[key] = values[key] === undefined ? 'missing' : check.has(key) ? 'check' : 'ok';
  }
  return status;
}
