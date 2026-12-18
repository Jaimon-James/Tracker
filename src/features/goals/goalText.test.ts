import { describe, expect, it } from 'vitest';
import { kcalChangeText, kcalText, proteinPerKgText, weeklyChangeText } from './goalText';

describe('goal text', () => {
  it('formats calories and changes', () => {
    expect(kcalText(2240.4, 'en-US')).toBe('2,240 kcal');
    expect(kcalChangeText(-500, 'en-US')).toBe('\u2212500 kcal');
    expect(kcalChangeText(250, 'en-US')).toBe('+250 kcal');
    expect(kcalChangeText(0.3, 'en-US')).toBe('±0 kcal');
  });

  it('describes the weekly change in the chosen unit', () => {
    expect(weeklyChangeText(-0.4545, 'kg', 'en-US')).toBe('Lose about 0.45 kg a week');
    expect(weeklyChangeText(0.2273, 'lb', 'en-US')).toBe('Gain about 0.5 lb a week');
    expect(weeklyChangeText(0.001, 'kg', 'en-US')).toBe('Keep your weight steady');
  });

  it('formats protein per kg with one decimal', () => {
    expect(proteinPerKgText(2, 'en-US')).toBe('2.0 g per kg');
    expect(proteinPerKgText(1.8, 'en-US')).toBe('1.8 g per kg');
  });
});
