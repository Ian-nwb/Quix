import type { BinOp, Expr, Fn, Program, Stmt, Ty } from './ast.ts';
import { eachExpr, eachStmt, exprsOf } from './ast.ts';
import { check, usesNodes, type Info } from './check.ts';

export type LangId = 'plain' | 'ts' | 'py' | 'go' | 'java' | 'cs' | 'php' | 'rust';
export const LANGS: { id: LangId; name: string }[] = [
  { id: 'plain', name: 'Plain' },
  { id: 'ts', name: 'TypeScript' },
  { id: 'py', name: 'Python' },
  { id: 'go', name: 'Go' },
  { id: 'java', name: 'Java' },
  { id: 'cs', name: 'C#' },
  { id: 'php', name: 'PHP' },
  { id: 'rust', name: 'Rust' },
];

export type Cls = 'kw' | 'num' | 'str' | 'op' | 'var' | 'fn' | 'ty' | 'com' | 'p';
export interface Tok {
  s: string;
  c: Cls;
  /** The part of the program that this piece of text stands for. */
  id?: number;
}
export interface Line {
  ind: number;
  toks: Tok[];
  /** The statement. A closing bracket belongs to none. */
  stmt?: number;
}

const t = (c: Cls) => (s: string, id?: number): Tok => ({ s, c, id });
const kw = t('kw');
const num = t('num');
const str = t('str');
const op = t('op');
const va = t('var');
const fnc = t('fn');
const typ = t('ty');
const p = t('p');

