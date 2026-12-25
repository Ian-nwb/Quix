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

/** Another shop. An answer that only fits the first one was luck. */
export const OTHER_SHOP = (): Record<string, Doc[]> =>
  structuredClone({
    orders: [
      { _id: 1, customer: { id: 7, name: 'Ana', city: 'Cebu' }, status: 'delivered', total: 300, items: [item('water', 12, 25)], tags: [] },
      { _id: 2, customer: { id: 3, name: 'Pia', city: 'Manila' }, status: 'waiting', total: 265, items: [item('rice', 1, 265)], tags: [] },
      { _id: 3, customer: { id: 3, name: 'Pia', city: 'Manila' }, status: 'delivered', total: 640, items: [item('soap', 5, 30), item('water', 4, 25), item('eggs', 4, 98)], tags: ['gift'] },
      { _id: 4, customer: { id: 1, name: 'Ana', city: 'Davao' }, status: 'waiting', total: 96, items: [item('coffee', 8, 12)], tags: [] },
      { _id: 5, customer: { id: 7, name: 'Ana', city: 'Cebu' }, status: 'waiting', total: 299, items: [item('sardines', 12, 24)], tags: [] },
      { _id: 6, customer: { id: 5, name: 'Rosa', city: 'Cebu' }, status: 'delivered', total: 120, items: [item('coffee', 10, 12)], tags: [] },
    ],
    customers: [
      { _id: 1, name: 'Ana', phone: '0918 555 0201' },
      { _id: 3, name: 'Pia', phone: '0918 555 0203' },
      { _id: 5, name: 'Rosa', phone: '0918 555 0205' },
      { _id: 7, name: 'Ana', phone: '0918 555 0207' },
    ],
    products: [
      { _id: 'rice', stock: 7, price: 265 },
      { _id: 'coffee', stock: 40, price: 12 },
    ],
    views: [{ _id: '2026-12-26', count: 7 }],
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

export function runMongo(text: string, look?: string, db = SHOP()): Answer {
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
const alike = (t: WordTask, a: Answer, b: Answer): boolean => {
  const f = (x: Answer) => (t.order ? x.rows : [...x.rows].sort()).join('\n');
  return !a.error && !b.error && f(a) === f(b);
};
/** Right here, and in the other shop as well? Otherwise it only fits by chance. */
export function judgeMongo(t: WordTask, text: string): 'no' | 'luck' | 'yes' {
  if (!alike(t, runMongo(text, t.look), runMongo(t.want, t.look))) return 'no';
  return alike(t, runMongo(text, t.look, OTHER_SHOP()), runMongo(t.want, t.look, OTHER_SHOP())) ? 'yes' : 'luck';
}
