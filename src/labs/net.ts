import { int, lab, pick, shuffle, type Node } from './lab.ts';

/* ---------------------------------------------------------------- DNS */

interface Dns {
  host: string;
  step: number;
  cached: boolean;
}
export const dns = lab<Dns>({
  id: 'dns',
  title: 'Who knows the address?',
  start: (r) => ({ host: pick(r, ['shop.suki.ph', 'api.suki.ph', 'www.suki.ph']), step: 0, cached: false }),
  ask: (s) =>
    [
      `Your phone needs the IP address of ${s.host}. Who does it ask first?`,
      'The resolver has never heard of it. It starts at the very top. Whom does it ask?',
      `The root does not know ${s.host}, but it knows who looks after .ph. Next?`,
      `The .ph server does not know the address either, but it knows who looks after suki.ph. Next?`,
      'It answers: 203.0.113.7, good for 300 seconds. Who gets the answer first?',
      `One minute later you open ${s.host} again. Whom does your phone have to ask?`,
    ][s.step] ?? '',
  scene: (s) => ({
    h: 62,
    nodes: [
      { id: 'phone', x: 14, y: 50, text: 'Phone', sub: s.step > 4 ? 'knows it' : undefined, shape: 'box', tone: s.step === 0 || s.step > 4 ? 'on' : undefined },
      { id: 'resolver', x: 42, y: 50, text: 'Resolver', sub: s.step > 4 ? 'knows it' : undefined, shape: 'box', tone: s.step > 0 && s.step < 5 ? 'on' : undefined },
      { id: 'root', x: 24, y: 12, text: 'Root', shape: 'box', tone: s.step > 1 ? 'ok' : undefined },
      { id: 'tld', x: 54, y: 12, text: '.ph', shape: 'box', tone: s.step > 2 ? 'ok' : undefined },
      { id: 'auth', x: 84, y: 26, text: 'suki.ph', shape: 'box', tone: s.step > 3 ? 'ok' : undefined },
    ] as Node[],
    edges: [{ a: 'phone', b: 'resolver' }, ...(s.step > 1 ? [{ a: 'resolver', b: 'root' }] : []), ...(s.step > 2 ? [{ a: 'resolver', b: 'tld' }] : []), ...(s.step > 3 ? [{ a: 'resolver', b: 'auth' }] : [])],
    buttons: s.step === 5 ? [{ id: 'nobody', text: 'Nobody, it still knows' }] : [],
  }),
  right: (s) => [['resolver', 'root', 'tld', 'auth', 'resolver', 'nobody'][s.step]!],
  next: (s) => ({ ...s, step: s.step + 1 }),
  why: (s) =>
    [
      'A phone never climbs the tree by itself. It asks one helper: the resolver of the network.',
      'The root servers know only one thing: who is responsible for each ending like .com or .ph.',
      'The name is read from the right: first .ph, then suki.ph.',
      'Now it is the turn of the server that the owner of suki.ph has set up.',
      'The resolver asked, so the resolver gets the answer. It writes it down and passes it on.',
      'The answer was good for 300 seconds, and only 60 have passed.',
    ][s.step] ?? '',
  done: (s) => s.step > 5,
  end: () => 'Root, .ph, suki.ph: from right to left. The 300 seconds are the TTL. That is why a new address takes time to arrive everywhere, and why you lower the TTL before you move a server.',
});

/* ---------------------------------------------------------------- TCP */

