import { int, lab, pick, shuffle, type Cell, type Edge, type Node, type Row, type Scene } from './lab.ts';

/* --------------------------------------------------------- truth table */

interface Truth {
  text: string;
  names: string[];
  f: (...v: boolean[]) => boolean;
  got: boolean[];
}
const RULES: [string, string[], (...v: boolean[]) => boolean][] = [
  ['A and not B', ['A', 'B'], (a, b) => a! && !b],
  ['not (A and B)', ['A', 'B'], (a, b) => !(a && b)],
  ['not A or B', ['A', 'B'], (a, b) => !a || b!],
  ['(A or B) and not C', ['A', 'B', 'C'], (a, b, c) => (a! || b!) && !c],
  ['A and (B or C)', ['A', 'B', 'C'], (a, b, c) => a! && (b! || c!)],
  ['A or B and C', ['A', 'B', 'C'], (a, b, c) => a! || (b! && c!)],
];
const rowOf = (i: number, n: number) => Array.from({ length: n }, (_, k) => ((i >> (n - 1 - k)) & 1) === 1);
export const truth = lab<Truth>({
  id: 'truth',
  title: 'Every case there is',
  start(r) {
    const [text, names, f] = pick(r, RULES);
    return { text, names, f, got: [] };
  },
  ask(s) {
    const v = rowOf(s.got.length, s.names.length);
    return `${s.names.map((n, i) => `${n} is ${v[i] ? 'true' : 'false'}`).join(', ')}. What is ${s.text}?`;
  },
  scene(s) {
    const n = s.names.length;
    const cell = (b: boolean): Cell => ({ text: b ? 'true' : 'false', tone: b ? 'ok' : 'dim' });
    return {
      facts: [['Rule', s.text]],
      rows: [
        { cells: [...s.names, 'result'].map((x): Cell => ({ text: x, tone: 'gold' })) },
        ...Array.from({ length: Math.min(2 ** n, s.got.length + 1) }, (_, i): Row => ({ cells: [...rowOf(i, n).map(cell), i < s.got.length ? cell(s.got[i]!) : { text: '?', tone: 'wait' }] })),
      ],
      buttons: [{ id: 'yes', text: 'true' }, { id: 'no', text: 'false' }],
    };
  },
  right: (s) => [s.f(...rowOf(s.got.length, s.names.length)) ? 'yes' : 'no'],
  next: (s, id) => ({ ...s, got: [...s.got, id === 'yes'] }),
  why: () => 'First what is in the brackets, then "not", then "and", and "or" comes last. Put the values in one by one.',
  done: (s) => s.got.length >= 2 ** s.names.length,
  end: (s) => `${2 ** s.names.length} rows, because every new name doubles the cases. ${s.text === 'A or B and C' ? 'And comes before or, as times comes before plus. ' : ''}If you do not trust a condition in your code, make such a table. It takes two minutes, and after that you know.`,
});

/* ---------------------------------------------------- finite automaton */

