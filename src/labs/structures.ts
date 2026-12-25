import { int, lab, pick, shuffle, some, type Cell, type Edge, type Node, type Tone } from './lab.ts';

/* ---------------------------------------------------------- linked list */

interface Chain {
  vals: number[];
  at: number;
  v: number;
  mode: 'insert' | 'remove';
  step: number;
}
export const linkedList = lab<Chain>({
  id: 'linkedList',
  title: 'Rewire the chain',
  start: (r) => ({ vals: some(r, 4, 10, 60), at: int(r, 0, 2), v: int(r, 61, 99), mode: 'insert', step: 0 }),
  ask(s) {
    const [p, n] = [s.vals[s.at], s.vals[s.at + 1]];
    if (s.mode === 'insert') return s.step === 0 ? `Put ${s.v} between ${p} and ${n}. There are two arrows to change. Which one first?` : 'And now the other one.';
    return `Now take ${s.v} out again. One arrow is enough. Which one?`;
  },
  scene(s) {
    const xs = [10, 36, 62, 88];
    const nodes: Node[] = s.vals.map((v, i) => ({ id: `v${i}`, x: xs[i]!, y: 14, text: String(v), shape: 'box' }));
    const inIt = s.mode === 'remove' || s.step > 0;
    nodes.push({ id: 'new', x: (xs[s.at]! + xs[s.at + 1]!) / 2, y: 46, text: String(s.v), shape: 'box', tone: 'gold' });
    const linked = s.mode === 'remove';
    const edges: Edge[] = [];
    for (let i = 0; i < 3; i++) if (!(i === s.at && linked)) edges.push({ a: `v${i}`, b: `v${i + 1}`, arrow: true });
    if (inIt) edges.push({ a: 'new', b: `v${s.at + 1}`, arrow: true, tone: 'on' });
    if (linked) edges.push({ a: `v${s.at}`, b: 'new', arrow: true, tone: 'on' });
    const [p, n] = [s.vals[s.at], s.vals[s.at + 1]];
    return {
      h: 60,
      nodes,
      edges,
      buttons: s.mode === 'insert' ? [{ id: 'prev', text: `Arrow of ${p} to ${s.v}` }, { id: 'new', text: `Arrow of ${s.v} to ${n}` }] : [{ id: 'skip', text: `Arrow of ${p} to ${n}` }, { id: 'back', text: `Arrow of ${s.v} to ${p}` }, { id: 'nil', text: `Arrow of ${p} to nothing` }],
    };
  },
  right: (s) => (s.mode === 'insert' ? [s.step ? 'prev' : 'new'] : ['skip']),
  next: (s, id) => (id === 'new' ? { ...s, step: 1 } : id === 'prev' ? { ...s, mode: 'remove', step: 0 } : { ...s, step: 9 }),
  why(s, id) {
    if (s.mode === 'insert') return s.step ? `${s.v} already points to the right place.` : `If ${s.vals[s.at]} lets go first, nobody knows any more where ${s.vals[s.at + 1]} is, and the rest of the chain is lost. Hold on with the new one first.`;
    return id === 'nil' ? 'That would cut off everything behind it.' : 'That makes a circle. A walk along this chain would never end.';
  },
  done: (s) => s.step === 9,
  end: () => 'Two arrows, no matter how long the chain is. An array would have had to move everything behind it. But to find the place you had to walk, and an array can jump.',
});

/* --------------------------------------------------------------- stack */

