import { describe, expect, it } from 'vitest';
import { describeTarget } from './weightText';

describe('describeTarget', () => {
  it('counts down to a lower target', () => {
    expect(describeTarget(80, 75, 'kg', 'en-US')).toBe('5 kg to lose to reach 75 kg');
  });

  it('counts up to a higher target', () => {
    expect(describeTarget(70.4, 75, 'kg', 'en-US')).toBe('4.6 kg to gain to reach 75 kg');
  });

  it('works in pounds', () => {
    expect(describeTarget(80, 75, 'lb', 'en-US')).toBe('11 lb to lose to reach 165.3 lb');
  });

  it('says when the target is reached', () => {
    expect(describeTarget(75.02, 75, 'kg', 'en-US')).toBe("You're at your target of 75 kg.");
  });
});