type Q = 'start' | 'digits' | 'dot' | 'one' | 'two' | 'error';
const JUMP: Record<Q, { digit: Q; dot: Q }> = {
  start: { digit: 'digits', dot: 'error' },
  digits: { digit: 'digits', dot: 'dot' },
  dot: { digit: 'one', dot: 'error' },
  one: { digit: 'two', dot: 'error' },
  two: { digit: 'error', dot: 'error' },
  error: { digit: 'error', dot: 'error' },
};
interface Auto {
  text: string;
  i: number;
  at: Q;
  said: boolean;
}
const step = (q: Q, c: string): Q => (/\d/.test(c) ? JUMP[q].digit : c === '.' ? JUMP[q].dot : 'error');
export const automaton = lab<Auto>({
  id: 'automaton',
  title: 'Is that a price?',
  start: (r) => ({ text: pick(r, ['12.50', '7', '4.99', '120', '.50', '12.5', '3.', '1.234', '1x', '0.05', '9.9.9']), i: 0, at: 'start', said: false }),
  ask: (s) => (s.i < s.text.length ? `The next sign is "${s.text[s.i]}". Where does the machine jump to?` : `The text is over, and the machine is at "${s.at}". Is "${s.text}" a price?`),
  scene(s) {
    const n = (id: Q, x: number, y: number, good = false): Node => ({ id, x, y, text: id, sub: good ? 'good' : undefined, shape: 'box', tone: id === s.at ? 'gold' : good ? 'ok' : id === 'error' ? 'bad' : undefined });
    const arrow = (a: Q, b: Q, text: string): Edge => ({ a, b, arrow: true, text, tone: a === s.at ? 'on' : undefined });
    return {
      h: 66,
      rows: [{ tight: true, cells: [...s.text].map((c, i): Cell => ({ text: c, tone: i === s.i ? 'gold' : i < s.i ? 'dim' : undefined })) }],
      nodes: [n('start', 10, 12), n('digits', 54, 12, true), n('dot', 92, 12), n('one', 90, 36), n('two', 50, 36, true), n('error', 50, 59)],
      edges: [arrow('start', 'digits', '0-9'), arrow('digits', 'dot', '.'), arrow('dot', 'one', '0-9'), arrow('one', 'two', '0-9'), { a: 'two', b: 'error', arrow: true }, { a: 'start', b: 'error', arrow: true }],
      facts: [['digits', 'stays there with 0 to 9'], ['Anything else', 'leads to error']],
      buttons: s.i >= s.text.length ? [{ id: 'yes', text: 'Yes, a price' }, { id: 'no', text: 'No, refuse it' }] : [],
    };
  },
  right: (s) => (s.i < s.text.length ? [step(s.at, s.text[s.i]!)] : [s.at === 'digits' || s.at === 'two' ? 'yes' : 'no']),
  next: (s, id) => (s.i < s.text.length ? { ...s, i: s.i + 1, at: id as Q } : { ...s, said: true }),
  why(s, id) {
    if (s.i >= s.text.length) return id === 'yes' || id === 'no' ? 'Only two states are good: "digits" and "two". Look where the machine stands.' : 'There is no sign left to jump with. Now it has to be decided.';
    if (s.at === 'error') return 'Whoever is in "error" stays there. There is no way back.';
    const c = s.text[s.i]!;
    if (!/[\d.]/.test(c)) return `No arrow is made for "${c}". So it goes to "error".`;
    return `Follow the arrow from "${s.at}" for ${c === '.' ? 'a dot' : 'a digit'}. ${s.at === 'digits' && c !== '.' ? 'More digits are welcome, it stays where it is.' : 'If there is none, it goes to "error".'}`;
  },
  done: (s) => s.said,
  end: () => 'It only knew where it was, nothing about the way there. That is enough to recognize every pattern of this kind, letter by letter and in one single walk. Written as a regular expression, this one is [0-9]+(\\.[0-9]{2})?',
});

/* -------------------------------------------------------------- Huffman */

