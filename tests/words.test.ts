import { describe, expect, it } from 'vitest';
import { MONGO_TASKS } from '../src/content/mongo.ts';
import { REDIS_TASKS } from '../src/content/redis.ts';
import SOLUTIONS from '../src/content/solutions.json' with { type: 'json' };
import { apply, type Turn } from '../src/engines/help.ts';
import { judgeMongo, OTHER_SHOP, runMongo } from '../src/engines/mongo.ts';
import { judgeRedis, runRedis } from '../src/engines/redis.ts';
import { toText, toWords, type WordTask } from '../src/engines/words.ts';

function check(t: WordTask, off: '//' | '#', ways: unknown, judge: (t: WordTask, s: string) => string) {
  const start = toWords(t.src, off);
  const way = (ways as Record<string, Turn[]>)[t.id]!;
  expect(judge(t, toText(start)), 'it is not broken').toBe('no');
  expect(judge(t, toText(apply(start, way)))).toBe('yes');
  for (const [i, j, to] of way) if (j >= 0) expect(start[i]!.words[j]!.options, `${t.id}: ${to}`).toContain(to);
  expect(way.length).toBeLessThan(7);
}
describe('MongoDB', () => {
  it('notices an answer that only fits by chance', () => {
    const t = MONGO_TASKS.find((x) => x.id === 'mfind')!;
    expect(judgeMongo(t, 'db.orders.find({ total: { $gt: 300 } }, { total: 1, status: 1 })')).toBe('luck');
  });
  for (const t of MONGO_TASKS)
    it(`${t.id} is broken and can be repaired`, () => {
      const w = runMongo(t.want, t.look);
      expect(w.error).toBeUndefined();
      expect(w.rows.length).toBeGreaterThan(0);
      const o = runMongo(t.want, t.look, OTHER_SHOP());
      expect(o.error).toBeUndefined();
      expect(o.rows.length, 'the other shop shows something, too').toBeGreaterThan(0);
      check(t, '//', SOLUTIONS.mongo, judgeMongo);
    });
  it('says what is wrong', () => {
    expect(runMongo('db.orders.updateOne({ _id: 1 }, { status: "x" })').error).toContain('atomic operators');
    expect(runMongo('db.orders.fnd({})').error).toContain('not a function');
    expect(runMongo('db.orders.find({ total: { $gte 3 } })').error).toContain('expected');
  });
});
describe('Redis', () => {
  for (const t of REDIS_TASKS)
    it(`${t.id} is broken and can be repaired`, () => {
      expect(runRedis(t.want).every((l) => !l.reply?.includes('error'))).toBe(true);
      check(t, '#', SOLUTIONS.redis, judgeRedis);
    });
});
