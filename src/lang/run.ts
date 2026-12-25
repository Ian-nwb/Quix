import type { Expr, Fn, Program, Stmt, Ty } from './ast.ts';

export interface NodeV {
  '#': number;
  tree: boolean;
  val: number;
  next: NodeV | null;
  left: NodeV | null;
  right: NodeV | null;
}
export type Val = number | string | boolean | null | Val[] | Set<Val> | Map<Val, Val> | NodeV;

/** A frozen copy of a value, for the picture next to the code. */
export type Shot = number | string | boolean | null | { l: Shot[] } | { set: Shot[] } | { m: [Shot, Shot][] } | { n: number };
export interface Step {
  /** The statement that is about to run. */
  id: number;
  fn: string;
  depth: number;
  vars: [string, Shot][];
  heap: Record<number, { v: number; next?: number | null; l?: number | null; r?: number | null }>;
  /** For a condition: what it turned out to be. */
  cond?: boolean;
}
export interface Result {
  value: Val;
  /** What the call gave back, or for a function without a result, what it did to its first argument. */
  shown: string;
  error?: string;
  steps: Step[];
  /** How many statements ran. */
  count: number;
  calls: number;
}

class Stop extends Error {}
class Break {}
class Continue {}
class Return {
  v: Val;
  constructor(v: Val) {
    this.v = v;
  }
}

let nodes = 0;
const node = (val: number, tree: boolean): NodeV => ({ '#': ++nodes, tree, val, next: null, left: null, right: null });
const isNode = (v: Val): v is NodeV => typeof v === 'object' && v !== null && '#' in v;

/** Turns plain JSON into a value of a type: an array becomes a linked list or a tree where one is asked for. */
export function make(json: unknown, ty: Ty): Val {
  if (ty.k === 'node') {
    let head: NodeV | null = null;
    for (const v of [...((json as number[] | null) ?? [])].reverse()) {
      const n = node(v, false);
      n.next = head;
      head = n;
    }
    return head;
  }
  if (ty.k === 'tree') {
    const list = (json as (number | null)[] | null) ?? [];
    if (!list.length || list[0] === null) return null;
    const top = node(list[0]!, true);
    const wait = [top];
    for (let i = 1; i < list.length; ) {
      const at = wait.shift()!;
      for (const side of ['left', 'right'] as const) {
        const v = list[i++];
        if (v !== null && v !== undefined) wait.push((at[side] = node(v, true)));
      }
    }
    return top;
  }
  if (Array.isArray(json)) return json.map((x) => make(x, 'of' in ty ? ty.of : { k: 'any' }));
  if (ty.k === 'map') return new Map(Object.entries(json as object).map(([k, v]) => [ty.key.k === 'int' ? Number(k) : k, make(v, ty.of)]));
  return json as Val;
}

/** Writes a value the way a person would. */
export function show(v: Val | undefined, ty?: Ty): string {
  if (v === undefined) return '?';
  if (v === null) return ty?.k === 'node' || ty?.k === 'tree' ? '[]' : 'nil';
  if (typeof v === 'string') return ty?.k === 'char' ? `'${v}'` : `"${v}"`;
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return `[${v.map((x) => show(x, ty && 'of' in ty ? ty.of : undefined)).join(', ')}]`;
  if (v instanceof Set) return `{${[...v].map((x) => show(x)).join(', ')}}`;
  if (v instanceof Map) return `{${[...v].map(([a, b]) => `${show(a)}: ${show(b)}`).join(', ')}}`;
  if (!v.tree) {
    const out: number[] = [];
    const seen = new Set<NodeV>();
    for (let n: NodeV | null = v; n; n = n.next) {
      if (seen.has(n)) return `[${out.join(', ')}, and round again]`;
      seen.add(n);
      out.push(n.val);
    }
    return `[${out.join(', ')}]`;
  }
  const out: (number | null)[] = [];
  const wait: (NodeV | null)[] = [v];
  for (let i = 0; i < wait.length && i < 200; i++) {
    const n = wait[i]!;
    out.push(n ? n.val : null);
    if (n) wait.push(n.left, n.right);
  }
  while (out.at(-1) === null) out.pop();
  return `[${out.map((x) => x ?? '-').join(', ')}]`;
}

