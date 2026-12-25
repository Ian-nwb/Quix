import { int, lab, pick, shuffle, some, type Cell, type Node } from './lab.ts';

/* -------------------------------------------------------------- B-tree */

interface Btree {
  leaves: number[][];
  todo: { v: number; add: boolean }[];
  at: 'root' | 'leaf' | 'split';
  leaf: number;
  reads: number;
}
const roots = (l: number[][]) => l.slice(1).map((x) => x[0]!);
const leafFor = (l: number[][], v: number) => roots(l).filter((x) => x <= v).length;
export const btree = lab<Btree>({
  id: 'btree',
  title: 'The index of a database',
  start(r) {
    const all = some(r, 9, 5, 95).sort((a, b) => a - b);
    const leaves = [all.slice(0, 3), all.slice(3, 6), all.slice(6)];
    const free = Array.from({ length: 95 }, (_, i) => i + 3).filter((x) => !all.includes(x));
    const full = pick(r, free.filter((x) => leafFor(leaves, x) === 1));
    return { leaves, todo: [{ v: pick(r, leaves[2]!), add: false }, { v: full, add: true }, { v: pick(r, leaves[0]!), add: false }], at: 'root', leaf: -1, reads: 0 };
  },
  ask(s) {
    const { v, add } = s.todo[0]!;
    if (s.at === 'root') return `${add ? 'Add' : 'Find'} the key ${v}. The top page tells you where to go. Which page below do you read?`;
    if (s.at === 'leaf') return add ? `This page already holds ${s.leaves[s.leaf]!.length} keys, and 3 is the maximum. What happens?` : `Tap ${v} in the page.`;
    return '';
  },
  scene(s) {
    const n = s.leaves.length;
    return {
      h: 46,
      nodes: [
        { id: 'root', x: 50, y: 9, text: roots(s.leaves).join('  |  '), sub: 'top page', shape: 'box', tone: 'gold' },
        ...s.leaves.map((_, i): Node => ({ id: `p${i}`, x: ((i + 0.5) / n) * 100, y: 36, text: `Page ${i + 1}`, shape: 'box', tone: s.leaf === i && s.at !== 'root' ? 'on' : undefined })),
      ],
      edges: s.leaves.map((_, i) => ({ a: 'root', b: `p${i}`, arrow: true })),
      rows: s.leaves.map((l, i) => ({ label: `Page ${i + 1}`, tight: true, cells: l.map((v): Cell => ({ id: s.at === 'leaf' && s.leaf === i && !s.todo[0]!.add ? `k${v}` : undefined, text: String(v), tone: s.at === 'leaf' && s.leaf === i ? 'on' : undefined })) })),
      buttons: s.at === 'leaf' && s.todo[0]!.add ? [{ id: 'split', text: 'Split it into two pages' }, { id: 'squeeze', text: 'Squeeze it in' }, { id: 'refuse', text: 'Refuse the key' }] : [],
      facts: [['Pages read', String(s.reads)]],
    };
  },
  right(s) {
    const { v, add } = s.todo[0]!;
    if (s.at === 'root') return [`p${leafFor(s.leaves, v)}`];
    return [add ? 'split' : `k${v}`];
  },
  next(s, id) {
    if (s.at === 'root') return { ...s, at: 'leaf', leaf: Number(id.slice(1)), reads: s.reads + 2 };
    const rest = { ...s, todo: s.todo.slice(1), at: 'root' as const, leaf: -1 };
    if (id !== 'split') return rest;
    const all = [...s.leaves[s.leaf]!, s.todo[0]!.v].sort((a, b) => a - b);
    return { ...rest, leaves: [...s.leaves.slice(0, s.leaf), all.slice(0, 2), all.slice(2), ...s.leaves.slice(s.leaf + 1)] };
  },
  why(s, id) {
    const { v } = s.todo[0]!;
    if (s.at === 'root') return id === 'root' ? 'You are already here. Go down.' : `The top page says: below ${roots(s.leaves)[0]} go left, from ${roots(s.leaves).at(-1)} on go right. Where does ${v} fit?`;
    return id === 'squeeze' ? 'A page has a fixed size on the disk. It really is full.' : id === 'refuse' ? 'A database cannot say no because a page is full.' : `Look for ${v}.`;
  },
  done: (s) => !s.todo.length,
  end: () => 'A full page splits in two, and the page above learns one new number. So the tree stays flat by itself. A real page holds hundreds of keys, and that is why a few page reads find one row among many millions.',
});

