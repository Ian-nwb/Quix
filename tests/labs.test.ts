import { describe, expect, it } from 'vitest';
import { LABS } from '../src/labs/index.ts';
import { seeded } from '../src/lang/edit.ts';

describe('labs', () => {
  for (const l of LABS) {
    it(`${l.id} can be finished from every start, and explains every wrong move`, () => {
      for (let seed = 1; seed <= 40; seed++) {
        const rnd = seeded(seed);
        let s = l.start(rnd);
        let moves = 0;
        while (!l.done(s)) {
          expect(++moves, `${l.id} does not end`).toBeLessThan(200);
          const scene = l.scene(s);
          const ids = [...(scene.nodes ?? []).map((n) => n.id), ...(scene.rows ?? []).flatMap((r) => r.cells.flatMap((c) => c.id ?? [])), ...(scene.buttons ?? []).map((b) => b.id)];
          const right = l.right(s);
          expect(right.length, `${l.id}: no right move`).toBeGreaterThan(0);
          for (const r of right) expect(ids, `${l.id}: ${r} cannot be tapped (seed ${seed})`).toContain(r);
          expect(l.ask(s).length, `${l.id}: no question`).toBeGreaterThan(8);
          for (const n of scene.nodes ?? []) expect(n.x >= 0 && n.x <= 100 && n.y >= 0 && n.y <= (scene.h ?? 60), `${l.id}: ${n.id} is outside at ${n.x},${n.y}`).toBe(true);
          for (const w of ids.filter((x) => !right.includes(x) && !l.free?.(s, x))) expect(l.why(s, w).length, `${l.id}: ${w} without a reason`).toBeGreaterThan(8);
          s = l.next(s, right[Math.floor(rnd() * right.length)]!);
        }
        l.scene(s);
        expect(l.end(s).length).toBeGreaterThan(60);
      }
    });
  }
});