const PREC: Record<string, number> = { or: 1, and: 2, '==': 4, '!=': 4, '<': 4, '<=': 4, '>': 4, '>=': 4, '|': 5, '^': 6, '&': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
const BIT = new Set(['&', '|', '^', '<<', '>>']);

const snake = (n: string) => n.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const pascal = (n: string) => n[0]!.toUpperCase() + n.slice(1);
const join = (parts: Tok[][], sep: Tok[] = [p(', ')]): Tok[] => parts.flatMap((x, i) => (i ? [...sep, ...x] : x));

/** Prints a program in one language. The text stays linked to the program, so a finger on a word finds its meaning. */
export function print(prog: Program, lang: LangId, known?: Info): Line[] {
  const info = known ?? check(prog);
  const arena = lang === 'rust' && usesNodes(prog);
  const sigs = new Map(prog.fns.map((f) => [f.name, f]));
  const makesNodes = new Set<string>();
  const changesNodes = new Set<string>();
  if (arena) {
    for (let more = true; more; ) {
      more = false;
      for (const f of prog.fns) {
        const note = (set: Set<string>) => !set.has(f.name) && (set.add(f.name), (more = true));
        eachStmt(f.body, (s) => {
          if (s.s === 'assign' && s.to.e === 'field') note(changesNodes);
          for (const e of exprsOf(s))
            eachExpr(e, (x) => {
              if (x.e === 'new' && (x.of === 'node' || x.of === 'tree')) note(makesNodes), note(changesNodes);
              if (x.e === 'call') {
                if (changesNodes.has(x.f)) note(changesNodes);
                if (makesNodes.has(x.f)) note(makesNodes);
              }
            });
        });
      }
    }
  }
  const lines: Line[] = [];
  let ind = 0;
  let cur: Fn = prog.fns[0]!;
  /** Rust: texts that were turned into a list of characters first. */
  let chars = new Set<string>();
  /** Rust: names that already are only a look at something. */
  let refs = new Set<string>();
  const out = (toks: Tok[], stmt?: number) => lines.push({ ind, toks, stmt });
  const semi = lang === 'plain' || lang === 'py' || lang === 'go' ? [] : [p(';')];

  const vname = (n: string) => (lang === 'php' ? `$${n}` : lang === 'py' || lang === 'rust' ? snake(n) : n);
  const fname = (n: string) => (lang === 'py' || lang === 'rust' ? snake(n) : lang === 'cs' ? pascal(n) : n);
  const field = (f: string) => (lang === 'go' || lang === 'cs' ? pascal(f) : f);

  const box = (x: Ty): string => ({ int: 'Integer', bool: 'Boolean', char: 'Character', str: 'String' })[x.k as string] ?? ty(x);
  const ty = (x: Ty): string => {
    switch (lang) {
      case 'plain':
        return x.k === 'arr' || x.k === 'list' ? `list of ${ty(x.of)}` : 'key' in x ? `map of ${ty(x.key)} to ${ty(x.of)}` : 'of' in x ? `${x.k} of ${ty(x.of)}` : ({ str: 'text', char: 'letter', int: 'number', bool: 'yes/no', node: 'node', tree: 'node', void: '', any: '' } as Record<string, string>)[x.k]!;
      case 'ts':
        if (x.k === 'map') return `Map<${ty(x.key)}, ${ty(x.of)}>`;
        if (x.k === 'set') return `Set<${ty(x.of)}>`;
        if ('of' in x) return `${ty(x.of)}[]`;
        return ({ int: 'number', bool: 'boolean', str: 'string', char: 'string', void: 'void', node: 'ListNode | null', tree: 'TreeNode | null', any: 'unknown' } as Record<string, string>)[x.k]!;
      case 'py':
        if (x.k === 'map') return `dict[${ty(x.key)}, ${ty(x.of)}]`;
        if (x.k === 'set') return `set[${ty(x.of)}]`;
        if (x.k === 'queue') return `deque[${ty(x.of)}]`;
        if ('of' in x) return `list[${ty(x.of)}]`;
        return ({ int: 'int', bool: 'bool', str: 'str', char: 'str', void: 'None', node: 'ListNode | None', tree: 'TreeNode | None', any: 'object' } as Record<string, string>)[x.k]!;
      case 'go':
        if (x.k === 'map') return `map[${ty(x.key)}]${ty(x.of)}`;
        if (x.k === 'set') return `map[${ty(x.of)}]bool`;
        if ('of' in x) return `[]${ty(x.of)}`;
        return ({ int: 'int', bool: 'bool', str: 'string', char: 'byte', void: '', node: '*ListNode', tree: '*TreeNode', any: 'any' } as Record<string, string>)[x.k]!;
      case 'java':
        if (x.k === 'map') return `Map<${box(x.key)}, ${box(x.of)}>`;
        if (x.k === 'set') return `Set<${box(x.of)}>`;
        if (x.k === 'arr') return `${ty(x.of)}[]`;
        if (x.k === 'list') return `List<${box(x.of)}>`;
        if (x.k === 'stack' || x.k === 'queue') return `Deque<${box(x.of)}>`;
        return ({ int: 'int', bool: 'boolean', str: 'String', char: 'char', void: 'void', node: 'ListNode', tree: 'TreeNode', any: 'Object' } as Record<string, string>)[x.k]!;
      case 'cs':
        if (x.k === 'map') return `Dictionary<${ty(x.key)}, ${ty(x.of)}>`;
        if (x.k === 'set') return `HashSet<${ty(x.of)}>`;
        if (x.k === 'arr') return `${ty(x.of)}[]`;
        if ('of' in x) return `${pascal(x.k)}<${ty(x.of)}>`;
        return ({ int: 'int', bool: 'bool', str: 'string', char: 'char', void: 'void', node: 'ListNode?', tree: 'TreeNode?', any: 'object' } as Record<string, string>)[x.k]!;
      case 'php':
        if ('of' in x) return 'array';
        return ({ int: 'int', bool: 'bool', str: 'string', char: 'string', void: 'void', node: '?ListNode', tree: '?TreeNode', any: 'mixed' } as Record<string, string>)[x.k]!;
      case 'rust':
        if (x.k === 'map') return `HashMap<${ty(x.key)}, ${ty(x.of)}>`;
        if (x.k === 'set') return `HashSet<${ty(x.of)}>`;
        if (x.k === 'queue') return `VecDeque<${ty(x.of)}>`;
        if ('of' in x) return `Vec<${ty(x.of)}>`;
        return ({ int: 'i64', bool: 'bool', str: 'String', char: 'char', void: '()', node: 'usize', tree: 'usize', any: '_' } as Record<string, string>)[x.k]!;
    }
  };

  /* ---------------------------------------------------------- expressions */

  const nil = (id: number): Tok[] => [kw({ plain: 'nil', ts: 'null', py: 'None', go: 'nil', java: 'null', cs: 'null', php: 'null', rust: 'NIL' }[lang], id)];
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const paren = (x: Tok[]) => [p('('), ...x, p(')')];
  const ix = (e: Expr): Tok[] => {
    // Rust counts places with a type of its own.
    if (lang !== 'rust') return ex(e);
    if (e.e === 'int') return ex(e);
    const simple = e.e === 'var' || e.e === 'idx' || e.e === 'field' || e.e === 'call';
    return [...(simple ? ex(e) : paren(ex(e))), op(' as '), typ('usize')];
  };
  const isLen = (e: Expr) => e.e === 'len';

  const ex = (e: Expr, min = 0): Tok[] => {
    switch (e.e) {
      case 'int':
        return [num(String(e.v), e.id)];
      case 'inf':
        return [num('INF')];
      case 'bool':
        return [kw(lang === 'py' ? (e.v ? 'True' : 'False') : lang === 'plain' ? (e.v ? 'yes' : 'no') : String(e.v), e.id)];
      case 'str':
        return [str(`"${esc(e.v)}"`, e.id)];
      case 'char':
        return [str(lang === 'java' || lang === 'cs' || lang === 'go' || lang === 'rust' ? `'${e.v}'` : `"${esc(e.v)}"`, e.id)];
      case 'nil':
        return nil(e.id);
      case 'var':
        return [va(vname(e.n), e.id)];
      case 'neg':
        return [op('-'), ...ex(e.a, 11)];
      case 'not': {
        const word = lang === 'py' || lang === 'plain' ? 'not ' : '!';
        const inner = lang === 'py' || lang === 'plain' ? ex(e.a, 3) : ex(e.a, 12);
        const all = [lang === 'py' || lang === 'plain' ? kw(word) : op(word), ...inner];
        return min > 3 && (lang === 'py' || lang === 'plain') ? paren(all) : all;
      }
      case 'bin':
        return bin(e, min);
      case 'in':
        return has(e);
      case 'idx': {
        const a = e.a.ty;
        if (a?.k === 'map') {
          if (lang === 'ts') return [...ex(e.a, 12), p('.'), fnc('get'), ...paren(ex(e.i)), op('!')];
          if (lang === 'java') return [...ex(e.a, 12), p('.'), fnc('get'), ...paren(ex(e.i))];
          if (lang === 'rust') return [...ex(e.a, 12), p('[&'), ...ex(e.i), p(']')];
          return [...ex(e.a, 12), p('['), ...ex(e.i), p(']')];
        }
        if (a?.k === 'queue' && (lang === 'java' || lang === 'cs')) return [...ex(e.a, 12), p('.'), fnc(lang === 'java' ? 'peek' : 'Peek'), p('()')];
        if (lang === 'java' && a?.k === 'str') return [...ex(e.a, 12), p('.'), fnc('charAt'), ...paren(ex(e.i))];
        if (lang === 'java' && a?.k === 'list') return [...ex(e.a, 12), p('.'), fnc('get'), ...paren(ex(e.i))];
        return [...ex(e.a, 12), p('['), ...ix(e.i), p(']')];
      }
      case 'len': {
        const a = ex(e.a, 12);
        const k = e.a.ty?.k;
        switch (lang) {
          case 'plain':
            return [...a, p('.'), fnc('size')];
          case 'ts':
            return [...a, p('.'), va(k === 'map' || k === 'set' ? 'size' : 'length')];
          case 'py':
          case 'go':
            return [fnc('len'), ...paren(ex(e.a))];
          case 'java':
            return [...a, p('.'), ...(k === 'arr' ? [va('length')] : [fnc(k === 'str' ? 'length' : 'size'), p('()')])];
          case 'cs':
            return [...a, p('.'), va(k === 'arr' || k === 'str' ? 'Length' : 'Count')];
          case 'php':
            return [fnc(k === 'str' ? 'strlen' : 'count'), ...paren(ex(e.a))];
          case 'rust': {
            const x = [...a, p('.'), fnc('len'), p('() '), op('as '), typ('i64')];
            return min > 4 ? paren(x) : x;
          }
        }
        return a;
      }
      case 'field':
        if (arena) return [va('nodes'), p('['), ...ex(e.a), p('].'), va(e.f, e.id)];
        return [...ex(e.a, 12), p(lang === 'php' ? '->' : '.'), va(field(e.f), e.id)];
      case 'call': {
        const f = sigs.get(e.f);
        const args = e.args.map((x, i) => {
          const want = f?.params[i]?.ty;
          if (lang !== 'rust' || !want) return ex(x);
          return pass(x, want, !!info.touched.get(e.f)?.has(f.params[i]!.n));
        });
        if (arena && needsArena(e.f)) args.unshift([va('nodes')]);
        return [fnc(fname(e.f)), ...paren(join(args))];
      }
      case 'fn':
        return builtin(e, min);
      case 'meth':
        return method(e);
      case 'new':
        return made(e);
    }
  };
  const needsArena = (name: string) => {
    const f = sigs.get(name)!;
    return makesNodes.has(name) || f.params.some((x) => x.ty.k === 'node' || x.ty.k === 'tree');
  };
  /** Rust says how a value is handed over. */
  const pass = (x: Expr, want: Ty, change: boolean): Tok[] => {
    if (!('of' in want) && want.k !== 'str') return ex(x);
    const isParam = x.e === 'var' && cur.params.some((y) => y.n === x.n) && !chars.has(x.n);
    if (isParam || x.e === 'str') return ex(x);
    return [op(change ? '&mut ' : '&'), ...ex(x)];
  };

  const bin = (e: Expr & { e: 'bin' }, min: number): Tok[] => {
    const level = PREC[e.op]!;
    const words: Partial<Record<BinOp, string>> = lang === 'py' || lang === 'plain' ? { and: 'and', or: 'or' } : { and: '&&', or: '||' };
    const nilSide = e.a.e === 'nil' || e.b.e === 'nil';
    let sign: string = words[e.op] ?? e.op;
    if ((lang === 'ts' || lang === 'php') && (e.op === '==' || e.op === '!=')) sign += '=';
    if (lang === 'py' && nilSide && e.op === '==') sign = 'is';
    if (lang === 'py' && nilSide && e.op === '!=') sign = 'is not';
    const isText = e.a.ty?.k === 'str' || e.b.ty?.k === 'str';
    if (lang === 'php' && e.op === '+' && isText) sign = '.';
    // Mixing these is read differently in different languages, so they always get brackets.
    const needs = BIT.has(e.op) ? 12 : level;
    let a = ex(e.a, needs);
    let b = ex(e.b, needs + 1);
    if (BIT.has(e.op)) {
      a = e.a.e === 'bin' ? paren(ex(e.a)) : ex(e.a, 11);
      b = e.b.e === 'bin' ? paren(ex(e.b)) : ex(e.b, 11);
    }
    let all: Tok[];
    if (e.op === '/' && lang === 'ts') return [fnc('Math'), p('.'), fnc('trunc'), p('('), ...ex(e.a, level), op(' / ', e.id), ...ex(e.b, level + 1), p(')')];
    if (e.op === '/' && lang === 'php') return [fnc('intdiv'), p('('), ...ex(e.a), op(', ', e.id), ...ex(e.b), p(')')];
    if (e.op === '/' && lang === 'py') sign = '//';
    if (e.op === '==' && lang === 'java' && isText) return [...ex(e.a, 12), p('.'), fnc('equals', e.id), ...paren(ex(e.b))];
    if (lang === 'go' && e.op === '+' && isText) {
      const conv = (x: Expr, y: Tok[]) => (x.ty?.k === 'char' ? [typ('string'), ...paren(ex(x))] : y);
      a = conv(e.a, a);
      b = conv(e.b, b);
    }
    if (lang === 'rust' && isLen(e.b) && PREC[e.op] === 4) b = ex(e.b);
    if (lang === 'rust' && isText && e.op === '+') return [fnc('format!'), ...paren(join([[str('"{}{}"')], ex(e.a), ex(e.b)]))];
    // Rust would read "as i64 <" as the beginning of a type.
    if (lang === 'rust' && (e.op === '<' || e.op === '<<') && a.at(-1)?.s === 'i64') a = paren(a);
    all = [...a, (words[e.op] ? kw : op)(` ${sign} `, e.id), ...b];
    return level < min || (level === 4 && min === 4) ? paren(all) : all;
  };

  const has = (e: Expr & { e: 'in' }): Tok[] => {
    const box = e.b;
    const isMap = box.ty?.k === 'map';
    const no = e.not ? [op('!', e.id)] : [];
    const word = (s: string) => fnc(s, e.not ? undefined : e.id);
    switch (lang) {
      case 'plain':
      case 'py':
        return [...ex(e.a, 5), kw(e.not ? ' not in ' : ' in ', e.id), ...ex(box, 5)];
      case 'ts':
        return [...no, ...ex(box, 12), p('.'), word('has'), ...paren(ex(e.a))];
      case 'go':
        return isMap ? [va('ok')] : [...no, ...ex(box, 12), p('[', e.not ? undefined : e.id), ...ex(e.a), p(']')];
      case 'java':
        return [...no, ...ex(box, 12), p('.'), word(isMap ? 'containsKey' : 'contains'), ...paren(ex(e.a))];
      case 'cs':
        return [...no, ...ex(box, 12), p('.'), word(isMap ? 'ContainsKey' : 'Contains'), ...paren(ex(e.a))];
      case 'php':
        return [...no, word('isset'), p('('), ...ex(box, 12), p('['), ...ex(e.a), p('])')];
      case 'rust':
        return [...no, ...ex(box, 12), p('.'), word(isMap ? 'contains_key' : 'contains'), p('(&'), ...ex(e.a, 12), p(')')];
    }
  };

  const builtin = (e: Expr & { e: 'fn' }, min: number): Tok[] => {
    const args = e.args.map((x) => ex(x));
    if (e.f === 'code') {
      const x = e.args[0]!;
      const cast = (tyName: string): Tok[] => (min > 10 ? paren : (y: Tok[]) => y)([p('('), typ(tyName), p(')'), ...ex(x, 12)]);
      switch (lang) {
        case 'ts':
          return [...ex(x, 12), p('.'), fnc('charCodeAt'), p('('), num('0'), p(')')];
        case 'go':
          return [typ('int'), ...paren(args[0]!)];
        case 'java':
          return cast('int');
        case 'cs':
          return cast('int');
        case 'rust':
          return paren([...ex(x, 12), op(' as '), typ('i64')]);
        case 'plain':
          return [fnc('code'), ...paren(args[0]!)];
        default:
          return [fnc('ord'), ...paren(args[0]!)];
      }
    }
    switch (lang) {
      case 'ts':
      case 'java':
        return [fnc('Math'), p('.'), fnc(e.f, e.id), ...paren(join(args))];
      case 'cs':
        return [fnc('Math'), p('.'), fnc(pascal(e.f), e.id), ...paren(join(args))];
      case 'rust':
        return [...ex(e.args[0]!, 12), p('.'), fnc(e.f, e.id), ...paren(join(args.slice(1)))];
      default:
        return [fnc(e.f, e.id), ...paren(join(args))];
    }
  };

  const method = (e: Expr & { e: 'meth' }): Tok[] => {
    const a = ex(e.a, 12);
    const k = e.a.ty?.k;
    const args = e.args.map((x) => ex(x));
    const dot = (n: string, ...x: Tok[][]) => [...a, p('.'), fnc(n), ...paren(join(x))];
    if (e.m === 'get') {
      const [key, d] = [args[0]!, args[1]!];
      switch (lang) {
        case 'ts':
          return paren([...dot('get', key), op(' ?? '), ...d]);
        case 'go':
          return [...a, p('['), ...key, p(']')];
        case 'java':
          return dot('getOrDefault', key, d);
        case 'cs':
          return dot('GetValueOrDefault', key, d);
        case 'php':
          return paren([...a, p('['), ...key, p(']'), op(' ?? '), ...d]);
        case 'rust':
          return [op('*'), ...a, p('.'), fnc('get'), p('(&'), ...key, p(').'), fnc('unwrap_or'), p('(&'), ...d, p(')')];
        case 'plain':
          return [...a, p('['), ...key, p(']'), kw(' or '), ...d];
        default:
          return dot('get', key, d);
      }
    }
    if (e.m === 'slice') {
      const [x, y] = [args[0]!, args[1]!];
      switch (lang) {
        case 'ts':
          return dot('slice', x, y);
        case 'java':
          return dot('substring', x, y);
        case 'cs':
          return [...a, p('['), ...x, op('..'), ...y, p(']')];
        case 'php':
          return [fnc('substr'), ...paren(join([a, x, [...ex(e.args[1]!, 9), op(' - '), ...ex(e.args[0]!, 10)]]))];
        case 'rust':
          return [...a, p('['), ...ix(e.args[0]!), op('..'), ...ix(e.args[1]!), p('].'), fnc('iter'), p('().'), fnc('collect'), p('::<'), typ('String'), p('>()')];
        case 'plain':
          return [...a, p('['), ...x, kw(' to '), ...y, p(']')];
        default:
          return [...a, p('['), ...x, op(':'), ...y, p(']')];
      }
    }
    if (e.m === 'top') {
      switch (lang) {
        case 'ts':
          return [...dot('at', [num('-1')]), op('!')];
        case 'py':
          return [...a, p('['), num('-1'), p(']')];
        case 'go':
          return [...a, p('['), fnc('len'), ...paren(ex(e.a)), op('-'), num('1'), p(']')];
        case 'java':
          return dot('peek');
        case 'cs':
          return dot('Peek');
        case 'php':
          return [fnc('end'), ...paren(a)];
        case 'rust':
          return [op('*'), ...dot('last'), p('.'), fnc('unwrap'), p('()')];
        default:
          return dot('top');
      }
    }
    const q = k === 'queue';
    switch (lang) {
      case 'ts':
        return [...dot(q ? 'shift' : 'pop'), op('!')];
      case 'py':
        return dot(q ? 'popleft' : 'pop');
      case 'java':
        return dot(q ? 'poll' : 'pop');
      case 'cs':
        return dot(q ? 'Dequeue' : 'Pop');
      case 'php':
        return [fnc(q ? 'array_shift' : 'array_pop'), ...paren(a)];
      case 'rust':
        return [...dot(q ? 'pop_front' : 'pop'), p('.'), fnc('unwrap'), p('()')];
      default:
        return dot(q ? 'takeFirst' : 'pop');
    }
  };

  const made = (e: Expr & { e: 'new' }): Tok[] => {
    const args = e.args.map((x) => ex(x));
    const own = e.ty && 'of' in e.ty ? e.ty : null;
    const nw = (n: string, ...x: Tok[][]) => [kw('new '), typ(n), ...paren(join(x))];
    if (e.of === 'node' || e.of === 'tree') {
      const n = e.of === 'tree' ? 'TreeNode' : 'ListNode';
      if (lang === 'plain') return [kw('new '), typ('Node'), ...paren(join(args))];
      if (lang === 'py') return [typ(n), ...paren(join(args))];
      if (lang === 'go') return [op('&'), typ(n), p('{'), va('Val'), p(': '), ...args[0]!, p('}')];
      if (lang === 'rust') return [fnc('new_node'), ...paren(join([[va('nodes')], ...args]))];
      return nw(n, ...args);
    }
    if (e.of === 'arr' || e.of === 'grid') {
      const [n, second, third] = e.args;
      const v = e.of === 'arr' ? second! : third!;
      const vt = ex(v);
      const zero = (v.e === 'int' && v.v === 0) || (v.e === 'bool' && !v.v);
      const el = ty(v.ty ?? { k: 'int' });
      if (e.of === 'arr') {
        switch (lang) {
          case 'ts':
            return [kw('new '), typ('Array'), p('<'), typ(el), p('>'), ...paren(args[0]!), p('.'), fnc('fill'), ...paren(vt)];
          case 'py':
            return [p('['), ...vt, p('] '), op('* '), ...ex(n!, 11)];
          case 'go':
            return [fnc('make'), ...paren(join([[typ(`[]${el}`)], args[0]!]))];
          case 'java':
            return [kw('new '), typ(el), p('['), ...args[0]!, p(']')];
          case 'cs':
            return zero ? [kw('new '), typ(el), p('['), ...args[0]!, p(']')] : [typ('Enumerable'), p('.'), fnc('Repeat'), ...paren(join([vt, args[0]!])), p('.'), fnc('ToArray'), p('()')];
          case 'php':
            return [fnc('array_fill'), ...paren(join([[num('0')], args[0]!, vt]))];
          case 'rust':
            return [fnc('vec!'), p('['), ...vt, p('; '), ...ix(n!), p(']')];
          default:
            return [kw('list of '), ...args[0]!, kw(' times '), ...vt];
        }
      }
      switch (lang) {
        case 'ts':
          return [typ('Array'), p('.'), fnc('from'), p('({ '), va('length'), p(': '), ...args[0]!, p(' }, () '), op('=> '), kw('new '), typ('Array'), p('<'), typ(el), p('>'), ...paren(args[1]!), p('.'), fnc('fill'), ...paren(vt), p(')')];
        case 'py':
          return [p('[['), ...vt, p('] '), op('* '), ...ex(second!, 11), kw(' for '), va('_'), kw(' in '), fnc('range'), ...paren(args[0]!), p(']')];
        case 'go':
          return [fnc('make'), ...paren(join([[typ(`[][]${el}`)], args[0]!]))];
        case 'java':
          return [kw('new '), typ(el), p('['), ...args[0]!, p(']['), ...args[1]!, p(']')];
        case 'cs':
          return [typ('Enumerable'), p('.'), fnc('Range'), ...paren(join([[num('0')], args[0]!])), p('.'), fnc('Select'), p('('), va('_'), op(' => '), kw('new '), typ(el), p('['), ...args[1]!, p(']).'), fnc('ToArray'), p('()')];
        case 'php':
          return [fnc('array_fill'), ...paren(join([[num('0')], args[0]!, [fnc('array_fill'), ...paren(join([[num('0')], args[1]!, vt]))]]))];
        case 'rust':
          return [fnc('vec!'), p('['), fnc('vec!'), p('['), ...vt, p('; '), ...ix(second!), p(']; '), ...ix(n!), p(']')];
        default:
          return [kw('grid of '), ...args[0]!, kw(' by '), ...args[1]!, kw(' times '), ...vt];
      }
    }
    const kind = e.of;
    switch (lang) {
      case 'plain':
        return kind === 'list' ? [p('['), ...join(args), p(']')] : [kw('new '), typ(kind)];
      case 'ts':
        return kind === 'map' || kind === 'set' ? [kw('new '), typ(own ? ty(own) : pascal(kind)), p('()')] : [p('['), ...join(args), p(']')];
      case 'py':
        return kind === 'map' ? [p('{}')] : kind === 'set' ? [fnc('set'), p('()')] : kind === 'queue' ? [fnc('deque'), p('(['), ...join(args), p('])')] : [p('['), ...join(args), p(']')];
      case 'go':
        return [typ(own ? ty(own) : '[]int'), p('{'), ...join(args), p('}')];
      case 'java':
        if (kind === 'list' && own?.k === 'arr') return [kw('new '), typ(ty(own)), p('{'), ...join(args), p('}')];
        if (kind === 'queue' && args.length) return [kw('new '), typ('ArrayDeque<>'), ...paren([typ('List'), p('.'), fnc('of'), ...paren(join(args))])];
        if (kind === 'list' && args.length) return [typ('List'), p('.'), fnc('of'), ...paren(join(args))];
        return nw({ list: 'ArrayList<>', map: 'HashMap<>', set: 'HashSet<>', stack: 'ArrayDeque<>', queue: 'ArrayDeque<>' }[kind]);
      case 'cs':
        if (kind === 'list' && own?.k === 'arr') return [kw('new'), p('[] { '), ...join(args), p(' }')];
        if (kind === 'list' && args.length) return [kw('new '), typ(own ? ty(own) : 'List<int>'), p(' { '), ...join(args), p(' }')];
        if (kind === 'queue' && args.length) return nw(own ? ty(own) : 'Queue<int>', [kw('new'), p('[] { '), ...join(args), p(' }')]);
        return nw(own ? ty(own) : 'List<int>');
      case 'php':
        return [p('['), ...join(args), p(']')];
      case 'rust':
        return kind === 'list' || kind === 'stack' ? (args.length ? [fnc('vec!'), p('['), ...join(args), p(']')] : [typ('Vec'), p('::'), fnc('new'), p('()')]) : [typ({ map: 'HashMap', set: 'HashSet', queue: 'VecDeque' }[kind]), p('::'), fnc('new'), p('()')];
    }
  };

  /* ----------------------------------------------------------- statements */

  const headOpen: Tok[] = lang === 'plain' ? [] : lang === 'py' ? [p(':')] : [p(' {')];
  const curly = (x: Tok[]) => (lang === 'plain' || lang === 'py' || lang === 'go' || lang === 'rust' ? x : paren(x));
  const close = () => lang !== 'plain' && lang !== 'py' && out([p('}')]);
  const inner = (body: Stmt[]) => {
    ind++;
    body.forEach(stmt);
    ind--;
  };

  const goHas = (c: Expr): Tok[] => {
    // Go looks a key up and asks for a second answer: was it there?
    if (lang !== 'go' || c.e !== 'in' || c.b.ty?.k !== 'map') return curly(ex(c));
    return [va('_'), p(', '), va('ok'), op(' := '), ...ex(c.b), p('['), ...ex(c.a), p(']; '), ...(c.not ? [op('!', c.id)] : []), va('ok', c.not ? undefined : c.id)];
  };

  const setTo = (to: Expr, v: Tok[], sign: Tok, id: number, val: Expr) => {
    if (to.e === 'idx' && to.a.ty?.k === 'map') {
      const a = ex(to.a, 12);
      const k = ex(to.i);
      const plain = sign.s === ' = ';
      if (lang === 'ts' || lang === 'java' || lang === 'rust') {
        const old: Tok[] = plain ? [] : [...ex(to, 9), op(` ${sign.s.trim()[0]} `, sign.id)];
        const full = plain ? v : [...old, ...ex(val, 10)];
        return out([...a, p('.'), fnc({ ts: 'set', java: 'put', rust: 'insert' }[lang]), ...paren(join([k, full])), ...semi], id);
      }
    }
    if (lang === 'java' && to.e === 'idx' && to.a.ty?.k === 'list') return out([...ex(to.a, 12), p('.'), fnc('set'), ...paren(join([ex(to.i), v])), ...semi], id);
    out([...ex(to), sign, ...v, ...semi], id);
  };

  const declare = (n: string, id: number, x: Ty | undefined, v: Tok[], e: Expr, stmtId: number) => {
    const twice = info.changed.has(n);
    const name = va(vname(n), id);
    const grows = !!x && ('of' in x || x.k === 'str');
    switch (lang) {
      case 'plain':
        out([name, op(' = '), ...v], stmtId);
        break;
      case 'ts': {
        const bare = ((e.e === 'new' && e.of !== 'map' && e.of !== 'set' && !e.args.length) || e.e === 'nil') && x;
        out([kw(twice ? 'let ' : 'const '), name, ...(bare || (e.e === 'new' && e.of === 'node') ? [p(': '), typ(ty(x!))] : []), op(' = '), ...v, p(';')], stmtId);
        break;
      }
      case 'py': {
        const bare = e.e === 'new' && !e.args.length && x && e.of !== 'queue';
        out([name, ...(bare ? [p(': '), typ(ty(x))] : []), op(' = '), ...v], stmtId);
        break;
      }
      case 'go':
        out(e.e === 'nil' && x ? [kw('var '), name, p(' '), typ(ty(x))] : [name, op(' := '), ...(e.e === 'char' ? [typ('byte'), ...paren(v)] : v)], stmtId);
        break;
      case 'java':
      case 'cs':
        out([typ(ty(x ?? { k: 'int' })), p(' '), name, op(' = '), ...v, p(';')], stmtId);
        break;
      case 'php':
        out([name, op(' = '), ...v, p(';')], stmtId);
        break;
      case 'rust': {
        let changes = twice;
        if (grows) eachStmt(cur.body, (s) => (changes ||= touches(s, n)));
        const bare = e.e === 'new' && !e.args.length && x;
        const text = e.e === 'str' ? [typ('String'), p('::'), fnc(e.v ? 'from' : 'new'), ...paren(e.v ? ex(e) : [])] : v;
        const wide = e.e === 'int' || bare ? [p(': '), typ(ty(x!))] : [];
        const queue: Tok[] = e.e === 'new' && e.of === 'queue' && e.args.length ? [typ('VecDeque'), p('::'), fnc('from'), p('(['), ...join(e.args.map((y) => ex(y))), p('])')] : [];
        out([kw(changes ? 'let mut ' : 'let '), name, ...wide, op(' = '), ...(queue.length ? queue : text), p(';')], stmtId);
        break;
      }
    }
  };
  /** Does a statement change what is inside a name? Rust wants to know beforehand. */
  const touches = (s: Stmt, n: string): boolean => {
    const root = (e: Expr): string | null => (e.e === 'var' ? e.n : e.e === 'idx' || e.e === 'field' ? root(e.a) : null);
    if (s.s === 'assign' && s.to.e !== 'var' && root(s.to) === n) return true;
    if (s.s === 'swap' && (root(s.a) === n || root(s.b) === n)) return true;
    if (s.s === 'do' && s.m !== 'call' && root(s.a) === n) return true;
    let yes = false;
    for (const top of exprsOf(s))
      eachExpr(top, (e) => {
        if (e.e === 'meth' && e.m === 'pop' && root(e.a) === n) yes = true;
        if (e.e === 'call') e.args.forEach((x, i) => (yes ||= root(x) === n && !!info.touched.get(e.f)?.has(sigs.get(e.f)?.params[i]?.n ?? '')));
      });
    return yes;
  };

  const stmt = (s: Stmt): void => {
    switch (s.s) {
      case 'assign': {
        // Go takes an item off in two steps.
        if (lang === 'go' && s.v.e === 'meth' && s.v.m === 'pop') {
          const a = ex(s.v.a);
          const q = s.v.a.ty?.k === 'queue';
          const last: Tok[] = q ? [num('0')] : [fnc('len'), ...paren(a), op('-'), num('1')];
          out([...ex(s.to), op(s.decl ? ' := ' : ' = '), ...a, p('['), ...last, p(']')], s.id);
          out([...a, op(' = '), ...a, p('['), ...(q ? [num('1'), op(':')] : [op(':'), ...last]), p(']')], s.id);
          return;
        }
        let v = ex(s.v);
        if (lang === 'rust' && s.v.e === 'var' && s.v.ty?.k === 'str') v = [...v, p('.'), fnc('to_string'), p('()')];
        if (s.to.e === 'var' && s.decl) {
          declare(s.to.n, s.to.id, s.hint ?? s.v.ty, v, s.v, s.id);
          fillUp(s.to, s.v, s.id);
          return;
        }
        const text = s.to.ty?.k === 'str';
        if (lang === 'rust' && text && s.op === '+=') return void out([...ex(s.to), p('.'), fnc(s.v.ty?.k === 'char' ? 'push' : 'push_str'), p(s.v.ty?.k === 'char' ? '(' : '(&'), ...v, p(')'), p(';')], s.id);
        if (lang === 'go' && text && s.v.ty?.k === 'char') v = [typ('string'), ...paren(v)];
        const sign = lang === 'php' && text && s.op === '+=' ? '.=' : s.op;
        setTo(s.to, v, op(` ${sign} `, s.op === '=' ? undefined : s.id * -1), s.id, s.v);
        return;
      }
      case 'swap': {
        const [a, b] = [ex(s.a), ex(s.b)];
        if (lang === 'plain') return void out([kw('swap '), ...a, p(', '), ...b], s.id);
        if (lang === 'py' || lang === 'go') return void out([...a, p(', '), ...b, op(' = '), ...b, p(', '), ...a], s.id);
        if (lang === 'ts' || lang === 'php') return void out([p('['), ...a, p(', '), ...b, p(']'), op(' = '), p('['), ...b, p(', '), ...a, p('];')], s.id);
        if (lang === 'cs') return void out([p('('), ...a, p(', '), ...b, p(')'), op(' = '), p('('), ...b, p(', '), ...a, p(');')], s.id);
        if (lang === 'rust' && s.a.e === 'idx' && s.b.e === 'idx') return void out([...ex(s.a.a), p('.'), fnc('swap'), ...paren(join([ix(s.a.i), ix(s.b.i)])), p(';')], s.id);
        out([typ('int'), p(' '), va('temp'), op(' = '), ...a, p(';')], s.id);
        out([...a, op(' = '), ...b, p(';')], s.id);
        out([...b, op(' = '), va('temp'), p(';')], s.id);
        return;
      }
      case 'do': {
        const a = ex(s.a);
        if (s.m === 'call') return void out([...a, ...semi], s.id);
        const k = s.a.ty?.k;
        if (s.m === 'pop') {
          const q = k === 'queue';
          if (lang === 'go') return void out([...a, op(' = '), ...a, ...(q ? [p('['), num('1'), op(':'), p(']')] : [p('['), op(':'), fnc('len'), ...paren(a), op('-'), num('1'), p(']')])], s.id);
          const call = method({ id: s.id, e: 'meth', m: 'pop', a: s.a, args: [] });
          // Nobody looks at what comes out, so nothing has to be unwrapped.
          const plain = lang === 'ts' ? call.slice(0, -1) : lang === 'rust' ? call.slice(0, -3) : call;
          return void out([...plain, ...semi], s.id);
        }
        let v = ex(s.args[0]!);
        const dot = (n: string, amp = false) => out([...a, p('.'), fnc(n), p(amp ? '(&' : '('), ...v, p(')'), ...semi], s.id);
        if (lang === 'rust' && s.args[0]!.ty?.k === 'str' && s.args[0]!.e === 'var') v = [...v, p('.'), fnc('clone'), p('()')];
        if (s.m === 'push') {
          if (lang === 'go') return void out([...a, op(' = '), fnc('append'), ...paren(join([a, v]))], s.id);
          if (lang === 'php') return void out([...a, p('[]'), op(' = '), ...v, p(';')], s.id);
          const names: Record<string, string> = { plain: 'push', ts: 'push', py: 'append', java: k === 'stack' ? 'push' : 'add', cs: k === 'stack' ? 'Push' : k === 'queue' ? 'Enqueue' : 'Add', rust: k === 'queue' ? 'push_back' : 'push' };
          return void dot(names[lang]!);
        }
        if (s.m === 'add') {
          if (lang === 'go' || lang === 'php') return void out([...a, p('['), ...v, p(']'), op(' = '), kw('true'), ...semi], s.id);
          return void dot({ ts: 'add', py: 'add', java: 'add', cs: 'Add', rust: 'insert', plain: 'add' }[lang]);
        }
        if (lang === 'go') return void out([fnc('delete'), ...paren(join([a, v]))], s.id);
        if (lang === 'php') return void out([fnc('unset'), p('('), ...a, p('['), ...v, p(']);')], s.id);
        if (lang === 'py' && k === 'map') return void out([kw('del '), ...a, p('['), ...v, p(']')], s.id);
        dot({ ts: 'delete', py: 'discard', java: 'remove', cs: 'Remove', rust: 'remove', plain: 'remove' }[lang], lang === 'rust');
        return;
      }
      case 'if': {
        out([kw('if '), ...goHas(s.c), ...headOpen], s.id);
        inner(s.then);
        let rest: Stmt & { s: 'if' } = s;
        while (rest.els.length) {
          const shut: Tok[] = lang === 'plain' || lang === 'py' ? [] : [p('} ')];
          if (rest.elif && rest.els[0]!.s === 'if') {
            const next = rest.els[0] as Stmt & { s: 'if' };
            out([...shut, kw(lang === 'py' ? 'elif ' : lang === 'php' ? 'elseif ' : 'else if '), ...goHas(next.c), ...headOpen], next.id);
            inner(next.then);
            rest = next;
          } else {
            out([...shut, kw('else'), ...headOpen], rest.elsId);
            inner(rest.els);
            break;
          }
        }
        close();
        return;
      }
      case 'while':
        out([kw(lang === 'go' ? 'for ' : 'while '), ...curly(ex(s.c)), ...headOpen], s.id);
        inner(s.body);
        close();
        return;
      case 'range':
        range(s);
        inner(s.body);
        close();
        return;
      case 'each':
        each(s);
        inner(s.body);
        close();
        return;
      case 'return': {
        if (!s.v) return void out([kw('return'), ...semi], s.id);
        let v = ex(s.v);
        if (lang === 'go' && s.v.e === 'meth' && s.v.m === 'pop') v = [...ex(s.v.a), p('['), ...(s.v.a.ty?.k === 'queue' ? [num('0')] : [fnc('len'), ...paren(ex(s.v.a)), op('-'), num('1')]), p(']')];
        if (lang === 'java' && cur.ret.k === 'arr' && s.v.e === 'new' && s.v.of === 'list') v = [kw('new '), typ(ty(cur.ret)), p('{'), ...join(s.v.args.map((x) => ex(x))), p('}')];
        if (lang === 'cs' && cur.ret.k === 'arr' && s.v.e === 'new' && s.v.of === 'list') v = [kw('new '), typ(ty(cur.ret)), p(' { '), ...join(s.v.args.map((x) => ex(x))), p(' }')];
        if (lang === 'rust' && cur.ret.k === 'str' && (s.v.e === 'str' || (s.v.e === 'var' && cur.params.some((x) => x.n === (s.v as { n: string }).n)))) v = [...v, p('.'), fnc('to_string'), p('()')];
        out([kw('return '), ...v, ...semi], s.id);
        return;
      }
      case 'break':
      case 'continue':
        out([kw(s.s, s.id * -1), ...semi], s.id);
        return;
    }
  };
  /** Go and Java make an empty list first, and fill it in a second line. */
  const fillUp = (to: Expr, v: Expr, id: number) => {
    if (v.e !== 'new' || (v.of !== 'arr' && v.of !== 'grid')) return;
    const fill = v.of === 'arr' ? v.args[1]! : v.args[2]!;
    const zero = (fill.e === 'int' && fill.v === 0) || (fill.e === 'bool' && !fill.v);
    const n = ex(to);
    if (lang === 'go' && v.of === 'grid') {
      out([kw('for '), va('r'), op(' := '), kw('range '), ...n, p(' {')], id);
      ind++;
      out([...n, p('['), va('r'), p(']'), op(' = '), fnc('make'), ...paren(join([[typ(`[]${ty(fill.ty ?? { k: 'int' })}`)], ex(v.args[1]!)]))], id);
      ind--;
      out([p('}')]);
    } else if (zero) return;
    else if (lang === 'go') {
      out([kw('for '), va('k'), op(' := '), kw('range '), ...n, p(' {')], id);
      ind++;
      out([...n, p('['), va('k'), p(']'), op(' = '), ...ex(fill)], id);
      ind--;
      out([p('}')]);
    } else if (lang === 'java') out([typ('Arrays'), p('.'), fnc('fill'), ...paren(join([n, ex(fill)])), p(';')], id);
  };

  const range = (s: Stmt & { s: 'range' }) => {
    const v = va(vname(s.v));
    const from = ex(s.from);
    const to = ex(s.to);
    const cmp = s.down ? '>=' : s.incl ? '<=' : '<';
    const mark = s.down ? undefined : s.opId;
    if (lang === 'plain') return void out([kw('for '), v, kw(' from '), ...from, kw(s.down ? ' down to ' : s.incl ? ' up to and with ' : ' up to ', mark), ...to, ...(s.step ? [kw(' step '), ...ex(s.step)] : [])], s.id);
    if (lang === 'py') {
      // Python's range always stops before its end.
      const one = (e: Expr, sign: '+' | '-'): Tok[] => (e.e === 'int' ? [num(String(e.v + (sign === '+' ? 1 : -1)), mark ?? e.id)] : [...ex(e, 9), op(` ${sign} `, mark), num('1', mark)]);
      const end = s.down ? one(s.to, '-') : s.incl ? one(s.to, '+') : to;
      const by: Tok[][] = s.down ? [[num('-1')]] : s.step ? [ex(s.step)] : [];
      const zero = s.from.e === 'int' && s.from.v === 0 && !by.length;
      return void out([kw('for '), v, kw(' in '), fnc('range', mark), ...paren(join([...(zero ? [] : [from]), end, ...by])), p(':')], s.id);
    }
    if (lang === 'rust') {
      const rg: Tok[] = s.down ? [...ex(s.to, 5), op('..='), ...ex(s.from, 5)] : [...ex(s.from, 5), op(s.incl ? '..=' : '..', mark), ...ex(s.to, 5)];
      const by: Tok[] = s.down ? [p('.'), fnc('rev'), p('()')] : s.step ? [p('.'), fnc('step_by'), ...paren(ix(s.step))] : [];
      return void out([kw('for '), v, kw(' in '), ...(by.length ? [...paren(rg), ...by] : rg), p(' {')], s.id);
    }
    const first: Tok[] = lang === 'ts' ? [kw('let '), v, op(' = ')] : lang === 'go' ? [v, op(' := ')] : lang === 'php' ? [v, op(' = ')] : [typ('int'), p(' '), v, op(' = ')];
    const by: Tok[] = s.step ? [v, op(s.down ? ' -= ' : ' += '), ...ex(s.step)] : [v, op(s.down ? '--' : '++')];
    const all = [...first, ...from, p('; '), v, op(` ${cmp} `, mark), ...to, p('; '), ...by];
    out([kw('for '), ...curly(all), p(' {')], s.id);
  };

  const each = (s: Stmt & { s: 'each' }) => {
    const v = va(vname(s.v));
    const of = ex(s.of);
    const k = s.of.ty?.k;
    const el = s.of.ty && 'key' in s.of.ty ? s.of.ty.key : s.of.ty && 'of' in s.of.ty ? s.of.ty.of : ({ k: 'char' } as Ty);
    const text = k === 'str';
    switch (lang) {
      case 'plain':
        return void out([kw('for each '), v, kw(' in '), ...of], s.id);
      case 'py':
        return void out([kw('for '), v, kw(' in '), ...of, p(':')], s.id);
      case 'ts':
        return void out([kw('for '), p('('), kw('const '), v, kw(' of '), ...of, ...(k === 'map' ? [p('.'), fnc('keys'), p('()')] : []), p(') {')], s.id);
      case 'go':
        return void out([kw('for '), ...(k === 'map' || k === 'set' ? [v] : [va('_'), p(', '), v]), op(' := '), kw('range '), ...(text ? [typ('[]byte'), ...paren(of)] : of), p(' {')], s.id);
      case 'java':
        return void out([kw('for '), p('('), typ(ty(el)), p(' '), v, op(' : '), ...of, ...(text ? [p('.'), fnc('toCharArray'), p('()')] : k === 'map' ? [p('.'), fnc('keySet'), p('()')] : []), p(') {')], s.id);
      case 'cs':
        return void out([kw('foreach '), p('('), kw('var '), v, kw(' in '), ...of, ...(k === 'map' ? [p('.'), va('Keys')] : []), p(') {')], s.id);
      case 'php':
        return void out([kw('foreach '), p('('), ...(text ? [fnc('str_split'), ...paren(of)] : k === 'map' || k === 'set' ? [fnc('array_keys'), ...paren(of)] : of), kw(' as '), v, p(') {')], s.id);
      case 'rust': {
        const plainEl = el.k === 'int' || el.k === 'bool' || el.k === 'char';
        const own = k === 'map' || (s.of.e === 'var' && refs.has(s.of.n) && !chars.has(s.of.n));
        if (!plainEl) refs.add(s.v);
        if (text && !(s.of.e === 'var' && chars.has(s.of.n))) return void out([kw('for '), v, kw(' in '), ...of, p('.'), fnc('chars'), p('() {')], s.id);
        return void out([kw('for '), ...(plainEl ? [op('&')] : []), v, kw(' in '), ...(own ? [] : [op('&')]), ...of, ...(k === 'map' ? [p('.'), fnc('keys'), p('()')] : []), p(' {')], s.id);
      }
    }
  };

  /* ------------------------------------------------------------ functions */

  prog.fns.forEach((f, n) => {
    cur = f;
    chars = new Set();
    refs = new Set(f.params.map((x) => x.n));
    if (n) out([]);
    const mine = info.touched.get(f.name)!;
    const params = f.params.map((x): Tok[] => {
      const name = va(vname(x.n));
      const ch = mine.has(x.n);
      switch (lang) {
        case 'plain':
          return [name];
        case 'ts':
        case 'py':
          return [name, p(': '), typ(ty(x.ty))];
        case 'go':
          return [name, p(' '), typ(ty(x.ty))];
        case 'java':
        case 'cs':
          return [typ(ty(x.ty)), p(' '), name];
        case 'php':
          return [typ(ty(x.ty)), p(ch && 'of' in x.ty ? ' &' : ' '), name];
        case 'rust': {
          const inn = x.ty;
          const shape = inn.k === 'str' ? '&str' : inn.k === 'arr' ? `&${ch ? 'mut ' : ''}[${ty(inn.of)}]` : 'of' in inn ? `&${ch ? 'mut ' : ''}${ty(inn)}` : ty(inn);
          return [...(info.changed.has(x.n) && !('of' in inn) ? [kw('mut ')] : []), name, p(': '), typ(shape)];
        }
      }
    });
    if (arena && needsArena(f.name)) params.unshift([va('nodes'), p(': '), typ(makesNodes.has(f.name) ? '&mut Vec<Node>' : changesNodes.has(f.name) ? '&mut [Node]' : '&[Node]')]);
    const name = fnc(fname(f.name));
    const list = paren(join(params));
    const ret = ty(f.ret);
    const none = f.ret.k === 'void';
    const heads: Record<LangId, Tok[]> = {
      plain: [kw('function '), name, ...list],
      ts: [kw('function '), name, ...list, p(': '), typ(ret), p(' {')],
      py: [kw('def '), name, ...list, op(' -> '), typ(ret), p(':')],
      go: [kw('func '), name, ...list, ...(none ? [] : [p(' '), typ(ret)]), p(' {')],
      java: [kw('static '), typ(ret), p(' '), name, ...list, p(' {')],
      cs: [kw('static '), typ(ret), p(' '), name, ...list, p(' {')],
      php: [kw('function '), name, ...list, p(': '), typ(ret), p(' {')],
      rust: [kw('fn '), name, ...list, ...(none ? [] : [op(' -> '), typ(ret)]), p(' {')],
    };
    out(heads[lang]);
    if (lang === 'rust') {
      for (const x of f.params) {
        if (x.ty.k !== 'str') continue;
        let byPlace = false;
        eachStmt(f.body, (s) => exprsOf(s).forEach((top) => eachExpr(top, (e) => (byPlace ||= (e.e === 'idx' || e.e === 'len' || (e.e === 'meth' && e.m === 'slice')) && e.a.e === 'var' && e.a.n === x.n))));
        if (!byPlace) continue;
        chars.add(x.n);
        ind++;
        const v = va(vname(x.n));
        out([kw('let '), v, p(': '), typ('Vec<char>'), op(' = '), v, p('.'), fnc('chars'), p('().'), fnc('collect'), p('();')]);
        ind--;
      }
    }
    inner(f.body);
    close();
  });
  return lines;
}

export const text = (lines: Line[], width = 4): string => lines.map((l) => ' '.repeat(l.ind * width) + l.toks.map((x) => x.s).join('')).join('\n');
