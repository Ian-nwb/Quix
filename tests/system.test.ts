import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/content/levels.ts';
import { BARE, cheapest, priceOf, simulate } from '../src/engines/system.ts';

describe('systems', () => {
  for (const l of LEVELS) {
    it(`${l.id} fails at first and can be built within the budget`, () => {
      const start = simulate(l, { ...BARE, ...l.start });
      expect(start.passed).toBe(false);
      expect(start.sore).not.toBe('');
      const best = cheapest(l);
      expect(best, 'impossible').not.toBeNull();
      expect(priceOf(best!)).toBeLessThanOrEqual(l.budget);
    });
  }
});
