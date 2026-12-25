/**
 * Changing a program with a finger. Every word that carries a decision is a knob:
 * it can be turned to anything that would also be allowed in its place. Nothing hints at which one is wrong.
 */
import type { AssignOp, BinOp, Expr, Program, Stmt, Ty } from './ast.ts';
import { eachExpr, eachStmt, exprsOf, same } from './ast.ts';
import { check, type Info } from './check.ts';
import { build, CodeError, parseFlat, type Flat, type FlatFn } from './parse.ts';
import { print } from './print.ts';
import { run } from './run.ts';

export interface Code {
  fns: FlatFn[];
  /** Lines that lie next to the board. */
  loose: Flat[];
  /** Signs and texts from the beginning. Even if one was turned away everywhere, it can be brought back. */
  first?: { char: string[]; str: string[] };
}
export interface Built {
  prog: Program;
  info: Info;
}
export interface Broken {
  fn: number;
  line: number;
  message: string;
}

export function toCode(src: string): Code {
  const fns = parseFlat(src);
  const all = { char: new Set<string>(), str: new Set<string>() };
  fns.forEach((f) => f.lines.forEach((l) => lineExprs(l).forEach((t) => eachExpr(t, (x) => (x.e === 'char' || x.e === 'str') && all[x.e].add(x.v)))));
  return { fns, loose: [], first: { char: [...all.char], str: [...all.str] } };
}
export const copy = (c: Code): Code => structuredClone(c);

/** Puts the lines together, or says which line does not fit. */
export function assemble(c: Code): Built | Broken {
  const fns = [];
  for (let i = 0; i < c.fns.length; i++) {
    try {
      fns.push(build(structuredClone(c.fns[i]!)));
    } catch (e) {
      if (e instanceof CodeError) return { fn: i, line: e.line, message: e.message };
      throw e;
    }
  }
  const prog = { fns };
  return { prog, info: check(prog) };
}
export const isBuilt = (x: Built | Broken): x is Built => 'prog' in x;

const FAMILY: BinOp[][] = [
  ['<', '<=', '>', '>=', '==', '!='],
  ['+', '-', '*', '/', '%'],
  ['and', 'or'],
  ['&', '|', '^', '<<', '>>'],
];

const lineExprs = (f: Flat): Expr[] => (f.s.s === 'else' ? [] : f.s.s === 'elif' ? [f.s.c] : exprsOf(f.s as Stmt));

/** Finds the part with this number in the lines. */
function find(c: Code, id: number): { line: Flat; e?: Expr } | null {
  for (const line of [...c.fns.flatMap((f) => f.lines), ...c.loose]) {
    if (id < 0 ? line.s.id === -id : line.s.s === 'range' && line.s.opId === id) return { line };
    for (const top of lineExprs(line)) {
      let hit: Expr | undefined;
      eachExpr(top, (e) => (hit ??= e.id === id ? e : undefined));
      if (hit) return { line, e: hit };
    }
  }
  return null;
}

export interface Knob {
  /** A number that goes up and down, or a set of words. */
  kind: 'number' | 'words';
  value: string;
  options: string[];
}

/** What can this word be turned to? Null if it is no knob. */
export function knob(c: Code, id: number): Knob | null {
  const hit = find(c, id);
  if (!hit) return null;
  const words = (value: string, options: string[]): Knob | null => (options.length > 1 ? { kind: 'words', value, options } : null);
  const { e, line } = hit;
  if (!e) {
    const { s } = line;
    if (s.s === 'range') return words(s.incl ? '<=' : '<', ['<', '<=']);
    if (s.s === 'assign') {
      const b = assemble(c);
      let t: Ty | undefined;
      if (isBuilt(b)) b.prog.fns.forEach((f) => eachStmt(f.body, (x) => x.id === s.id && x.s === 'assign' && !x.decl && (t = x.to.ty)));
      return t?.k === 'int' ? words(s.op, ['=', '+=', '-=', ...(s.op === '*=' ? ['*='] : [])]) : null;
    }
    if (s.s === 'break' || s.s === 'continue') return words(s.s, ['break', 'continue']);
    return null;
  }
  const literals = (kind: 'char' | 'str') => {
    const all = new Set<string>(c.first?.[kind]);
    c.fns.forEach((f) => f.lines.forEach((l) => lineExprs(l).forEach((t) => eachExpr(t, (x) => x.e === kind && all.add(x.v)))));
    return [...all];
  };
  switch (e.e) {
    case 'bin':
      return words(e.op, FAMILY.find((f) => f.includes(e.op))!);
    case 'int':
      return { kind: 'number', value: String(e.v), options: [] };
    case 'bool':
      return words(String(e.v), ['true', 'false']);
    case 'in':
      return words(e.not ? 'not in' : 'in', ['in', 'not in']);
    case 'fn':
      return e.f === 'min' || e.f === 'max' ? words(e.f, ['min', 'max']) : null;
    case 'field':
      return e.f === 'left' || e.f === 'right' ? words(e.f, ['left', 'right']) : null;
    case 'char':
    case 'str':
      return words(e.v, literals(e.e));
    case 'var': {
      const b = assemble(c);
      if (!isBuilt(b)) return null;
      const env = b.info.scope.get(line.s.id);
      if (!env) return null;
      const s = line.s as Stmt;
      // The first time a name appears it is made, not used.
      if (s.s === 'assign' && s.to === e && !env.has(e.n)) return null;
      const own: Ty | undefined = env.get(e.n);
      const names = [...env].filter(([, t]) => !own || same(t, own)).map(([n]) => n);
      return words(e.n, names.includes(e.n) ? names : [e.n, ...names]);
    }
    default:
      return null;
  }
}

