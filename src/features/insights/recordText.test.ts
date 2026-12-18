import { describe, expect, it } from 'vitest';
import { recordValueText } from './recordText';

describe('recordValueText', () => {
  it('shows weights in the chosen unit', () => {
    expect(recordValueText({ kind: 'heaviest', value: 100, set: { weightKg: 100, reps: 5 } }, 'kg', 'en-GB')).toBe('100 kg × 5');
    expect(recordValueText({ kind: 'e1rm', value: 116.667 }, 'kg', 'en-GB')).toBe('116.7 kg');
    expect(recordValueText({ kind: 'e1rm', value: 100 }, 'lb', 'en-GB')).toBe('220.5 lb');
    expect(recordValueText({ kind: 'volume', value: 4320 }, 'kg', 'en-GB')).toBe('4,320 kg');
  });

  it('shows reps, time and distance', () => {
    expect(recordValueText({ kind: 'reps', value: 15 }, 'kg')).toBe('15 reps');
    expect(recordValueText({ kind: 'session_reps', value: 1 }, 'kg')).toBe('1 rep');
    expect(recordValueText({ kind: 'duration', value: 150 }, 'kg')).toBe('2:30');
    expect(recordValueText({ kind: 'distance', value: 5.25 }, 'kg', 'en-GB')).toBe('5.3 km');
  });
});
