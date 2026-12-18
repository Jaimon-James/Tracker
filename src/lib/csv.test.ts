import { describe, expect, it } from 'vitest';
import { csvField, formatTimestamp, guardFormula, toCsv } from './csv';

describe('csvField', () => {
  it('leaves plain text alone', () => {
    expect(csvField('Rolled oats')).toBe('Rolled oats');
    expect(csvField('')).toBe('');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvField('Oats, rolled')).toBe('"Oats, rolled"');
    expect(csvField('The "best" oats')).toBe('"The ""best"" oats"');
    expect(csvField('line 1\nline 2')).toBe('"line 1\nline 2"');
    expect(csvField('a\r\nb')).toBe('"a\r\nb"');
  });
});

describe('guardFormula', () => {
  it('keeps text that looks like a formula as text', () => {
    expect(guardFormula('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(guardFormula('+44 123')).toBe("'+44 123");
    expect(guardFormula('-5')).toBe("'-5");
    expect(guardFormula('@cmd')).toBe("'@cmd");
    expect(guardFormula('\tx')).toBe("'\tx");
  });

  it('leaves other text alone', () => {
    expect(guardFormula('Greek yogurt')).toBe('Greek yogurt');
    expect(guardFormula('5 = five')).toBe('5 = five');
  });
});

describe('toCsv', () => {
  it('writes a header and rows with CRLF line ends', () => {
    expect(toCsv(['id', 'name'], [['1', 'Oats, rolled'], ['2', 'Milk']])).toBe('id,name\r\n1,"Oats, rolled"\r\n2,Milk\r\n');
  });

  it('writes just the header for an empty table', () => {
    expect(toCsv(['id', 'date'], [])).toBe('id,date\r\n');
  });
});

describe('formatTimestamp', () => {
  it('uses local date and time', () => {
    expect(formatTimestamp(new Date(2026, 11, 18, 9, 5, 7).getTime())).toBe('2026-12-18 09:05:07');
  });
});
