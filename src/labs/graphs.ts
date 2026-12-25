import { int, lab, pick, type Edge, type Node } from './lab.ts';

/* A few street maps. Places are in percent. */
const MAPS: { at: [number, number][]; roads: [number, number, number][] }[] = [
  { at: [[10, 30], [34, 10], [36, 50], [62, 10], [64, 50], [90, 30]], roads: [[0, 1, 4], [0, 2, 2], [1, 2, 1], [1, 3, 5], [2, 4, 8], [3, 4, 2], [3, 5, 6], [4, 5, 3]] },
  { at: [[10, 12], [10, 50], [40, 30], [66, 10], [68, 50], [92, 32]], roads: [[0, 1, 3], [0, 2, 7], [1, 2, 2], [2, 3, 1], [2, 4, 6], [3, 4, 3], [3, 5, 9], [4, 5, 2]] },
  { at: [[12, 30], [36, 8], [38, 54], [60, 30], [86, 10], [88, 52]], roads: [[0, 1, 2], [0, 2, 6], [1, 3, 4], [2, 3, 1], [1, 4, 9], [3, 4, 3], [3, 5, 7], [4, 5, 2]] },
];
const NAMES = 'ABCDEF';
type G = { map: number };
const near = (g: G, a: number) =>
  MAPS[g.map]!.roads
    .flatMap(([x, y, c]) => (x === a ? [[y, c]] : y === a ? [[x, c]] : []))
    .sort((p, q) => p[0]! - q[0]!) as [number, number][];
const draw = (g: G, tone: (i: number) => Node['tone'], sub: (i: number) => string | undefined, way?: (a: number, b: number) => Edge['tone'], cost = false) => ({
  h: 62,
  nodes: MAPS[g.map]!.at.map(([x, y], i): Node => ({ id: `n${i}`, x, y, text: NAMES[i]!, tone: tone(i), sub: sub(i) })),
  edges: MAPS[g.map]!.roads.map(([a, b, c]): Edge => ({ a: `n${a}`, b: `n${b}`, text: cost ? String(c) : undefined, tone: way?.(a, b) })),
});

interface Walk extends G {
  seen: number[];
  wait: number[];
  order: number[];
}
const walker = (id: string, title: string, last: boolean) =>
  lab<Walk>({
    id,
    title,
    start: (r) => ({ map: int(r, 0, 2), seen: [0], wait: [0], order: [] }),
    ask(s) {
      return s.order.length === 0 ? `Start at A. ${last ? 'The stack gives back what came last.' : 'The queue gives back what came first.'} Tap the place you visit next.` : `${last ? 'Take the top of the stack' : 'Take the front of the queue'}. Which place is next?`;
    },
    scene: (s) => ({
      ...draw(s, (i) => (s.order.at(-1) === i ? 'on' : s.order.includes(i) ? 'ok' : s.wait.includes(i) ? 'gold' : undefined), (i) => (s.order.includes(i) ? `${s.order.indexOf(i) + 1}.` : undefined)),
      rows: [{ label: last ? 'Stack, top on the right' : 'Queue, front on the left', tight: true, cells: s.wait.length ? s.wait.map((i) => ({ text: NAMES[i]! })) : [{ text: 'empty', tone: 'dim' }] }],
    }),
    right: (s) => [`n${last ? s.wait.at(-1) : s.wait[0]}`],
    next(s, id) {
      const i = Number(id.slice(1));
      const fresh = near(s, i).map(([x]) => x).filter((x) => !s.seen.includes(x));
      return { ...s, order: [...s.order, i], seen: [...s.seen, ...fresh], wait: [...(last ? s.wait.slice(0, -1) : s.wait.slice(1)), ...fresh] };
    },
    why: (s) => (last ? `On top of the stack is ${NAMES[s.wait.at(-1)!]}. Depth first means: follow one road to its end before you try another.` : `At the front of the queue is ${NAMES[s.wait[0]!]}. Breadth first means: everything near before anything far.`),
    done: (s) => s.order.length === 6,
    end: (s) => `You visited ${s.order.map((i) => NAMES[i]).join(' ')}. ${last ? 'With a stack you dive deep and come back. Good for mazes, circles and "is there any way at all?"' : 'With a queue you spread like water, so the first time you reach a place is also the shortest way in steps.'}`,
  });
export const bfsLab = walker('bfs', 'Spread like water', false);
export const dfsLab = walker('dfs', 'Dive to the end', true);