/* ----------------------------------------------------------- the planner */

interface Scan {
  rows: { id: number; city: string; total: number }[];
  want: string;
  step: number;
  i: number;
  hits: number;
}
export const indexScan = lab<Scan>({
  id: 'indexScan',
  title: 'With and without an index',
  start(r) {
    const cities = shuffle(r, ['Cebu', 'Davao', 'Baguio', 'Cebu', 'Iloilo', 'Manila', 'Manila', 'Davao']);
    return { rows: cities.map((city, i) => ({ id: i + 1, city, total: int(r, 1, 9) * 100 })), want: 'Cebu', step: 0, i: 0, hits: 0 };
  },
  ask(s) {
    if (s.step === 0) return s.i === 0 ? 'SELECT * FROM orders WHERE city = \'Cebu\'. There is no index. Which rows do you have to read? Tap them in order.' : 'Next row. You cannot know what is in it before you read it.';
    if (s.step === 1) return 'Now there is an index on city. It is sorted. Tap the first entry for Cebu.';
    return s.step === 2 ? 'The index knows where the row is. Fetch it from the table.' : 'The next entry in the index is right beside it. Fetch that row too.';
  },
  scene(s) {
    const idx = [...s.rows].sort((a, b) => a.city.localeCompare(b.city) || a.id - b.id);
    const cebu = idx.filter((x) => x.city === s.want);
    return {
      rows: [
        ...(s.step > 0 ? [0, 1].map((k) => ({ label: k ? undefined : 'Index on city', tight: true, cells: idx.slice(k * 4, k * 4 + 4).map((x): Cell => ({ id: s.step === 1 ? `x${x.id}` : undefined, text: x.city, sub: `row ${x.id}`, tone: s.step > 1 && x.city === s.want ? 'gold' : undefined })) })) : []),
        ...[0, 1].map((k) => ({
          label: k ? undefined : 'Table orders',
          tight: true,
          cells: s.rows.slice(k * 4, k * 4 + 4).map((x): Cell => ({ id: s.step !== 1 ? `r${x.id}` : undefined, text: s.step === 0 && x.id > s.i ? '?' : s.step > 0 && !(s.step > 2 && x.id === cebu[0]!.id) ? '?' : x.city, sub: `row ${x.id}`, tone: s.step === 0 ? (x.id <= s.i ? (x.city === s.want ? 'ok' : 'dim') : undefined) : s.step > 2 && x.id === cebu[0]!.id ? 'ok' : undefined })),
        })),
      ],
      facts: [['Rows read', String(s.step === 0 ? s.i : Math.max(0, s.step - 2))], ['Found', String(s.step === 0 ? s.rows.slice(0, s.i).filter((x) => x.city === s.want).length : Math.max(0, s.step - 2))]],
    };
  },
  right(s) {
    const idx = [...s.rows].sort((a, b) => a.city.localeCompare(b.city) || a.id - b.id).filter((x) => x.city === s.want);
    if (s.step === 0) return [`r${s.i + 1}`];
    if (s.step === 1) return [`x${idx[0]!.id}`];
    return [`r${idx[s.step - 2]!.id}`];
  },
  next: (s) => (s.step === 0 ? (s.i + 1 === s.rows.length ? { ...s, step: 1, i: 0 } : { ...s, i: s.i + 1 }) : { ...s, step: s.step + 1 }),
  why: (s) => (s.step === 0 ? 'Without an index the database reads the table from the top, row by row, to the very end. There could always be one more.' : s.step === 1 ? 'The index is sorted by city. Go to where Cebu begins.' : 'Look at the gold entries. They say which row to fetch.'),
  done: (s) => s.step === 4,
  end: () => '8 rows read without the index, 2 with it. With a million orders it is a million against a handful. The price: every INSERT now has to update the index too, and it needs space.',
});

/* ------------------------------------------------------- normal forms */

