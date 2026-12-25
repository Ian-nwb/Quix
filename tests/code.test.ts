import { describe, expect, it } from 'vitest';
import { FUNS } from '../src/content/code/index.ts';
import { parse } from '../src/lang/parse.ts';
import { check } from '../src/lang/check.ts';
import { run } from '../src/lang/run.ts';
import { LANGS, print, text } from '../src/lang/print.ts';

describe('every function', () => {
  it('has its own id', () => expect(new Set(FUNS.map((f) => f.id)).size).toBe(FUNS.length));
  for (const f of FUNS) {
    it(`${f.id} works, and each of its bugs breaks it`, () => {
      const good = parse(f.src);
      check(good);
      const main = good.fns.at(-1)!.name;
      const want = f.tests.map((t) => {
        const r = run(good, main, t);
        expect(r.error, `${f.id} ${JSON.stringify(t)}`).toBeUndefined();
        return r.shown;
      });
      for (const b of f.bugs) {
        expect(f.src.includes(b.from), `${f.id}: ${b.from}`).toBe(true);
        const bad = parse(f.src.replace(b.from, () => b.to));
        check(bad);
        const got = f.tests.map((t) => run(bad, main, t).shown);
        expect(got.join() !== want.join(), `${f.id}: the bug "${b.from}" to "${b.to}" is not noticed by any test`).toBe(true);
      }
      for (const l of LANGS) expect(text(print(good, l.id)).length).toBeGreaterThan(20);
    });
  }
});
