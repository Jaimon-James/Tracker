import { describe, expect, it } from 'vitest';
import { checkNumber, parseDecimal } from './validation';

describe('parseDecimal', () => {
  it.each([
    ['72', 72],
    ['72.5', 72.5],
    ['72,5', 72.5],
    ['  80 ', 80],
    ['.5', 0.5],
    ['72.', 72],
    ['0', 0],
  ])('reads %j as %d', (input, value) => {
    expect(parseDecimal(input)).toEqual({ kind: 'number', value });
  });

  it.each(['', '   '])('treats %j as empty', (input) => {
    expect(parseDecimal(input)).toEqual({ kind: 'empty' });
  });

  it.each(['abc', '1e3', '1.2.3', '7 2', '+5', '72kg', '-', '--5', '-abc'])('rejects %j', (input) => {
    expect(parseDecimal(input)).toEqual({ kind: 'invalid' });
  });

  it.each(['-5', '-72,5', ' - 3 '])('recognises %j as negative', (input) => {
    expect(parseDecimal(input)).toEqual({ kind: 'negative' });
  });
});

describe('checkNumber', () => {
  const age = { name: 'age', min: 13, max: 100, unit: 'years', integer: true, required: true };
  const bodyFat = { name: 'body fat', min: 3, max: 70, unit: '%' };

  it('accepts a value in range', () => {
    expect(checkNumber('30', age)).toEqual({ value: 30 });
  });

  it('asks for a required value', () => {
    expect(checkNumber('', age)).toEqual({ error: 'Enter your age.' });
  });

  it('uses a custom message for a missing value', () => {
    expect(checkNumber('', { ...age, requiredMessage: 'Enter the age.' })).toEqual({ error: 'Enter the age.' });
  });

  it('allows an optional value to be empty', () => {
    expect(checkNumber('', bodyFat)).toEqual({ value: undefined });
  });

  it('explains the allowed range', () => {
    expect(checkNumber('120', age)).toEqual({ error: 'Age must be between 13 and 100 years.' });
    expect(checkNumber('90', bodyFat)).toEqual({ error: 'Body fat must be between 3 and 70%.' });
  });

  it('asks for whole numbers where needed', () => {
    expect(checkNumber('30.5', age)).toEqual({ error: 'Enter a whole number, like 30.' });
  });

  it('rejects negative and non-numeric input', () => {
    expect(checkNumber('-12', bodyFat)).toEqual({ error: "Body fat can't be negative." });
    expect(checkNumber('abc', bodyFat)).toEqual({ error: 'Enter a number, like 72.5.' });
  });
});
