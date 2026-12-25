import { int, lab, pick, shuffle, some, type Cell, type Node } from './lab.ts';

/* ------------------------------------------------------ consistent ring */

interface Ring {
  servers: { n: string; at: number }[];
  keys: { k: string; at: number }[];
  i: number;
  dead: string | null;
  moved: string[];
}
const own = (servers: Ring['servers'], at: number) => [...servers].sort((a, b) => a.at - b.at).find((s) => s.at >= at) ?? [...servers].sort((a, b) => a.at - b.at)[0]!;
export const ringLab = lab<Ring>({
  id: 'ring',
  title: 'Keys on a ring',
  start(r) {
    const at = shuffle(r, [8, 20, 33, 45, 58, 70, 83, 95]);
    const servers = ['A', 'B', 'C'].map((n, i) => ({ n, at: [12, 46, 78][i]! + int(r, -4, 4) }));
    return { servers, keys: at.slice(0, 5).map((x, i) => ({ k: `k${i + 1}`, at: servers.some((s) => s.at === x) ? x + 1 : x })), i: 0, dead: null, moved: [] };
  },
  ask(s) {
    if (s.i < 5) return `${s.keys[s.i]!.k} sits at ${s.keys[s.i]!.at}. Walk clockwise to the next server. Who owns it?`;
    const lost = s.keys.filter((k) => own(s.servers, k.at).n === s.dead);
    const k = lost.find((x) => !s.moved.includes(x.k));
    return k ? `Server ${s.dead} died. ${k.k} at ${k.at} needs a new home. Who gets it?` : '';
  },
  scene(s) {
    const pos = (at: number, r: number) => ({ x: 50 + r * Math.sin((at / 100) * 2 * Math.PI), y: 42 - r * Math.cos((at / 100) * 2 * Math.PI) });
    const alive = s.servers.filter((x) => x.n !== s.dead);
    const col = (k: Ring['keys'][0], i: number) => (i < s.i || s.i >= 5 ? (s.dead && own(s.servers, k.at).n === s.dead ? (s.moved.includes(k.k) ? 'ok' : 'bad') : 'dim') : i === s.i ? 'gold' : undefined);
    void alive;
    return {
      h: 86,
      nodes: [
        ...s.servers.map((x): Node => ({ id: x.n, ...pos(x.at, 30), text: x.n, sub: String(x.at), shape: 'box', tone: x.n === s.dead ? 'bad' : 'on' })),
        ...s.keys.map((k, i): Node => ({ id: k.k, ...pos(k.at, 16), text: k.k, tone: col(k, i) })),
      ],
      facts: [['Clockwise', '0 to 99, then round again']],
    };
  },
  right(s) {
    if (s.i < 5) return [own(s.servers, s.keys[s.i]!.at).n];
    const k = s.keys.find((x) => own(s.servers, x.at).n === s.dead && !s.moved.includes(x.k))!;
    return [own(s.servers.filter((x) => x.n !== s.dead), k.at).n];
  },
  next(s) {
    if (s.i < 4) return { ...s, i: s.i + 1 };
    if (s.i === 4) {
      const count = (n: string) => s.keys.filter((k) => own(s.servers, k.at).n === n).length;
      return { ...s, i: 5, dead: s.servers.map((x) => x.n).find((n) => count(n) > 0 && count(n) < 4) ?? s.servers.find((x) => count(x.n) > 0)!.n };
    }
    const k = s.keys.find((x) => own(s.servers, x.at).n === s.dead && !s.moved.includes(x.k))!;
    return { ...s, moved: [...s.moved, k.k] };
  },
  why(s, id) {
    if (id === s.dead) return 'That one is dead.';
    if (id.startsWith('k')) return 'That is a key. Look for a server.';
    return 'Go clockwise, so the numbers get bigger. The first server you meet is the owner. After 99 comes 0 again.';
  },
  done: (s) => s.i >= 5 && s.keys.every((k) => own(s.servers, k.at).n !== s.dead || s.moved.includes(k.k)),
  end: (s) => `Only ${s.moved.length} of 5 keys moved, and everybody else kept their data. With "hash modulo number of servers" almost every key would have moved, and your cache would be cold in one second. Real rings give each server many small spots, so that the load is even.`,
});

