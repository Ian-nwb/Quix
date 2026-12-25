/**
 * The small language that every puzzle function is written in.
 * It is only as big as it has to be: seven real languages have to be able to say the same thing.
 */
export type Ty =
  | { k: 'int' | 'bool' | 'str' | 'char' | 'void' | 'node' | 'tree' | 'any' }
  | { k: 'arr' | 'list' | 'stack' | 'queue' | 'set'; of: Ty }
  | { k: 'map'; key: Ty; of: Ty };

export type CmpOp = '<' | '<=' | '>' | '>=' | '==' | '!=';
export type BinOp = CmpOp | '+' | '-' | '*' | '/' | '%' | '&' | '|' | '^' | '<<' | '>>' | 'and' | 'or';

interface Base {
  id: number;
  ty?: Ty;
}
export type Expr = Base &
  (
    | { e: 'int'; v: number }
    | { e: 'inf' }
    | { e: 'str'; v: string }
    | { e: 'char'; v: string }
    | { e: 'bool'; v: boolean }
    | { e: 'nil' }
    | { e: 'var'; n: string }
    | { e: 'bin'; op: BinOp; a: Expr; b: Expr }
    | { e: 'not' | 'neg'; a: Expr }
    | { e: 'in'; not: boolean; a: Expr; b: Expr }
    | { e: 'idx'; a: Expr; i: Expr }
    | { e: 'len'; a: Expr }
    | { e: 'field'; a: Expr; f: string }
    | { e: 'call'; f: string; args: Expr[] }
    /** min, max, abs, code */
    | { e: 'fn'; f: 'min' | 'max' | 'abs' | 'code'; args: Expr[] }
    /** pop, top, get, slice */
    | { e: 'meth'; a: Expr; m: 'pop' | 'top' | 'get' | 'slice'; args: Expr[] }
    /** [], {}, set(), stack(), queue(), arr(n, v), grid(r, c, v), Node(v), Tree(v) */
    | { e: 'new'; of: 'list' | 'map' | 'set' | 'stack' | 'queue' | 'arr' | 'grid' | 'node' | 'tree'; args: Expr[] }
  );

export type AssignOp = '=' | '+=' | '-=' | '*=';
export type Stmt = { id: number } & (
  | { s: 'assign'; op: AssignOp; to: Expr; v: Expr; decl?: boolean; hint?: Ty }
  | { s: 'swap'; a: Expr; b: Expr }
  /** push, add, remove, pop without looking at it, or a call that stands alone */
  | { s: 'do'; a: Expr; m: 'push' | 'add' | 'remove' | 'pop' | 'call'; args: Expr[] }
  | { s: 'if'; c: Expr; then: Stmt[]; els: Stmt[]; elsId: number; elif: boolean }
  | { s: 'while'; c: Expr; body: Stmt[] }
  | { s: 'range'; v: string; from: Expr; to: Expr; incl: boolean; down: boolean; step: Expr | null; body: Stmt[]; opId: number }
  | { s: 'each'; v: string; of: Expr; body: Stmt[] }
  | { s: 'return'; v: Expr | null }
  | { s: 'break' }
  | { s: 'continue' }
);

export interface Fn {
  name: string;
  params: { n: string; ty: Ty }[];
  ret: Ty;
  body: Stmt[];
  id: number;
}
export interface Program {
  fns: Fn[];
}

export const tyText = (t: Ty): string =>
  t.k === 'map' ? `map<${tyText(t.key)}, ${tyText(t.of)}>` : 'of' in t ? `${t.k}<${tyText(t.of)}>` : t.k;

export const same = (a: Ty | undefined, b: Ty | undefined): boolean =>
  !!a && !!b && (a.k === 'any' || b.k === 'any' || tyText(a) === tyText(b));

/** Visits every expression below one, itself first. */
export function eachExpr(e: Expr, f: (e: Expr) => void): void {
  f(e);
  switch (e.e) {
    case 'bin':
    case 'in':
      eachExpr(e.a, f);
      eachExpr(e.b, f);
      break;
    case 'not':
    case 'neg':
    case 'len':
    case 'field':
      eachExpr(e.a, f);
      break;
    case 'idx':
      eachExpr(e.a, f);
      eachExpr(e.i, f);
      break;
    case 'meth':
      eachExpr(e.a, f);
      e.args.forEach((x) => eachExpr(x, f));
      break;
    case 'call':
    case 'fn':
    case 'new':
      e.args.forEach((x) => eachExpr(x, f));
      break;
  }
}

/** The expressions of one statement, without those of the statements inside it. */
export function exprsOf(s: Stmt): Expr[] {
  switch (s.s) {
    case 'assign':
      return [s.to, s.v];
    case 'swap':
      return [s.a, s.b];
    case 'do':
      return [s.a, ...s.args];
    case 'if':
    case 'while':
      return [s.c];
    case 'range':
      return s.step ? [s.from, s.to, s.step] : [s.from, s.to];
    case 'each':
      return [s.of];
    case 'return':
      return s.v ? [s.v] : [];
    default:
      return [];
  }
}
export function eachStmt(body: Stmt[], f: (s: Stmt, depth: number) => void, depth = 0): void {
  for (const s of body) {
    f(s, depth);
    if (s.s === 'if') {
      eachStmt(s.then, f, depth + 1);
      eachStmt(s.els, f, depth + 1);
    } else if (s.s === 'while' || s.s === 'range' || s.s === 'each') eachStmt(s.body, f, depth + 1);
  }
}
