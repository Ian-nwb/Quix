import { describe, expect, it } from 'vitest';
import { DIALS } from '../src/content/dials.ts';
import { ORDERS } from '../src/content/orders.ts';
import { SORTS } from '../src/content/sorts.ts';
import { broken, solveOrder } from '../src/engines/order.ts';
import { GATES, CODES, gateKinds, gateRun } from '../src/engines/gate.ts';
import { seeded } from '../src/lang/edit.ts';

describe('orders', () => {
  for (const [k, t] of Object.entries(ORDERS))
    it(k, () => {
      const ids = t.steps.map((s) => s.id);
      t.rules.forEach((r) => expect(ids).toEqual(expect.arrayContaining([r.a, r.b])));
      expect(broken(t, solveOrder(t))).toEqual([]);
      expect(broken(t, [...ids].reverse()).length).toBeGreaterThan(2);
    });
});
describe('sorts', () => {
  for (const [k, t] of Object.entries(SORTS))
    it(k, () => {
      const bins = t.bins.map((b) => b.id);
      const used = new Set(t.items.flatMap((i) => i.bin));
      for (const b of used) expect(bins).toContain(b);
      expect(used.size).toBe(bins.length);
    });
});
describe('dials', () => {
  for (const [k, t] of Object.entries(DIALS))
    it(`${k} is not solved at first, and can be`, () => {
      const start = Object.fromEntries(t.dials.map((d) => [d.id, d.start]));
      expect(t.goal(start)).toBe(false);
      expect(t.tip(start).length).toBeGreaterThan(10);
      let found = false;
      const go = (i: number, v: Record<string, number>) => {
        if (found) return;
        if (i === t.dials.length) return void (found = t.goal(v));
        const d = t.dials[i]!;
        for (let x = d.min; x <= d.max; x += d.step) go(i + 1, { ...v, [d.id]: x });
      };
      go(0, {});
      expect(found).toBe(true);
    });
});
describe('the gate', () => {
  it('has a stamp for every answer and enough requests on every level', () => {
    for (const g of GATES)
      for (let s = 1; s < 60; s++) {
        const reqs = gateRun(g, seeded(s));
        expect(reqs.length, g.id).toBeGreaterThan(4);
        reqs.forEach((r) => expect(CODES[r.want]).toBeDefined());
      }
    for (const g of GATES) for (const k of g.kinds) expect(g.codes, `${g.id} ${k}`).toContain(gateKinds[k]!(seeded(3)).want);
  });
});