/* -------------------------------------------------------------- quorum */

interface Quorum {
  vals: number[];
  w: number[];
  phase: 'write' | 'read' | 'answer';
  down: number;
  r: number[];
}
export const quorum = lab<Quorum>({
  id: 'quorum',
  title: 'Enough of them agree',
  start: (r) => ({ vals: [1, 1, 1], w: [], phase: 'write', down: int(r, 0, 2), r: [] }),
  ask(s) {
    if (s.phase === 'write') return `Three copies, and copy ${s.down + 1} does not answer. Write version 2 to two of them.`;
    if (s.phase === 'read') return `Copy ${s.down + 1} is back, but it missed the write. Read from any two copies.`;
    return `You got ${s.r.map((i) => `version ${s.vals[i]}`).join(' and ')}. What do you tell the client?`;
  },
  scene: (s) => ({
    h: 40,
    nodes: [0, 1, 2].map((i): Node => ({ id: `c${i}`, x: 18 + i * 32, y: 18, text: `v${s.vals[i]}`, sub: s.phase === 'write' && i === s.down ? 'down' : `copy ${i + 1}`, shape: 'box', tone: s.phase === 'write' && i === s.down ? 'bad' : s.r.includes(i) || (s.phase === 'write' && s.w.includes(i)) ? 'on' : undefined })),
    buttons: s.phase === 'answer' ? [{ id: 'new', text: 'The newest version of both' }, { id: 'first', text: 'Whatever came first' }, { id: 'error', text: 'An error, they do not agree' }] : [],
    facts: [['Copies', '3'], ['Write to', '2'], ['Read from', '2']],
  }),
  right(s) {
    if (s.phase === 'answer') return ['new'];
    return [0, 1, 2].filter((i) => (s.phase === 'write' ? i !== s.down && !s.w.includes(i) : !s.r.includes(i))).map((i) => `c${i}`);
  },
  next(s, id) {
    if (s.phase === 'answer') return { ...s, r: [...s.r, 9] };
    const i = Number(id.slice(1));
    if (s.phase === 'write') {
      const w = [...s.w, i];
      return { ...s, w, vals: s.vals.map((v, k) => (k === i ? 2 : v)), phase: w.length === 2 ? 'read' : 'write' };
    }
    const r = [...s.r, i];
    return { ...s, r, phase: r.length === 2 ? 'answer' : 'read' };
  },
  why(s, id) {
    if (s.phase === 'answer') return id === 'first' ? 'The faster one could be the old one.' : 'They need not agree. At least one of the two has the newest version, and the number shows which one.';
    return s.phase === 'write' && Number(id.slice(1)) === s.down ? 'That one is down.' : 'You have that one already.';
  },
  done: (s) => s.r.includes(9),
  end: () => 'Two that wrote and two that read, out of three: at least one copy is in both groups. The rule is W + R > N. Then a read always meets the last write, although one copy was down all the time.',
});

/* ----------------------------------------------------------------- Raft */

