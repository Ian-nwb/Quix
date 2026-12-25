import { describe, expect, it } from 'vitest';
import { GUARD_TASKS, INDEX_TASKS, SQL_TASKS } from '../src/content/sql.ts';
import SOLUTIONS from '../src/content/solutions.json' with { type: 'json' };
import { apply, type Turn } from '../src/engines/help.ts';
import { explain, judge, openShop, planWords, runGuards, runTask, toLines, toSql } from '../src/engines/sql.ts';

const [here, there] = [await openShop(), await openShop(true)];

describe('queries', () => {
  for (const t of SQL_TASKS) {
    it(`${t.id} is wrong at first, and the stored way repairs it`, () => {
      for (const db of [here, there]) {
        const goal = runTask(db, t, t.want);
        expect(goal.error).toBeUndefined();
        expect(goal.rows.length).toBeGreaterThan(0);
      }
      const start = toLines(t.sql);
      const way = (SOLUTIONS.sql as unknown as Record<string, Turn[]>)[t.id]!;
      expect(judge(t, toSql(start), here, there), 'it is not broken').toBe('no');
      expect(judge(t, toSql(apply(start, way)), here, there)).toBe('yes');
      for (const [i, j, to] of way) if (j >= 0) expect(start[i]!.words[j]!.options, `${t.id}: ${to}`).toContain(to);
      expect(way.length).toBeLessThan(4);
    });
  }
  it('notices an answer that only fits by chance', () => {
    const t = SQL_TASKS.find((x) => x.id === 'top3')!;
    expect(judge(t, 'SELECT name, price FROM products ORDER BY id LIMIT 3', here, there)).toBe('luck');
  });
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
      expect(good).toContain((SOLUTIONS.index as Record<string, string[]>)[t.id]!.join());
      expect(good.length).toBeLessThan(4);
    });
  }
});
describe('table rules', () => {
  for (const t of GUARD_TASKS) {
    it(`${t.id} has exactly one right set of rules`, async () => {
      const slots = [...t.table.matchAll(/\{\{(.+?)\}\}/g)].length;
      let good = 0;
      const way = (SOLUTIONS.guard as Record<string, number[]>)[t.id]!.reduce((a, k) => a + 2 ** k, 0);
      for (let m = 0; m < 2 ** slots; m++) {
        let i = 0;
        const r = await runGuards(t, t.table.replace(/\{\{(.+?)\}\}/g, (_, x: string) => (m & (1 << i++) ? x : '')));
        if (r.every((x, k) => x.ok === t.tries[k]!.ok)) (good++, expect(m).toBe(way));
      }
      expect(good).toBe(1);
    });
  }
});
