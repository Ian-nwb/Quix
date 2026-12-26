import { int, lab, pick, shuffle, type Cell, type Edge, type Node } from './lab.ts';

/* ------------------------------------------- a net of three cells */

interface Net {
  cases: [number, number][];
  at: number;
  /** What the three cells have answered in this round. */
  got: number[];
  seen: [number, number, number][];
}
const NEEDS = [0.5, 1.5, 0.5];
const WEIGHTS: [number, number][] = [[1, 1], [1, 1], [1, -1]];
const sees = (s: Net, cell: number): [number, number] => (cell < 2 ? s.cases[Math.min(s.at, s.cases.length - 1)]! : [s.got[0]!, s.got[1]!]);
const sum = (s: Net, cell: number) => {
  const [a, b] = sees(s, cell);
  return a * WEIGHTS[cell]![0] + b * WEIGHTS[cell]![1];
};
const sign = (n: number) => String(n).replace('-', '−');
export const network = lab<Net>({
  id: 'network',
  title: 'Three cells, one thought',
  start: (r) => ({ cases: [...shuffle(r, [[1, 0], [1, 1]] as [number, number][]), pick(r, [[0, 1], [0, 0]] as [number, number][])], at: 0, got: [], seen: [] }),
  ask(s) {
    const [a, b] = sees(s, s.got.length);
    const [v, w] = WEIGHTS[s.got.length]!;
    return s.at === 0 ? `The yellow cell adds up ${a} × ${sign(v)} + ${b} × ${w < 0 ? `(${sign(w)})` : w}. Is that more than ${NEEDS[s.got.length]}? Then a 1 comes out, otherwise a 0.` : 'What comes out of the yellow cell?';
  },
  scene(s) {
    const over = s.at >= s.cases.length;
    const [a, b] = s.cases[Math.min(s.at, s.cases.length - 1)]!;
    const cell = (k: number, x: number, y: number): Node => ({ id: `n${k}`, x, y, shape: 'box', text: s.got[k] === undefined ? '?' : String(s.got[k]), sub: `> ${NEEDS[k]}`, tone: !over && s.got.length === k ? 'gold' : s.got[k] ? 'ok' : undefined });
    const wire = (from: string, to: number, w: number): Edge => ({ a: from, b: `n${to}`, arrow: true, text: sign(w), tone: !over && s.got.length === to ? 'on' : undefined });
    return {
      h: 64,
      nodes: [{ id: 'a', x: 7, y: 12, text: String(a), tone: a ? 'on' : undefined }, { id: 'b', x: 7, y: 52, text: String(b), tone: b ? 'on' : undefined }, cell(0, 48, 12), cell(1, 48, 52), cell(2, 90, 32)],
      edges: [wire('a', 0, 1), wire('b', 0, 1), wire('a', 1, 1), wire('b', 1, 1), wire('n0', 2, 1), wire('n1', 2, -1)],
      rows: s.seen.length ? [{ label: 'So far: two inputs, and what came out', cells: s.seen.map(([x, y, z]): Cell => ({ text: `${x} ${y}`, sub: String(z), tone: z ? 'ok' : undefined })) }] : [],
      buttons: over ? [] : [{ id: '1', text: '1' }, { id: '0', text: '0' }],
    };
  },
  right: (s) => [sum(s, s.got.length) > NEEDS[s.got.length]! ? '1' : '0'],
  next(s, id) {
    const got = [...s.got, Number(id)];
    if (got.length < 3) return { ...s, got };
    const [a, b] = s.cases[s.at]!;
    const seen: Net['seen'] = [...s.seen, [a, b, got[2]!]];
    return s.at + 1 < s.cases.length ? { ...s, at: s.at + 1, got: [], seen } : { ...s, at: s.at + 1, got, seen };
  },
  why(s) {
    const k = s.got.length;
    const [a, b] = sees(s, k);
    return `Each input times the number on its wire: ${a} × ${sign(WEIGHTS[k]![0])} + ${b} × ${WEIGHTS[k]![1] < 0 ? `(${sign(WEIGHTS[k]![1])})` : WEIGHTS[k]![1]} = ${sign(sum(s, k))}. The cell needs more than ${NEEDS[k]}.`;
  },
  done: (s) => s.at >= s.cases.length,
  end: () => 'The last cell says 1 only if exactly one of the two inputs is on. The first cell knows "at least one", the second one "both", and the third one puts that together. A single cell could never do that, whatever numbers you give it. Here somebody has chosen the numbers on the wires. In a real net they are found by practicing, and there are billions of them.',
});

/* ------------------------------------------------ places of meaning */

