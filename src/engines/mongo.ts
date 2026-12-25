/** A small MongoDB: the shell is read by hand, the work is done by mingo, which knows the query language. */
import { aggregate, Query } from 'mingo';
import { updateMany, updateOne } from 'mingo/updater';
import type { WordTask } from './words.ts';

type Doc = Record<string, unknown>;
export type Answer = { rows: string[]; error?: string };

const item = (sku: string, qty: number, price: number) => ({ sku, qty, price });
export const SHOP = (): Record<string, Doc[]> =>
  structuredClone({
    orders: [
      { _id: 1, customer: { id: 1, name: 'Ana', city: 'Cebu' }, status: 'delivered', total: 370, items: [item('rice', 1, 250), item('coffee', 10, 12)], tags: ['gift'] },
      { _id: 2, customer: { id: 2, name: 'Ben', city: 'Manila' }, status: 'delivered', total: 190, items: [item('eggs', 2, 95)], tags: [] },
      { _id: 3, customer: { id: 1, name: 'Ana', city: 'Cebu' }, status: 'delivered', total: 246, items: [item('water', 6, 25), item('sardines', 4, 24)], tags: [] },
      { _id: 4, customer: { id: 4, name: 'Dina', city: 'Cebu' }, status: 'delivered', total: 495, items: [item('rice', 1, 265), item('water', 2, 25), item('soap', 6, 30)], tags: ['fragile'] },
      { _id: 5, customer: { id: 5, name: 'Edgar', city: 'Manila' }, status: 'waiting', total: 530, items: [item('rice', 2, 265)], tags: [] },
      { _id: 6, customer: { id: 2, name: 'Ben', city: 'Manila' }, status: 'waiting', total: 240, items: [item('coffee', 20, 12)], tags: ['gift'] },
    ],
    customers: [
      { _id: 1, name: 'Ana', phone: '0917 555 0101' },
      { _id: 2, name: 'Ben', phone: '0917 555 0102' },
      { _id: 4, name: 'Dina', phone: '0917 555 0104' },
      { _id: 5, name: 'Edgar', phone: '0917 555 0105' },
    ],
    products: [
      { _id: 'rice', stock: 2, price: 265 },
      { _id: 'coffee', stock: 300, price: 12 },
      { _id: 'eggs', stock: 60, price: 98 },
    ],
    views: [{ _id: '2026-12-25', count: 41 }],
  });

/* ----------------------------------------------- reads the shell */

/** Objects, lists, texts and numbers, as the shell writes them. Commas are forgiven. */
class Reader {
  private i = 0;
  private toks: string[];
  constructor(text: string) {
    this.toks = text.match(/"[^"]*"|-?\d+(?:\.\d+)?|[$A-Za-z_][\w$]*|[{}[\]():,.]/g) ?? [];
  }
  peek = (): string | undefined => this.toks[this.i];
  take(want?: string): string {
    const t = this.toks[this.i++];
    if (t === undefined || (want && t !== want)) throw new Error(`I expected ${want ? `"${want}"` : 'something'}${t ? ` and found "${t}"` : ' here'}`);
    return t;
  }
  value(): unknown {
    const t = this.take();
    if (t === '{') {
      const o: Doc = {};
      while (this.peek() !== '}') {
        const k = this.take();
        this.take(':');
        o[k.replaceAll('"', '')] = this.value();
        if (this.peek() === ',') this.take();
      }
      this.take('}');
      return o;
    }
    if (t === '[') {
      const l: unknown[] = [];
      while (this.peek() !== ']') {
        l.push(this.value());
        if (this.peek() === ',') this.take();
      }
      this.take(']');
      return l;
    }
    if (t.startsWith('"')) return t.slice(1, -1);
    if (/^-?\d/.test(t)) return Number(t);
    if (t === 'true' || t === 'false') return t === 'true';
    if (t === 'null') return null;
    throw new Error(`${t} is not defined`);
  }
  calls(): { coll: string; ops: { name: string; args: unknown[] }[] } {
    this.take('db');
    this.take('.');
    const coll = this.take();
    const ops = [];
    while (this.peek() === '.') {
      this.take('.');
      const name = this.take();
      this.take('(');
      const args: unknown[] = [];
      while (this.peek() !== ')') {
        args.push(this.value());
        if (this.peek() === ',') this.take();
      }
      this.take(')');
      ops.push({ name, args });
    }
    if (this.peek()) throw new Error(`I did not expect "${this.peek()}"`);
    return { coll, ops };
  }
}
/** Writes a document the way the shell does. */
export const write = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(write).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${/^\w+$/.test(k) ? k : `"${k}"`}: ${write(x)}`).join(', ')} }` : typeof v === 'string' ? `"${v}"` : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v);

export function runMongo(text: string, look?: string): Answer {
  const db = SHOP();
  const go = (src: string): Doc[] => {
    const { coll, ops } = new Reader(src).calls();
    const docs = db[coll] ?? [];
    const { name, args } = ops[0]!;
    const [a, b, c] = args as [Doc, Doc, Doc];
    if (name === 'find') {
      let cur = new Query(a ?? {}).find<Doc>(docs, b);
      for (const o of ops.slice(1)) {
        if (o.name === 'sort') cur = cur.sort(o.args[0] as Record<string, 1 | -1>);
        else if (o.name === 'limit') cur = cur.limit(o.args[0] as number);
        else if (o.name === 'skip') cur = cur.skip(o.args[0] as number);
        else throw new Error(`find(…).${o.name} is not a function`);
      }
      return cur.all() as Doc[];
    }
    if (name === 'countDocuments') return [{ count: new Query(a ?? {}).find(docs).all().length }];
    if (name === 'aggregate') return aggregate(docs, a as unknown as Doc[], { collectionResolver: (n: string) => db[n] ?? [] }) as Doc[];
    if (name === 'updateOne' || name === 'updateMany') {
      if (Object.keys(b ?? {}).some((k) => !k.startsWith('$'))) throw new Error('Update document requires atomic operators');
      const r = (name === 'updateOne' ? updateOne : updateMany)(docs, a, b);
      if (!r.matchedCount && c?.upsert) {
        const fresh: Doc = Object.fromEntries(Object.entries(a).filter(([, v]) => typeof v !== 'object'));
        docs.push(fresh);
        updateOne(docs, { _id: fresh._id }, b);
      }
      return [r as unknown as Doc];
    }
    throw new Error(`db.${coll}.${name} is not a function`);
  };
  try {
    const out = go(text);
    return { rows: (look ? go(look) : out).map(write) };
  } catch (e) {
    return { rows: [], error: (e as Error).message.replace(/^Mingo(Error)?:?\s*/i, '') };
  }
}
export const mongoOk = (t: WordTask, text: string): boolean => {
  const [a, b] = [runMongo(text, t.look), runMongo(t.want, t.look)];
  if (a.error || b.error) return false;
  const f = (x: Answer) => (t.order ? x.rows : [...x.rows].sort()).join('\n');
  return f(a) === f(b);
};
