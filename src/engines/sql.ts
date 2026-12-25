/** A real database inside the app. Queries are repaired by turning their words, and every turn runs at once. */
import type { Database, SqlJsStatic } from 'sql.js';
import { bigSeed, OTHER, SEED } from '../content/shop.ts';

let engine: Promise<SqlJsStatic> | null = null;
const load = () =>
  (engine ??= import('sql.js/dist/sql-wasm-inline.js').then((m) => {
    const init = ((m as { default?: unknown }).default ?? m) as () => Promise<SqlJsStatic>;
    return init();
  }));

export interface Out {
  cols: string[];
  rows: (string | number | null)[][];
  error?: string;
  /** Rows changed by the statement. */
  changed?: number;
}
const read = (db: Database, sql: string): Out => {
  try {
    const r = db.exec(sql);
    const last = r.at(-1);
    return { cols: last?.columns ?? [], rows: (last?.values ?? []) as Out['rows'], changed: db.getRowsModified() };
  } catch (e) {
    return { cols: [], rows: [], error: (e as Error).message };
  }
};

/** A fresh shop, or the other one. Whoever opens it has to close it. */
export async function openShop(other = false): Promise<Database> {
  const SQL = await load();
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON');
  db.run(other ? OTHER : SEED);
  return db;
}
let big: Promise<Database> | null = null;
/** 20,000 orders, for everything about speed. It is kept, because it takes a moment to make. */
export const openBig = (): Promise<Database> =>
  (big ??= load().then((SQL) => {
    const db = new SQL.Database();
    bigSeed(db);
    return db;
  }));

/* ---------------------------------------------------------- the words */

export interface Word {
  s: string;
  kind: 'kw' | 'fn' | 'name' | 'num' | 'str' | 'op' | 'p' | 'sp';
  options?: string[];
  /** Written by hand: these and no others. */
  own?: boolean;
}
export interface SqlLine {
  words: Word[];
  on: boolean;
}
const JOINS = ['JOIN', 'LEFT JOIN'];
const AGG = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];
const CMP = ['=', '<>', '<', '<=', '>', '>='];
const FAMILIES: string[][] = [JOINS, AGG, CMP, ['AND', 'OR'], ['ASC', 'DESC'], ['WHERE', 'HAVING'], ['= NULL', 'IS NULL', 'IS NOT NULL'], ['IN', 'NOT IN'], ['UNION', 'UNION ALL'], ['SELECT', 'SELECT DISTINCT'], ['ROW_NUMBER', 'RANK', 'DENSE_RANK'], ['+', '-', '*', '/'], ['DO NOTHING', 'DO UPDATE SET']];
const KEY = /^(SELECT|FROM|WHERE|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|AS|ON|JOIN|LEFT|INNER|AND|OR|NOT|IN|IS|NULL|DISTINCT|UPDATE|SET|DELETE|INSERT|INTO|VALUES|WITH|UNION|ALL|OVER|PARTITION|ASC|DESC|LIKE|BETWEEN|CONFLICT|DO|NOTHING|EXISTS|CREATE|TABLE|PRIMARY|KEY|UNIQUE|CHECK|REFERENCES|INTEGER|TEXT|DEFAULT|CASE|WHEN|THEN|ELSE|END|excluded)$/i;
const SPLIT = /(\{\{.+?\}\})|(LEFT JOIN|= NULL|IS NOT NULL|IS NULL|NOT IN|UNION ALL|SELECT DISTINCT|DO NOTHING|DO UPDATE SET)|('(?:[^']|'')*')|(\d+(?:\.\d+)?)|([A-Za-z_][\w]*(?:\.[A-Za-z_]\w*)?)|(<=|>=|<>|[=<>+\-*/])|([(),;])|(\s+)/g;

const COLUMNS: Record<string, string[]> = {
  customers: ['id', 'name', 'city', 'joined'],
  products: ['id', 'name', 'category', 'price', 'stock'],
  orders: ['id', 'customer_id', 'rider_id', 'status', 'day'],
  order_items: ['order_id', 'product_id', 'qty', 'price'],
  riders: ['id', 'name'],
  payments: ['id', 'order_id', 'amount'],
};