const THINGS: [string, number, number][] = [
  ['mango juice', 13, 9], ['cold water', 38, 12], ['soda', 10, 36],
  ['shampoo', 86, 10], ['soap', 64, 22],
  ['candles', 12, 64], ['flashlight', 36, 84],
  ['rice', 86, 56], ['bread', 62, 66], ['eggs', 86, 86],
];
const WISHES: { text: string; x: number; y: number; end: string }[] = [
  { text: 'something for my thirst', x: 26, y: 30, end: 'drinks' },
  { text: 'I want to wash my hair', x: 88, y: 29, end: 'things for washing' },
  { text: 'the power is out again', x: 28, y: 66, end: 'things that make light' },
  { text: 'what do I need for breakfast?', x: 74, y: 78, end: 'things to eat' },
];
interface Mean {
  wishes: number[];
  at: number;
  got: string[];
}
const far = (w: { x: number; y: number }, t: [string, number, number]) => Math.hypot(w.x - t[1], w.y - t[2]);
const nearTo = (w: { x: number; y: number }) => [...THINGS].sort((a, b) => far(w, a) - far(w, b)).map((t) => t[0]);
export const meaning = lab<Mean>({
  id: 'meaning',
  title: 'Near in meaning',
  start: (r) => ({ wishes: shuffle(r, WISHES.map((_, i) => i)).slice(0, 3), at: 0, got: [] }),
  ask(s) {
    const w = WISHES[s.wishes[Math.min(s.at, s.wishes.length - 1)]!]!;
    return s.got.length === 0 ? `Somebody types "${w.text}". No product has one of these words in its name. Tap the product that is nearest to it.` : 'And the second nearest?';
  },
  scene(s) {
    const w = WISHES[s.wishes[Math.min(s.at, s.wishes.length - 1)]!]!;
    return {
      h: 100,
      nodes: [...THINGS.map(([id, x, y]): Node => ({ id, x, y, text: '', sub: id, tone: s.got.includes(id) ? 'ok' : undefined })), { id: 'me', x: w.x, y: w.y, text: '?', tone: 'gold' }],
      edges: s.got.map((id): Edge => ({ a: 'me', b: id, tone: 'on' })),
      facts: [['Yellow', w.text]],
    };
  },
  right: (s) => [nearTo(WISHES[s.wishes[s.at]!]!)[s.got.length]!],
  next(s, id) {
    if (s.got.length === 0) return { ...s, got: [id] };
    return s.at + 1 < s.wishes.length ? { ...s, at: s.at + 1, got: [] } : { ...s, at: s.at + 1, got: [...s.got, id] };
  },
  why: (s, id) => (id === 'me' ? 'That is what was typed. Tap a product.' : s.got.includes(id) ? 'You have that one already.' : 'There is one that is nearer to the yellow point. Only the distance counts.'),
  done: (s) => s.at >= s.wishes.length,
  end: (s) => `Found: ${WISHES[s.wishes.at(-1)!]!.end}, without a single word in common. A model has put every text at its place, and it has learned these places from very many texts. Here the map has two directions, a real one has about a thousand. But near is near.`,
});

/* --------------------------------------------- what comes next? */

const TEXTS = [
  { start: 'the', lines: ['the rider brings rice', 'the rider brings eggs', 'the rider waits', 'the shop brings rice'] },
  { start: 'my', lines: ['my order is late', 'my order is here', 'my order is late', 'my rider is late'] },
  { start: 'we', lines: ['we sell cold soda', 'we sell warm bread', 'we sell warm rice', 'we bake warm bread'] },
];
interface Guess {
  text: number;
  said: string[];
  order: string[];
}
const STOP = '.';
const words = (t: number) => TEXTS[t]!.lines.map((l) => [...l.split(' '), STOP]);
/** How often each word follows the given one. */
const after = (t: number, w: string): [string, number][] => {
  const n = new Map<string, number>();
  for (const l of words(t)) l.forEach((x, i) => l[i - 1] === w && n.set(x, (n.get(x) ?? 0) + 1));
  return [...n].sort((a, b) => b[1] - a[1]);
};
export const nextword = lab<Guess>({
  id: 'nextword',
  title: 'What comes next?',
  start(r) {
    const text = int(r, 0, TEXTS.length - 1);
    return { text, said: [TEXTS[text]!.start], order: shuffle(r, [...new Set(words(text).flat())]) };
  },
  ask: (s) => `Your text so far: "${s.said.join(' ')}". Which word came most often after "${s.said.at(-1)}"?`,
  scene(s) {
    const now = s.said.at(-1)!;
    const done = now === STOP;
    const can = after(s.text, now).map(([w]) => w);
    const other = s.order.filter((w) => !can.includes(w) && w !== now).slice(0, Math.max(1, 3 - can.length));
    return {
      rows: [{ label: 'Everything that you have ever read', cells: [] }, ...words(s.text).map((l) => ({ cells: l.map((w, i): Cell => ({ text: w, tone: done ? undefined : w === now ? 'gold' : l[i - 1] === now ? 'on' : undefined })) })), { label: 'What you have written', cells: s.said.map((w): Cell => ({ text: w, tone: 'ok' })) }],
      buttons: done ? [] : s.order.filter((w) => can.includes(w) || other.includes(w)).map((w) => ({ id: w, text: w === STOP ? 'the end' : w })),
    };
  },
  right(s) {
    const list = after(s.text, s.said.at(-1)!);
    return list.filter(([, n]) => n === list[0]![1]).map(([w]) => w);
  },
  next: (s, id) => ({ ...s, said: [...s.said, id] }),
  why(s, id) {
    const n = after(s.text, s.said.at(-1)!).find(([w]) => w === id)?.[1] ?? 0;
    return n ? `It came ${n === 1 ? 'only once' : `${n} times`}. Another one came more often. Count the white boxes.` : 'That one never came after it. Look at the white boxes.';
  },
  done: (s) => s.said.at(-1) === STOP,
  end: (s) => `"${s.said.slice(0, -1).join(' ')}." You have written a sentence without understanding a word of it. You only counted. A real language model does not look at one word before, but at thousands, and it has practiced with a good part of the internet. But the question is the same each time: what probably comes next? So it can write something that sounds right, and is wrong.`,
});

export const LEARN = [network, meaning, nextword];
