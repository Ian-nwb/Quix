import { int, lab, pick, shuffle, some, type Cell, type Tone } from './lab.ts';

/* ----------------------------------------------------------------- bits */

export const bits = lab<{ goal: number; bits: boolean[] }>({
  id: 'bits',
  title: 'Eight switches',
  start: (r) => ({ goal: pick(r, [5, 9, 13, 22, 37, 65, 77, 100, 130, 170, 200, 255]), bits: Array(8).fill(false) }),
  ask: (s) => `Switch on bits until they add up to ${s.goal}.`,
  scene(s) {
    const sum = s.bits.reduce((a, b, i) => a + (b ? 2 ** (7 - i) : 0), 0);
    return {
      rows: [{ tight: true, cells: s.bits.map((b, i): Cell => ({ id: `b${i}`, text: b ? '1' : '0', sub: String(2 ** (7 - i)), tone: b ? 'on' : undefined })) }],
      facts: [['Binary', s.bits.map(Number).join('')], ['Sum', String(sum)], ['Goal', String(s.goal)]],
    };
  },
  right(s) {
    const want = s.goal.toString(2).padStart(8, '0');
    return s.bits.flatMap((b, i) => (b !== (want[i] === '1') ? [`b${i}`] : []));
  },
  free: () => true,
  next(s, id) {
    const i = Number(id.slice(1));
    return { ...s, bits: s.bits.map((b, k) => (k === i ? !b : b)) };
  },
  why: () => '',
  done: (s) => s.bits.reduce((a, b, i) => a + (b ? 2 ** (7 - i) : 0), 0) === s.goal,
  end: (s) => `${s.goal} is ${s.goal.toString(2).padStart(8, '0')}. Each switch is worth twice the one to its right. Eight of them are one byte, and a byte can hold 0 to 255.`,
});

/* ----------------------------------------------------------- below zero */

const worth = (i: number) => (i === 0 ? -128 : 2 ** (7 - i));
const below = (bits: boolean[]) => bits.reduce((a, b, i) => a + (b ? worth(i) : 0), 0);
export const signed = lab<{ goal: number; bits: boolean[] }>({
  id: 'signed',
  title: 'Switches below zero',
  start: (r) => ({ goal: pick(r, [-1, -3, -8, -28, -56, -77, -100, -127]), bits: Array(8).fill(false) }),
  ask: (s) => `The first switch now counts as -128. Make ${s.goal}.`,
  scene: (s) => ({
    rows: [{ tight: true, cells: s.bits.map((b, i): Cell => ({ id: `b${i}`, text: b ? '1' : '0', sub: String(worth(i)), tone: b ? (i ? 'on' : 'bad') : undefined })) }],
    facts: [['Binary', s.bits.map(Number).join('')], ['Sum', String(below(s.bits))], ['Goal', String(s.goal)]],
  }),
  right(s) {
    const want = (s.goal + 256).toString(2).padStart(8, '0');
    return s.bits.flatMap((b, i) => (b !== (want[i] === '1') ? [`b${i}`] : []));
  },
  free: () => true,
  next(s, id) {
    const i = Number(id.slice(1));
    return { ...s, bits: s.bits.map((b, k) => (k === i ? !b : b)) };
  },
  why: () => '',
  done: (s) => below(s.bits) === s.goal,
  end: (s) => `${s.goal} is ${(s.goal + 256).toString(2).padStart(8, '0')}. First take -128, then add up until it fits. This way of writing is called two's complement, and nearly every computer uses it.`,
});

/* ------------------------------------------------------------ processor */

