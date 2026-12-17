import { describe, expect, it } from 'vitest';
import { dragCrop, MIN_CROP } from './crop';

const START = { x: 0.2, y: 0.2, width: 0.5, height: 0.5 };

const rounded = (rect: { x: number; y: number; width: number; height: number }) =>
  Object.fromEntries(Object.entries(rect).map(([key, value]) => [key, Math.round(value * 1000) / 1000]));

describe('dragCrop', () => {
  it('moves the box and keeps it inside the photo', () => {
    expect(rounded(dragCrop(START, 'move', 0.1, -0.1))).toEqual({ x: 0.3, y: 0.1, width: 0.5, height: 0.5 });
    expect(rounded(dragCrop(START, 'move', 0.9, 0.9))).toEqual({ x: 0.5, y: 0.5, width: 0.5, height: 0.5 });
  });

  it('resizes from a corner, keeping the opposite corner still', () => {
    expect(rounded(dragCrop(START, 'nw', -0.1, -0.2))).toEqual({ x: 0.1, y: 0, width: 0.6, height: 0.7 });
    expect(rounded(dragCrop(START, 'se', 0.1, 0.1))).toEqual({ x: 0.2, y: 0.2, width: 0.6, height: 0.6 });
  });

  it('stops at the photo edges', () => {
    expect(rounded(dragCrop(START, 'ne', 0.9, -0.9))).toEqual({ x: 0.2, y: 0, width: 0.8, height: 0.7 });
  });

  it('never gets smaller than the minimum', () => {
    const shrunk = dragCrop(START, 'sw', 0.9, -0.9);
    expect(shrunk.width).toBeCloseTo(MIN_CROP);
    expect(shrunk.height).toBeCloseTo(MIN_CROP);
  });
});