interface Huff {
  text: string;
  open: { id: string; n: number }[];
  first: string | null;
  tree: Record<string, [string, string]>;
  count: Record<string, number>;
}
/** The letters of a tree with their codes: 0 for each step to the left, 1 for each to the right. */
const codes = (s: Huff, id: string, c = ''): [string, string][] => {
  const t = s.tree[id];
  return t ? [...codes(s, t[0], `${c}0`), ...codes(s, t[1], `${c}1`)] : [[id, c]];
};
/** Everything that is tied together so far, drawn as trees next to each other. */
function forest(s: Huff): Pick<Scene, 'nodes' | 'edges' | 'h'> {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const roots = s.open.filter((o) => s.tree[o.id]);
  const leaves = roots.reduce((a, o) => a + o.id.length, 0);
  if (!leaves) return {};
  let k = 0;
  let deep = 0;
  const place = (id: string, d: number): number => {
    deep = Math.max(deep, d);
    const t = s.tree[id];
    const x = t ? (place(t[0], d + 1) + place(t[1], d + 1)) / 2 : ((k++ + 0.5) / leaves) * 100;
    nodes.push({ id, x, y: 8 + d * 17, text: t ? String([...id].reduce((a, c) => a + s.count[c]!, 0)) : id, tone: t ? undefined : 'ok' });
    if (t) edges.push({ a: id, b: t[0], text: '0' }, { a: id, b: t[1], text: '1' });
    return x;
  };
  for (const o of roots) place(o.id, 0);
  return { nodes, edges, h: 16 + deep * 17 };
}
export const huffman = lab<Huff>({
  id: 'huffman',
  title: 'Short codes for frequent letters',
  start(r) {
    const [text, count] = pick(r, [
      ['banana bread', { a: 4, b: 2, n: 2, r: 1, e: 1, d: 1 }],
      ['mississippi', { i: 4, s: 4, p: 2, m: 1 }],
      ['tennessee', { e: 4, n: 2, s: 2, t: 1 }],
      ['abracadabra', { a: 5, b: 2, r: 2, c: 1, d: 1 }],
    ] as [string, Record<string, number>][]);
    return { text, open: shuffle(r, Object.entries(count)).map(([id, n]) => ({ id, n })), first: null, tree: {}, count };
  },
  ask: (s) => (s.first ? 'And the second rarest? The two are tied together, and count as one from now on.' : 'Tap the rarest one. If several are equally rare, any of them will do.'),
  scene: (s) => ({
    ...forest(s),
    rows:
      s.open.length === 1
        ? [{ label: 'Down from the top: left is 0, right is 1', cells: codes(s, s.open[0]!.id).map(([c, code]): Cell => ({ text: c, sub: code, tone: 'ok' })) }]
        : [{ label: 'How often each one occurs', cells: s.open.map((o): Cell => ({ id: o.id, text: o.id, sub: String(o.n), tone: o.id === s.first ? 'gold' : s.tree[o.id] ? 'on' : undefined })) }],
    facts: [['Text', s.text]],
  }),
  right(s) {
    const rest = s.open.filter((o) => o.id !== s.first);
    const low = Math.min(...rest.map((o) => o.n));
    return rest.filter((o) => o.n === low).map((o) => o.id);
  },
  next(s, id) {
    if (!s.first) return { ...s, first: id };
    const [a, b] = [s.first, id];
    const n = s.open.filter((o) => o.id === a || o.id === b).reduce((x, o) => x + o.n, 0);
    return { ...s, first: null, open: [...s.open.filter((o) => o.id !== a && o.id !== b), { id: a + b, n }], tree: { ...s.tree, [a + b]: [a, b] } };
  },
  why: (s, id) => (id === s.first ? 'You have that one in your hand already.' : s.open.some((o) => o.id === id) ? 'There is a rarer one. Look at the small numbers.' : 'That one is tied up already. Only the whole group counts now.'),
  done: (s) => s.open.length === 1,
  end(s) {
    const bits = codes(s, s.open[0]!.id).reduce((a, [c, code]) => a + code.length * s.count[c]!, 0);
    const all = Object.values(s.count).reduce((a, b) => a + b, 0);
    return `${all} letters in ${bits} bits. With a whole byte for each it would be ${all * 8}. The frequent letters hang near the top, so their codes are short. And no code is the beginning of another one, so nobody needs a gap in between. ZIP, PNG and JPEG use this idea.`;
  },
});

/* ------------------------------------------------- a bit has flipped */