interface Brackets {
  text: string;
  i: number;
  stack: string[];
  end: '' | 'ok' | 'bad';
}
const MATCH: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
export const brackets = lab<Brackets>({
  id: 'brackets',
  title: 'Brackets on a stack',
  start: (r) => ({ text: pick(r, ['([]{})', '{[()]}', '([)]', '(()', '{[]}()', '[(])', '())']), i: 0, stack: [], end: '' }),
  ask: (s) => (s.i < s.text.length ? `Next is ${s.text[s.i]}. What do you do?` : `The text is over. ${s.stack.length ? 'Something is still on the stack.' : 'The stack is empty.'} Is it correct?`),
  scene: (s) => ({
    rows: [
      { label: 'Text', tight: true, cells: [...s.text].map((c, i) => ({ text: c, tone: i === s.i ? 'on' : i < s.i ? 'dim' : undefined })) },
      { label: 'Stack, top on the right', tight: true, cells: s.stack.length ? s.stack.map((c, i) => ({ text: c, tone: i === s.stack.length - 1 ? 'gold' : undefined })) : [{ text: 'empty', tone: 'dim' }] },
    ],
    buttons: s.i < s.text.length ? [{ id: 'push', text: 'Put it on the stack' }, { id: 'pop', text: 'It fits the top, take that off' }, { id: 'bad', text: 'It does not fit: wrong' }] : [{ id: 'ok', text: 'Correct' }, { id: 'bad', text: 'Wrong' }],
  }),
  right(s) {
    if (s.i >= s.text.length) return [s.stack.length ? 'bad' : 'ok'];
    const c = s.text[s.i]!;
    return ['([{'.includes(c) ? 'push' : s.stack.at(-1) === MATCH[c] ? 'pop' : 'bad'];
  },
  next(s, id) {
    if (id === 'push') return { ...s, i: s.i + 1, stack: [...s.stack, s.text[s.i]!] };
    if (id === 'pop') return { ...s, i: s.i + 1, stack: s.stack.slice(0, -1) };
    return { ...s, end: id as 'ok' };
  },
  why(s) {
    if (s.i >= s.text.length) return s.stack.length ? `${s.stack.join(' ')} was opened and never closed.` : 'Everything that was opened has been closed.';
    const c = s.text[s.i]!;
    if ('([{'.includes(c)) return `${c} opens something. Remember it until its partner comes.`;
    return s.stack.length ? `${c} needs ${MATCH[c]} on top. On top is ${s.stack.at(-1)}.` : `${c} closes something, but nothing is open.`;
  },
  done: (s) => s.end !== '',
  end: (s) => `${s.text} is ${s.end === 'ok' ? 'correct' : 'wrong'}. Every compiler, JSON parser and calculator does this. The last thing that was opened has to be closed first, and that is what a stack is.`,
});

/* ----------------------------------------------------------- hash table */

interface Hash {
  keys: string[];
  i: number;
  size: number;
  table: string[][];
  grow: boolean;
  look: string | null;
}
const letters = (k: string) => [...k].reduce((a, c) => a + c.charCodeAt(0) - 96, 0);
export const hashTable = lab<Hash>({
  id: 'hashTable',
  title: 'Straight to the drawer',
  start(r) {
    const keys = shuffle(r, ['rice', 'egg', 'milk', 'soap', 'fish', 'salt', 'load', 'corn', 'tea', 'ice']).slice(0, 5);
    return { keys, i: 0, size: 5, table: Array.from({ length: 5 }, () => []), grow: false, look: pick(r, keys.slice(0, 4)) };
  },
  ask(s) {
    if (s.i < 4) return `Put "${s.keys[s.i]}" away. Its letters add up to ${letters(s.keys[s.i]!)}. Take the rest after dividing by ${s.size}.`;
    if (!s.grow) return `Now find "${s.look}". Its letters add up to ${letters(s.look!)}. Which drawer do you open?`;
    return '';
  },
  scene: (s) => ({
    rows: [
      ...s.table.map((d, i) => ({ cells: [{ id: `d${i}`, text: `${i}`, tone: 'gold' as Tone }, ...d.map((k): Cell => ({ text: k, tone: s.grow && k === s.look ? 'ok' : undefined }))] })),
    ],
    facts: s.i < 4 ? [[`${letters(s.keys[s.i]!)} : ${s.size}`, `rest ?`]] : [[`${letters(s.look!)} : ${s.size}`, 'rest ?']],
  }),
  right: (s) => [`d${letters(s.i < 4 ? s.keys[s.i]! : s.look!) % s.size}`],
  next(s) {
    if (s.i >= 4) return { ...s, grow: true };
    const at = letters(s.keys[s.i]!) % s.size;
    return { ...s, i: s.i + 1, table: s.table.map((d, k) => (k === at ? [...d, s.keys[s.i]!] : d)) };
  },
  why(s) {
    const n = letters(s.i < 4 ? s.keys[s.i]! : s.look!);
    return `${n} = ${Math.floor(n / s.size)} times ${s.size}, and ${n % s.size} is left. So it is drawer ${n % s.size}.`;
  },
  done: (s) => s.grow,
  end(s) {
    const full = Math.max(...s.table.map((d) => d.length));
    return `One calculation, one drawer, no search. ${full > 1 ? `Two keys met in the same drawer. That is a collision, and it is normal: you compare the few keys in there.` : 'No two keys met this time. When they do, it is called a collision, and both simply share the drawer.'} When the drawers get too full, the table doubles and everything moves to its new place.`;
  },
});

