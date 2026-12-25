import { describe, expect, it } from 'vitest';
import { RACES } from '../src/content/races.ts';
import { startRace, step, tryAll } from '../src/engines/race.ts';

describe('races', () => {
  for (const t of RACES) {
    it(`${t.id}: breaks without protection, and at least one protection holds`, () => {
      const table = t.guards.map((g) => [g.id, tryAll(t, g.id)] as const);
      console.log(t.id, table.map(([g, v]) => `${g}: ${v.bad}/${v.orders}`).join('  '));
      expect(table[0]![1].bad).toBeGreaterThan(0);
      expect(table[0]![1].bad, 'it should not always break').toBeLessThan(table[0]![1].orders);
      expect(table.some(([, v]) => v.bad === 0)).toBe(true);
      // The example really is an order that one can tap.
      const actors = t.actors('none');
      let s = startRace(t, 'none');
      for (const i of table[0]![1].example!) s = step(actors, s, i)!;
      expect(s).toBeTruthy();
      expect(t.show(s.w).length).toBeGreaterThan(1);
    });
  }
});