interface Parity {
  bits: number[][];
  r: number;
  c: number;
  got: string[];
}
export const parity = lab<Parity>({
  id: 'parity',
  title: 'Find the bit that flipped',
  start(rnd) {
    // Three by three bits. The last row and the last column make every sum even.
    const d = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => int(rnd, 0, 1)));
    const rows = d.map((x) => [...x, x.reduce((a, b) => a ^ b, 0)]);
    const bits = [...rows, [0, 1, 2, 3].map((c) => rows.reduce((a, x) => a ^ x[c]!, 0))];
    const [r, c] = [int(rnd, 0, 2), int(rnd, 0, 2)];
    bits[r]![c]! ^= 1;
    return { bits, r, c, got: [] };
  },
  ask: (s) => ['Every row and every column was sent with an even number of ones. In which row is it odd now?', 'And in which column?', 'So one bit is wrong. Which one?'][s.got.length]!,
  scene: (s) => ({
    rows: [
      ...s.bits.map((row, i): Row => ({ tight: true, cells: [...row.map((b, k): Cell => ({ id: `b${i}${k}`, text: String(s.got.length === 3 && i === s.r && k === s.c ? b ^ 1 : b), tone: s.got.length === 3 && i === s.r && k === s.c ? 'ok' : i === 3 || k === 3 ? 'gold' : b ? 'on' : undefined })), { id: `r${i}`, text: `row ${i + 1}`, tone: s.got.length > 0 && i === s.r ? 'bad' : undefined }] })),
      { tight: true, cells: [0, 1, 2, 3].map((k): Cell => ({ id: `c${k}`, text: `col ${k + 1}`, tone: s.got.length > 1 && k === s.c ? 'bad' : undefined })) },
    ],
    facts: [['Yellow', 'added by the sender, so that it is even']],
  }),
  right: (s) => [[`r${s.r}`, `c${s.c}`, `b${s.r}${s.c}`][s.got.length]!],
  next: (s, id) => ({ ...s, got: [...s.got, id] }),
  why(s, id) {
    if (s.got.length === 0) return id.startsWith('r') ? 'The ones in this row are even. Count them, with the yellow one.' : 'First the row. Tap its name on the right side.';
    if (s.got.length === 1) return id.startsWith('c') ? 'In this column it is even. Count from top to bottom.' : 'Now the column. The names are at the bottom.';
    return 'It is where the odd row and the odd column meet.';
  },
  done: (s) => s.got.length === 3,
  end: () => 'One additional bit tells you that something is wrong. Several, each watching other places, tell you where. So the receiver can turn it back without asking again. Hamming found a way with even fewer additional bits. Memory in servers does it like that, and a QR code can still be read with a piece missing.',
});

/* -------------------------------------------- a secret in the open */