interface Norm {
  step: number;
}
export const normalize = lab<Norm>({
  id: 'normalize',
  title: 'Say it once',
  start: () => ({ step: 0 }),
  ask: (s) =>
    [
      'Ana moved to Davao. How many cells of this one big table have to change? Tap every cell that is wrong now.',
      'And the second one. Forget it, and Ana lives in two cities.',
      'So facts about the customer do not belong into the orders. Which columns move into a table of their own?',
      'One more column depends only on the customer.',
      'How does an order still know who bought it? Tap what stays in the orders.',
      'The price of rice is stored with every order, too. It is what she paid back then. Does it move to the products?',
    ][s.step] ?? '',
  scene(s) {
    const t = (id: string, text: string, tone?: Cell['tone']): Cell => ({ id, text, tone });
    const fixed = (n: number) => s.step > n;
    if (s.step < 5)
      return {
        rows: [
          { tight: true, cells: [t('hid', 'cust', s.step > 4 ? 'ok' : undefined), t('hname', 'name', fixed(2) ? 'gold' : undefined), t('hcity', 'city', fixed(3) ? 'gold' : undefined), t('hprod', 'item'), t('hpaid', 'paid')] },
          { tight: true, cells: [t('a1', '7'), t('a2', 'Ana'), t('a3', fixed(0) ? 'Davao' : 'Cebu', fixed(0) ? 'ok' : undefined), t('a4', 'rice'), t('a5', '55')] },
          { tight: true, cells: [t('b1', '9'), t('b2', 'Ben'), t('b3', 'Cebu'), t('b4', 'soap'), t('b5', '20')] },
          { tight: true, cells: [t('c1', '7'), t('c2', 'Ana'), t('c3', fixed(1) ? 'Davao' : 'Cebu', fixed(1) ? 'ok' : undefined), t('c4', 'egg'), t('c5', '9')] },
        ],
      };
    return {
      rows: [
        { label: 'customers', tight: true, cells: [{ text: 'id', tone: 'gold' }, { text: 'name' }, { text: 'city' }] },
        { tight: true, cells: [{ text: '7' }, { text: 'Ana' }, { text: 'Davao', tone: 'ok' }] },
        { tight: true, cells: [{ text: '9' }, { text: 'Ben' }, { text: 'Cebu' }] },
        { label: 'orders', tight: true, cells: [{ text: 'cust', tone: 'gold' }, { text: 'item' }, { text: 'paid' }] },
        { tight: true, cells: [{ text: '7' }, { text: 'rice' }, { text: '55' }] },
        { tight: true, cells: [{ text: '9' }, { text: 'soap' }, { text: '20' }] },
        { tight: true, cells: [{ text: '7' }, { text: 'egg' }, { text: '9' }] },
      ],
      buttons: [{ id: 'move', text: 'Yes, move it' }, { id: 'keep', text: 'No, it stays with the order' }],
    };
  },
  right: (s) => [['a3', 'c3'], ['c3', 'a3'], ['hname', 'hcity'], ['hcity', 'hname'], ['hid'], ['keep']][s.step]!,
  next: (s) => ({ step: s.step + 1 }),
  why: (s) =>
    [
      'Look for the city of customer 7.',
      'Customer 7 is there twice.',
      'Which columns say something about the person, and nothing about this order?',
      'Name and city both hang on the customer number, not on the order.',
      'One number is enough to find the person again. It is called a foreign key.',
      'Today rice may cost 60. What Ana paid in March is a fact about her order and must not change.',
    ][s.step] ?? '',
  done: (s) => s.step > 5,
  end: () => 'One fact, one place. That is what normalizing means: every column depends on the key of its own table and on nothing else. And a price that was paid is not a copy, it is history.',
});

/* ---------------------------------------------------------------- MVCC */

