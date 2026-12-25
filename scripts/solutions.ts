/**
 * Finds one way to solve each database puzzle and writes it down, so that the app can help somebody who is stuck.
 * Run it after a change: npx tsx scripts/solutions.ts
 */
import { writeFileSync } from 'node:fs';
import { MONGO_TASKS } from '../src/content/mongo.ts';
import { REDIS_TASKS } from '../src/content/redis.ts';
import { GUARD_TASKS, INDEX_TASKS, SQL_TASKS } from '../src/content/sql.ts';
import { apply, type Turn } from '../src/engines/help.ts';
import { judgeMongo } from '../src/engines/mongo.ts';
import { judgeRedis } from '../src/engines/redis.ts';
import { explain, judge, openShop, runGuards, toLines, toSql, type SqlLine } from '../src/engines/sql.ts';
import { toText, toWords } from '../src/engines/words.ts';

const every = (l: SqlLine[]): Turn[] => l.flatMap((line, i): Turn[] => [[i, -1, line.on ? 'off' : 'on'], ...(line.on ? line.words.flatMap((w, j) => (w.options ?? []).filter((o) => o !== w.s).map((o): Turn => [i, j, o])) : [])]);
const bare = (x: string) => x.replace(/\bASC\b/g, '').replace(/[\s,]/g, '');
/** A short way, found by trying everything that is one turn away, then two, and so on. If the model answer is one turn more, that is the better one. */
function solve(name: string, start: SqlLine[], text: (l: SqlLine[]) => string, ok: (l: SqlLine[]) => boolean, want: string, only?: (t: Turn, l: SqlLine[]) => boolean): Turn[] {
  let first = null as Turn[] | null;
  let level: { l: SqlLine[]; way: Turn[] }[] = [{ l: start, way: [] }];
  const seen = new Set([text(start)]);
  for (let n = 0; n < 7; n++) {
    const next: typeof level = [];
    for (const { l, way } of level)
      for (const t of every(l)) {
        if (only && !only(t, l)) continue;
        const x = apply(l, [t]);
        const k = text(x);
        if (seen.has(k)) continue;
        seen.add(k);
        if (bare(k) === bare(want)) return [...way, t];
        if (!first && ok(x)) first = [...way, t];
        next.push({ l: x, way: [...way, t] });
      }
    if (first && first.length <= n) return first;
    level = next;
  }
  throw new Error(`No way to solve ${name}`);
}
const out = { sql: {} as Record<string, Turn[]>, mongo: {} as Record<string, Turn[]>, redis: {} as Record<string, Turn[]>, index: {} as Record<string, string[]>, guard: {} as Record<string, number[]> };

const [here, there] = [await openShop(), await openShop(true)];
for (const t of SQL_TASKS) {
  out.sql[t.id] = solve(t.id, toLines(t.sql), toSql, (l) => judge(t, toSql(l), here, there) === 'yes', t.want, ([i, j], l) => j >= 0 || !l[i]!.on || /JOIN|^\s*(OR|AND)\b/.test(l[i]!.words.map((w) => w.s).join('')));
}
for (const t of MONGO_TASKS) out.mongo[t.id] = solve(t.id, toWords(t.src, '//'), toText, (l) => judgeMongo(t, toText(l)) === 'yes', t.want);
for (const t of REDIS_TASKS) out.redis[t.id] = solve(t.id, toWords(t.src, '#'), toText, (l) => judgeRedis(t, toText(l)) === 'yes', t.want);
for (const t of INDEX_TASKS)
  for (const c of t.cols.flatMap((a) => [[a], ...(t.max > 1 ? t.cols.filter((b) => b !== a).map((b) => [a, b]) : [])])) if (!out.index[t.id] && t.goal((await explain(t.sql, t.table, c)).steps)) out.index[t.id] = c;
for (const t of GUARD_TASKS) {
  const slots = [...t.table.matchAll(/\{\{(.+?)\}\}/g)].length;
  for (let m = 0; m < 2 ** slots; m++) {
    let i = 0;
    const r = await runGuards(t, t.table.replace(/\{\{(.+?)\}\}/g, (_, x: string) => (m & (1 << i++) ? x : '')));
    if (r.every((x, k) => x.ok === t.tries[k]!.ok)) out.guard[t.id] = Array.from({ length: slots }, (_, k) => k).filter((k) => m & (1 << k));
  }
}
writeFileSync(new URL('../src/content/solutions.json', import.meta.url), `${JSON.stringify(out)}\n`);
for (const [k, v] of Object.entries(out)) console.log(k, Object.keys(v).length, Math.max(...Object.values(v).map((x) => x.length)));