interface Tcp {
  step: number;
  lost: number;
  seq: number;
  got: number[];
  acked: number;
  round: number;
}
export const tcp = lab<Tcp>({
  id: 'tcp',
  title: 'Did you get that?',
  start: (r) => ({ step: 0, lost: int(r, 1, 2), seq: 0, got: [], acked: 0, round: 0 }),
  ask(s) {
    if (s.step === 0) return 'You want to talk to a server. What do you send first?';
    if (s.step === 1) return 'The server answers "SYN, ACK": I hear you, do you hear me? What do you send?';
    if (s.step === 2) return 'You are the server now. Packet 0 arrived. What do you confirm?';
    if (s.step === 3) return `Packet ${s.lost} got lost on the way. Packet ${s.lost + 1} arrives instead. What do you confirm?`;
    if (s.step === 4) return `You are the sender. You get "send ${s.lost}" again and again. What do you do?`;
    return `You are the server. Packet ${s.lost} is here at last, and ${s.lost + 1} was already waiting. What do you confirm?`;
  },
  scene(s) {
    const have = s.step < 3 ? (s.step === 2 ? [0] : []) : s.step < 5 ? [...Array(s.lost).keys(), s.lost + 1] : [...Array(s.lost + 2).keys()];
    return {
      rows: [
        { label: 'Packets', tight: true, cells: [0, 1, 2, 3, 4].map((i) => ({ text: String(i), tone: have.includes(i) ? 'ok' : i === s.lost && s.step > 2 ? 'bad' : 'dim', sub: have.includes(i) ? 'here' : i === s.lost && s.step > 2 ? 'lost' : '' })) },
      ],
      buttons:
        s.step === 0
          ? [{ id: 'syn', text: 'SYN: can we talk?' }, { id: 'get', text: 'GET / right away' }, { id: 'ack', text: 'ACK: I got it' }]
          : s.step === 1
            ? [{ id: 'syn', text: 'SYN again' }, { id: 'ack', text: 'ACK: yes, I hear you' }, { id: 'fin', text: 'FIN: goodbye' }]
            : s.step === 4
              ? [{ id: 'all', text: 'Start again from packet 0' }, { id: 're', text: `Send packet ${s.lost} again` }, { id: 'wait', text: 'Close the connection' }]
              : [0, 1, 2, 3, 4].map((i) => ({ id: `a${i}`, text: `Send me ${i} next` })),
    };
  },
  right(s) {
    return [['syn', 'ack', 'a1', `a${s.lost}`, 're', `a${s.lost + 2}`][s.step]!];
  },
  next: (s) => ({ ...s, step: s.step + 1 }),
  why(s) {
    return [
      'Both sides first have to agree on a number to start counting with. That is what SYN is for.',
      'The server asked whether you hear it. Say yes, and the connection is open.',
      'The answer always names the next packet that you are waiting for.',
      `You have everything up to ${s.lost - 1}. The one you are missing is ${s.lost}, no matter what else arrived.`,
      `Only packet ${s.lost} is missing. The rest is already there.`,
      `${s.lost} and ${s.lost + 1} are both here now, so the next one is ${s.lost + 2}.`,
    ][s.step]!;
  },
  done: (s) => s.step > 5,
  end: () => 'Three messages to say hello, then every packet gets a number and a receipt. Lost ones are sent again, and your program never notices. UDP does none of that: faster, and nobody promises anything. Video calls like it, payments do not.',
});

/* ------------------------------------------------------------- routing */

interface Route {
  order: number;
  reqs: [string, string][];
  i: number;
}
const ROUTES = ['GET /orders', 'POST /orders', 'GET /orders/today', 'GET /orders/:id', 'DELETE /orders/:id', 'GET /orders/:id/items'];
const match = (m: string, p: string) => {
  const i = ROUTES.findIndex((r) => {
    const [rm, rp] = r.split(' ') as [string, string];
    const [a, b] = [rp.split('/'), p.split('/')];
    return rm === m && a.length === b.length && a.every((x, k) => x.startsWith(':') || x === b[k]);
  });
  if (i >= 0) return `r${i}`;
  const path = ROUTES.some((r) => {
    const [a, b] = [r.split(' ')[1]!.split('/'), p.split('/')];
    return a.length === b.length && a.every((x, k) => x.startsWith(':') || x === b[k]);
  });
  return path ? '405' : '404';
};
export const router = lab<Route>({
  id: 'router',
  title: 'You are the router',
  start(r) {
    const n = int(r, 11, 99);
    const reqs: [string, string][] = [['GET', '/orders'], ['GET', '/orders/today'], ['GET', `/orders/${n}`], ['PUT', `/orders/${n}`], ['GET', `/order/${n}`], ['GET', `/orders/${n}/items`], ['DELETE', `/orders/${n}`], ['POST', '/orders']];
    return { order: 0, reqs: shuffle(r, reqs).slice(0, 6), i: 0 };
  },
  ask: (s) => `${s.reqs[s.i]![0]} ${s.reqs[s.i]![1]}. Which line does it land on? The first match from the top wins.`,
  scene: (s) => ({
    rows: ROUTES.map((r, i) => ({ cells: [{ id: `r${i}`, text: r }] })),
    buttons: [{ id: '404', text: '404, no such path' }, { id: '405', text: '405, wrong method' }],
    facts: [['Request', `${s.i + 1} of ${s.reqs.length}`]],
  }),
  right: (s) => [match(...s.reqs[s.i]!)],
  next: (s) => ({ ...s, i: s.i + 1 }),
  why(s) {
    const [m, p] = s.reqs[s.i]!;
    const at = match(m, p);
    if (at === '404') return `Read the path letter by letter: ${p}. No line looks like that.`;
    if (at === '405') return `The path fits a line, but no line with that path has the method ${m}.`;
    const line = ROUTES[Number(at.slice(1))]!;
    return line.includes('today') ? '"today" stands above ":id", so it is found first. If it stood below, ":id" would catch the word "today".' : `Method and path both fit "${line}". A part with a colon takes any value.`;
  },
  done: (s) => s.i >= s.reqs.length,
  end: () => 'A route is a method and a pattern. Fixed words go above patterns, or the pattern swallows them. An unknown path is 404. A known path with the wrong method is 405.',
});