interface Dij extends G {
  best: number[];
  done: number[];
  from: number[];
}
export const dijkstraLab = lab<Dij>({
  id: 'dijkstra',
  title: 'The cheapest way',
  start: (r) => ({ map: int(r, 0, 2), best: [0, ...Array(5).fill(Infinity)], done: [], from: Array(6).fill(-1) }),
  ask: (s) => (s.done.length === 0 ? 'The numbers on the roads are prices. Below each place is the cheapest known price from A. Start with the cheapest open place.' : 'Which open place has the lowest price now? Its price can never get better, so it is final.'),
  scene: (s) => draw(s, (i) => (s.done.includes(i) ? 'ok' : s.best[i]! < Infinity ? 'gold' : undefined), (i) => (s.best[i] === Infinity ? '?' : String(s.best[i])), (a, b) => (s.done.includes(a) && s.done.includes(b) && (s.from[a] === b || s.from[b] === a) ? 'ok' : undefined), true),
  right(s) {
    const open = [0, 1, 2, 3, 4, 5].filter((i) => !s.done.includes(i) && s.best[i]! < Infinity);
    const low = Math.min(...open.map((i) => s.best[i]!));
    return open.filter((i) => s.best[i] === low).map((i) => `n${i}`);
  },
  next(s, id) {
    const i = Number(id.slice(1));
    const best = [...s.best];
    const from = [...s.from];
    for (const [to, c] of near(s, i)) if (best[i]! + c < best[to]!) (best[to] = best[i]! + c), (from[to] = i);
    return { ...s, best, from, done: [...s.done, i] };
  },
  why(s, id) {
    const i = Number(id.slice(1));
    if (s.done.includes(i)) return `${NAMES[i]} is already final.`;
    if (s.best[i] === Infinity) return `Nobody has found a road to ${NAMES[i]} yet.`;
    return `${NAMES[i]} costs ${s.best[i]}. There is a cheaper open place, and a road through it might make ${NAMES[i]} cheaper.`;
  },
  done: (s) => s.done.length === 6,
  end: (s) => `F costs ${s.best[5]}. Always take the cheapest open place and see whether it makes its neighbours cheaper. Maps, network routers and game characters find their way like this.`,
});

interface Topo {
  done: number[];
  kind: number;
}
const JOBS: { names: string[]; at: [number, number][]; needs: [number, number][] }[] = [
  { names: ['Tables', 'Customers', 'Products', 'Orders', 'Items', 'Report'], at: [[12, 30], [38, 10], [38, 50], [62, 10], [74, 38], [92, 14]], needs: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [4, 5]] },
  { names: ['Install', 'Lint', 'Test', 'Build', 'Scan', 'Deploy'], at: [[10, 30], [36, 8], [38, 32], [40, 54], [66, 50], [90, 30]], needs: [[0, 1], [0, 2], [0, 3], [3, 4], [2, 5], [1, 5], [4, 5]] },
];
export const topoLab = lab<Topo>({
  id: 'topo',
  title: 'What can start now?',
  start: (r) => ({ done: [], kind: int(r, 0, 1) }),
  ask: (s) => (s.done.length ? 'Which one can run now? Everything that points to it has to be done.' : 'An arrow means "has to be done first". Tap a job that waits for nobody.'),
  scene(s) {
    const j = JOBS[s.kind]!;
    return {
      h: 62,
      nodes: j.names.map((n, i): Node => ({ id: `n${i}`, x: j.at[i]![0], y: j.at[i]![1], text: n, shape: 'box', tone: s.done.includes(i) ? 'ok' : undefined })),
      edges: j.needs.map(([a, b]) => ({ a: `n${a}`, b: `n${b}`, arrow: true, tone: s.done.includes(a) ? 'dim' : undefined })),
      rows: [{ label: 'Order', cells: s.done.length ? s.done.map((i) => ({ text: j.names[i]!, tone: 'ok' })) : [{ text: 'nothing yet', tone: 'dim' }] }],
    };
  },
  right(s) {
    const j = JOBS[s.kind]!;
    return j.names.flatMap((_, i) => (!s.done.includes(i) && j.needs.every(([a, b]) => b !== i || s.done.includes(a)) ? [`n${i}`] : []));
  },
  next: (s, id) => ({ ...s, done: [...s.done, Number(id.slice(1))] }),
  why(s, id) {
    const j = JOBS[s.kind]!;
    const i = Number(id.slice(1));
    if (s.done.includes(i)) return `${j.names[i]} is done already.`;
    return `${j.names[i]} still waits for ${j.needs.filter(([a, b]) => b === i && !s.done.includes(a)).map(([a]) => j.names[a]).join(' and ')}.`;
  },
  done: (s) => s.done.length === 6,
  end: () => 'Often more than one order is right. If at some point nobody can start, there is a circle in the plan. Migrations, build tools and spreadsheets all sort their work like this.',
});