interface Raft {
  step: number;
  logs: number[];
  cand: number;
}
export const raft = lab<Raft>({
  id: 'raft',
  title: 'Who leads now?',
  start: (r) => pick(r, [{ step: 0, logs: [4, 4, 3, 4, 2], cand: 0 }, { step: 0, logs: [5, 3, 5, 5, 4], cand: 0 }, { step: 0, logs: [3, 5, 5, 2, 5], cand: 1 }]),
  ask(s) {
    return (
      [
        'Five servers keep the same log. The leader has just died, and server E noticed first. Its log is short. Can E win the vote?',
        'The next one tries. Who can win? A server only votes for somebody whose log is at least as long as its own.',
        'It has its own vote. How many votes does it need out of five?',
        'It is the leader. A client sends a new entry. The leader writes it down. When is it safe to say "saved"?',
        'The old leader wakes up and still thinks it is in charge, with an older term number. What do the others do?',
      ][s.step] ?? ''
    );
  },
  scene(s) {
    const old = s.logs.length;
    void old;
    return {
      rows: s.logs.map((n, i) => ({ cells: [{ id: s.step === 1 ? `s${i}` : undefined, text: 'ABCDE'[i]!, tone: s.step > 1 && `s${i}` === lead(s) ? 'gold' : 'on' }, ...Array.from({ length: n }, (_, k): Cell => ({ text: String(k + 1), tone: 'dim' }))] })),
      buttons:
        s.step === 0
          ? [{ id: 'no', text: 'No, the others know more' }, { id: 'yes', text: 'Yes, it was first' }]
          : s.step === 2
            ? [2, 3, 5].map((x) => ({ id: `n${x}`, text: `${x}` }))
            : s.step === 3
              ? [{ id: 'one', text: 'As soon as the leader has it' }, { id: 'most', text: 'When most servers have it' }, { id: 'all', text: 'When all five have it' }]
              : s.step === 4
                ? [{ id: 'obey', text: 'Obey, it was the leader' }, { id: 'refuse', text: 'Refuse, its term is over' }]
                : [],
    };
  },
  right(s) {
    if (s.step === 1) {
      const m = Math.max(...s.logs);
      return s.logs.flatMap((n, i) => (n === m ? [`s${i}`] : []));
    }
    return [['no', '', 'n3', 'most', 'refuse'][s.step]!];
  },
  next: (s, id) => ({ ...s, step: s.step + 1, cand: s.step === 1 ? Number(id.slice(1)) : s.cand }),
  why: (s) =>
    [
      'If E led, everything that is missing in its log would be lost. So the others refuse.',
      'Look for the longest log. Nobody can refuse that one.',
      'More than half. With five servers that is three. Two groups of three always share somebody, so there can never be two leaders.',
      'If the leader dies one second later, somebody else must have the entry. More than half is enough, because the next leader needs votes from more than half too.',
      'Every message carries a term number. The higher one wins, and the old leader becomes a follower.',
    ][s.step] ?? '',
  done: (s) => s.step > 4,
  end: () => 'One leader, one log, and nothing counts before more than half have it. That is consensus. etcd, Consul and many databases use Raft for it. It is also why such clusters have 3 or 5 servers: 4 survive no more failures than 3.',
});
const lead = (s: Raft) => `s${s.cand}`;

/* ---------------------------------------------------------------- Kafka */

interface Kafka {
  msgs: { k: string; n: number }[];
  i: number;
  parts: string[][];
  phase: number;
}
export const kafka = lab<Kafka>({
  id: 'kafka',
  title: 'A log that is cut in pieces',
  start(r) {
    const [a, b, c] = shuffle(r, ['Ana', 'Ben', 'Leo', 'Joy']) as [string, string, string];
    return { msgs: [{ k: a, n: 0 }, { k: b, n: 1 }, { k: a, n: 0 }, { k: c, n: 2 }, { k: b, n: 1 }], i: 0, parts: [[], [], []], phase: 0 };
  },
  ask(s) {
    if (s.i < 5) {
      const m = s.msgs[s.i]!;
      const seen = s.msgs.slice(0, s.i).some((x) => x.k === m.k);
      return seen ? `Another message about ${m.k}. It must not overtake the first one. Which partition?` : `A message with the key ${m.k}. The hash of the key says partition ${m.n}.`;
    }
    return ['Three partitions, and one group with four readers. How many of them get work?', 'A reader handled message 0 and 1, and crashed before it said so. Where does the next reader start?', 'A second team wants the same messages for its statistics. What does it need?'][s.phase] ?? '';
  },
  scene: (s) => ({
    rows: s.parts.map((p, i) => ({ cells: [{ id: s.i < 5 ? `p${i}` : undefined, text: `P${i}`, tone: 'gold' }, ...(p.length ? p.map((x, k): Cell => ({ text: x, sub: String(k), tone: 'on' })) : [{ text: 'empty', tone: 'dim' as const }])] })),
    buttons: s.i < 5 ? [] : [[{ id: 'n3', text: 'Three, one has nothing to do' }, { id: 'n4', text: 'All four' }], [{ id: 'zero', text: 'At 0, so 0 and 1 come twice' }, { id: 'two', text: 'At 2, nothing comes twice' }], [{ id: 'group', text: 'A reader group of its own' }, { id: 'copy', text: 'A copy of every message' }]][s.phase],
  }),
  right: (s) => (s.i < 5 ? [`p${s.msgs[s.i]!.n}`] : [['n3', 'zero', 'group'][s.phase]!]),
  next: (s, id) => (s.i < 5 ? { ...s, i: s.i + 1, parts: s.parts.map((p, i) => (`p${i}` === id ? [...p, s.msgs[s.i]!.k] : p)) } : { ...s, phase: s.phase + 1 }),
  why(s) {
    if (s.i < 5) return `The same key always goes to the same partition. Only inside one partition is the order kept.`;
    return ['Each partition is read by exactly one member of a group. So partitions are the limit for working in parallel.', 'Nobody was told that 0 and 1 are done. So they are delivered again, and your code has to cope with that.', 'Reading does not remove anything. Every group has its own bookmark.'][s.phase]!;
  },
  done: (s) => s.phase > 2,
  end: () => 'Same key, same partition, same order. A group shares the partitions, and every group has its own bookmark. A crash means some messages come twice, so write consumers that do not mind.',
});