interface Mvcc {
  versions: { v: string; from: number; to: number | null }[];
  asks: { tx: number; open: number[]; text: string }[];
  i: number;
}
const sees = (m: Mvcc) => {
  const { tx, open } = m.asks[m.i]!;
  const old = (x: number | null) => x !== null && x < tx && !open.includes(x);
  return m.versions.findIndex((v) => old(v.from) && !old(v.to));
};
export const mvcc = lab<Mvcc>({
  id: 'mvcc',
  title: 'Which version do you see?',
  start(r) {
    const p = int(r, 5, 8) * 10;
    return {
      versions: [{ v: `₱${p}`, from: 10, to: 20 }, { v: `₱${p + 5}`, from: 20, to: 30 }, { v: `₱${p + 12}`, from: 30, to: null }],
      asks: [
        { tx: 25, open: [], text: 'Transaction 25 began after 20 had finished and before 30 even started.' },
        { tx: 35, open: [], text: 'Transaction 35 began when 10, 20 and 30 were all finished.' },
        { tx: 31, open: [30], text: 'Transaction 31 began while 30 was still open.' },
        { tx: 15, open: [], text: 'Transaction 15 is an old report that has been running for an hour.' },
      ],
      i: 0,
    };
  },
  ask: (s) => `${s.asks[s.i]!.text} Which version of the price does it see?`,
  scene: (s) => ({
    rows: s.versions.map((v, i) => ({ tight: true, cells: [{ id: `v${i}`, text: v.v, tone: 'on' }, { text: String(v.from), sub: 'made by' }, { text: v.to === null ? 'nobody' : String(v.to), sub: 'replaced by' }] })),
  }),
  right: (s) => [`v${sees(s)}`],
  next: (s) => ({ ...s, i: s.i + 1 }),
  why(s) {
    const v = s.versions[sees(s)]!;
    const a = s.asks[s.i]!;
    return `Take the version that was made by a transaction that had finished when ${a.tx} began, and that nobody finished had replaced by then. That is the one made by ${v.from}.`;
  },
  done: (s) => s.i >= s.asks.length,
  end: () => 'An UPDATE does not overwrite. It writes a new version and marks the old one. So readers never wait for writers. The old versions stay until nobody can see them any more, and then VACUUM sweeps them out. One forgotten open transaction keeps all of them alive.',
});

/* ------------------------------------------------------ write-ahead log */

interface Wal {
  log: { tx: string; what: string }[];
  i: number;
  disk: string[];
}
export const wal = lab<Wal>({
  id: 'wal',
  title: 'After the power cut',
  start(r) {
    const flip = r() < 0.5;
    const a = { tx: 'T1', what: 'Ana 500 → 400' };
    const b = { tx: 'T2', what: 'Ben 80 → 60' };
    return { log: [a, ...(flip ? [b, { tx: 'T1', what: 'Leo 100 → 200' }] : [{ tx: 'T1', what: 'Leo 100 → 200' }, b]), { tx: 'T1', what: 'COMMIT' }], i: 0, disk: ['Ana 500', 'Leo 100', 'Ben 80'] };
  },
  ask(s) {
    const l = s.log[s.i]!;
    if (s.i === s.log.length - 1) return 'The log ends here. T2 has no COMMIT. What do you tell the customer of T2?';
    return `The power went off before the tables were written. Only the log survived. Line ${s.i + 1}: ${l.tx}, ${l.what}. Do you apply it?`;
  },
  scene: (s) => ({
    rows: [
      { label: 'Log', cells: [] },
      ...s.log.map((l, i) => ({ tight: true, cells: [{ text: l.tx, tone: (i === s.i ? 'on' : i < s.i ? 'dim' : undefined) as 'on' }, { text: l.what, tone: (i === s.i ? 'on' : i < s.i ? 'dim' : undefined) as 'on' }] })),
      { label: 'Tables on the disk', tight: true, cells: s.disk.map((d) => ({ text: d, tone: d.endsWith('400') || d.endsWith('200') ? 'ok' : undefined })) },
    ],
    buttons: s.i === s.log.length - 1 ? [{ id: 'paid', text: 'It is done' }, { id: 'not', text: 'It never happened, please try again' }] : [{ id: 'yes', text: 'Yes, its transaction has a COMMIT' }, { id: 'no', text: 'No, it was never finished' }],
  }),
  right(s) {
    if (s.i === s.log.length - 1) return ['not'];
    return [s.log[s.i]!.tx === 'T1' ? 'yes' : 'no'];
  },
  next(s, id) {
    const w = s.log[s.i]!.what;
    const disk = id === 'yes' ? s.disk.map((d) => (w.startsWith(d.split(' ')[0]!) ? `${d.split(' ')[0]} ${w.split('→ ')[1]}` : d)) : s.disk;
    return { ...s, disk, i: s.i + 1 };
  },
  why: (s) => (s.i === s.log.length - 1 ? 'Without COMMIT there is no promise. All or nothing: here it is nothing.' : `Look for a COMMIT of ${s.log[s.i]!.tx} further down in the log.`),
  done: (s) => s.i >= s.log.length,
  end: () => 'First the log, then the table. Adding a line to the end of a file is fast and safe. When the COMMIT is on the disk, the customer gets an OK, even if the tables are written much later. After a crash the log is played again.',
});