interface Cpu {
  prog: { op: 'LOAD' | 'ADD' | 'SUB' | 'STORE' | 'JUMPZ' | 'JUMP' | 'STOP'; at: number }[];
  mem: number[];
  acc: number;
  pc: number;
  stage: 'fetch' | 'where' | 'do';
  ran: number;
}
export const cpu = lab<Cpu>({
  id: 'cpu',
  title: 'You are the processor',
  start(r) {
    const n = pick(r, [2, 3]);
    const p = int(r, 3, 9);
    // Adds p to the result n times.
    return {
      prog: [
        { op: 'LOAD', at: 0 },
        { op: 'JUMPZ', at: 8 },
        { op: 'SUB', at: 1 },
        { op: 'STORE', at: 0 },
        { op: 'LOAD', at: 3 },
        { op: 'ADD', at: 2 },
        { op: 'STORE', at: 3 },
        { op: 'JUMP', at: 0 },
        { op: 'STOP', at: 0 },
      ],
      mem: [n, 1, p, 0],
      acc: 0,
      pc: 0,
      stage: 'fetch',
      ran: 0,
    };
  },
  ask(s) {
    const i = s.prog[s.pc]!;
    if (s.stage === 'fetch') return s.ran === 0 ? 'Fetch: the counter says which instruction comes next. Tap it.' : 'Fetch the next instruction. The counter shows its number.';
    if (s.stage === 'where') return { LOAD: `Load: copy a value from memory into the register. Which one does LOAD m${i.at} mean?`, ADD: `Add: which place in memory is added to the register?`, SUB: `Subtract: which place in memory is taken away from the register?`, STORE: 'Store: where does the value of the register go?', JUMPZ: `Jump if zero: the register holds ${s.acc}. Which instruction is next?`, JUMP: 'Jump: which instruction is next?', STOP: 'Stop: tap it again to switch off.' }[i.op];
    return '';
  },
  scene(s) {
    const jumping = s.stage === 'where' && (s.prog[s.pc]!.op === 'JUMP' || s.prog[s.pc]!.op === 'JUMPZ' || s.prog[s.pc]!.op === 'STOP');
    const names = ['count', 'one', 'price', 'total'];
    return {
      facts: [['Counter', String(s.pc)], ['Register', String(s.acc)]],
      rows: [
        ...[0, 1, 2].map((k) => ({
          label: k ? undefined : 'Instructions',
          cells: s.prog.slice(k * 3, k * 3 + 3).map((x, i): Cell => {
            const n = k * 3 + i;
            return { id: s.stage === 'fetch' || jumping ? `i${n}` : undefined, text: x.op === 'STOP' ? 'STOP' : `${x.op} ${x.op.startsWith('JUMP') ? x.at : `m${x.at}`}`, sub: String(n), tone: n === s.pc && s.stage === 'where' ? 'on' : undefined };
          }),
        })),
        { label: 'Memory', cells: s.mem.map((v, i) => ({ id: s.stage === 'where' && !jumping ? `m${i}` : undefined, text: String(v), sub: `m${i} ${names[i]}` })) },
      ],
    };
  },
  right(s) {
    const i = s.prog[s.pc]!;
    if (s.stage === 'fetch') return [`i${s.pc}`];
    if (i.op === 'JUMP') return [`i${i.at}`];
    if (i.op === 'JUMPZ') return [`i${s.acc === 0 ? i.at : s.pc + 1}`];
    if (i.op === 'STOP') return [`i${s.pc}`];
    return [`m${i.at}`];
  },
  next(s) {
    const i = s.prog[s.pc]!;
    if (s.stage === 'fetch') return { ...s, stage: 'where' };
    const n = { ...s, mem: [...s.mem], stage: 'fetch' as const, pc: s.pc + 1, ran: s.ran + 1 };
    if (i.op === 'LOAD') n.acc = s.mem[i.at]!;
    if (i.op === 'ADD') n.acc = s.acc + s.mem[i.at]!;
    if (i.op === 'SUB') n.acc = s.acc - s.mem[i.at]!;
    if (i.op === 'STORE') n.mem[i.at] = s.acc;
    if (i.op === 'JUMP') n.pc = i.at;
    if (i.op === 'JUMPZ') n.pc = s.acc === 0 ? i.at : s.pc + 1;
    if (i.op === 'STOP') n.pc = -1;
    // After two rounds you have seen it all. The rest runs by itself.
    return n;
  },
  why(s) {
    const i = s.prog[s.pc]!;
    if (s.stage === 'fetch') return `The counter says ${s.pc}. A processor never picks an instruction by itself, it only follows the counter.`;
    if (i.op === 'JUMPZ') return s.acc === 0 ? `The register is 0, so it does jump, to instruction ${i.at}.` : `The register is ${s.acc}, not 0. So nothing happens and the next one follows.`;
    if (i.op === 'JUMP') return `It says JUMP ${i.at}, so the counter becomes ${i.at}.`;
    if (i.op === 'STOP') return 'It is over. Tap STOP.';
    return `${i.op} m${i.at} means the place with the name m${i.at}.`;
  },
  done: (s) => s.pc === -1,
  end: (s) => `The total is ${s.mem[3]}. This tiny program multiplies, although the processor can only add. Fetch, decode, do, and again: a real one does that billions of times a second.`,
});