/* ------------------------------------------------------ idempotency key */

interface Idem {
  reqs: { key: string; amount: number; crash?: boolean }[];
  i: number;
  store: Record<string, { amount: number; state: 'done' | 'busy' }>;
  charged: number;
}
export const idempotency = lab<Idem>({
  id: 'idempotency',
  title: 'Charge them only once',
  start(r) {
    const a = int(r, 2, 9) * 50;
    const b = a + 100;
    return { reqs: [{ key: 'k1', amount: a }, { key: 'k1', amount: a }, { key: 'k2', amount: b, crash: true }, { key: 'k2', amount: b }, { key: 'k1', amount: b }], i: 0, store: {}, charged: 0 };
  },
  ask(s) {
    const q = s.reqs[s.i]!;
    const lead = s.i === 1 ? 'The phone lost its connection and sends the same again. ' : s.i === 3 ? 'The first one with this key is still being worked on. ' : s.i === 4 ? 'An old key, but another amount. ' : '';
    return `${lead}POST /payments, Idempotency-Key: ${q.key}, ₱${q.amount}. What do you do?`;
  },
  scene: (s) => ({
    rows: [{ label: 'Keys that you know', cells: Object.keys(s.store).length ? Object.entries(s.store).map(([k, v]) => ({ text: k, sub: `₱${v.amount}, ${v.state}`, tone: v.state === 'done' ? 'ok' : 'wait' })) : [{ text: 'none', tone: 'dim' }] }],
    buttons: [{ id: 'charge', text: 'Write the key down and charge' }, { id: 'same', text: 'Send the saved answer again' }, { id: 'busy', text: '409: still working on it' }, { id: 'wrong', text: '422: this key was for something else' }],
    facts: [['Charged so far', `₱${s.charged}`]],
  }),
  right(s) {
    const q = s.reqs[s.i]!;
    const old = s.store[q.key];
    if (!old) return ['charge'];
    if (old.amount !== q.amount) return ['wrong'];
    return [old.state === 'busy' ? 'busy' : 'same'];
  },
  next(s, id) {
    const q = s.reqs[s.i]!;
    const store = { ...s.store };
    if (id === 'charge') store[q.key] = { amount: q.amount, state: q.crash ? 'busy' : 'done' };
    if (id === 'busy') store[q.key] = { ...store[q.key]!, state: 'done' };
    return { ...s, store, charged: s.charged + (id === 'charge' ? q.amount : 0), i: s.i + 1 };
  },
  why(s) {
    const q = s.reqs[s.i]!;
    const old = s.store[q.key];
    if (!old) return `You have never seen ${q.key}. This is a new payment.`;
    if (old.amount !== q.amount) return 'Same key, other content: that is a bug in the client. Never guess with money.';
    return old.state === 'busy' ? 'You do not know yet how the first one ends. Charging again could charge twice, and there is no answer to repeat.' : 'This one is paid. Give the same answer as last time, without charging again.';
  },
  done: (s) => s.i >= s.reqs.length,
  end: (s) => `Five requests, two payments, ₱${s.charged}. The client makes up the key, so it can try again without fear. The server writes it down in the same transaction as the payment.`,
});