const freeze = (v: Val, heap: Step['heap']): Shot => {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return { l: v.map((x) => freeze(x, heap)) };
  if (v instanceof Set) return { set: [...v].map((x) => freeze(x, heap)) };
  if (v instanceof Map) return { m: [...v].map(([a, b]) => [freeze(a, heap), freeze(b, heap)]) };
  const wait: NodeV[] = [v];
  while (wait.length) {
    const n = wait.pop()!;
    if (heap[n['#']]) continue;
    heap[n['#']] = n.tree ? { v: n.val, l: n.left?.['#'] ?? null, r: n.right?.['#'] ?? null } : { v: n.val, next: n.next?.['#'] ?? null };
    for (const x of [n.next, n.left, n.right]) if (x) wait.push(x);
  }
  return { n: v['#'] };
};

export interface Options {
  /** Keep a picture of every step. */
  record?: boolean;
  /** Statements that may run before it counts as stuck. */
  limit?: number;
}

export function run(p: Program, name: string, json: unknown[], { record = false, limit = 5000 }: Options = {}): Result {
  const fns = new Map(p.fns.map((f) => [f.name, f]));
  const steps: Step[] = [];
  let count = 0;
  let calls = 0;
  let depth = 0;
  const top = fns.get(name)!;
  const given = top.params.map((x, i) => make(structuredClone(json[i]), x.ty));

  const call = (f: Fn, args: Val[]): Val => {
    if (++depth > 200) throw new Stop('It keeps calling itself and never comes back');
    calls++;
    const env = new Map<string, Val>(f.params.map((x, i) => [x.n, args[i]!]));
    try {
      block(f.body, env, f);
      return null;
    } catch (e) {
      if (e instanceof Return) return e.v;
      throw e;
    } finally {
      depth--;
    }
  };

  const at = (a: Val, i: Val, what: string): number => {
    if (a === null) throw new Stop(`${what} is nil, so it has no items`);
    const len = (a as Val[] | string).length;
    if (typeof i !== 'number' || i < 0 || i >= len) throw new Stop(`Index ${show(i)} is outside ${what}, which has ${len} ${len === 1 ? 'item' : 'items'}`);
    return i;
  };
  const label = (e: Expr): string => (e.e === 'var' ? e.n : e.e === 'idx' ? `${label(e.a)}[..]` : e.e === 'field' ? `${label(e.a)}.${e.f}` : 'this');

  const ev = (e: Expr, env: Map<string, Val>, f: Fn): Val => {
    const go = (x: Expr) => ev(x, env, f);
    switch (e.e) {
      case 'int':
      case 'str':
      case 'char':
      case 'bool':
        return e.v;
      case 'inf':
        return 1_000_000_000;
      case 'nil':
        return null;
      case 'var':
        if (!env.has(e.n)) throw new Stop(`${e.n} does not exist yet at this point`);
        return env.get(e.n)!;
      case 'bin': {
        if (e.op === 'and') return go(e.a) && go(e.b);
        if (e.op === 'or') return go(e.a) || go(e.b);
        const a = go(e.a);
        const b = go(e.b);
        if (e.op === '==') return a === b;
        if (e.op === '!=') return a !== b;
        if (e.op === '+' && (typeof a === 'string' || typeof b === 'string')) return String(a) + String(b);
        if ((typeof a !== 'number' || typeof b !== 'number') && !(typeof a === 'string' && typeof b === 'string' && ['<', '<=', '>', '>='].includes(e.op))) throw new Stop(`Cannot do ${show(a)} ${e.op} ${show(b)}`);
        const [x, y] = [a as number, b as number];
        switch (e.op) {
          case '<':
            return x < y;
          case '<=':
            return x <= y;
          case '>':
            return x > y;
          case '>=':
            return x >= y;
          case '+':
            return x + y;
          case '-':
            return x - y;
          case '*':
            return x * y;
          case '/':
            if (!y) throw new Stop('Division by zero');
            return Math.trunc(x / y);
          case '%':
            if (!y) throw new Stop('Division by zero');
            return x % y;
          case '&':
            return x & y;
          case '|':
            return x | y;
          case '^':
            return x ^ y;
          case '<<':
            return x << y;
          case '>>':
            return x >> y;
        }
        return null;
      }
      case 'not':
        return !go(e.a);
      case 'neg':
        return -(go(e.a) as number);
      case 'in': {
        const a = go(e.a);
        const b = go(e.b) as Set<Val> | Map<Val, Val>;
        return b.has(a) !== e.not;
      }
      case 'idx': {
        const a = go(e.a);
        const i = go(e.i);
        if (a instanceof Map) {
          if (!a.has(i)) throw new Stop(`${label(e.a)} has no key ${show(i)}`);
          return a.get(i)!;
        }
        return (a as Val[])[at(a, i, label(e.a))]!;
      }
      case 'len': {
        const a = go(e.a);
        if (a instanceof Map || a instanceof Set) return a.size;
        return (a as Val[]).length;
      }
      case 'field': {
        const a = go(e.a);
        if (a === null) throw new Stop(`${label(e.a)} is nil, and nil has no .${e.f}`);
        return (a as NodeV)[e.f as 'val'];
      }
      case 'call': {
        const g = fns.get(e.f);
        if (!g) throw new Stop(`There is no function ${e.f}`);
        return call(g, e.args.map(go));
      }
      case 'fn': {
        const args = e.args.map(go);
        if (e.f === 'code') return (args[0] as string).charCodeAt(0);
        const [x, y] = args as number[];
        return e.f === 'abs' ? Math.abs(x!) : Math[e.f](x!, y!);
      }
      case 'meth': {
        const a = go(e.a);
        if (e.m === 'get') {
          const k = go(e.args[0]!);
          const d = go(e.args[1]!);
          return (a as Map<Val, Val>).has(k) ? (a as Map<Val, Val>).get(k)! : d;
        }
        if (e.m === 'slice') {
          const [x, y] = e.args.map(go) as number[];
          const len = (a as string).length;
          if (x! < 0 || y! > len || x! > y!) throw new Stop(`Cannot cut from ${x} to ${y}, there are ${len}`);
          return (a as string).slice(x, y);
        }
        const list = a as Val[];
        if (!list.length) throw new Stop(`${label(e.a)} is empty, so there is nothing to take`);
        if (e.m === 'top') return list.at(-1)!;
        return (e.a.ty?.k === 'queue' ? list.shift() : list.pop())!;
      }
      case 'new': {
        const args = e.args.map(go);
        switch (e.of) {
          case 'map':
            return new Map();
          case 'set':
            return new Set();
          case 'arr':
            return Array.from({ length: args[0] as number }, () => args[1]!);
          case 'grid':
            return Array.from({ length: args[0] as number }, () => Array.from({ length: args[1] as number }, () => args[2]!));
          case 'node':
          case 'tree':
            return node(args[0] as number, e.of === 'tree');
          default:
            return args;
        }
      }
    }
  };

  const put = (to: Expr, v: Val, env: Map<string, Val>, f: Fn) => {
    if (to.e === 'var') env.set(to.n, v);
    else if (to.e === 'idx') {
      const a = ev(to.a, env, f);
      const i = ev(to.i, env, f);
      if (a instanceof Map) a.set(i, v);
      else (a as Val[])[at(a, i, label(to.a))] = v;
    } else if (to.e === 'field') {
      const a = ev(to.a, env, f);
      if (a === null) throw new Stop(`${label(to.a)} is nil, and nil has no .${to.f}`);
      (a as NodeV)[to.f as 'val'] = v as number;
    } else throw new Stop('Cannot store anything here');
  };

  const block = (body: Stmt[], env: Map<string, Val>, f: Fn) => {
    const mine: string[] = [];
    try {
      for (const s of body) one(s, env, f, mine);
    } finally {
      for (const n of mine) env.delete(n);
    }
  };
  const mark = (id: number, env: Map<string, Val>, f: Fn) => {
    if (++count > limit) throw new Stop('It never stops');
    if (!record || steps.length > 900) return null;
    const heap: Step['heap'] = {};
    const step: Step = { id, fn: f.name, depth, vars: [...env].map(([n, v]) => [n, freeze(v, heap)]), heap };
    steps.push(step);
    return step;
  };
  const cond = (id: number, c: Expr, env: Map<string, Val>, f: Fn): boolean => {
    const step = mark(id, env, f);
    const yes = ev(c, env, f) as boolean;
    if (step) step.cond = yes;
    return yes;
  };
  /** Runs a loop's body once. Says whether to go on. */
  const lap = (body: Stmt[], env: Map<string, Val>, f: Fn): boolean => {
    try {
      block(body, env, f);
    } catch (e) {
      if (e instanceof Break) return false;
      if (!(e instanceof Continue)) throw e;
    }
    return true;
  };

  const one = (s: Stmt, env: Map<string, Val>, f: Fn, mine: string[]) => {
    switch (s.s) {
      case 'assign': {
        mark(s.id, env, f);
        let v = ev(s.v, env, f);
        if (s.op !== '=') {
          const old = ev(s.to, env, f);
          if (typeof old === 'string') v = old + String(v);
          else if (typeof old !== 'number' || typeof v !== 'number') throw new Stop(`Cannot do ${s.op} here, because that only works with numbers`);
          else v = s.op === '+=' ? (old as number) + (v as number) : s.op === '-=' ? (old as number) - (v as number) : (old as number) * (v as number);
        }
        if (s.to.e === 'var' && !env.has(s.to.n)) mine.push(s.to.n);
        put(s.to, v, env, f);
        return;
      }
      case 'swap': {
        mark(s.id, env, f);
        const a = ev(s.a, env, f);
        const b = ev(s.b, env, f);
        put(s.a, b, env, f);
        put(s.b, a, env, f);
        return;
      }
      case 'do': {
        mark(s.id, env, f);
        if (s.m === 'call') return void ev(s.a, env, f);
        const a = ev(s.a, env, f);
        if (s.m === 'pop') {
          if (!(a as Val[]).length) throw new Stop(`${label(s.a)} is empty, so there is nothing to take`);
          if (s.a.ty?.k === 'queue') (a as Val[]).shift();
          else (a as Val[]).pop();
          return;
        }
        const v = ev(s.args[0]!, env, f);
        if (s.m === 'push') (a as Val[]).push(v);
        else if (s.m === 'add') (a as Set<Val>).add(v);
        else (a as Set<Val>).delete(v);
        return;
      }
      case 'if':
        if (cond(s.id, s.c, env, f)) block(s.then, env, f);
        else block(s.els, env, f);
        return;
      case 'while':
        while (cond(s.id, s.c, env, f)) if (!lap(s.body, env, f)) break;
        return;
      case 'range': {
        const from = ev(s.from, env, f) as number;
        const to = ev(s.to, env, f) as number;
        const by = s.step ? (ev(s.step, env, f) as number) : 1;
        if (by < 1) throw new Stop('The loop does not move');
        const goes = (i: number) => (s.down ? i >= to : s.incl ? i <= to : i < to);
        for (let i = from; ; i += s.down ? -by : by) {
          env.set(s.v, i);
          const step = mark(s.id, env, f);
          if (step) step.cond = goes(i);
          if (!goes(i) || !lap(s.body, env, f)) break;
        }
        env.delete(s.v);
        return;
      }
      case 'each': {
        const of = ev(s.of, env, f);
        const items = of instanceof Map ? [...of.keys()] : [...(of as Val[])];
        for (const x of items) {
          env.set(s.v, x);
          const step = mark(s.id, env, f);
          if (step) step.cond = true;
          if (!lap(s.body, env, f)) {
            env.delete(s.v);
            return;
          }
        }
        env.delete(s.v);
        const step = mark(s.id, env, f);
        if (step) step.cond = false;
        return;
      }
      case 'return':
        mark(s.id, env, f);
        throw new Return(s.v ? ev(s.v, env, f) : null);
      case 'break':
        mark(s.id, env, f);
        throw new Break();
      case 'continue':
        mark(s.id, env, f);
        throw new Continue();
    }
  };

  try {
    const value = call(top, given);
    const out = top.ret.k === 'void' ? given[0]! : value;
    return { value: out, shown: show(out, top.ret.k === 'void' ? top.params[0]!.ty : top.ret), steps, count, calls };
  } catch (e) {
    const error = e instanceof Stop ? e.message : e instanceof RangeError ? 'It keeps calling itself and never comes back' : null;
    if (error === null) throw e;
    return { value: null, shown: error, error, steps, count, calls };
  }
}

export { isNode };
