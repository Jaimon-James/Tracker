import { describe, expect, it } from 'vitest';
import { columnPath, labelStep, niceStep, rangeAxis, stepIndex, zeroAxis } from './scale';

describe('niceStep', () => {
  it.each([
    [2340, 4, 1000],
    [2000, 4, 500],
    [180, 4, 50],
    [10, 4, 2.5],
    [3.4, 4, 1],
    [0.9, 3, 0.5],
  ])('span %d in about %d parts → %d', (span, count, expected) => {
    expect(niceStep(span, count)).toBe(expected);
  });
});

describe('zeroAxis', () => {
  it('starts at zero and ends on a round number', () => {
    expect(zeroAxis(2340)).toEqual({ min: 0, max: 3000, ticks: [0, 1000, 2000, 3000] });
    expect(zeroAxis(2000)).toEqual({ min: 0, max: 2000, ticks: [0, 500, 1000, 1500, 2000] });
    expect(zeroAxis(7)).toEqual({ min: 0, max: 8, ticks: [0, 2, 4, 6, 8] });
  });

  it('has a usable axis without data', () => {
    expect(zeroAxis(0).max).toBeGreaterThan(0);
  });
});

describe('rangeAxis', () => {
  it('wraps the data in round numbers', () => {
    expect(rangeAxis(78.2, 81.6)).toEqual({ min: 78, max: 82, ticks: [78, 79, 80, 81, 82] });
    expect(rangeAxis(101.5, 117.25)).toEqual({ min: 100, max: 120, ticks: [100, 105, 110, 115, 120] });
  });

  it('gives a flat line some room', () => {
    const axis = rangeAxis(80, 80);
    expect(axis.min).toBeLessThan(80);
    expect(axis.max).toBeGreaterThan(80);
  });

  it('avoids floating-point noise in ticks', () => {
    expect(rangeAxis(0.1, 0.7).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
  });
});

describe('columnPath', () => {
  it('rounds the top corners only', () => {
    expect(columnPath(10, 20, 12, 50)).toBe('M10,70V24Q10,20 14,20H18Q22,20 22,24V70Z');
  });

  it('shrinks the rounding for thin or short columns', () => {
    expect(columnPath(0, 0, 4, 2)).toBe('M0,2V2Q0,0 2,0H2Q4,0 4,2V2Z');
  });

  it('draws nothing for an empty column', () => {
    expect(columnPath(0, 0, 10, 0)).toBe('');
  });
});

describe('labelStep', () => {
  it('skips labels that would overlap', () => {
    expect(labelStep(7, 300, 32)).toBe(1);
    expect(labelStep(31, 300, 32)).toBe(4);
    expect(labelStep(0, 300, 32)).toBe(1);
  });
});

describe('stepIndex', () => {
  it('moves with the arrow keys and stops at the ends', () => {
    expect(stepIndex('ArrowLeft', 3, 7)).toBe(2);
    expect(stepIndex('ArrowRight', 3, 7)).toBe(4);
    expect(stepIndex('ArrowLeft', 0, 7)).toBe(0);
    expect(stepIndex('ArrowRight', 6, 7)).toBe(6);
    expect(stepIndex('Home', 3, 7)).toBe(0);
    expect(stepIndex('End', 3, 7)).toBe(6);
  });

  it('starts from the end and ignores other keys', () => {
    expect(stepIndex('ArrowLeft', null, 7)).toBe(5);
    expect(stepIndex('Enter', 3, 7)).toBeNull();
    expect(stepIndex('ArrowLeft', null, 0)).toBeNull();
  });
});