/* ---------------------------------------------------- binary search tree */

interface Bst {
  tree: T | null;
  todo: number[];
  at: string;
  n: number;
  path: string[];
}
interface T {
  v: number;
  l: T | null;
  r: T | null;
}
const put = (t: T | null, v: number): T => (!t ? { v, l: null, r: null } : v < t.v ? { ...t, l: put(t.l, v) } : { ...t, r: put(t.r, v) });
const walk = (t: T | null, path: string): T | null => [...path].reduce<T | null>((a, c) => (a ? (c === 'l' ? a.l : a.r) : null), t);
/** Where the nodes of a tree stand. The name of a node is the way to it. */
export function treeScene(t: T | null, tone: (path: string) => Tone | undefined, free = false, tap = true): { nodes: Node[]; edges: Edge[]; h: number } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  let deep = 0;
  const go = (n: T | null, path: string, x: number, wide: number) => {
    const y = 9 + path.length * 17;
    if (!n) {
      if (free && path) {
        nodes.push({ id: `t${path}`, x, y, text: '', tone: 'dim' });
        edges.push({ a: `t${path.slice(0, -1)}`, b: `t${path}`, tone: 'dim' });
        deep = Math.max(deep, path.length);
      }
      return;
    }
    deep = Math.max(deep, path.length);
    nodes.push({ id: `t${path}`, x, y, text: String(n.v), tone: tone(path) });
    if (path) edges.push({ a: `t${path.slice(0, -1)}`, b: `t${path}` });
    go(n.l, `${path}l`, x - wide, wide / 2);
    go(n.r, `${path}r`, x + wide, wide / 2);
  };
  go(t, '', 50, 24);
  void tap;
  return { nodes, edges, h: 18 + deep * 17 };
}
export const searchTree = lab<Bst>({
  id: 'searchTree',
  title: 'Left is smaller',
  start(r) {
    const todo = some(r, 6, 10, 90);
    const mid = [...todo].sort((a, b) => a - b)[3]!;
    const list = [mid, ...todo.filter((x) => x !== mid)];
    return { tree: put(null, list[0]!), todo: list.slice(1), at: '', n: 0, path: [] };
  },
  ask(s) {
    const v = s.todo[0]!;
    const n = walk(s.tree, s.at)!;
    return `Bring ${v} to its place. You stand at ${n.v}. Tap where it goes.`;
  },
  scene(s) {
    const t = treeScene(s.tree, (p) => (p === s.at ? 'on' : s.at.startsWith(p) ? 'gold' : undefined), true);
    return { ...t, facts: [['Next', s.todo.join(', ')]] };
  },
  right(s) {
    const n = walk(s.tree, s.at)!;
    return [`t${s.at}${s.todo[0]! < n.v ? 'l' : 'r'}`];
  },
  next(s, id) {
    const to = id.slice(1);
    if (walk(s.tree, to)) return { ...s, at: to };
    return { ...s, tree: put(s.tree, s.todo[0]!), todo: s.todo.slice(1), at: '', n: s.n + 1 };
  },
  why(s) {
    const n = walk(s.tree, s.at)!;
    return `${s.todo[0]} is ${s.todo[0]! < n.v ? 'smaller' : 'bigger'} than ${n.v}, so it goes ${s.todo[0]! < n.v ? 'left' : 'right'}. One step at a time.`;
  },
  done: (s) => !s.todo.length,
  end: () => 'Each step throws away one side of the tree. If the tree is bushy, a million numbers are about 20 steps deep. If the numbers arrive sorted, it grows into one long branch and is no better than a list.',
});