/* ------------------------------------------------------------- sharding */

interface Shard {
  qs: { q: string; to: string[]; why: string }[];
  i: number;
  got: string[];
}
export const sharding = lab<Shard>({
  id: 'sharding',
  title: 'Which shards have to work?',
  start(r) {
    const [a, b] = some(r, 2, 11, 60) as [number, number];
    const qs = [
      { q: `All orders of customer ${a}`, to: [`s${a % 3}`], why: `The shard key is the customer. ${a} : 3 leaves ${a % 3}, so everything about this customer is on shard ${a % 3}.` },
      { q: `A new order for customer ${b}`, to: [`s${b % 3}`], why: `${b} : 3 leaves ${b % 3}.` },
      { q: 'The ten biggest orders of all', to: ['s0', 's1', 's2'], why: 'The question does not say which customer. Every shard has to look, and somebody has to join the answers.' },
      { q: 'The order with the number 8812', to: ['s0', 's1', 's2'], why: 'The order number is not the shard key. Nobody knows where it is, so you ask all. Some systems put the shard into the order number for this reason.' },
    ];
    return { qs: shuffle(r, qs), i: 0, got: [] };
  },
  ask: (s) => `"${s.qs[s.i]!.q}". Tap every shard that has to work, then send it.`,
  scene: (s) => ({
    h: 40,
    nodes: [0, 1, 2].map((i): Node => ({ id: `s${i}`, x: 18 + i * 32, y: 18, text: `Shard ${i}`, sub: `rest ${i}`, shape: 'box', tone: s.got.includes(`s${i}`) ? 'on' : undefined })),
    buttons: [{ id: 'go', text: 'Send the query' }],
    facts: [['Rule', 'customer id : 3, take the rest']],
  }),
  right(s) {
    const { to } = s.qs[s.i]!;
    const miss = to.filter((x) => !s.got.includes(x));
    const extra = s.got.filter((x) => !to.includes(x));
    return miss.length || extra.length ? [...miss, ...extra] : ['go'];
  },
  free: (_, id) => id !== 'go',
  next(s, id) {
    if (id === 'go') return { ...s, i: s.i + 1, got: [] };
    return { ...s, got: s.got.includes(id) ? s.got.filter((x) => x !== id) : [...s.got, id] };
  },
  why: (s) => s.qs[s.i]!.why,
  done: (s) => s.i >= s.qs.length,
  end: () => 'With the shard key in the question, one shard answers and the others rest. Without it, all have to work, and the slowest one decides. So choose the key by the questions that you ask most, not by what looks tidy.',
});

/* --------------------------------------------------------------- a token */

