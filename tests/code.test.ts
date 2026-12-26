import { describe, expect, it } from 'vitest';
import { FUNS } from '../src/content/code/index.ts';
import { parse } from '../src/lang/parse.ts';
import { check } from '../src/lang/check.ts';
import { run } from '../src/lang/run.ts';
import { LANGS, print, text } from '../src/lang/print.ts';

/** Words that a program cannot use as a name in at least one of the seven languages. */
const TAKEN = new Set(
  (
    'abstract as assert async await base become bool boolean box break byte case catch char checked class clone const continue crate decimal declare decltype def default defer del delegate delete die do double dyn echo elif else elseif enum eval event except exit explicit export extends extern fallthrough false final finally fixed float fn for foreach from func function global go goto if impl implements implicit import in include instanceof int interface internal is isset lambda let lock long loop macro map match mod module move mut namespace native new nil none nonlocal null object operator or out override package params pass print priv private protected pub public raise range readonly record ref require return sbyte sealed select self short sizeof stackalloc static strictfp string struct super switch synchronized this throw throws trait transient true try type typeof uint ulong unchecked union unless unsafe unset unsized use ushort using var virtual void volatile when where while with xor yield'
  ).split(' '),
);

describe('every function', () => {
  it('uses only names that all seven languages allow', () => {
    for (const f of FUNS)
      for (const x of parse(f.src).fns) {
        const names = [x.name, ...x.params.map((q) => q.n), ...[...f.src.matchAll(/^\s+([a-z]\w*) = /gm)].map((m) => m[1]!), ...[...f.src.matchAll(/for (\w+) in/g)].map((m) => m[1]!)];
        expect(names.filter((n) => TAKEN.has(n)), f.id).toEqual([]);
      }
  });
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