/* ----------------------------------------------------------------- LSM */

interface Lsm {
  mem: Record<string, string>;
  files: Record<string, string>[];
  todo: { k: string; v?: string }[];
  i: number;
  from: number;
}
export const lsm = lab<Lsm>({
  id: 'lsm',
  title: 'Write first, tidy up later',
  start(r) {
    const n = () => String(int(r, 10, 99));
    const files: Record<string, string>[] = [{ egg: n(), rice: n() }, { rice: n(), soap: n() }];
    return { mem: { egg: n() }, files, todo: [{ k: 'rice' }, { k: 'milk', v: n() }, { k: 'egg' }, { k: 'flush' }, { k: 'soap' }], i: 0, from: 0 };
  },
  ask(s) {
    const t = s.todo[s.i]!;
    if (t.k === 'flush') return 'The table in memory is full. What do you do with it?';
    if (t.v) return `Write milk = ${t.v}. Where does it go?`;
    return s.from === 0 ? `Read ${t.k}. Where do you look first?` : `It was not there. Where do you look next?`;
  },
  scene(s) {
    const box = (x: Record<string, string>): Cell[] => (Object.keys(x).length ? Object.keys(x).sort().map((k) => ({ text: `${k} ${x[k]}` })) : [{ text: 'empty', tone: 'dim' }]);
    return {
      rows: [{ cells: [{ id: 'm', text: 'Memory', tone: 'gold' }, ...box(s.mem)] }, ...s.files.map((f, i) => ({ cells: [{ id: `f${i}`, text: `File ${s.files.length - i}`, sub: i === 0 ? 'newest' : i === s.files.length - 1 ? 'oldest' : '', tone: 'on' as const }, ...box(f)] }))],
      buttons: s.todo[s.i]?.k === 'flush' ? [{ id: 'flush', text: 'Write it out as a new file' }, { id: 'mix', text: 'Sort it into the old file' }] : [],
    };
  },
  right(s) {
    const t = s.todo[s.i]!;
    if (t.k === 'flush') return ['flush'];
    if (t.v) return ['m'];
    return [s.from === 0 ? 'm' : `f${s.from - 1}`];
  },
  next(s, id) {
    const t = s.todo[s.i]!;
    if (id === 'flush') return { ...s, files: [s.mem, ...s.files], mem: {}, i: s.i + 1 };
    if (t.v) return { ...s, mem: { ...s.mem, [t.k]: t.v }, i: s.i + 1 };
    const here = s.from === 0 ? s.mem : s.files[s.from - 1]!;
    return t.k in here ? { ...s, i: s.i + 1, from: 0 } : { ...s, from: s.from + 1 };
  },
  why(s) {
    const t = s.todo[s.i]!;
    if (t.k === 'flush') return 'Files are never changed. A new one is written from start to end, and that is the fastest thing a disk can do.';
    if (t.v) return 'Every write goes to memory. Nothing on the disk is touched.';
    return 'From new to old. The first value that you find is the newest one, and older ones do not count.';
  },
  done: (s) => s.i >= s.todo.length,
  end: () => 'Writes are cheap, because nothing is searched and nothing is changed. Reads may have to look into several files. In the background the files are merged, and old values fall out. Cassandra and RocksDB work like this. PostgreSQL and MySQL prefer the B-tree.',
});

/* --------------------------------------------------------------- caches */