interface Jwt {
  list: { sub: string; exp: number; aud: string; sig: boolean; alg: string; need: string; role: string }[];
  i: number;
}
export const jwt = lab<Jwt>({
  id: 'jwt',
  title: 'Check the wristband',
  start(r) {
    const base = { sub: 'ana', exp: 1200, aud: 'suki-api', sig: true, alg: 'HS256', need: 'customer', role: 'customer' };
    return { list: shuffle(r, [base, { ...base, exp: 900 }, { ...base, aud: 'other-app' }, { ...base, sig: false, role: 'admin', need: 'admin' }, { ...base, need: 'admin' }, { ...base, alg: 'none', role: 'admin', need: 'admin' }]).slice(0, 5), i: 0 };
  },
  ask: (s) => `It is second 1000. The request needs the role "${s.list[s.i]!.need}". Tap what is wrong with this token, or let it in.`,
  scene(s) {
    const t = s.list[Math.min(s.i, s.list.length - 1)]!;
    return {
      rows: [
        { label: 'Header', cells: [{ id: 'alg', text: `alg: ${t.alg}` }] },
        { label: 'Payload', cells: [{ id: 'sub', text: `sub: ${t.sub}` }, { id: 'role', text: `role: ${t.role}` }] },
        { cells: [{ id: 'exp', text: `exp: ${t.exp}` }, { id: 'aud', text: `aud: ${t.aud}` }] },
        { label: 'Signature', cells: [{ id: 'sig', text: t.alg === 'none' ? 'empty' : t.sig ? 'fits our key' : 'does not fit' }] },
      ],
      buttons: [{ id: 'in', text: 'All good, let it in' }],
      facts: [['Now', '1000'], ['We are', 'suki-api'], ['We sign with', 'HS256']],
    };
  },
  right(s) {
    const t = s.list[s.i]!;
    if (t.alg !== 'HS256') return ['alg', 'sig'];
    if (!t.sig) return ['sig'];
    if (t.exp < 1000) return ['exp'];
    if (t.aud !== 'suki-api') return ['aud'];
    if (t.need === 'admin' && t.role !== 'admin') return ['role'];
    return ['in'];
  },
  next: (s) => ({ ...s, i: s.i + 1 }),
  why(s) {
    const t = s.list[s.i]!;
    if (t.alg !== 'HS256') return 'The token claims that it needs no signature. Then anybody could write "admin" into it. The server decides on the algorithm, never the token.';
    if (!t.sig) return 'Anybody can read and change the payload, it is only encoded. The signature is what shows that nobody did.';
    if (t.exp < 1000) return `It ran out at ${t.exp}, and it is 1000 now. That is a 401: log in again.`;
    if (t.aud !== 'suki-api') return 'It is a real token, but for another application.';
    if (t.need === 'admin' && t.role !== 'admin') return 'We know who it is, and she may not do this. That is a 403.';
    return 'Signature, time, audience and role are fine.';
  },
  done: (s) => s.i >= s.list.length,
  end: () => 'First the algorithm and the signature, then the time, then whom it is for, then what the person may do. A JWT is signed, not secret: never put a password into it. And you cannot call it back, so let it live only for minutes.',
});

/* ------------------------------------------------------- state machine */

type State = 'new' | 'paid' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
const GO: Record<State, Record<string, State>> = {
  new: { pay: 'paid', cancel: 'cancelled' },
  paid: { pack: 'packed', cancel: 'refunded' },
  packed: { ship: 'shipped', cancel: 'refunded' },
  shipped: { arrive: 'delivered' },
  delivered: { back: 'refunded' },
  cancelled: {},
  refunded: {},
};
const EVENT: Record<string, string> = { pay: 'The payment arrives.', cancel: 'The customer cancels.', pack: 'The warehouse says: packed.', ship: 'The rider takes the parcel.', arrive: 'The rider says: delivered.', back: 'The customer sends it back.' };
export const states = lab<{ at: State; events: string[]; i: number }>({
  id: 'states',
  title: 'The life of an order',
  start(r) {
    const events: string[] = [];
    let at: State = 'new';
    const way = pick(r, [['pay', 'pack', 'ship', 'arrive', 'back'], ['pay', 'pack', 'ship', 'arrive'], ['pay', 'pack', 'cancel'], ['pay', 'cancel']]);
    for (const e of way) {
      const wrong = Object.keys(EVENT).filter((x) => !GO[at][x]);
      if (r() < 0.65) events.push(pick(r, wrong));
      events.push(e);
      at = GO[at][e]!;
    }
    events.push(pick(r, Object.keys(EVENT).filter((x) => !GO[at][x])));
    return { at: 'new', events, i: 0 };
  },
  ask: (s) => `${EVENT[s.events[s.i]!]} The order is "${s.at}". Which state comes next, or do you refuse?`,
  scene(s) {
    const n = (id: State, x: number, y: number) => ({ id, x, y, text: id, shape: 'box' as const, tone: id === s.at ? ('gold' as const) : undefined });
    return {
      h: 66,
      nodes: [n('new', 13, 8), n('paid', 50, 8), n('packed', 86, 8), n('shipped', 86, 33), n('delivered', 84, 58), n('refunded', 48, 33), n('cancelled', 13, 33)],
      edges: Object.entries(GO).flatMap(([a, to]) => Object.values(to).map((b) => ({ a, b, arrow: true, tone: a === s.at ? ('on' as const) : undefined }))),
      buttons: s.i < s.events.length ? [{ id: 'refuse', text: 'Refuse it, the order stays as it is' }] : [],
    };
  },
  right: (s) => [GO[s.at][s.events[s.i]!] ?? 'refuse'],
  next: (s, id) => ({ ...s, i: s.i + 1, at: id === 'refuse' ? s.at : (id as State) }),
  why(s, id) {
    const e = s.events[s.i]!;
    const to = GO[s.at][e];
    if (id === 'refuse') return `An order that is "${s.at}" may do that. Follow the arrows that start there.`;
    if (!to) return `No arrow for this event starts at "${s.at}". ${e === 'pay' ? 'The same message has probably come twice.' : 'Somebody is too late, or something is going wrong.'} Refuse it.`;
    return `The event fits, but it leads somewhere else. Follow the arrow from "${s.at}".`;
  },
  done: (s) => s.i >= s.events.length,
  end: () => 'That is a state machine: a list of states, and for each one the events that are allowed. Without it you would find "if paid and not shipped and not cancelled" in twenty places, and one of them would be wrong. In a database, one line does it: UPDATE orders SET state = \'shipped\' WHERE id = 7 AND state = \'packed\'. If no row changes, refuse.',
});