interface Rot {
  kind: number;
  step: number;
}
const ROT: { t: T; bad: string; top: string; text: string; after: T }[] = [
  { t: put(put(put(null, 50), 30), 20), bad: '', top: 'l', text: 'the left side is two levels deeper', after: put(put(put(null, 30), 20), 50) },
  { t: put(put(put(null, 20), 30), 50), bad: '', top: 'r', text: 'the right side is two levels deeper', after: put(put(put(null, 30), 20), 50) },
  { t: [60, 40, 70, 30, 10].reduce<T | null>(put, null)!, bad: 'l', top: 'll', text: 'its left side is two levels deeper than its right side', after: [60, 30, 70, 10, 40].reduce<T | null>(put, null)! },
  { t: [40, 20, 60, 70, 80].reduce<T | null>(put, null)!, bad: 'r', top: 'rr', text: 'its right side is two levels deeper than its left side', after: [40, 20, 70, 60, 80].reduce<T | null>(put, null)! },
];
export const rotation = lab<Rot>({
  id: 'rotation',
  title: 'Keep the tree short',
  start: (r) => ({ kind: int(r, 0, 3), step: 0 }),
  ask: (s) => (s.step === 0 ? 'One node is out of balance: its sides differ by two levels. Which one?' : 'Rotate: which of its children moves up and takes its place?'),
  scene: (s) => treeScene(s.step > 1 ? ROT[s.kind]!.after : ROT[s.kind]!.t, (p) => (s.step === 1 && p === ROT[s.kind]!.bad ? 'bad' : s.step > 1 ? 'ok' : undefined)),
  right: (s) => [`t${s.step ? ROT[s.kind]!.top : ROT[s.kind]!.bad}`],
  next: (s) => ({ ...s, step: s.step + 1 }),
  why: (s) => (s.step ? 'The child on the heavy side moves up. The old one becomes its other child.' : 'Count the levels on both sides of each node, from the bottom up. The lowest node that differs by two is the one.'),
  done: (s) => s.step > 1,
  end: (s) => `${walk(ROT[s.kind]!.t, ROT[s.kind]!.bad)!.v} was too heavy: ${ROT[s.kind]!.text}. One rotation, and left is still smaller, right is still bigger. AVL and red-black trees do this after every change, so they never turn into a long branch.`,
});

/* ---------------------------------------------------------------- heap */

interface Heap {
  a: number[];
  mode: 'push' | 'pop';
  i: number;
  step: 'go' | 'end';
}
const heapScene = (s: Heap): { nodes: Node[]; edges: Edge[]; h: number } => {
  const nodes = s.a.map((v, i): Node => {
    const d = Math.floor(Math.log2(i + 1));
    const n = i + 1 - 2 ** d;
    return { id: `h${i}`, x: (100 / 2 ** d) * (n + 0.5), y: 9 + d * 18, text: String(v), sub: String(i), tone: i === s.i ? 'on' : undefined };
  });
  return { nodes, edges: s.a.slice(1).map((_, i) => ({ a: `h${Math.floor(i / 2)}`, b: `h${i + 1}` })), h: 20 + Math.floor(Math.log2(s.a.length)) * 18 };
};
export const heapLab = lab<Heap>({
  id: 'heap',
  title: 'The smallest on top',
  start(r) {
    const a = some(r, 6, 5, 80).sort((x, y) => x - y);
    const h = [a[0]!, a[2]!, a[1]!, a[5]!, a[3]!, a[4]!];
    return { a: [...h, int(r, 1, 4)], mode: 'push', i: 6, step: 'go' };
  },
  ask: (s) => (s.mode === 'push' ? `${s.a[s.i]} arrived at the end. No child may be smaller than its parent. Swap it with its parent, or leave it?` : `The smallest was taken out, and the last one jumped to the top. ${s.a[s.i]} has to sink. With which child do you swap it?`),
  scene: (s) => ({ ...heapScene(s), buttons: [{ id: 'stop', text: 'It is fine here' }] }),
  right(s) {
    if (s.mode === 'push') {
      const p = Math.floor((s.i - 1) / 2);
      return [s.i > 0 && s.a[p]! > s.a[s.i]! ? `h${p}` : 'stop'];
    }
    const kids = [2 * s.i + 1, 2 * s.i + 2].filter((k) => k < s.a.length);
    const best = kids.sort((x, y) => s.a[x]! - s.a[y]!)[0];
    return [best !== undefined && s.a[best]! < s.a[s.i]! ? `h${best}` : 'stop'];
  },
  next(s, id) {
    if (id === 'stop') {
      if (s.mode === 'pop') return { ...s, step: 'end' };
      return { a: [s.a.at(-1)!, ...s.a.slice(1, -1)], mode: 'pop', i: 0, step: 'go' };
    }
    const k = Number(id.slice(1));
    const a = [...s.a];
    [a[k], a[s.i]] = [a[s.i]!, a[k]!];
    return { ...s, a, i: k };
  },
  why(s, id) {
    if (s.mode === 'push') return id === 'stop' ? `Its parent is ${s.a[Math.floor((s.i - 1) / 2)]}, which is bigger. That is not allowed.` : s.i === 0 ? 'It is already at the top.' : 'A new number only ever swaps with its own parent.';
    const kids = [2 * s.i + 1, 2 * s.i + 2].filter((k) => k < s.a.length);
    if (!kids.length) return 'It has no children any more.';
    return `Its ${kids.length > 1 ? 'children are' : 'child is'} ${kids.map((k) => s.a[k]).join(' and ')}. It swaps with the smaller one, and only if that is smaller than ${s.a[s.i]}.`;
  },
  done: (s) => s.step === 'end',
  end: () => 'In and out both take at most one step per level. The smallest is always on top, but the rest is not sorted, and that is why it is so cheap. Job queues, timers and Dijkstra all run on heaps.',
});