interface Cache {
  kind: 0 | 1 | 2;
  slots: { p: string; last: number; uses: number; came: number }[];
  reqs: string[];
  i: number;
  hits: number;
}
const RULE = ['LRU: the one that was not used for the longest time goes.', 'LFU: the one that was used least often goes.', 'FIFO: the one that came first goes, no matter what.'];
export const cacheLab = lab<Cache>({
  id: 'cache',
  title: 'Room for three',
  start(r) {
    const kind = int(r, 0, 2) as 0;
    const [a, b, c, d, e] = shuffle(r, ['rice', 'egg', 'soap', 'milk', 'fish']) as [string, string, string, string, string];
    return { kind, slots: [], reqs: [a, b, a, c, d, a, e, b, a], i: 0, hits: 0 };
  },
  ask(s) {
    const p = s.reqs[s.i]!;
    if (s.slots.some((x) => x.p === p)) return `Somebody wants "${p}". What is this?`;
    return s.slots.length < 3 ? `Somebody wants "${p}". What is this?` : `"${p}" is not here, and the cache is full. ${RULE[s.kind]} Who has to go?`;
  },
  scene(s) {
    const p = s.reqs[s.i];
    const full = s.slots.length === 3 && !s.slots.some((x) => x.p === p);
    return {
      rows: [
        { label: 'Cache', cells: [0, 1, 2].map((i): Cell => (s.slots[i] ? { id: full ? `s${i}` : undefined, text: s.slots[i]!.p, sub: `${s.slots[i]!.uses} ${s.slots[i]!.uses === 1 ? 'use' : 'uses'}, last at ${s.slots[i]!.last}`, tone: s.slots[i]!.p === p ? 'ok' : 'on' } : { text: 'free', tone: 'dim' })) },
        { label: 'Requests', cells: s.reqs.map((x, i) => ({ text: x, sub: String(i + 1), tone: i === s.i ? 'gold' : i < s.i ? 'dim' : undefined })) },
      ],
      buttons: full ? [] : [{ id: 'hit', text: 'A hit: answer from the cache' }, { id: 'miss', text: 'A miss: ask the database and keep it' }],
      facts: [['Rule', ['LRU', 'LFU', 'FIFO'][s.kind]!], ['Hits', `${s.hits} of ${s.i}`]],
    };
  },
  right(s) {
    const p = s.reqs[s.i]!;
    if (s.slots.some((x) => x.p === p)) return ['hit'];
    if (s.slots.length < 3) return ['miss'];
    const m = (x: Cache['slots'][0]) => [x.last, x.uses * 100 + x.last, x.came][s.kind]!;
    const low = Math.min(...s.slots.map(m));
    if (s.kind === 1) {
      const few = Math.min(...s.slots.map((x) => x.uses));
      return s.slots.flatMap((x, i) => (x.uses === few ? [`s${i}`] : []));
    }
    return s.slots.flatMap((x, i) => (m(x) === low ? [`s${i}`] : []));
  },
  next(s, id) {
    const p = s.reqs[s.i]!;
    const now = s.i + 1;
    if (id === 'hit') return { ...s, i: now, hits: s.hits + 1, slots: s.slots.map((x) => (x.p === p ? { ...x, last: now, uses: x.uses + 1 } : x)) };
    const fresh = { p, last: now, uses: 1, came: now };
    if (id === 'miss') return { ...s, i: now, slots: [...s.slots, fresh] };
    return { ...s, i: now, slots: s.slots.map((x, i) => (`s${i}` === id ? fresh : x)) };
  },
  why(s, id) {
    const p = s.reqs[s.i]!;
    if (id === 'hit' || id === 'miss') return s.slots.some((x) => x.p === p) ? `"${p}" is in the cache.` : `"${p}" is not in the cache.`;
    return `${RULE[s.kind]} ${s.slots.map((x) => (s.kind === 0 ? `${x.p}: last at ${x.last}` : s.kind === 1 ? `${x.p}: ${x.uses} uses` : `${x.p}: came at ${x.came}`)).join(', ')}.`;
  },
  done: (s) => s.i >= s.reqs.length,
  end: (s) => `${s.hits} of ${s.reqs.length} requests never reached the database. ${['LRU is the usual choice, because what was just used is often used again.', 'LFU protects the all-time favourites, but it is slow to notice that a favourite went out of fashion.', 'FIFO is the simplest, and it happily throws out your most popular item.'][s.kind]}`,
});

export const DATA = [btree, indexScan, normalize, mvcc, wal, lsm, cacheLab];