/* ------------------------------------------------------ the caretaker */

type Pod = 'ok' | 'sick' | 'old';
export const keeper = lab<{ want: number; pods: Pod[]; i: number; news: string; list: number[] }>({
  id: 'keeper',
  title: 'You are Kubernetes',
  start(r) {
    return { want: 3, pods: ['ok', 'ok'], i: 0, news: 'Somebody has just written into the file: 3 copies, please.', list: Array.from({ length: 12 }, () => Math.floor(r() * 1000)) };
  },
  ask: (s) => `${s.news} You compare what should be with what is. What do you do?`,
  scene: (s) => ({
    facts: [['Should be', `${s.want} healthy, new version`], ['Is', `${s.pods.filter((p) => p === 'ok').length} healthy`]],
    rows: [{ label: 'Running copies', cells: s.pods.map((p) => ({ text: p === 'old' ? 'v1' : 'v2', sub: p === 'sick' ? 'no answer' : p === 'old' ? 'old' : 'healthy', tone: p === 'ok' ? 'ok' : p === 'sick' ? 'bad' : 'wait' })) }],
    buttons: [{ id: 'start', text: 'Start one' }, { id: 'stop', text: 'Stop one' }, { id: 'swap', text: 'Replace the sick one' }, { id: 'new', text: 'Swap an old one for a new one' }, { id: 'wait', text: 'Do nothing' }],
  }),
  right(s) {
    if (s.pods.includes('sick')) return ['swap'];
    if (s.pods.length < s.want) return ['start'];
    if (s.pods.length > s.want) return ['stop'];
    if (s.pods.includes('old')) return ['new'];
    return ['wait'];
  },
  next(s, id) {
    let pods = [...s.pods];
    let news = 'You look again a few seconds later.';
    let want = s.want;
    if (id === 'swap') pods[pods.indexOf('sick')] = 'ok';
    if (id === 'start') pods.push('ok');
    if (id === 'stop') pods.pop();
    if (id === 'new') pods[pods.indexOf('old')] = 'ok';
    const calm = !pods.includes('sick') && !pods.includes('old') && pods.length === want;
    if (calm && id !== 'wait') news = 'Now it fits.';
    else if (calm) {
      const n = s.list[s.i]! % 4;
      if (n === 0) (pods[s.list[s.i]! % pods.length] = 'sick'), (news = 'One copy no longer answers the health check.');
      else if (n === 1) pods.pop(), (news = 'A machine has lost its power, and one copy is gone with it.');
      else if (n === 2) pods = pods.map(() => 'old' as Pod), (news = 'Somebody wants a new version. Everything that runs is old now.');
      else (want = want === 3 ? 4 : 3), (news = `The file has changed: ${want} copies.`);
    }
    return { ...s, pods, want, news, i: s.i + 1 };
  },
  why(s) {
    if (s.pods.includes('sick')) return 'One of them does not answer any more. A sick copy is thrown away and replaced. Nobody nurses it.';
    if (s.pods.length !== s.want) return `There should be ${s.want}, and there are ${s.pods.length}.`;
    if (s.pods.includes('old')) return 'The number is right, but some still run the old version. One after the other, so that the store stays open.';
    return 'What should be and what is are the same. Then there is nothing to do.';
  },
  done: (s) => s.i >= 11,
  end: () => 'That is all there is to it, over and over: look at what should be, look at what is, take one step closer. You do not tell Kubernetes what to do. You tell it how things should be. If a machine dies at night, it notices, and you can read about it in the morning.',
});