/** Cuts a query into words. A line that starts with -- is switched off at the start. */
export function toLines(sql: string): SqlLine[] {
  const used = new Map<string, string>();
  for (const m of sql.matchAll(/\b(?:FROM|JOIN|UPDATE|INTO)\s+(\w+)(?:\s+(?:AS\s+)?([a-z]{1,2})\b)?/gi)) if (COLUMNS[m[1]!]) used.set(m[2] ?? m[1]!, m[1]!);
  const single = used.size === 1;
  const names = [...used].flatMap(([a, t]) => COLUMNS[t]!.map((c) => (single && a === t ? c : `${a}.${c}`)));
  return sql
    .trim()
    .split('\n')
    .map((raw) => {
      const on = !raw.trimStart().startsWith('--');
      const line = on ? raw : raw.replace('--', '');
      const words: Word[] = [];
      for (const m of line.matchAll(SPLIT)) {
        const s = m[0];
        if (m[1]) {
          const options = s.slice(2, -2).split('|');
          words.push({ s: options[0]!, kind: options[0]!.startsWith("'") ? 'str' : /^\d/.test(options[0]!) ? 'num' : KEY.test(options[0]!.split(' ')[0]!) ? 'kw' : 'name', options, own: true });
          continue;
        }
        if (m[8]) {
          words.push({ s, kind: 'sp' });
          continue;
        }
        const family = FAMILIES.find((f) => f.includes(s));
        const prev = words.filter((w) => w.kind !== 'sp').at(-1)?.s;
        const star = s === '*' && prev !== '(' && prev !== 'SELECT' && prev !== ',';
        if (s === '*' && !star) {
          words.push({ s, kind: 'op', options: prev === '(' && names.length ? ['*', ...names] : undefined });
          continue;
        }
        const kind: Word['kind'] = m[3] ? 'str' : m[4] ? 'num' : AGG.includes(s) || ['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'ROUND', 'LOWER', 'COALESCE'].includes(s) ? 'fn' : m[5] ? (KEY.test(s) ? 'kw' : 'name') : m[2] ? 'kw' : m[6] ? 'op' : 'p';
        let options = family;
        if (kind === 'name' && names.includes(s)) options = names;
        words.push({ s, kind, options });
      }
      return { words, on };
    });
}
export const toSql = (lines: SqlLine[]): string =>
  lines
    .filter((l) => l.on)
    .map((l) => l.words.map((w) => w.s).join(''))
    .join('\n');

/* ------------------------------------------------------------- tasks */

export interface SqlTask {
  id: string;
  title: string;
  ask: string;
  /** The broken query. */
  sql: string;
  want: string;
  /** For statements that change something: what to look at afterwards. */
  look?: string;
  why: string;
  /** The table to show next to it. */
  peek?: string;
}
export interface IndexTask {
  id: string;
  title: string;
  ask: string;
  sql: string;
  table: string;
  cols: string[];
  max: number;
  goal: (plan: string[]) => boolean;
  tip: string;
  why: string;
}
export interface GuardTask {
  id: string;
  title: string;
  ask: string;
  /** The lines of a CREATE TABLE. The words in double braces can be switched on. */
  table: string;
  before?: string;
  tries: { sql: string; say: string; ok: boolean }[];
  why: string;
}

export function runTask(db: Database, t: SqlTask, sql: string): Out {
  if (!t.look) return read(db, sql);
  db.run('SAVEPOINT try');
  const r = read(db, sql);
  const seen = r.error ? r : { ...read(db, t.look), changed: r.changed };
  db.run('ROLLBACK TO try');
  db.run('RELEASE try');
  return seen;
}
export function sameResult(a: Out, b: Out, ordered: boolean): boolean {
  if (a.error || b.error || a.rows.length !== b.rows.length || a.cols.length !== b.cols.length) return false;
  const flat = (o: Out) => o.rows.map((r) => JSON.stringify(r.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))));
  const [x, y] = [flat(a), flat(b)];
  if (!ordered) x.sort(), y.sort();
  return x.join() === y.join();
}
/** Right in this shop, and in the other one as well? Otherwise it only fits by chance. */
export function judge(t: SqlTask, sql: string, here: Database, there: Database): 'no' | 'luck' | 'yes' {
  const ok = (db: Database) => sameResult(runTask(db, t, sql), runTask(db, t, t.want), isOrdered(t.look ?? t.want));
  return !ok(here) ? 'no' : ok(there) ? 'yes' : 'luck';
}
export const isOrdered = (sql: string): boolean => /ORDER BY[^)]*$/i.test(sql.trim());

/* ----------------------------------------------------------- the plan */

export interface Plan {
  steps: string[];
  ms: number;
  rows: number;
}
export async function explain(sql: string, table: string, cols: string[]): Promise<Plan> {
  const db = await openBig();
  db.run('DROP INDEX IF EXISTS mine');
  if (cols.length) db.run(`CREATE INDEX mine ON ${table} (${cols.join(', ')})`);
  db.run('ANALYZE');
  const steps = read(db, `EXPLAIN QUERY PLAN ${sql}`).rows.map((r) => String(r[3]));
  const first = read(db, sql);
  const start = performance.now();
  let n = 0;
  do {
    db.exec(sql);
    n++;
  } while (performance.now() - start < 30 && n < 400);
  return { steps, ms: (performance.now() - start) / n, rows: first.rows.length };
}
/** Says in plain words what the database is going to do. */
export function planWords(step: string): string {
  const t = /(?:SCAN|SEARCH) (\w+)/.exec(step)?.[1];
  if (step.includes('TEMP B-TREE FOR ORDER BY')) return 'Collect everything, and then sort it';
  if (step.includes('TEMP B-TREE FOR GROUP BY')) return 'Collect everything, and then sort it into groups';
  const cond = /\((.+)\)/.exec(step)?.[1];
  if (step.startsWith('SEARCH')) return `Jump to the right place in the index${cond ? ` (${cond})` : ''}${step.includes('COVERING') ? ', and never open the table' : ', then fetch those rows'}`;
  if (step.includes('COVERING INDEX')) return 'Read the whole index from start to end';
  if (step.startsWith('SCAN')) return `Read the whole table ${t}, all 20,000 rows`;
  return step;
}

/** Tries inserts against a table with the switches that are on. */
export async function runGuards(t: GuardTask, table: string): Promise<{ ok: boolean; message: string }[]> {
  const SQL = await load();
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON');
  if (t.before) db.run(t.before);
  try {
    db.run(table);
  } catch (e) {
    db.close();
    return t.tries.map(() => ({ ok: false, message: (e as Error).message }));
  }
  const out = t.tries.map((x) => {
    try {
      db.run(x.sql);
      return { ok: true, message: 'saved' };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  });
  db.close();
  return out;
}