/* ------------------------------------------------------- the scheduler */

interface Sched {
  jobs: { name: string; left: number; from: number }[];
  line: number[];
  time: number;
  slice: number;
  log: string[];
}
export const scheduler = lab<Sched>({
  id: 'scheduler',
  title: 'One core, three programs',
  start(r) {
    const [a, b, c] = [int(r, 2, 4), int(r, 1, 3), int(r, 2, 3)];
    return { jobs: [{ name: 'Browser', left: a, from: a }, { name: 'Music', left: b, from: b }, { name: 'Backup', left: c, from: c }], line: [0, 1, 2], time: 0, slice: 1, log: [] };
  },
  ask: (s) => (s.time === 0 ? 'Round robin: everyone gets one slice of time, then goes to the back of the line. Who runs first?' : 'The slice is over. Who runs now?'),
  scene: (s) => ({
    rows: [
      { label: 'Programs', cells: s.jobs.map((j, i) => ({ id: j.left ? `j${i}` : undefined, text: j.name, sub: j.left ? `${j.left} left` : 'done', tone: j.left ? undefined : 'dim' })) },
      { label: 'Waiting line, front on the left', tight: true, cells: s.line.length ? s.line.map((i) => ({ text: s.jobs[i]!.name })) : [{ text: 'empty', tone: 'dim' }] },
      { label: 'What the core did', tight: true, cells: s.log.length ? s.log.map((n) => ({ text: n[0]!, tone: 'on' })) : [{ text: 'nothing yet', tone: 'dim' }] },
    ],
  }),
  right: (s) => [`j${s.line[0]}`],
  next(s) {
    const i = s.line[0]!;
    const jobs = s.jobs.map((j, k) => (k === i ? { ...j, left: j.left - 1 } : j));
    return { ...s, jobs, line: [...s.line.slice(1), ...(jobs[i]!.left ? [i] : [])], time: s.time + 1, log: [...s.log, s.jobs[i]!.name] };
  },
  why: (s) => `${s.jobs[s.line[0]!]!.name} is at the front of the line. The others wait their turn, so nobody starves.`,
  done: (s) => !s.line.length,
  end: (s) => `${s.time} slices for three programs, and it looked as if all ran at once. One core only ever does one thing. It just switches faster than you can see.`,
});

/* --------------------------------------------------------- the call stack */