/* ---------------------------------------------------------------- trie */

interface Trie {
  words: string[];
  w: number;
  at: string;
  have: string[];
}
export const trie = lab<Trie>({
  id: 'trie',
  title: 'A tree of letters',
  start: (r) => ({ words: pick(r, [['car', 'cat', 'cap', 'dog'], ['load', 'loan', 'low', 'egg'], ['tin', 'tip', 'to', 'sun'], ['bus', 'but', 'bun', 'taxi'.slice(0, 3)]]), w: 0, at: '', have: [''] }),
  ask(s) {
    const c = s.words[s.w]![s.at.length]!;
    return `Add "${s.words[s.w]}". You are ${s.at ? `at "${s.at}"` : 'at the root'} and need "${c}". Is there already a branch for it?`;
  },
  scene(s) {
    const depth = Math.max(...s.have.map((x) => x.length));
    const leaves = s.have.filter((x) => !s.have.some((y) => y !== x && y.startsWith(x)));
    const xs = new Map<string, number>();
    leaves.sort().forEach((l, i) => xs.set(l, ((i + 0.5) / leaves.length) * 100));
    for (const p of [...s.have].sort((a, b) => b.length - a.length)) {
      if (xs.has(p)) continue;
      const kids = s.have.filter((y) => y.length === p.length + 1 && y.startsWith(p)).map((y) => xs.get(y)!);
      xs.set(p, kids.reduce((a, b) => a + b, 0) / kids.length);
    }
    return {
      h: 20 + depth * 17,
      nodes: s.have.map((p) => ({ id: `p${p}`, x: xs.get(p)!, y: 9 + p.length * 17, text: p.at(-1) ?? 'root', tone: p === s.at ? 'on' : s.words.slice(0, s.w).includes(p) ? 'gold' : undefined })),
      edges: s.have.filter(Boolean).map((p) => ({ a: `p${p.slice(0, -1)}`, b: `p${p}` })),
      buttons: [{ id: 'new', text: 'No, grow a new branch' }],
      facts: [['Words', s.words.map((w, i) => (i < s.w ? `${w} (in)` : w)).join(', ')]],
    };
  },
  right(s) {
    const to = s.words[s.w]!.slice(0, s.at.length + 1);
    return [s.have.includes(to) ? `p${to}` : 'new'];
  },
  next(s, id) {
    const word = s.words[s.w]!;
    const to = word.slice(0, s.at.length + 1);
    const have = id === 'new' ? [...s.have, to] : s.have;
    return to === word ? { ...s, have, w: s.w + 1, at: '' } : { ...s, have, at: to };
  },
  why(s) {
    const to = s.words[s.w]!.slice(0, s.at.length + 1);
    return s.have.includes(to) ? `"${to}" is already there. Walk down that branch, the beginning is shared.` : `Nothing starts with "${to}" yet, so it needs a new branch.`;
  },
  done: (s) => s.w >= s.words.length,
  end: () => 'Words with the same beginning share their way. To find everything that starts with "ca" you walk two steps and collect what hangs below. That is how suggestions and route tables work.',
});