interface Tree extends G {
  took: number[];
  skipped: number[];
}
const bossOf = (g: Tree) => {
  const up = [0, 1, 2, 3, 4, 5];
  const boss = (x: number): number => (up[x] === x ? x : boss(up[x]!));
  g.took.forEach((e) => {
    const [a, b] = MAPS[g.map]!.roads[e]!;
    up[boss(a)] = boss(b);
  });
  return boss;
};
const sorted = (g: G) => MAPS[g.map]!.roads.map((r, i) => ({ r, i })).sort((a, b) => a.r[2] - b.r[2] || a.i - b.i);
export const spanning = lab<Tree>({
  id: 'spanning',
  title: 'Connect everyone cheaply',
  start: (r) => ({ map: int(r, 0, 2), took: [], skipped: [] }),
  ask(s) {
    const e = sorted(s)[s.took.length + s.skipped.length]!;
    return `The next cheapest cable is ${NAMES[e.r[0]]}${NAMES[e.r[1]]} for ${e.r[2]}. Do you build it?`;
  },
  scene(s) {
    const roads = MAPS[s.map]!.roads;
    const e = sorted(s)[s.took.length + s.skipped.length];
    const d = draw(s, () => undefined, () => undefined, (a, b) => {
      const i = roads.findIndex(([x, y]) => x === a && y === b);
      return s.took.includes(i) ? 'ok' : e?.i === i ? 'on' : s.skipped.includes(i) ? 'dim' : undefined;
    }, true);
    return { ...d, nodes: d.nodes.map((n) => ({ ...n, id: n.id })), buttons: [{ id: 'yes', text: 'Build it' }, { id: 'no', text: 'Skip it, that would be a circle' }], facts: [['Paid', String(s.took.reduce((a, i) => a + roads[i]![2], 0))]] };
  },
  right(s) {
    const e = sorted(s)[s.took.length + s.skipped.length]!;
    const boss = bossOf(s);
    return [boss(e.r[0]) === boss(e.r[1]) ? 'no' : 'yes'];
  },
  next(s, id) {
    const e = sorted(s)[s.took.length + s.skipped.length]!;
    return id === 'yes' ? { ...s, took: [...s.took, e.i] } : { ...s, skipped: [...s.skipped, e.i] };
  },
  why(s) {
    const e = sorted(s)[s.took.length + s.skipped.length]!;
    const boss = bossOf(s);
    const [a, b] = [NAMES[e.r[0]], NAMES[e.r[1]]];
    return boss(e.r[0]) === boss(e.r[1]) ? `${a} and ${b} can already reach each other over other cables.` : `${a} and ${b} are not connected yet, and there is no cheaper cable left.`;
  },
  done: (s) => s.took.length === 5,
  end: (s) => `Six places, five cables, ${s.took.reduce((a, i) => a + MAPS[s.map]!.roads[i]![2], 0)} pesos. Always take the cheapest one that connects two separate groups. Taking the best at every step is called greedy, and here it really gives the best answer.`,
});