interface Calls {
  n: number;
  stack: { n: number; got: number | null }[];
  down: boolean;
}
export const callStack = lab<Calls>({
  id: 'callStack',
  title: 'The tower of calls',
  start: (r) => ({ n: int(r, 3, 5), stack: [], down: true }),
  ask(s) {
    if (!s.stack.length) return `factorial(${s.n}) is called. Put its frame on the stack.`;
    const top = s.stack.at(-1)!;
    if (s.down) return top.n > 1 ? `factorial(${top.n}) needs factorial(${top.n - 1}) before it can go on. What happens?` : 'factorial(1) knows its answer without asking anyone. What happens?';
    return `The top frame now knows its answer: ${top.got}. What happens?`;
  },
  scene: (s) => ({
    rows: [...s.stack].reverse().map((f, i) => ({ label: i ? undefined : 'Stack, top first', cells: [{ text: `factorial(${f.n})`, sub: f.got === null ? 'waits' : `returns ${f.got}`, tone: i ? undefined : 'on' }] })),
    buttons: [{ id: 'call', text: 'Put a new frame on top' }, { id: 'return', text: 'Return and take the top off' }],
  }),
  right(s) {
    if (!s.stack.length) return ['call'];
    return s.down && s.stack.at(-1)!.n > 1 ? ['call'] : ['return'];
  },
  next(s, id) {
    if (id === 'call') return { ...s, stack: [...s.stack, { n: s.stack.length ? s.stack.at(-1)!.n - 1 : s.n, got: null }] };
    const stack = s.stack.slice(0, -1).map((f) => ({ ...f }));
    const top = s.stack.at(-1)!;
    const v = top.got ?? 1;
    const below = stack.at(-1);
    if (below) below.got = below.n * v;
    return { ...s, stack, down: false };
  },
  why: (s, id) => (id === 'return' ? 'It cannot return yet, because it does not know its answer. It has to ask first.' : s.down ? 'It is the smallest case. It does not call anyone, it just answers.' : 'It has its answer. There is nobody left to ask.'),
  done: (s) => !s.down && !s.stack.length,
  end: (s) => `The answer is ${[...Array(s.n)].reduce((a: number, _, i) => a * (i + 1), 1)}. The last one in is the first one out. If the calls never reach a smallest case, the stack runs full: that is a stack overflow.`,
});

/* -------------------------------------------------- memory and pointers */

interface Mem {
  step: number;
  copies: boolean;
}
export const pointers = lab<Mem>({
  id: 'pointers',
  title: 'Two names, one list',
  start: (r) => ({ step: 0, copies: r() < 0 }),
  ask: (s) =>
    [
      'cart = [20, 35]. The list lives on the heap. Where does the name "cart" point?',
      'saved = cart. Nothing is copied, except the address. Where does "saved" point?',
      'cart.push(50). Which list grows?',
      'What does "saved" show now? Tap the list it sees.',
      'saved = [...cart] makes a real copy. Where does "saved" point now?',
      'cart.push(99). Which list grows this time?',
    ][s.step] ?? '',
  scene(s) {
    const one = `[20, 35${s.step > 2 ? ', 50' : ''}${s.step > 5 ? ', 99' : ''}]`;
    return {
      h: 58,
      nodes: [
        { id: 'cart', x: 16, y: 14, text: 'cart', shape: 'box', tone: 'gold' },
        { id: 'saved', x: 16, y: 44, text: 'saved', shape: 'box', tone: s.step > 1 ? 'gold' : 'dim' },
        { id: 'A', x: 72, y: 14, text: one, sub: 'address A', shape: 'box', tone: 'on' },
        { id: 'B', x: 72, y: 44, text: s.step > 4 ? '[20, 35, 50]' : 'free', sub: 'address B', shape: 'box', tone: s.step > 4 ? 'on' : 'dim' },
      ],
      edges: [...(s.step > 0 ? [{ a: 'cart', b: 'A', arrow: true }] : []), ...(s.step > 1 && s.step < 5 ? [{ a: 'saved', b: 'A', arrow: true }] : []), ...(s.step >= 5 ? [{ a: 'saved', b: 'B', arrow: true }] : [])],
    };
  },
  right: (s) => [s.step === 4 ? 'B' : 'A'],
  next: (s) => ({ ...s, step: s.step + 1 }),
  why: (s) =>
    [
      'The list was put at address A.',
      '"saved = cart" copies the address, not the list. Both names now lead to A.',
      '"cart" leads to A, so the list at A grows.',
      '"saved" still leads to A. It sees everything that happens there.',
      'The three dots make a new list at a new address, B.',
      '"cart" still leads to A. The copy at B does not notice.',
    ][s.step] ?? '',
  done: (s) => s.step > 5,
  end: () => 'Numbers are copied. Lists and objects are shared until you copy them on purpose. Half of all "who changed my data?" bugs are two names for one list.',
});