interface Swap {
  a: number;
  b: number;
  i: number;
  picks: string[][];
}
const P = 23;
const G = 5;
const pow = (g: number, e: number) => Array.from({ length: e }).reduce<number>((x) => (x * g) % P, 1);
export const exchange = lab<Swap>({
  id: 'exchange',
  title: 'A secret that everybody may watch',
  start(r) {
    const a = int(r, 3, 6);
    let b = int(r, 3, 6);
    if (b === a) b = a === 6 ? 3 : a + 1;
    const [A, B, K] = [pow(G, a), pow(G, b), pow(pow(G, b), a)];
    const three = (x: number) => {
      const all = new Set([x]);
      while (all.size < 3) all.add(int(r, 2, 22));
      return shuffle(r, [...all]).map(String);
    };
    return { a, b, i: 0, picks: [three(A), three(B), three(K), three(K)] };
  },
  ask(s) {
    const [A, B] = [pow(G, s.a), pow(G, s.b)];
    return [
      `Ana takes the secret number ${s.a}. What does she send? ${G} to the ${s.a}, that is ${G ** s.a}, and the rest after dividing by ${P}.`,
      `Ben takes the secret number ${s.b}. What does he send? ${G} to the ${s.b} is ${G ** s.b}. Again the rest after dividing by ${P}.`,
      `Ana got ${B} from Ben. She takes it to the power of her own secret ${s.a}: ${B ** s.a}. The rest?`,
      `Ben got ${A} from Ana. He takes it to the power of his own secret ${s.b}: ${A ** s.b}. The rest?`,
      'Eve has listened to everything. What does she not know?',
    ][s.i]!;
  },
  scene(s) {
    const [A, B, K] = [pow(G, s.a), pow(G, s.b), pow(pow(G, s.b), s.a)];
    return {
      h: 46,
      nodes: [
        { id: 'ana', x: 14, y: 14, text: 'Ana', sub: s.i > 2 ? `has ${K}` : `secret ${s.a}`, shape: 'box', tone: s.i === 0 || s.i === 2 ? 'gold' : s.i > 2 ? 'ok' : undefined },
        { id: 'ben', x: 86, y: 14, text: 'Ben', sub: s.i > 3 ? `has ${K}` : s.i > 0 ? `secret ${s.b}` : undefined, shape: 'box', tone: s.i === 1 || s.i === 3 ? 'gold' : s.i > 3 ? 'ok' : undefined },
        { id: 'eve', x: 50, y: 37, text: 'Eve listens', sub: [`${G}`, `${P}`, ...(s.i > 0 ? [A] : []), ...(s.i > 1 ? [B] : [])].join(', '), shape: 'box', tone: 'bad' },
      ],
      edges: [{ a: 'ana', b: 'ben', arrow: s.i > 0, text: s.i > 0 ? String(s.i > 1 ? B : A) : undefined }, { a: 'eve', b: 'ana', tone: 'dim' }, { a: 'eve', b: 'ben', tone: 'dim' }],
      facts: [['Known to everybody', `${G} and ${P}`]],
      buttons: s.i < 4 ? s.picks[s.i]!.map((x) => ({ id: x, text: x })) : [{ id: 'k', text: `The common secret ${K}` }, { id: 'g', text: `The numbers ${G} and ${P}` }, { id: 'ab', text: `What the two sent: ${A} and ${B}` }],
    };
  },
  right(s) {
    const K = pow(pow(G, s.b), s.a);
    return [[String(pow(G, s.a)), String(pow(G, s.b)), String(K), String(K), 'k'][s.i]!];
  },
  next: (s) => ({ ...s, i: s.i + 1 }),
  why: (s, id) => (['ana', 'ben', 'eve'].includes(id) ? 'Choose one of the answers below.' : s.i < 4 ? `Divide by ${P} and look at what is left over. Take away ${P} again and again until less than ${P} remains.` : 'That went over the open line, or everybody knows it anyway.'),
  done: (s) => s.i > 4,
  end: (s) => `Both have ${pow(pow(G, s.b), s.a)}, and nobody has ever sent it. With small numbers Eve could simply try. With numbers of 600 digits all the computers in the world would not be enough. This is the Diffie-Hellman key exchange, and a relative of it with curves stands behind the lock in your browser.`,
});

/* --------------------------------------------- which version runs? */

interface Call {
  on: string;
  m: string;
}
const KIND: Record<string, { up: string | null; own: string[]; x: number; y: number }> = {
  Payment: { up: null, own: ['charge', 'refund', 'label'], x: 50, y: 9 },
  Card: { up: 'Payment', own: ['charge', 'label'], x: 18, y: 34 },
  Wallet: { up: 'Payment', own: ['refund'], x: 78, y: 34 },
  GCash: { up: 'Wallet', own: ['charge'], x: 58, y: 59 },
  Points: { up: 'Wallet', own: ['charge', 'refund'], x: 88, y: 59 },
};
const finds = (c: Call): string => {
  let k: string = c.on;
  while (!KIND[k]!.own.includes(c.m)) k = KIND[k]!.up!;
  return k;
};
export const dispatch = lab<{ calls: Call[]; i: number }>({
  id: 'dispatch',
  title: 'Whose version runs?',
  start(r) {
    const all = Object.keys(KIND).filter((k) => k !== 'Payment').flatMap((on) => ['charge', 'refund', 'label'].map((m) => ({ on, m })));
    const far = shuffle(r, all.filter((c) => finds(c) !== c.on)).slice(0, 3);
    return { calls: shuffle(r, [...far, ...shuffle(r, all.filter((c) => finds(c) === c.on)).slice(0, 2)]), i: 0 };
  },
  ask: (s) => (s.calls[s.i] ? `The thing is a ${s.calls[s.i]!.on}. Somebody calls ${s.calls[s.i]!.m}(). In which class is the version that runs?` : ''),
  scene: (s) => ({
    h: 68,
    nodes: Object.entries(KIND).map(([id, k]): Node => ({ id, x: k.x, y: k.y, text: id, sub: k.own.join(', '), shape: 'box', tone: id === s.calls[s.i]?.on ? 'gold' : undefined })),
    edges: Object.entries(KIND).flatMap(([a, k]) => (k.up ? [{ a, b: k.up, arrow: true }] : [])),
    facts: [['The arrow', 'means "is a kind of"'], ['Below the name', 'what the class writes itself']],
  }),
  right: (s) => [finds(s.calls[s.i]!)],
  next: (s) => ({ ...s, i: s.i + 1 }),
  why(s, id) {
    const c = s.calls[s.i]!;
    if (!KIND[id]!.own.includes(c.m)) return `${id} has no ${c.m}() of its own. Go along the arrow to the next one.`;
    return `${id} has one, but you do not get there. Begin at ${c.on} and take the first one on the way up.`;
  },
  done: (s) => s.i >= s.calls.length,
  end: () => 'The search begins at the real kind of the thing and goes up until somebody has the method. The one who calls only knows "a payment". So you can add a new kind tomorrow, and not one line of the old code has to change. It is called dynamic dispatch, or polymorphism.',
});