/* --------------------------------------------------------------- bloom */

interface Bloom {
  bits: boolean[];
  words: { w: string; h: number[] }[];
  i: number;
  k: number;
  ask: { w: string; h: number[]; in: boolean }[];
  q: number;
}
const h1 = (w: string) => [...w].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 12;
const h2 = (w: string) => [...w].reduce((a, c) => (a * 17 + c.charCodeAt(0)) % 991, 3) % 12;
const both = (w: string) => (h1(w) === h2(w) ? [h1(w), (h2(w) + 1) % 12] : [h1(w), h2(w)]);
export const bloom = lab<Bloom>({
  id: 'bloom',
  title: 'Maybe, or surely not',
  start(r) {
    const pool = shuffle(r, ['ana', 'ben', 'carlo', 'dina', 'edgar', 'fe', 'gino', 'hana', 'ivan', 'joy', 'karl', 'liza', 'mara', 'noel', 'olive', 'paolo']);
    const words = pool.slice(0, 3).map((w) => ({ w, h: both(w) }));
    const on = new Set(words.flatMap((x) => x.h));
    const rest = pool.slice(3).map((w) => ({ w, h: both(w), in: false }));
    const no = rest.find((x) => x.h.some((b) => !on.has(b)))!;
    const trick = rest.find((x) => x.h.every((b) => on.has(b)));
    return { bits: Array(12).fill(false), words, i: 0, k: 0, ask: [no, { ...words[int(r, 0, 2)]!, in: true }, ...(trick ? [trick] : [])], q: 0 };
  },
  ask(s) {
    if (s.i < 3) return `Remember "${s.words[s.i]!.w}". Its two hashes are ${s.words[s.i]!.h.join(' and ')}. Switch on bit ${s.words[s.i]!.h[s.k]}.`;
    const a = s.ask[s.q]!;
    return `Was "${a.w}" ever added? Its hashes are ${a.h.join(' and ')}.`;
  },
  scene: (s) => ({
    rows: [0, 1].map((k) => ({ tight: true, cells: s.bits.slice(k * 6, k * 6 + 6).map((b, i): Cell => ({ id: s.i < 3 ? `b${k * 6 + i}` : undefined, text: b ? '1' : '0', sub: String(k * 6 + i), tone: b ? 'on' : undefined })) })),
    buttons: s.i < 3 ? [] : [{ id: 'no', text: 'Surely not' }, { id: 'maybe', text: 'Maybe' }],
  }),
  right(s) {
    if (s.i < 3) return [`b${s.words[s.i]!.h[s.k]}`];
    return [s.ask[s.q]!.h.every((b) => s.bits[b]) ? 'maybe' : 'no'];
  },
  next(s) {
    if (s.i >= 3) return { ...s, q: s.q + 1 };
    const bit = s.words[s.i]!.h[s.k]!;
    return { ...s, bits: s.bits.map((b, n) => b || n === bit), k: s.k ? 0 : 1, i: s.i + (s.k ? 1 : 0) };
  },
  why(s) {
    if (s.i < 3) return `The hash says which bit. Look at the small numbers below the boxes.`;
    const a = s.ask[s.q]!;
    const off = a.h.filter((b) => !s.bits[b]);
    return off.length ? `Bit ${off[0]} is off. If "${a.w}" had been added, it would be on.` : 'Both bits are on. But others may have switched them on, so you can only say maybe.';
  },
  done: (s) => s.i >= 3 && s.q >= s.ask.length,
  end: (s) => `${s.ask.length > 2 ? `"${s.ask[2]!.w}" was never added, and still both bits were on. That is a false alarm. ` : ''}A Bloom filter never forgets anything it has seen, but sometimes it thinks it saw something. A few bits per item are enough to spare a database most lookups for things that do not exist.`,
});

export const STRUCT = [linkedList, brackets, hashTable, searchTree, rotation, heapLab, trie, bloom];