/* --------------------------------------------------------- binary search */

interface Bin {
  nums: number[];
  goal: number;
  low: number;
  high: number;
  mid: number | null;
  looks: number;
  found: boolean;
}
export const binarySearch = lab<Bin>({
  id: 'binarySearch',
  title: 'Halve it',
  start(r) {
    const nums = some(r, 11, 2, 98).sort((a, b) => a - b);
    return { nums, goal: pick(r, nums), low: 0, high: 10, mid: null, looks: 0, found: false };
  },
  ask: (s) => (s.mid === null ? `Find ${s.goal}. Tap the one in the middle of what is left.` : `${s.nums[s.mid]} is ${s.nums[s.mid]! < s.goal ? 'too small' : 'too big'}. Which side can you throw away?`),
  scene: (s) => ({
    rows: [{ tight: true, cells: s.nums.map((v, i) => ({ id: s.mid === null && i >= s.low && i <= s.high ? `n${i}` : undefined, text: i < s.low || i > s.high ? '' : i === s.mid || s.found ? String(v) : '?', sub: String(i), tone: (i < s.low || i > s.high ? 'dim' : i === s.mid ? 'on' : undefined) as Tone | undefined })) }],
    buttons: s.mid === null ? [] : [{ id: 'left', text: 'The left side and the middle' }, { id: 'right', text: 'The right side and the middle' }],
    facts: [['low', String(s.low)], ['high', String(s.high)], ['Looks', String(s.looks)]],
  }),
  right(s) {
    if (s.mid !== null) return [s.nums[s.mid]! < s.goal ? 'left' : 'right'];
    const m = (s.low + s.high) / 2;
    return [...new Set([`n${Math.floor(m)}`, `n${Math.ceil(m)}`])];
  },
  next(s, id) {
    if (id === 'left') return { ...s, low: s.mid! + 1, mid: null };
    if (id === 'right') return { ...s, high: s.mid! - 1, mid: null };
    const i = Number(id.slice(1));
    return { ...s, mid: i, looks: s.looks + 1, found: s.nums[i] === s.goal };
  },
  why: (s) => (s.mid === null ? `Between ${s.low} and ${s.high} the middle is (${s.low} + ${s.high}) / 2. The middle always throws away the most.` : `The list is sorted. If ${s.nums[s.mid]} is ${s.nums[s.mid]! < s.goal ? 'too small, everything to its left is even smaller' : 'too big, everything to its right is even bigger'}.`),
  done: (s) => s.found,
  end: (s) => `${s.looks} ${s.looks === 1 ? 'look' : 'looks'} for 11 numbers. A million numbers need about 20, a billion about 30. That is what log n means.`,
});

/* ----------------------------------------------------------- sorting */

interface Sort {
  a: number[];
  i: number;
  k: number;
  moves: number;
}
export const insertionSort = lab<Sort>({
  id: 'insertionSort',
  title: 'Sort like a hand of cards',
  start(r) {
    let a = some(r, 5, 1, 30);
    while (a[0]! < a[1]! && a[1]! < a[2]!) a = shuffle(r, a);
    return { a, i: 1, k: 1, moves: 0 };
  },
  ask: (s) => `Everything left of the line is sorted. ${s.a[s.k]} wants to find its place. Is its left neighbour bigger?`,
  scene: (s) => ({
    rows: [{ tight: true, cells: s.a.map((v, i) => ({ text: String(v), tone: i === s.k ? 'on' : i <= s.i ? 'ok' : undefined })) }],
    buttons: [{ id: 'swap', text: 'Swap them' }, { id: 'stay', text: 'It stays here' }],
    facts: [['Swaps', String(s.moves)]],
  }),
  right: (s) => [s.k > 0 && s.a[s.k - 1]! > s.a[s.k]! ? 'swap' : 'stay'],
  next(s, id) {
    if (id === 'stay') return { ...s, i: s.i + 1, k: s.i + 1 };
    const a = [...s.a];
    [a[s.k - 1], a[s.k]] = [a[s.k]!, a[s.k - 1]!];
    return { ...s, a, k: s.k - 1, moves: s.moves + 1 };
  },
  why: (s) => (s.k === 0 ? 'There is nobody to its left any more.' : s.a[s.k - 1]! > s.a[s.k]! ? `${s.a[s.k - 1]} is bigger than ${s.a[s.k]}, so they stand the wrong way round.` : `${s.a[s.k - 1]} is not bigger than ${s.a[s.k]}. Everything further left is even smaller, so you are done with this one.`),
  done: (s) => s.i >= s.a.length,
  end: (s) => `Sorted with ${s.moves} swaps. If the list is almost sorted, this is very fast. If it stands backwards, every card passes every other: n times n.`,
});