/* ------------------------------------------------ filter, map, reduce */

interface Pipe {
  list: number[];
  over: number;
  add: number;
  kept: number[];
  i: number;
  mapPicks: number[][];
  sumPicks: number[];
}
export const pipeline = lab<Pipe>({
  id: 'pipeline',
  title: 'Along the assembly line',
  start(r) {
    const over = 100;
    const list = shuffle(r, [int(r, 20, 60), int(r, 61, 99), int(r, 101, 140), int(r, 150, 200), int(r, 210, 300), int(r, 101, 300)]);
    const add = pick(r, [10, 40, 50]);
    const good = list.filter((x) => x > over);
    const mapped = good.map((x) => x + add);
    const sum = mapped.reduce((a, b) => a + b, 0);
    return { list, over, add, kept: [], i: 0, mapPicks: shuffle(r, [mapped, list.map((x) => x + add), good.map((x) => x * 2)]), sumPicks: shuffle(r, [sum, sum - add * good.length, mapped.length]) };
  },
  ask: (s) => [`filter(x => x > ${s.over}). Tap everything that stays. Then go on.`, `map(x => x + ${s.add}). What does the list look like now?`, 'reduce((a, b) => a + b, 0). What comes out at the end?'][s.i]!,
  scene(s) {
    const good = s.list.filter((x) => x > s.over);
    const rows: Row[] = [{ label: 'orders', cells: s.list.map((x, k): Cell => ({ id: `x${k}`, text: String(x), tone: s.i > 0 ? (x > s.over ? 'ok' : 'dim') : s.kept.includes(k) ? 'gold' : undefined })) }];
    if (s.i > 1) rows.push({ label: 'after map', cells: good.map((x): Cell => ({ text: String(x + s.add), tone: 'ok' })) });
    return {
      rows,
      facts: [['Code', `orders.filter(x => x > ${s.over}) .map(x => x + ${s.add}) .reduce((a, b) => a + b, 0)`]],
      buttons: s.i === 0 ? [{ id: 'go', text: 'That is all of them' }] : s.i === 1 ? s.mapPicks.map((l, k) => ({ id: `m${k}`, text: l.join(', ') })) : s.sumPicks.map((x) => ({ id: `s${x}`, text: String(x) })),
    };
  },
  right(s) {
    const good = s.list.flatMap((x, k) => (x > s.over ? [k] : []));
    if (s.i === 0) {
      const open = good.filter((k) => !s.kept.includes(k));
      return open.length ? open.map((k) => `x${k}`) : ['go'];
    }
    const mapped = good.map((k) => s.list[k]! + s.add);
    if (s.i === 1) return s.mapPicks.flatMap((l, k) => (l.join() === mapped.join() ? [`m${k}`] : []));
    return [`s${mapped.reduce((a, b) => a + b, 0)}`];
  },
  next: (s, id) => (s.i === 0 && id !== 'go' ? { ...s, kept: [...s.kept, Number(id.slice(1))] } : { ...s, i: s.i + 1 }),
  why(s, id) {
    if (s.i === 0) return id === 'go' ? 'There is at least one more that is bigger.' : s.kept.includes(Number(id.slice(1))) ? 'You have that one already.' : 'filter only keeps those for which the answer is true.';
    if (s.i === 1) return id.startsWith('x') ? 'The filter is done. Choose one of the lists below.' : 'map gets the list that filter has left over, and changes each one of them. It never changes how many there are.';
    return id.startsWith('x') ? 'Choose one of the numbers below.' : 'reduce goes through the list of map and keeps one single value: here the sum so far.';
  },
  done: (s) => s.i > 2,
  end: () => 'filter keeps, map changes, reduce sums up. Three small sentences instead of one loop in which everything is mixed. You read what happens, not how. In SQL the same thing is called WHERE, SELECT and SUM.',
});

