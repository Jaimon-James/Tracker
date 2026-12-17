import { describe, expect, it } from 'vitest';
import { formatWeight, formatWeightChange, fromKg, KG_PER_LB, toKg, weightToInput } from './units';

describe('toKg / fromKg', () => {
  it('keeps kilograms as typed (2 decimals)', () => {
    expect(toKg(80.456, 'kg')).toBe(80.46);
    expect(fromKg(80.5, 'kg')).toBe(80.5);
  });

  it('converts pounds with the exact factor', () => {
    expect(toKg(100, 'lb')).toBe(45.359);
    expect(fromKg(KG_PER_LB, 'lb')).toBeCloseTo(1, 10);
  });

  it.each([100, 150.5, 180, 222.2, 330])('round-trips %d lb without drift', (lb) => {
    expect(weightToInput(toKg(lb, 'lb'), 'lb')).toBe(String(lb));
  });
});

describe('weightToInput', () => {
  it('drops a trailing .0 and keeps one decimal', () => {
    expect(weightToInput(80, 'kg')).toBe('80');
    expect(weightToInput(80.25, 'kg')).toBe('80.3');
    expect(weightToInput(undefined, 'kg')).toBe('');
  });
});

describe('formatWeight', () => {
  it('formats in the chosen unit', () => {
    expect(formatWeight(80.5, 'kg', 'en-US')).toBe('80.5 kg');
    expect(formatWeight(80, 'kg', 'en-US')).toBe('80 kg');
    expect(formatWeight(80.5, 'lb', 'en-US')).toBe('177.5 lb');
  });
});

describe('formatWeightChange', () => {
  it('shows the sign with a true minus', () => {
    expect(formatWeightChange(0.4, 'kg', 'en-US')).toBe('+0.4 kg');
    expect(formatWeightChange(-0.6, 'kg', 'en-US')).toBe('−0.6 kg');
  });

  it('treats changes that round to zero as no change', () => {
    expect(formatWeightChange(0.02, 'kg', 'en-US')).toBe('0 kg');
  });

  it('converts to pounds', () => {
    expect(formatWeightChange(-1, 'lb', 'en-US')).toBe('−2.2 lb');
  });
});