/* --------------------------------------------------------- load balancer */

interface Lb {
  mode: 0 | 1;
  open: number[];
  up: boolean[];
  last: number;
  n: number;
  seedDone: number[];
}
export const balancer = lab<Lb>({
  id: 'balancer',
  title: 'You are the load balancer',
  start: (r) => ({ mode: 0, open: [0, 0, 0], up: [true, true, true], last: -1, n: 0, seedDone: Array.from({ length: 12 }, () => int(r, 0, 2)) }),
  ask(s) {
    if (s.n === 3) return 'Server B stopped answering its health check. Round robin goes on. Who is next?';
    if (s.mode === 0) return 'Round robin: everyone in turn. Who gets this request?';
    return 'Least connections: the one with the fewest open requests. Who gets it?';
  },
  scene: (s) => ({
    h: 60,
    nodes: [
      { id: 'lb', x: 14, y: 30, text: 'You', shape: 'box', tone: 'gold' },
      ...s.open.map((o, i): Node => ({ id: `s${i}`, x: 76, y: 10 + i * 20, text: `Server ${'ABC'[i]}`, sub: s.up[i] ? `${o} open` : 'down', shape: 'box', tone: s.up[i] ? (i === s.last ? 'on' : undefined) : 'bad' })),
    ],
    edges: [0, 1, 2].map((i) => ({ a: 'lb', b: `s${i}`, arrow: true, tone: s.up[i] ? undefined : 'dim' })),
    facts: [['Rule', s.mode ? 'Least connections' : 'Round robin'], ['Requests', String(s.n)]],
  }),
  right(s) {
    if (s.mode === 0) {
      let i = s.last;
      do i = (i + 1) % 3;
      while (!s.up[i]);
      return [`s${i}`];
    }
    const alive = [0, 1, 2].filter((i) => s.up[i]);
    const low = Math.min(...alive.map((i) => s.open[i]!));
    return alive.filter((i) => s.open[i] === low).map((i) => `s${i}`);
  },
  next(s, id) {
    const i = Number(id.slice(1));
    const open = s.open.map((o, k) => o + (k === i ? 1 : 0));
    const n = s.n + 1;
    const up = n === 3 ? [true, false, true] : n === 6 ? [true, true, true] : s.up;
    // Some requests end, and those of server A are slow.
    if (n >= 6) for (const k of [1, 2]) if (s.seedDone[n] === k && open[k]! > 0) open[k]!--;
    return { ...s, open: n === 6 ? [4, 1, 2] : open, up, last: i, n, mode: n >= 6 ? 1 : 0 };
  },
  why(s, id) {
    const i = Number(id.slice(1));
    if (id === 'lb') return 'You only pass requests on.';
    if (!s.up[i]) return 'That one does not answer. A request sent there is a request lost.';
    return s.mode === 0 ? `The last one went to ${'ABC'[s.last]}. Go on from there.` : `Server ${'ABC'[i]} has ${s.open[i]} open requests, and somebody has fewer.`;
  },
  done: (s) => s.n >= 11,
  end: () => 'Round robin is fair if all requests are alike. If some take long, count the open ones instead. And ask every server every few seconds whether it is still alive, or you send people into the dark.',
});

/* -------------------------------------------------------- token bucket */

interface Bucket {
  size: number;
  tokens: number;
  times: number[];
  i: number;
  last: number;
}
export const bucket = lab<Bucket>({
  id: 'bucket',
  title: 'You are the rate limiter',
  start(r) {
    const size = int(r, 2, 3);
    const t = [0, 0, 0, 0, int(r, 1, 2), int(r, 1, 2)].map((x, i) => (i > 3 ? x + 2 : x));
    return { size, tokens: size, times: [...t.slice(0, 4), 2, 2, 9, 9].sort((a, b) => a - b), i: 0, last: 0 };
  },
  ask(s) {
    const now = s.times[s.i]!;
    return `Second ${now}: a request. ${now > s.last ? `${now - s.last} ${now - s.last === 1 ? 'second has' : 'seconds have'} passed, one token came back per second, up to ${s.size}. ` : ''}What do you do?`;
  },
  scene(s) {
    const now = s.times[s.i] ?? s.last;
    const have = Math.min(s.size, s.tokens + now - s.last);
    return {
      rows: [
        { label: 'Bucket', cells: [...Array(s.size)].map((_, i) => ({ text: i < have ? '●' : '○', tone: i < have ? 'gold' : 'dim' })) },
        { label: 'Requests, by second', tight: true, cells: s.times.map((t, i) => ({ text: String(t), tone: i === s.i ? 'on' : i < s.i ? 'dim' : undefined })) },
      ],
      buttons: [{ id: 'in', text: 'Let it in, take a token' }, { id: 'no', text: '429, too many requests' }],
    };
  },
  right(s) {
    return [Math.min(s.size, s.tokens + s.times[s.i]! - s.last) > 0 ? 'in' : 'no'];
  },
  next(s, id) {
    const now = s.times[s.i]!;
    return { ...s, tokens: Math.min(s.size, s.tokens + now - s.last) - (id === 'in' ? 1 : 0), last: now, i: s.i + 1 };
  },
  why: (s) => (Math.min(s.size, s.tokens + s.times[s.i]! - s.last) > 0 ? 'There is still a token in the bucket. Do not turn anybody away without a reason.' : 'The bucket is empty. Without a token nobody gets in, and the answer is 429.'),
  done: (s) => s.i >= s.times.length,
  end: (s) => `A bucket of ${s.size} allows a short burst of ${s.size}, and then one per second. The long pause did not fill it beyond ${s.size}. Send a Retry-After header with the 429, so that honest clients know when to come back.`,
});

