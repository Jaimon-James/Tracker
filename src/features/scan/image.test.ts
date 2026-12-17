import { describe, expect, it } from 'vitest';
import { greyAndStretch, ocrSize } from './image';

describe('ocrSize', () => {
  it('shrinks large photos to a 2000 px long side', () => {
    expect(ocrSize(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(ocrSize(3000, 4000)).toEqual({ width: 1500, height: 2000 });
  });

  it('enlarges small crops, at most 2.5 times', () => {
    expect(ocrSize(1000, 500)).toEqual({ width: 2000, height: 1000 });
    expect(ocrSize(400, 300)).toEqual({ width: 1000, height: 750 });
  });
});

/** RGBA pixels from grey levels. */
const pixels = (...levels: number[]) =>
  new Uint8ClampedArray(levels.flatMap((level) => [level, level, level, 128]));
const greys = (data: Uint8ClampedArray) => Array.from(data.filter((_v, i) => i % 4 === 0));

describe('greyAndStretch', () => {
  it('stretches a dim photo to full contrast', () => {
    const data = pixels(60, 60, 100, 140, 140);
    greyAndStretch(data);
    expect(greys(data)).toEqual([0, 0, 128, 255, 255]);
    expect(data[3]).toBe(255);
  });

  it('turns colour into grey', () => {
    const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    greyAndStretch(data);
    expect(Array.from(data)).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
  });

  it('leaves a flat image unstretched', () => {
    const data = pixels(120, 125, 130);
    greyAndStretch(data);
    expect(greys(data)).toEqual([120, 125, 130]);
  });
});
