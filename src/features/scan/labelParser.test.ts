import { describe, expect, it } from 'vitest';
import { normalizeLine, parseLabel } from './labelParser';

/*
 * Sample OCR text in the shapes Tesseract produces for real labels: rows read left to
 * right, columns separated by spaces, and the usual slips (O for 0, | for rules).
 */

const INDIAN_BISCUIT = `
NUTRITIONAL INFORMATION (Approx.)
Per 100 g product   Per serve (30 g)*   %RDA per serve**
Energy (kcal)       387     116     5.8%
Protein (g)         10.2    3.1
Carbohydrate (g)    66.0    19.8
Total Sugars (g)    22.0    6.6
Added Sugars (g)    15.0    4.5     9%
Total Fat (g)       6.8     2.0     3%
Saturated Fat (g)   1.2     0.4     2%
Trans Fat (g)       0.0     0.0
Cholesterol (mg)    0       0
Sodium (mg)         180     54      2.7%
*Serve size 30 g  **Based on a 2000 kcal diet
`;

const INDIAN_WHEY = `
NUTRITION FACTS
Serving Size: 1 Scoop (33 g)
Servings Per Container: 30
Per 100g | Per Serving
Energy (kcal) 400 132
Protein (g) 75.8 25
Carbohydrate (g) 9.1 3
of which Sugars (g) 3.0 1
Fat (g) 6.1 2
Dietary Fibre (g) 0.5 0.2
Sodium (mg) 455 150
`;

const EU_CEREAL = `
Nutrition information
Typical values   per 100g   per 30g serving
Energy   1620kJ/387kcal   486kJ/116kcal
Fat   6.8g   2.0g
of which saturates   1.2g   0.4g
Carbohydrate   66g   20g
of which sugars   22g   6.6g
Fibre   6.5g   2.0g
Protein   10g   3.0g
Salt   0.45g   0.14g
`;

const US_FACTS = `
Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Amount per serving
Calories 230
% Daily Value*
Total Fat 8g 10%
Saturated Fat 1g 5%
Trans Fat 0g
Cholesterol 0mg 0%
Sodium 160mg 7%
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Includes 10g Added Sugars 20%
Protein 3g
`;

const AUSTRALIAN_KJ_ONLY = `
NUTRITION INFORMATION
Servings per package: 10
Serving size: 30 g
Avg Qty per Serving   Avg Qty per 100 g
Energy   486 kJ   1620 kJ
Protein   3.0 g   10.0 g
Fat, total   2.0 g   6.8 g
- saturated   0.4 g   1.2 g
Carbohydrate   20 g   66 g
- sugars   6.6 g   22 g
Sodium   54 mg   180 mg
`;

const DRINK = `
Nutrition Information per 100 ml
Energy 42 kcal
Protein 0 g
Carbohydrate 10.6 g
of which Sugars 10.6 g
Fat 0 g
Sodium 10 mg
`;

const NOISY = `
NUTRITION INFORMATION | Per 100 g | Per serve (25 g)
Energy (kcal) | 49O | 122.5
Protein (g) | l0,2 | 2,6
Carbohydrate (g) | 58,5 | 14,6
Fat (g) | 25.O | 6.3
`;

/** Real Tesseract output for a printed table (see the e2e check): "(g)" read as "(9)". */
const REAL_OCR = `
NUTRITIONAL INFORMATION
Per 100 g       Per serve (30 g)

Energy (kcal)                                       387              116

Protein (g)                                     10.2            3.1
Carbohydrate (9)                                 66.0             19.8

Total Sugars (g)                                22.0            6.6

Total Fat (g)                                 6.8            2.0

Sodium (mg)                                   180            54
`;

const TWO_LINE_ENERGY = `
Per 100 g   Per 30 g
Energy kJ   1,620   486
kcal   387   116
Protein g   10.2   3.1
Carbohydrate g   66.0   19.8
Fat g   6.8   2.0
`;

const KJ_KCAL_PAIRS = `
per 100g
Energy kJ/kcal 1620/387
Fat 6.8 g
Carbohydrate 66 g
Protein 10 g
`;

