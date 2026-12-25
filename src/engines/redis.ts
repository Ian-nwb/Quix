/** The part of Redis that backends use most, with a clock that can be moved. Compared with the real one in scripts/redis.sh. */
import type { WordTask } from './words.ts';

type Reply = string | number | null | Reply[];
type Value = { t: 'str'; v: string } | { t: 'list'; v: string[] } | { t: 'set'; v: Set<string> } | { t: 'hash'; v: Map<string, string> } | { t: 'zset'; v: Map<string, number> };

export interface Line {
  text: string;
  reply?: string;
  /** Not a command, but time that goes by. */
  wait?: boolean;
}
export const show = (r: Reply): string => (r === null ? '(nil)' : typeof r === 'number' ? `(integer) ${r}` : Array.isArray(r) ? (r.length ? r.map((x, i) => `${i + 1}) ${show(x)}`).join('\n') : '(empty array)') : r === 'OK' ? 'OK' : r.startsWith('ERR') || r.startsWith('WRONGTYPE') ? `(error) ${r}` : `"${r}"`);

export class Redis {
  now = 0;
  private db = new Map<string, Value>();
  private dies = new Map<string, number>();

  private get<T extends Value['t']>(k: string, t: T, make = false): Extract<Value, { t: T }> | undefined {
    const at = this.dies.get(k);
    if (at !== undefined && at <= this.now) this.drop(k);
    let x = this.db.get(k);
    if (x && x.t !== t) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value');
    if (!x && make) {
      x = { t, v: { str: '0', list: [], set: new Set(), hash: new Map(), zset: new Map() }[t] } as unknown as Value;
      this.db.set(k, x);
    }
    return x as Extract<Value, { t: T }> | undefined;
  }
  private drop(k: string): number {
    this.dies.delete(k);
    return Number(this.db.delete(k));
  }
  private has(k: string): boolean {
    const at = this.dies.get(k);
    if (at !== undefined && at <= this.now) this.drop(k);
    return this.db.has(k);
  }
  private sorted(k: string): [string, number][] {
    return [...(this.get(k, 'zset')?.v ?? [])].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  }
  run(text: string): Reply {
    const [name, ...a] = (text.match(/"[^"]*"|\S+/g) ?? []).map((x) => x.replaceAll('"', ''));
    try {
      return this.call(name!.toUpperCase(), a);
    } catch (e) {
      return (e as Error).message;
    }
  }
  private call(name: string, a: string[]): Reply {
    const k = a[0]!;
    const num = (x: string | undefined) => {
      if (x === undefined || !/^-?\d+$/.test(x)) throw new Error('ERR value is not an integer or out of range');
      return Number(x);
    };
    const cut = <T>(l: T[], from: number, to: number) => l.slice(from < 0 ? Math.max(0, l.length + from) : from, (to < 0 ? l.length + to : to) + 1);
    switch (name) {
      case 'SET': {
        const flags = a.slice(2).map((x) => x.toUpperCase());
        if (flags.includes('NX') && flags.includes('XX')) throw new Error('ERR syntax error');
        const there = this.has(k);
        if ((flags.includes('NX') && there) || (flags.includes('XX') && !there)) return null;
        if (!flags.includes('KEEPTTL')) this.dies.delete(k);
        this.db.set(k, { t: 'str', v: a[1]! });
        const i = flags.findIndex((x) => x === 'EX' || x === 'PX');
        if (i >= 0) this.dies.set(k, this.now + num(a[i + 3]) * (flags[i] === 'EX' ? 1000 : 1));
        return 'OK';
      }
      case 'GET':
        return this.get(k, 'str')?.v ?? null;
      case 'DEL':
        return a.reduce((n, x) => n + (this.has(x) ? this.drop(x) : 0), 0);
      case 'INCR':
      case 'INCRBY':
      case 'DECR': {
        const x = this.get(k, 'str', true)!;
        const n = num(x.v) + (name === 'INCR' ? 1 : name === 'DECR' ? -1 : num(a[1]));
        x.v = String(n);
        return n;
      }
      case 'EXPIRE': {
        const f = a[2]?.toUpperCase();
        if (!this.has(k) || (f === 'NX' && this.dies.has(k)) || (f === 'XX' && !this.dies.has(k))) return 0;
        this.dies.set(k, this.now + num(a[1]) * 1000);
        return 1;
      }
      case 'TTL':
        return !this.has(k) ? -2 : this.dies.has(k) ? Math.round((this.dies.get(k)! - this.now) / 1000) : -1;
      case 'LPUSH':
      case 'RPUSH': {
        const l = this.get(k, 'list', true)!.v;
        for (const x of a.slice(1)) name === 'LPUSH' ? l.unshift(x) : l.push(x);
        return l.length;
      }
      case 'LPOP':
      case 'RPOP': {
        const l = this.get(k, 'list')?.v;
        const x = (name === 'LPOP' ? l?.shift() : l?.pop()) ?? null;
        if (l && !l.length) this.drop(k);
        return x;
      }
      case 'LLEN':
        return this.get(k, 'list')?.v.length ?? 0;
      case 'LRANGE':
        return cut(this.get(k, 'list')?.v ?? [], num(a[1]), num(a[2]));
      case 'LTRIM': {
        const x = this.get(k, 'list');
        if (x) x.v = cut(x.v, num(a[1]), num(a[2]));
        if (x && !x.v.length) this.drop(k);
        return 'OK';
      }
      case 'SADD': {
        const s = this.get(k, 'set', true)!.v;
        const n = s.size;
        a.slice(1).forEach((x) => s.add(x));
        return s.size - n;
      }
      case 'SCARD':
        return this.get(k, 'set')?.v.size ?? 0;
      case 'SISMEMBER':
        return Number(this.get(k, 'set')?.v.has(a[1]!) ?? false);
      case 'HSET': {
        const h = this.get(k, 'hash', true)!.v;
        const n = h.size;
        for (let i = 1; i < a.length; i += 2) h.set(a[i]!, a[i + 1]!);
        return h.size - n;
      }
      case 'HGET':
        return this.get(k, 'hash')?.v.get(a[1]!) ?? null;
      case 'HGETALL':
        return [...(this.get(k, 'hash')?.v ?? [])].flat();
      case 'HINCRBY': {
        const h = this.get(k, 'hash', true)!.v;
        const n = num(h.get(a[1]!) ?? '0') + num(a[2]);
        h.set(a[1]!, String(n));
        return n;
      }
      case 'ZADD': {
        const z = this.get(k, 'zset', true)!.v;
        const n = z.size;
        for (let i = 1; i < a.length; i += 2) z.set(a[i + 1]!, num(a[i]));
        return z.size - n;
      }
      case 'ZINCRBY': {
        const z = this.get(k, 'zset', true)!.v;
        const n = (z.get(a[2]!) ?? 0) + num(a[1]);
        z.set(a[2]!, n);
        return String(n);
      }
      case 'ZCARD':
        return this.get(k, 'zset')?.v.size ?? 0;
      case 'ZRANGE':
      case 'ZREVRANGE': {
        const f = a.slice(3).map((x) => x.toUpperCase());
        const l = this.sorted(k);
        if (name === 'ZREVRANGE' || f.includes('REV')) l.reverse();
        return cut(l, num(a[1]), num(a[2])).flatMap(([m, s]) => (f.includes('WITHSCORES') ? [m, String(s)] : [m]));
      }
      case 'ZREMRANGEBYSCORE': {
        const gone = this.sorted(k).filter(([, s]) => s >= num(a[1]) && s <= num(a[2]));
        const z = this.get(k, 'zset')?.v;
        gone.forEach(([m]) => z!.delete(m));
        // Redis keeps no empty things.
        if (z && !z.size) this.drop(k);
        return gone.length;
      }
      default:
        throw new Error(`ERR unknown command '${name}'`);
    }
  }
}
/** Runs line by line. "wait 30" moves the clock by 30 seconds. */
export function runRedis(text: string): Line[] {
  const r = new Redis();
  return text.split('\n').map((l) => {
    const w = /^wait (\d+)/.exec(l.trim());
    if (w) return (r.now += Number(w[1]) * 1000), { text: l, wait: true };
    return { text: l, reply: show(r.run(l)) };
  });
}
/** The answers have to be the same. And if the task looks into the store after every line, that as well. */
export function judgeRedis(t: WordTask, text: string): 'no' | 'luck' | 'yes' {
  const f = (x: string) => runRedis(x).map((l) => l.reply ?? '|').join('\n');
  if (f(text) !== f(t.want)) return 'no';
  const look = (x: string) => f(x.split('\n').flatMap((l) => [l, t.peek!]).join('\n'));
  return !t.peek || look(text) === look(t.want) ? 'yes' : 'luck';
}
