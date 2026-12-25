import type { Expr, Fn, Program, Stmt, Ty } from './ast.ts';
import { eachExpr, eachStmt, exprsOf } from './ast.ts';

const INT: Ty = { k: 'int' };
const BOOL: Ty = { k: 'bool' };
const CHAR: Ty = { k: 'char' };
const STR: Ty = { k: 'str' };
const ANY: Ty = { k: 'any' };

export interface Info {
  /** What is in reach at the start of each statement. */
  scope: Map<number, Map<string, Ty>>;
  /** Names that are assigned again after they were made. */
  changed: Set<string>;
  /** Parameters whose contents a function changes. */
  touched: Map<string, Set<string>>;
}

/** Works out types and marks first assignments. Never fails: a broken line simply has no type. */
export function check(p: Program): Info {
  const info: Info = { scope: new Map(), changed: new Set(), touched: new Map() };
  const fns = new Map(p.fns.map((f) => [f.name, f]));

  const type = (e: Expr, env: Map<string, Ty>): Ty => {
    const go = (x: Expr) => type(x, env);
    const t = ((): Ty => {
      switch (e.e) {
        case 'int':
        case 'inf':
          return INT;
        case 'str':
          return STR;
        case 'char':
          return CHAR;
        case 'bool':
          return BOOL;
        case 'nil':
          return ANY;
        case 'var':
          return env.get(e.n) ?? ANY;
        case 'bin': {
          const a = go(e.a);
          const b = go(e.b);
          if (['<', '<=', '>', '>=', '==', '!=', 'and', 'or'].includes(e.op)) return BOOL;
          return a.k === 'str' || b.k === 'str' ? STR : INT;
        }
        case 'in':
          go(e.a), go(e.b);
          return BOOL;
        case 'not':
          go(e.a);
          return BOOL;
        case 'neg':
          return go(e.a);
        case 'idx': {
          const a = go(e.a);
          go(e.i);
          return a.k === 'str' ? CHAR : 'of' in a ? a.of : ANY;
        }
        case 'len':
          go(e.a);
          return INT;
        case 'field': {
          const a = go(e.a);
          return e.f === 'val' ? INT : a;
        }
        case 'call':
          e.args.forEach(go);
          return fns.get(e.f)?.ret ?? ANY;
        case 'fn':
          e.args.forEach(go);
          return INT;
        case 'meth': {
          const a = go(e.a);
          e.args.forEach(go);
          if (e.m === 'slice') return a;
          return 'of' in a ? a.of : ANY;
        }
        case 'new': {
          const args = e.args.map(go);
          if (e.of === 'node' || e.of === 'tree') return { k: e.of };
          if (e.of === 'arr') return { k: 'arr', of: args[1] ?? INT };
          if (e.of === 'grid') return { k: 'arr', of: { k: 'arr', of: args[2] ?? INT } };
          if (e.of === 'map') return e.ty?.k === 'map' ? e.ty : ANY;
          return { k: e.of, of: args[0] ?? ANY };
        }
      }
    })();
    e.ty = t;
    return t;
  };

  let gives: Ty = ANY;
  const walk = (body: Stmt[], outer: Map<string, Ty>) => {
    const env = new Map(outer);
    for (const s of body) {
      info.scope.set(s.id, new Map(env));
      switch (s.s) {
        case 'assign': {
          if (s.v.e === 'new' && s.hint) s.v.ty = s.hint;
          const v = type(s.v, env);
          s.decl = s.to.e === 'var' && s.op === '=' && !env.has(s.to.n);
          if (s.to.e === 'var') {
            if (s.decl) {
              const own = s.hint ?? v;
              env.set(s.to.n, own);
              if (s.v.e === 'new') s.v.ty = own;
            } else info.changed.add(s.to.n);
          }
          type(s.to, env);
          break;
        }
        case 'swap':
          type(s.a, env), type(s.b, env);
          break;
        case 'do':
          type(s.a, env);
          s.args.forEach((x) => type(x, env));
          break;
        case 'if':
          type(s.c, env);
          walk(s.then, env);
          walk(s.els, env);
          break;
        case 'while':
          type(s.c, env);
          walk(s.body, env);
          break;
        case 'range':
          type(s.from, env), type(s.to, env);
          if (s.step) type(s.step, env);
          walk(s.body, new Map(env).set(s.v, INT));
          break;
        case 'each': {
          const t = type(s.of, env);
          walk(s.body, new Map(env).set(s.v, t.k === 'map' ? t.key : t.k === 'str' ? CHAR : 'of' in t ? t.of : ANY));
          break;
        }
        case 'return':
          if (s.v) type(s.v, env);
          if (s.v?.e === 'new' && s.v.of === 'list' && !s.v.args.length) s.v.ty = gives;
          break;
      }
    }
  };
  for (const f of p.fns) {
    gives = f.ret;
    walk(f.body, new Map(f.params.map((x) => [x.n, x.ty])));
  }

  // Who changes what they were given? Repeats, because functions pass things on.
  const root = (e: Expr): string | null => (e.e === 'var' ? e.n : e.e === 'idx' || e.e === 'field' ? root(e.a) : null);
  for (const f of p.fns) info.touched.set(f.name, new Set());
  for (let more = true; more; ) {
    more = false;
    for (const f of p.fns) {
      const mine = info.touched.get(f.name)!;
      const mark = (e: Expr) => {
        const n = root(e);
        if (n && e.e !== 'var' && f.params.some((x) => x.n === n) && !mine.has(n)) (mine.add(n), (more = true));
      };
      const markWhole = (e: Expr) => {
        const n = root(e);
        if (n && f.params.some((x) => x.n === n) && !mine.has(n)) (mine.add(n), (more = true));
      };
      eachStmt(f.body, (s) => {
        if (s.s === 'assign') mark(s.to);
        if (s.s === 'swap') mark(s.a), mark(s.b);
        if (s.s === 'do' && s.m !== 'call') markWhole(s.a);
        for (const top of exprsOf(s))
          eachExpr(top, (e) => {
            if (e.e === 'call') e.args.forEach((x, i) => info.touched.get(e.f)?.has(fns.get(e.f)?.params[i]?.n ?? '') && markWhole(x));
            if (e.e === 'meth' && e.m === 'pop') markWhole(e.a);
          });
      });
    }
  }
  return info;
}

export const usesNodes = (p: Program): boolean => {
  let yes = false;
  const look = (t?: Ty) => (yes ||= t?.k === 'node' || t?.k === 'tree');
  p.fns.forEach((f: Fn) => (f.params.forEach((x) => look(x.ty)), look(f.ret)));
  return yes;
};