describe('normalizeLine', () => {
  it.each([
    ['Protein (g) 1O.2', 'Protein (g) 10.2'],
    ['Protein (g) l0.2', 'Protein (g) 10.2'],
    ['Fat 6,8 g', 'Fat 6.8 g'],
    ['Energy 1,620 kJ', 'Energy 1620 kJ'],
    ['Sodium | 2O mg', 'Sodium   20 mg'],
    ['Sugars 0,500 g', 'Sugars 0.500 g'],
    // Seen from real OCR of "(g)" and "(mg)".
    ['Carbohydrate (9) 66.0 19.8', 'Carbohydrate (g) 66.0 19.8'],
    ['Sodium (rng) 180 54', 'Sodium (mg) 180 54'],
  ])('%j → %j', (input, expected) => {
    expect(normalizeLine(input)).toBe(expected);
  });

  it('leaves words alone', () => {
    expect(normalizeLine('of which sugars, total')).toBe('of which sugars, total');
  });
});

describe('parseLabel: layouts', () => {
  it('reads an Indian two-column label with %RDA', () => {
    const label = parseLabel(INDIAN_BISCUIT);
    expect(label.basis).toEqual({ amount: 100, unit: 'g' });
    expect(label.basisFound).toBe(true);
    expect(label.serving).toEqual({ size: 30, unit: 'g' });
    expect(label.values).toEqual({
      kcal: 387,
      proteinG: 10.2,
      carbsG: 66,
      sugarsG: 22,
      fatG: 6.8,
      sodiumMg: 180,
    });
    expect(label.status).toMatchObject({ kcal: 'ok', proteinG: 'ok', fibreG: 'missing' });
  });

  it('reads a whey label with a serving description', () => {
    const label = parseLabel(INDIAN_WHEY);
    expect(label.serving).toEqual({ size: 33, unit: 'g', label: '1 Scoop' });
    expect(label.values).toEqual({
      kcal: 400,
      proteinG: 75.8,
      carbsG: 9.1,
      sugarsG: 3,
      fatG: 6.1,
      fibreG: 0.5,
      sodiumMg: 455,
    });
    expect(Object.values(label.status).every((status) => status === 'ok')).toBe(true);
  });

  it('reads an EU label with kJ/kcal and works out sodium from salt', () => {
    const label = parseLabel(EU_CEREAL);
    expect(label.basis).toEqual({ amount: 100, unit: 'g' });
    expect(label.serving).toEqual({ size: 30, unit: 'g' });
    expect(label.values).toEqual({
      kcal: 387,
      fatG: 6.8,
      carbsG: 66,
      sugarsG: 22,
      fibreG: 6.5,
      proteinG: 10,
      sodiumMg: 180,
    });
    expect(label.notes).toContain('Sodium has been worked out from salt (salt ÷ 2.5).');
  });

  it('reads a US label per serving', () => {
    const label = parseLabel(US_FACTS);
    expect(label.basis).toEqual({ amount: 1, unit: 'serving' });
    expect(label.basisFound).toBe(true);
    expect(label.serving).toEqual({ size: 55, unit: 'g', label: '2/3 cup' });
    expect(label.values).toEqual({
      kcal: 230,
      fatG: 8,
      sodiumMg: 160,
      carbsG: 37,
      fibreG: 4,
      sugarsG: 12,
      proteinG: 3,
    });
  });

  it('uses the per-100 g column when it comes second, and converts kJ', () => {
    const label = parseLabel(AUSTRALIAN_KJ_ONLY);
    expect(label.basis).toEqual({ amount: 100, unit: 'g' });
    expect(label.serving).toEqual({ size: 30, unit: 'g' });
    expect(label.values).toEqual({
      kcal: 387,
      proteinG: 10,
      fatG: 6.8,
      carbsG: 66,
      sugarsG: 22,
      sodiumMg: 180,
    });
    expect(label.notes).toContain('Energy was printed in kJ only and has been converted to kcal.');
  });

  it('reads a drink per 100 ml', () => {
    const label = parseLabel(DRINK);
    expect(label.basis).toEqual({ amount: 100, unit: 'ml' });
    expect(label.values).toEqual({
      kcal: 42,
      proteinG: 0,
      carbsG: 10.6,
      sugarsG: 10.6,
      fatG: 0,
      sodiumMg: 10,
    });
  });
});