/** Turns a knob. Gives back a new program. */
export function turn(c: Code, id: number, to: string): Code {
  const next = copy(c);
  const hit = find(next, id);
  if (!hit) return c;
  const { e, line } = hit;
  if (!e) {
    if (line.s.s === 'range') line.s.incl = to === '<=';
    else if (line.s.s === 'assign') line.s.op = to as AssignOp;
    else if (line.s.s === 'break' || line.s.s === 'continue') line.s = { id: line.s.id, s: to as 'break' };
  } else if (e.e === 'bin') e.op = to as BinOp;
  else if (e.e === 'int') e.v = Number(to);
  else if (e.e === 'bool') e.v = to === 'true';
  else if (e.e === 'in') e.not = to === 'not in';
  else if (e.e === 'fn' || e.e === 'field') e.f = to as 'min';
  else if (e.e === 'char' || e.e === 'str') e.v = to;
  else if (e.e === 'var') e.n = to;
  return next;
}

export function moveLine(c: Code, fn: number, at: number, by: number): Code {
  const next = copy(c);
  const lines = next.fns[fn]!.lines;
  const to = at + by;
  if (to < 0 || to >= lines.length) return c;
  const [line] = lines.splice(at, 1);
  lines.splice(to, 0, line!);
  return next;
}
export function shiftLine(c: Code, fn: number, at: number, by: number): Code {
  const next = copy(c);
  const line = next.fns[fn]!.lines[at]!;
  line.ind = Math.max(0, Math.min(6, line.ind + by));
  return next;
}
/** Takes a line off the board and lays it next to it. */
export function takeOff(c: Code, fn: number, at: number): Code {
  const next = copy(c);
  next.loose.push(...next.fns[fn]!.lines.splice(at, 1));
  return next;
}
/** Puts a loose line in, before the line with this number. */
export function putIn(c: Code, loose: number, fn: number, at: number, ind: number): Code {
  const next = copy(c);
  const [line] = next.loose.splice(loose, 1);
  next.fns[fn]!.lines.splice(at, 0, { ...line!, ind });
  return next;
}

/* -------------------------------------------------------------- testing */

export interface TestResult {
  input: unknown[];
  want: string;
  got: string;
  ok: boolean;
  error: boolean;
}
export function tryOut(c: Code, tests: { input: unknown[]; want: string }[]): TestResult[] | Broken {
  const b = assemble(c);
  if (!isBuilt(b)) return b;
  const main = b.prog.fns.at(-1)!.name;
  return tests.map(({ input, want }) => {
    const r = run(b.prog, main, input);
    return { input, want, got: r.shown, ok: !r.error && r.shown === want, error: !!r.error };
  });
}
export function answers(src: string, inputs: unknown[][]): { input: unknown[]; want: string }[] {
  const b = assemble(toCode(src)) as Built;
  const main = b.prog.fns.at(-1)!.name;
  return inputs.map((input) => ({ input, want: run(b.prog, main, input).shown }));
}

/* ----------------------------------------------------------- making bugs */

export interface Bugged {
  code: Code;
  /** Where the bug is. Below zero if a line fell off: then it belongs before line -(n + 1). */
  fn: number;
  line: number;
  /** The word that was turned and what it was before. */
  knob?: { id: number; was: string };
}

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export { seeded };