/* ------------------------------------------- which commit broke it? */

interface Bisect {
  bad: number;
  seen: Record<number, boolean>;
  said: boolean;
}
const COMMITS = 16;
const range = (s: Bisect): [number, number] => {
  const good = Math.max(1, ...Object.entries(s.seen).filter(([, b]) => !b).map(([k]) => Number(k)));
  const bad = Math.min(COMMITS, ...Object.entries(s.seen).filter(([, b]) => b).map(([k]) => Number(k)));
  return [good, bad];
};
export const bisect = lab<Bisect>({
  id: 'bisect',
  title: 'Which commit broke it?',
  start: (r) => ({ bad: int(r, 3, 15), seen: {}, said: false }),
  ask(s) {
    const [g, b] = range(s);
    return b - g > 1 ? `Commit ${g} works, commit ${b} is broken. Which one do you try out next? Each test takes ten minutes.` : `Commit ${g} works and commit ${b} is broken. So which one broke it?`;
  },
  scene(s) {
    const [g, b] = range(s);
    const cell = (k: number): Cell => ({ id: `c${k}`, text: String(k), sub: k <= g ? 'ok' : k >= b ? 'bad' : '?', tone: k <= g ? 'ok' : k >= b ? 'bad' : undefined });
    return {
      rows: [{ label: 'Commits, from Monday …', tight: true, cells: Array.from({ length: 8 }, (_, i) => cell(i + 1)) }, { label: '… to today', tight: true, cells: Array.from({ length: 8 }, (_, i) => cell(i + 9)) }],
      facts: [['Tests so far', String(Object.keys(s.seen).length)], ['Time', `${Object.keys(s.seen).length * 10} min`]],
    };
  },
  right(s) {
    const [g, b] = range(s);
    if (b - g <= 1) return [`c${b}`];
    const mid = (g + b) / 2;
    return [...new Set([Math.floor(mid), Math.ceil(mid)])].map((k) => `c${k}`);
  },
  next(s, id) {
    const k = Number(id.slice(1));
    const [g, b] = range(s);
    if (b - g <= 1) return { ...s, said: true };
    return { ...s, seen: { ...s.seen, [k]: k >= s.bad } };
  },
  why(s, id) {
    const k = Number(id.slice(1));
    const [g, b] = range(s);
    if (b - g <= 1) return 'The first broken one is the culprit. The one before it still worked.';
    if (k <= g) return 'Everything up to there works. You would learn nothing.';
    if (k >= b) return 'It is broken from there on, you know that already.';
    return 'That is possible, but it does not cut the rest in half. If you are unlucky, you need many more tests.';
  },
  done: (s) => s.said,
  end: (s) => `${Object.keys(s.seen).length} tests for 16 commits. For 1,000 commits it would be 10. Git does it for you: git bisect start, then you only say good or bad each time. If you have a test that finds the bug, git bisect run even does that by itself.`,
});

export const IDEAS = [truth, automaton, huffman, parity, exchange, dispatch, pipeline, bisect];