interface Merge {
  a: number[];
  b: number[];
  out: number[];
}
export const mergeLab = lab<Merge>({
  id: 'merge',
  title: 'Zip two sorted lists',
  start(r) {
    const all = some(r, 8, 1, 60);
    return { a: all.slice(0, 4).sort((x, y) => x - y), b: all.slice(4).sort((x, y) => x - y), out: [] };
  },
  ask: () => 'Only look at the two front numbers. Which one goes next?',
  scene: (s) => ({
    rows: [
      { label: 'Sorted half', tight: true, cells: s.a.length ? s.a.map((v, i) => ({ id: i ? undefined : 'a', text: String(v), tone: i ? undefined : 'on' })) : [{ text: 'empty', tone: 'dim' }] },
      { label: 'Sorted half', tight: true, cells: s.b.length ? s.b.map((v, i) => ({ id: i ? undefined : 'b', text: String(v), tone: i ? undefined : 'on' })) : [{ text: 'empty', tone: 'dim' }] },
      { label: 'Result', tight: true, cells: s.out.length ? s.out.map((v) => ({ text: String(v), tone: 'ok' })) : [{ text: 'nothing yet', tone: 'dim' }] },
    ],
  }),
  right: (s) => [!s.b.length || (s.a.length && s.a[0]! < s.b[0]!) ? 'a' : 'b'],
  next: (s, id) => (id === 'a' ? { ...s, a: s.a.slice(1), out: [...s.out, s.a[0]!] } : { ...s, b: s.b.slice(1), out: [...s.out, s.b[0]!] }),
  why: () => 'Both halves are sorted, so the smallest number of all can only be one of the two in front. Take the smaller one.',
  done: (s) => !s.a.length && !s.b.length,
  end: () => 'Eight numbers, eight steps. Merge sort cuts the list in half until single numbers are left, and then zips. log n levels with n steps each: n log n, always.',
});

interface Part {
  a: number[];
  i: number;
  wall: number;
}
export const partition = lab<Part>({
  id: 'partition',
  title: 'Around the pivot',
  start: (r) => ({ a: some(r, 7, 1, 50), i: 0, wall: 0 }),
  ask: (s) => (s.i < s.a.length - 1 ? `The pivot is ${s.a.at(-1)}. Does ${s.a[s.i]} belong left of the wall?` : 'All are checked. Where does the pivot go?'),
  scene: (s) => ({
    rows: [{ tight: true, cells: s.a.map((v, i) => ({ text: String(v), sub: i === s.wall ? 'wall' : undefined, tone: i === s.a.length - 1 ? 'gold' : i === s.i ? 'on' : i < s.wall ? 'ok' : i < s.i ? 'dim' : undefined })) }],
    buttons: s.i < s.a.length - 1 ? [{ id: 'left', text: 'Yes, swap it to the wall' }, { id: 'stay', text: 'No, leave it' }] : [{ id: 'wall', text: 'To the wall' }, { id: 'end', text: 'It stays at the end' }],
  }),
  right: (s) => [s.i < s.a.length - 1 ? (s.a[s.i]! < s.a.at(-1)! ? 'left' : 'stay') : 'wall'],
  next(s, id) {
    if (id === 'stay') return { ...s, i: s.i + 1 };
    const a = [...s.a];
    [a[s.i], a[s.wall]] = [a[s.wall]!, a[s.i]!];
    return { a, i: s.i + 1, wall: s.wall + (id === 'left' ? 1 : 0) };
  },
  why: (s) => (s.i < s.a.length - 1 ? `${s.a[s.i]} is ${s.a[s.i]! < s.a.at(-1)! ? 'smaller' : 'bigger'} than the pivot ${s.a.at(-1)}. Smaller ones go left of the wall.` : 'Everything left of the wall is smaller, everything after it is bigger. So the pivot belongs exactly there.'),
  done: (s) => s.i >= s.a.length,
  end: (s) => `${s.a[s.wall]} now stands where it will stand for ever. Quicksort does the same again with the left part and with the right part.`,
});
/* ---------------------------------------------------------------- adder */

