import { describe, expect, it } from 'vitest';
import { FUNS } from '../src/content/code/index.ts';
import { answers, breakIt, knob, plantBug, putIn, scatter, toCode, tryOut, turn } from '../src/lang/edit.ts';

const passes = (r: ReturnType<typeof tryOut>) => Array.isArray(r) && r.every((x) => x.ok);

describe('repairs', () => {
  for (const f of FUNS) {
    it(`${f.id}: made-up bugs can be turned back`, () => {
      const tests = answers(f.src, f.tests);
      let made = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const b = breakIt(f.src, f.tests, seed);
        if (!b) continue;
        made++;
        expect(passes(tryOut(b.code, tests))).toBe(false);
        if (b.knob) {
          expect(knob(b.code, b.knob.id), 'the broken word is a knob').not.toBeNull();
          expect(passes(tryOut(turn(b.code, b.knob.id, b.knob.was), tests))).toBe(true);
        } else {
          const at = -b.line - 1;
          expect(passes(tryOut(putIn(b.code, 0, b.fn, at, b.code.loose[0]!.ind), tests))).toBe(true);
        }
      }
      expect(made).toBeGreaterThan(8);
    });
    it(`${f.id}: written bugs point at the right line`, () => {
      for (const x of f.bugs) {
        const b = plantBug(f.src, x.from, x.to);
        const lines = b.code.fns[b.fn]!.lines;
        expect(b.line < 0 ? b.code.loose.length > 0 : b.line < lines.length).toBe(true);
      }
    });
    it(`${f.id}: can be put together from its lines`, () => {
      const c = scatter(f.src, 7);
      const want = toCode(f.src).fns.at(-1)!.lines;
      expect(c.loose.length).toBe(want.length);
      expect(c.fns.at(-1)!.lines.length).toBe(0);
    });
  }
});