/* ------------------------------------------------------------- search */

const SHELF = ['brown rice, two kilos', 'rice crackers with cheese', 'mango juice, fresh', 'coffee and cheese set', 'fresh brown eggs', 'mango and rice dessert'];
const QUERIES = [['rice', 'brown'], ['mango', 'fresh'], ['rice', 'cheese'], ['brown', 'fresh'], ['mango', 'rice']];
interface Search {
  q: string[];
  step: number;
  lists: number[][];
}
const belongs = (s: Search): number[] => SHELF.flatMap((t, i) => ((s.step < 2 ? [s.q[s.step]!] : s.q).every((w) => t.includes(w)) ? [i] : []));
export const inverted = lab<Search>({
  id: 'inverted',
  title: 'How a search engine finds it',
  start: (r) => ({ q: pick(r, QUERIES), step: 0, lists: [[], [], []] }),
  ask: (s) => (s.step < 2 ? `Build the list for "${s.q[s.step]}": tap every product that contains it, then "List is complete".` : `Somebody searches "${s.q.join(' ')}". Only look at the two lists: which numbers are in both? Then "List is complete".`),
  scene(s) {
    const cur = s.lists[s.step] ?? [];
    return {
      rows: [
        ...SHELF.map((t, i) => ({ cells: [{ id: s.step < 2 ? `d${i}` : undefined, text: `${i + 1}: ${t}`, tone: s.step < 2 && cur.includes(i) ? ('gold' as const) : s.step > 2 && s.lists[2]!.includes(i) ? ('ok' as const) : undefined }] })),
        ...s.q.map((w, k) => ({ label: `"${w}"`, cells: s.lists[k]!.length ? s.lists[k]!.map((d) => ({ id: s.step === 2 ? `d${d}` : undefined, text: String(d + 1), tone: s.step === 2 && cur.includes(d) ? ('gold' as const) : undefined })) : [{ text: 'empty', tone: 'dim' as const }] })),
      ],
      buttons: s.step < 3 ? [{ id: 'ok', text: 'List is complete' }] : [],
    };
  },
  right(s) {
    const want = belongs(s);
    const cur = s.lists[s.step] ?? [];
    const left = [...want.filter((d) => !cur.includes(d)), ...cur.filter((d) => !want.includes(d))].map((d) => `d${d}`);
    return left.length ? left : ['ok'];
  },
  free: (_, id) => id !== 'ok',
  next(s, id) {
    if (id === 'ok') return { ...s, step: s.step + 1 };
    const d = Number(id.slice(1));
    return { ...s, lists: s.lists.map((l, k) => (k !== s.step ? l : l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort((a, b) => a - b))) };
  },
  why: (s) => (s.step < 2 ? `Not yet. Read all six again and look for "${s.q[s.step]}".` : 'Not yet. A number only counts if it is in both lists.'),
  done: (s) => s.step > 2,
  end: () => 'An inverted index: not "what is in this text?" but "in which texts is this word?". The lists are made while saving, so searching only means comparing short lists. That is how Elasticsearch, Lucene and the full text search of PostgreSQL work. On top come word endings, typing errors, and the question of which hit is the best.',
});

export const SYSTEMS = [keeper, inverted, states, ringLab, quorum, raft, kafka, idempotency, sharding, jwt];