describe('parseLabel: OCR noise and variations', () => {
  it('copes with O/l slips, decimal commas and table rules', () => {
    const label = parseLabel(NOISY);
    expect(label.serving).toEqual({ size: 25, unit: 'g' });
    expect(label.values).toEqual({ kcal: 490, proteinG: 10.2, carbsG: 58.5, fatG: 25 });
  });

  it('reads real OCR output with a unit misread as a digit', () => {
    const label = parseLabel(REAL_OCR);
    expect(label.values).toEqual({ kcal: 387, proteinG: 10.2, carbsG: 66, sugarsG: 22, fatG: 6.8, sodiumMg: 180 });
    expect(label.status).toMatchObject({ kcal: 'ok', carbsG: 'ok', sugarsG: 'ok', fibreG: 'missing' });
  });

  it('reads energy split over a kJ line and a kcal line', () => {
    const label = parseLabel(TWO_LINE_ENERGY);
    expect(label.values).toMatchObject({ kcal: 387, proteinG: 10.2, carbsG: 66, fatG: 6.8 });
    expect(label.serving).toEqual({ size: 30, unit: 'g' });
    expect(label.notes).not.toContain('Energy was printed in kJ only and has been converted to kcal.');
  });

  it('tells kJ from kcal in "1620/387" pairs', () => {
    expect(parseLabel(KJ_KCAL_PAIRS).values.kcal).toBe(387);
  });

  it('takes values from the next line when the name stands alone', () => {
    const label = parseLabel('per 100 g\nProtein\n12.5 g\nTotal Carbohydrate\n40 g 13%');
    expect(label.values).toEqual({ proteinG: 12.5, carbsG: 40 });
  });

  it('reads a "g" misread as a 9 at the end of a number', () => {
    // Real Tesseract output for "Salt 0.45g 0.14g" on a blurred photo.
    expect(parseLabel('per 100g per 30g serving\nSalt 0.459 0.14g').values.sodiumMg).toBe(180);
    expect(parseLabel('per 100g per 30g serving\nFat 6.89 2.0g').values.fatG).toBe(6.8);
    // Left alone: one decimal, whole numbers, or no gram values to compare with.
    expect(parseLabel('per 100g\nFat 6.9 2.0g').values.fatG).toBe(6.9);
    expect(parseLabel('per 100g\nProtein 19 3.0g').values.proteinG).toBe(19);
    expect(parseLabel('per 100g\nFat 0.459').values.fatG).toBe(0.46);
  });

  it('reads "less than" values', () => {
    expect(parseLabel('per 100 g\nSugars <0.5 g\nFat < 1 g').values).toEqual({
      sugarsG: 0.5,
      fatG: 1,
    });
  });

  it('converts milligrams and grams to the stored units', () => {
    const label = parseLabel('per 100 g\nSodium 0.4 g\nFibre 500 mg');
    expect(label.values).toEqual({ sodiumMg: 400, fibreG: 0.5 });
  });

  it('scales a per-serving value when the per-100 g one is missing', () => {
    const label = parseLabel('Per 30 g serving   Per 100 g\nProtein 3 g');
    // One number in a two-column table: it is assumed to be in the first column.
    expect(label.values.proteinG).toBe(10);
    expect(label.status.proteinG).toBe('check');
  });
});

describe('parseLabel: highlighting', () => {
  it('assumes per 100 g when the label says nothing, and says so', () => {
    const label = parseLabel('Energy 120 kcal\nProtein 5 g');
    expect(label.basis).toEqual({ amount: 100, unit: 'g' });
    expect(label.basisFound).toBe(false);
    expect(label.notes).toContain(
      "The label didn't say what the values are per, so per 100 g was assumed.",
    );
  });

  it('marks everything missing for unreadable text', () => {
    const label = parseLabel('~~ blurry ~~\n@@@');
    expect(label.values).toEqual({});
    expect(Object.values(label.status).every((status) => status === 'missing')).toBe(true);
  });

  it('flags energy that does not fit the macros', () => {
    const label = parseLabel('per 100 g\nEnergy 87 kcal\nProtein 10.2 g\nCarbohydrate 66 g\nFat 6.8 g');
    expect(label.status.kcal).toBe('check');
    expect(label.notes.some((note) => note.includes("doesn't match"))).toBe(true);
  });

  it('flags impossible amounts, such as a lost decimal point', () => {
    const label = parseLabel('per 100 g\nEnergy 387 kcal\nProtein 102 g\nSugars 30 g\nCarbohydrate 20 g');
    expect(label.status.proteinG).toBe('check');
    expect(label.status.sugarsG).toBe('check');
  });

  it('flags a value when a two-column row has only one number', () => {
    const label = parseLabel('Per 100 g   Per serve\nEnergy 387 116 kcal\nProtein 10.2');
    expect(label.status.kcal).toBe('ok');
    expect(label.status.proteinG).toBe('check');
  });
});
