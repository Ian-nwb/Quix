import { describe, expect, it } from 'vitest';
import { MONGO_TASKS } from '../src/content/mongo.ts';
import { REDIS_TASKS } from '../src/content/redis.ts';
import { mongoOk, runMongo } from '../src/engines/mongo.ts';
import { redisOk, runRedis } from '../src/engines/redis.ts';
import { toText, toWords, turns, type WordTask } from '../src/engines/words.ts';

function solve(t: WordTask, off: '//' | '#', ok: (t: WordTask, s: string) => boolean): number {
  let level = [toWords(t.src, off)];
  if (ok(t, toText(level[0]!))) return 0;
  const seen = new Set<string>();
  for (let n = 1; n <= 6; n++) {
    const next = level.flatMap(turns).filter((x) => {
      const k = toText(x);
      return !seen.has(k) && seen.add(k);
    });
    if (next.some((x) => ok(t, toText(x)))) return n;
    level = next;
    expect(level.length, 'too many ways').toBeLessThan(60_000);
  }
  return -1;
}
describe('MongoDB', () => {
  for (const t of MONGO_TASKS)
    it(`${t.id} is broken and can be repaired`, () => {
      const w = runMongo(t.want, t.look);
      expect(w.error).toBeUndefined();
      expect(w.rows.length).toBeGreaterThan(0);
      const n = solve(t, '//', mongoOk);
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(5);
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
      const n = solve(t, '#', redisOk);
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(7);
    });
});