export const adder = lab<{ a: number; b: number; n: number; col: number; carry: number; out: string }>({
  id: 'adder',
  title: 'Add like a processor',
  start(r) {
    const n = 5;
    // Without a single carry it would be boring.
    for (;;) {
      const [a, b] = [int(r, 5, 31), int(r, 5, 31)];
      if ((a & b) !== 0) return { a, b, n, col: 0, carry: 0, out: '' };
    }
  },
  ask(s) {
    const [x, y] = [(s.a >> s.col) & 1, (s.b >> s.col) & 1];
    return `The marked column: ${x} + ${y}${s.carry ? ', and 1 carried over' : ''}. What do you write down, and what do you carry to the left?`;
  },
  scene(s) {
    const row = (v: number, label: string) => ({ label, tight: true, cells: Array.from({ length: s.n + 1 }, (_, i): Cell => ({ text: i === 0 ? '' : String((v >> (s.n - i)) & 1), tone: s.n - i === s.col ? 'gold' : undefined })) });
    return {
      rows: [
        { label: 'Carried', tight: true, cells: Array.from({ length: s.n + 1 }, (_, i): Cell => ({ text: s.n - i === s.col && s.carry ? '1' : '', tone: s.n - i === s.col && s.carry ? 'wait' : 'dim' })) },
        row(s.a, `${s.a}`),
        row(s.b, `+ ${s.b}`),
        { label: 'Result', tight: true, cells: Array.from({ length: s.n + 1 }, (_, i): Cell => ({ text: s.out.padStart(s.n + 1, ' ')[i]!.trim(), tone: s.out.padStart(s.n + 1, ' ')[i] !== ' ' ? 'ok' : undefined })) },
      ],
      buttons: s.col >= s.n ? [] : [{ id: '00', text: 'Write 0, carry 0' }, { id: '10', text: 'Write 1, carry 0' }, { id: '01', text: 'Write 0, carry 1' }, { id: '11', text: 'Write 1, carry 1' }],
    };
  },
  right(s) {
    const sum = ((s.a >> s.col) & 1) + ((s.b >> s.col) & 1) + s.carry;
    return [`${sum % 2}${sum >> 1}`];
  },
  next(s, id) {
    const carry = Number(id[1]);
    const col = s.col + 1;
    const out = id[0] + s.out;
    return { ...s, col, carry, out: col === s.n ? carry + out : out };
  },
  why(s) {
    const sum = ((s.a >> s.col) & 1) + ((s.b >> s.col) & 1) + s.carry;
    return `Together that is ${sum}. In binary ${sum} is written ${sum.toString(2)}: the right digit stays here, ${sum > 1 ? 'the left one moves on' : 'and nothing moves on'}.`;
  },
  done: (s) => s.col >= s.n,
  end: (s) => `${s.a} + ${s.b} = ${s.a + s.b}. "Write 1" is exactly true when an odd number of ones meet: an XOR gate. "Carry 1" is true when at least two do: AND and OR gates. A handful of gates for each column, 64 columns in a row, and you have built what adds in every processor.`,
});
export const MACHINE = [bits, signed, adder, cpu, scheduler, callStack, pointers, binarySearch, insertionSort, mergeLab, partition];