/** Breaks a working function in one place, in a way that at least one test notices. */
export function breakIt(src: string, inputs: unknown[][], seed: number, fallOff = true): Bugged | null {
  const rnd = seeded(seed);
  const good = toCode(src);
  const tests = answers(src, inputs);
  const b = assemble(good) as Built;
  const places: { fn: number; line: number; id: number; to: string; was: string }[] = [];
  const lines: { fn: number; line: number }[] = [];
  good.fns.forEach((f, fn) =>
    f.lines.forEach((l, line) => {
      const ids: number[] = [];
      if (l.s.s === 'range') ids.push(l.s.opId);
      if (l.s.s === 'assign' || l.s.s === 'break' || l.s.s === 'continue') ids.push(-l.s.id);
      lineExprs(l).forEach((t) => eachExpr(t, (e) => ids.push(e.id)));
      for (const id of ids) {
        const k = knob(good, id);
        if (!k) continue;
        const v = Number(k.value);
        const to = k.kind === 'number' ? [v + 1, v - 1].filter((x) => x >= 0 || v < 0).map(String) : k.options.filter((o) => o !== k.value);
        to.forEach((t) => places.push({ fn, line, id, to: t, was: k.value }));
      }
      if (l.s.s === 'assign' || l.s.s === 'do') lines.push({ fn, line });
    }),
  );
  void b;
  for (let i = 0; i < 60; i++) {
    if (fallOff && lines.length && rnd() < 0.2) {
      const { fn, line } = lines[Math.floor(rnd() * lines.length)]!;
      const code = takeOff(good, fn, line);
      const r = tryOut(code, tests);
      if (!Array.isArray(r) || r.some((x) => !x.ok)) return { code, fn, line: -(line + 1) };
      continue;
    }
    const p = places[Math.floor(rnd() * places.length)]!;
    const code = turn(good, p.id, p.to);
    const r = tryOut(code, tests);
    // A bug that breaks everything is too easy to see, so mostly take one that some tests survive.
    if (Array.isArray(r) && r.some((x) => !x.ok) && (r.some((x) => x.ok) || i > 25 || rnd() < 0.25)) return { code, fn: p.fn, line: p.line, knob: { id: p.id, was: p.was } };
  }
  return null;
}

/** The bug that somebody wrote by hand: finds out which line is different. */
export function plantBug(src: string, from: string, to: string): Bugged {
  const code = toCode(src.replace(from, () => to));
  const good = toCode(src);
  const words = (f: FlatFn) => f.lines.map((l) => ({ ind: l.ind, t: plain(l) }));
  for (let fn = 0; fn < good.fns.length; fn++) {
    const a = words(good.fns[fn]!);
    const b = words(code.fns[fn]!);
    for (let i = 0; i < a.length; i++) {
      if (b[i]?.t === a[i]!.t && b[i]?.ind === a[i]!.ind) continue;
      if (b.length < a.length) {
        code.loose = good.fns[fn]!.lines.slice(i, i + a.length - b.length);
        return { code, fn, line: -(i + 1) };
      }
      return { code, fn, line: i };
    }
  }
  throw new Error(`No difference: ${from}`);
}
/** One line as text, without knowing anything about its surroundings. */
export function plain(l: Flat): string {
  if (l.s.s === 'else') return 'else';
  const s = (l.s.s === 'elif' ? { id: 0, s: 'if', c: l.s.c, then: [], els: [], elsId: 0, elif: false } : structuredClone(l.s)) as Stmt;
  const lines = print({ fns: [{ name: 'x', id: 0, params: [], ret: { k: 'void' }, body: [s] }] }, 'plain');
  return (l.s.s === 'elif' ? 'else ' : '') + lines[1]!.toks.map((t) => t.s).join('');
}

/** All lines next to the board, mixed up. */
export function scatter(src: string, seed: number): Code {
  const rnd = seeded(seed);
  const c = toCode(src);
  const f = c.fns.at(-1)!;
  const lines = f.lines.splice(0);
  const start = lines.map(plain).join('\n');
  do {
    for (let i = lines.length - 1; i > 0; i--) {
      const k = Math.floor(rnd() * (i + 1));
      [lines[i], lines[k]] = [lines[k]!, lines[i]!];
    }
  } while (lines.length > 2 && lines.map(plain).join('\n') === start);
  c.loose = lines.map((l) => ({ ...l, ind: 0 }));
  return c;
}