interface Dp {
  a: string;
  b: string;
  g: (number | null)[][];
  r: number;
  c: number;
}
export const dpGrid = lab<Dp>({
  id: 'dpGrid',
  title: 'Fill the table',
  start(r) {
    const [a, b] = pick(r, [['ski', 'suki'], ['tea', 'team'], ['bag', 'bang'], ['pan', 'plan']]);
    const g = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, k) => (i && k ? null : 0)));
    return { a, b, g, r: 1, c: 1 };
  },
  ask(s) {
    const [x, y] = [s.a[s.r - 1], s.b[s.c - 1]];
    return x === y ? `Both letters are "${x}". Then the answer is one more than which box?` : `"${x}" and "${y}" differ. Skip one of them. Which neighbour is better, the one above or the one to the left?`;
  },
  scene: (s) => ({
    rows: [
      { tight: true, cells: [{ text: '' }, { text: '' }, ...[...s.b].map((c, i) => ({ text: c, tone: (i + 1 === s.c ? 'gold' : 'dim') as 'gold' }))] },
      ...s.g.map((row, i) => ({
        tight: true,
        cells: [{ text: i ? s.a[i - 1]! : '', tone: (i === s.r ? 'gold' : 'dim') as 'gold' }, ...row.map((v, k) => ({ id: v === null ? undefined : `g${i}_${k}`, text: v === null ? '' : String(v), tone: i === s.r && k === s.c ? ('on' as const) : undefined }))],
      })),
    ],
  }),
  right(s) {
    if (s.a[s.r - 1] === s.b[s.c - 1]) return [`g${s.r - 1}_${s.c - 1}`];
    const [up, left] = [s.g[s.r - 1]![s.c]!, s.g[s.r]![s.c - 1]!];
    return [...(up >= left ? [`g${s.r - 1}_${s.c}`] : []), ...(left >= up ? [`g${s.r}_${s.c - 1}`] : [])];
  },
  next(s, id) {
    const [i, k] = id.slice(1).split('_').map(Number) as [number, number];
    const g = s.g.map((x) => [...x]);
    g[s.r]![s.c] = g[i]![k]! + (s.a[s.r - 1] === s.b[s.c - 1] ? 1 : 0);
    return s.c < s.b.length ? { ...s, g, c: s.c + 1 } : { ...s, g, r: s.r + 1, c: 1 };
  },
  why: (s) => (s.a[s.r - 1] === s.b[s.c - 1] ? 'A pair uses up one letter of both words, so look at the box where both are one shorter: up and to the left.' : 'Look at the box above and the box to the left, and take the bigger number.'),
  done: (s) => s.r > s.a.length,
  end: (s) => `"${s.a}" and "${s.b}" share ${s.g.at(-1)!.at(-1)} letters in the same order. Each box needed only three neighbours. That is dynamic programming: solve every small case once, write it down, and build the big one from it.`,
});

interface Race {
  n: number;
  kind: number;
  got: number;
}
const GROW: { name: string; code: string; f: (n: number) => number; o: string; say: string }[] = [
  { name: 'Open the last box', code: 'boxes[boxes.length - 1]', f: () => 1, o: 'O(1)', say: 'It does not care how many there are.' },
  { name: 'Halve a sorted list until one is left', code: 'while (left) left = half(left)', f: (n) => Math.ceil(Math.log2(n)), o: 'O(log n)', say: 'Twice as many items cost one step more.' },
  { name: 'Look at every item once', code: 'for (x of items) look(x)', f: (n) => n, o: 'O(n)', say: 'Twice as many items cost twice as much.' },
  { name: 'Compare every item with every other', code: 'for (a of items) for (b of items) compare(a, b)', f: (n) => n * n, o: 'O(n²)', say: 'Twice as many items cost four times as much.' },
  { name: 'Try every possible selection', code: 'take it, or leave it, for each item', f: (n) => 2 ** n, o: 'O(2ⁿ)', say: 'One single item more, and the work doubles.' },
];
export const growth = lab<Race>({
  id: 'growth',
  title: 'Measure it, then name it',
  start: (r) => ({ n: 0, kind: int(r, 0, 4), got: 0 }),
  ask: (s) => (s.got === 5 ? '' : `"${GROW[s.kind]!.name}". It was measured with 4, 8 and 16 items. Which curve is it?`),
  scene(s) {
    const g = GROW[s.kind]!;
    return {
      rows: [
        { label: 'Items', cells: [4, 8, 16].map((n) => ({ text: String(n), tone: 'dim' })) },
        { label: 'Steps', cells: [4, 8, 16].map((n) => ({ text: String(g.f(n)), tone: 'on' })) },
      ],
      buttons: GROW.map((x, i) => ({ id: `o${i}`, text: x.o })),
      facts: [['Done', `${s.got} of 5`]],
    };
  },
  right: (s) => [`o${s.kind}`],
  next: (s) => ({ ...s, kind: (s.kind + 2) % 5, got: s.got + 1 }),
  why(s) {
    const f = GROW[s.kind]!.f;
    return `From 8 to 16 items the steps went from ${f(8)} to ${f(16)}. ${GROW[s.kind]!.say}`;
  },
  done: (s) => s.got === 5,
  end: () => 'Double the input and watch the steps. Same: O(1). One more: O(log n). Double: O(n). Four times: O(n²). Explodes: O(2ⁿ). You do not need to prove it to notice it.',
});

export const GRAPHS = [bfsLab, dfsLab, dijkstraLab, topoLab, spanning, dpGrid, growth];
