import { describe, expect, it } from 'vitest';
import { GUARD_TASKS, INDEX_TASKS, SQL_TASKS } from '../src/content/sql.ts';
import { explain, isOrdered, openShop, planWords, runGuards, runTask, sameResult, toLines, toSql, type SqlLine } from '../src/engines/sql.ts';

const db = await openShop();
const cost = 3;

describe('queries', () => {
  for (const t of SQL_TASKS) {
    it(`${t.id} is wrong at first and can be repaired by turning words`, () => {
      const goal = runTask(db, t, t.want);
      expect(goal.error).toBeUndefined();
      expect(goal.rows.length).toBeGreaterThan(0);
      const ok = (l: SqlLine[]) => sameResult(runTask(db, t, toSql(l)), goal, isOrdered(t.look ?? t.want));
      const start = toLines(t.sql);
      expect(ok(start), 'it is not broken').toBe(false);
      // Tries up to three changes, the way a patient person would.
      let level = [start];
      const seen = new Set([toSql(start)]);
      for (let n = 1; n <= cost; n++) {
        const next: SqlLine[][] = [];
        for (const l of level) {
          const push = (x: SqlLine[]) => {
            const k = toSql(x);
            if (!seen.has(k)) seen.add(k), next.push(x);
          };
          l.forEach((line, i) => {
            if (!line.on || /JOIN/.test(line.words.map((w) => w.s).join(''))) push(l.map((x, k) => (k === i ? { ...x, on: !x.on } : x)));
            line.words.forEach((w, j) => {
              for (const o of w.options ?? []) if (o !== w.s) push(l.map((x, k) => (k === i ? { ...x, words: x.words.map((y, m) => (m === j ? { ...y, s: o } : y)) } : x)));
            });
          });
        }
        const hit = next.find(ok);
        if (hit) return;
        expect(next.length, 'too many ways').toBeLessThan(60_000);
        level = next;
      }
      throw new Error('no way to repair it');
    }, 120_000);
  }
});
describe('indexes', () => {
  for (const t of INDEX_TASKS) {
    it(`${t.id} can be made fast`, async () => {
      const bare = await explain(t.sql, t.table, []);
      expect(t.goal(bare.steps)).toBe(false);
      const tries = t.cols.flatMap((a) => [[a], ...(t.max > 1 ? t.cols.filter((b) => b !== a).map((b) => [a, b]) : [])]);
      const good: string[] = [];
      for (const c of tries) {
        const p = await explain(t.sql, t.table, c);
        p.steps.forEach((s) => expect(planWords(s)).not.toBe(''));
        if (t.goal(p.steps)) good.push(c.join());
      }
      expect(good.length, good.join(' | ')).toBeGreaterThan(0);
      expect(good.length).toBeLessThan(4);
    });
  }
});
describe('table rules', () => {
  for (const t of GUARD_TASKS) {
    it(`${t.id} has exactly one right set of rules`, async () => {
      const slots = [...t.table.matchAll(/\{\{(.+?)\}\}/g)].length;
      let good = 0;
      for (let m = 0; m < 2 ** slots; m++) {
        let i = 0;
        const r = await runGuards(t, t.table.replace(/\{\{(.+?)\}\}/g, (_, x: string) => (m & (1 << i++) ? x : '')));
        if (r.every((x, k) => x.ok === t.tries[k]!.ok)) good++;
      }
      expect(good).toBe(1);
    });
  }
});