/* ------------------------------------------------------ circuit breaker */

interface Breaker {
  state: 'closed' | 'open' | 'half';
  fails: number;
  step: number;
  plan: boolean[];
}
export const breaker = lab<Breaker>({
  id: 'breaker',
  title: 'Pull the fuse',
  start: (r) => ({ state: 'closed', fails: 0, step: 0, plan: r() < 0.5 ? [true, false, false, false] : [false, false, false] }),
  ask(s) {
    if (s.state === 'closed') {
      if (s.fails >= 3) return 'That was the third failure in a row, and the rule says three. What do you do with the breaker?';
      return `The payment service ${s.step === 0 ? 'is called' : s.fails ? `failed ${s.fails} ${s.fails === 1 ? 'time' : 'times'}, each after 10 seconds of waiting` : 'answered'}. The next customer wants to pay. What do you do?`;
    }
    if (s.state === 'open') return s.step === 90 ? '30 seconds have passed. What now?' : 'The breaker is open. A customer wants to pay.';
    return 'The test call went through. What do you do with the breaker?';
  },
  scene: (s) => ({
    h: 40,
    nodes: [
      { id: 'shop', x: 14, y: 20, text: 'Shop', shape: 'box', tone: 'ok' },
      { id: 'fuse', x: 48, y: 20, text: { closed: 'closed', open: 'open', half: 'half open' }[s.state], sub: 'breaker', shape: 'box', tone: s.state === 'closed' ? 'ok' : s.state === 'open' ? 'bad' : 'wait' },
      { id: 'pay', x: 84, y: 20, text: 'Payments', shape: 'box', tone: s.fails && s.state !== 'half' ? 'bad' : undefined },
    ],
    edges: [{ a: 'shop', b: 'fuse', arrow: true }, ...(s.state === 'open' ? [] : [{ a: 'fuse', b: 'pay', arrow: true }])],
    buttons: [{ id: 'call', text: 'Call the payment service' }, { id: 'fast', text: 'Say "try later" at once' }, { id: 'open', text: 'Open the breaker' }, { id: 'test', text: 'Let one test call through' }, { id: 'close', text: 'Close the breaker' }],
    facts: [['Failures in a row', String(s.fails)]],
  }),
  right(s) {
    if (s.state === 'closed') return [s.fails >= 3 ? 'open' : 'call'];
    if (s.state === 'open') return [s.step === 90 ? 'test' : 'fast'];
    return ['close'];
  },
  next(s, id) {
    if (id === 'call') return { ...s, fails: s.plan[s.step] ? 0 : s.fails + 1, step: s.step + 1 };
    if (id === 'open') return { ...s, state: 'open', step: 0 };
    if (id === 'fast') return { ...s, step: s.step === 0 ? 1 : 90 };
    if (id === 'test') return { ...s, state: 'half' };
    return { ...s, state: 'closed', fails: 0, step: 99 };
  },
  why(s) {
    if (s.state === 'closed') return s.fails >= 3 ? 'Every further call makes a customer wait 10 seconds for nothing, and it keeps the sick service from getting well.' : 'The breaker is closed, so calls go through. Three failures in a row are needed to change that.';
    if (s.state === 'open') return s.step === 90 ? 'Do not send everyone at once. One single call shows whether it is back.' : 'While it is open, nobody waits. Answer at once.';
    return 'It works again. Let everyone through.';
  },
  done: (s) => s.step === 99,
  end: () => 'Closed: calls go through. Open: answer at once, and give the other side a rest. Half open: one test call decides. Without it, one slow service ties up all your workers, and then you are down too.',
});

export const NET = [dns, tcp, router, balancer, bucket, breaker];
