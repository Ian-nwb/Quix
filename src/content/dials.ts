import type { DialTask } from '../engines/order.ts';
import { day, SERVER } from '../engines/day.ts';

const n = (x: number) => (x >= 1e9 ? `${(x / 1e9).toFixed(1)} billion` : x >= 1e6 ? `${(x / 1e6).toFixed(1)} million` : x >= 1000 ? Math.round(x).toLocaleString('en') : String(Math.round(x * 10) / 10));
const ms = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(1)} s` : `${x < 10 ? x.toFixed(1) : Math.round(x)} ms`);

const curve = (f: (x: number) => number): [number, number][] => Array.from({ length: 81 }, (_, i) => [i / 80, Math.max(0, Math.min(1, f(i / 80)))]);
/** How likely it is that two of k are equal, if there are d possibilities. */
const same = (k: number, d: number): number => {
  let p = 1;
  for (let i = 1; i < k; i++) p *= 1 - i / d;
  return 1 - p;
};
/** Of two directions, how much of the slower one is left after one step of size r. One is ten times as steep as the other. */
const worst = (r: number) => Math.max(Math.abs(1 - 2 * r), Math.abs(1 - 0.2 * r));
/** The share of a bell curve that lies above x. */
const above = (x: number, mean: number, sd: number): number => {
  const z = (x - mean) / sd / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const tail = (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z)) / 2;
  return z >= 0 ? tail : 1 - tail;
};
/** Pesos a day for a chat with 16,000 questions. */
const cost = (v: Record<string, number>) => 16_000 * (((500 + 300 * v.d! + 150 * v.k!) / 1000) * 0.1 + 0.2 * 0.5);
const PLACES: [string, number][] = [['Manila', 20], ['Singapore', 2400], ['Tokyo', 3000], ['Sydney', 6300], ['Frankfurt', 10_300], ['Virginia', 13_700]];

export const DIALS: Record<string, DialTask> = {
  hit: {
    title: 'What is a good hit rate worth?',
    ask: 'A cache answers in 1 ms, the database in 60 ms. The average should be under 10 ms. The database can take 500 requests a second.',
    dials: [{ id: 'hit', text: 'Hit rate', min: 0, max: 100, step: 1, start: 40, unit: '%' }, { id: 'rps', text: 'Requests per second', min: 1000, max: 8000, step: 500, start: 4000 }],
    out: (v) => {
      const h = v.hit! / 100;
      const db = v.rps! * (1 - h);
      return [{ text: 'Average answer', value: ms(1 * h + 60 * (1 - h)), ok: h + 60 * (1 - h) < 10 }, { text: 'What reaches the database', value: `${n(db)} a second`, ok: db <= 500 }];
    },
    goal: (v) => v.rps! >= 4000 && v.hit! / 100 + 60 * (1 - v.hit! / 100) < 10 && v.rps! * (1 - v.hit! / 100) <= 500,
    tip: (v) => (v.rps! < 4000 ? 'You cannot send your customers away. Keep at least 4,000.' : 'Every miss costs 60 times as much as a hit. So look at the misses.'),
    end: 'From 80 to 90% sounds like little, but it cuts the misses in half, and with them the load on your database. That is why you watch the misses, not the hits. And if the cache goes empty, the database suddenly gets everything.',
  },
  pool: {
    title: 'How many connections?',
    ask: 'Each request needs the database for 20 ms. The database can work on 40 things at once, and more connections than that only get in each other\'s way. Serve 1,500 requests a second.',
    dials: [{ id: 'servers', text: 'App servers', min: 1, max: 10, step: 1, start: 8 }, { id: 'pool', text: 'Connections each', min: 1, max: 50, step: 1, start: 50 }],
    out: (v) => {
      const c = v.servers! * v.pool!;
      const good = Math.min(c, 40) / (1 + Math.max(0, c - 40) / 40);
      const can = good / 0.02;
      return [{ text: 'Connections at the database', value: String(c), ok: c <= 48 }, { text: 'It can serve', value: `${n(can)} a second`, ok: can >= 1500 }];
    },
    goal: (v) => {
      const c = v.servers! * v.pool!;
      return c <= 48 && Math.min(c, 40) / (1 + Math.max(0, c - 40) / 40) / 0.02 >= 1500;
    },
    chart: (v) => {
      const can = (c: number) => Math.min(c, 40) / (1 + Math.max(0, c - 40) / 40) / 0.02;
      const c = v.servers! * v.pool!;
      return { say: 'To the right: connections, up to 200. Up: requests a second. The dashed line is what you need.', lines: [{ tone: 'gold', pts: curve((x) => can(x * 200) / 2400) }, { tone: 'dim', pts: [[0, 1500 / 2400], [1, 1500 / 2400]] }], dot: [Math.min(1, c / 200), can(Math.min(200, c)) / 2400] };
    },
    tip: (v) => (v.servers! * v.pool! > 48 ? 'Too many cooks. All connections together count, not those of one server.' : 'Too few. 1,500 a second times 0.02 seconds are 30 that work at the same time.'),
    end: 'Little\'s law: requests per second times seconds per request is how many are inside at once. 1,500 times 0.02 is 30. A small pool with a short queue beats a huge one. And multiply by the number of servers, or a new server will knock out your database.',
  },
  estimate: {
    title: 'On the back of an envelope',
    ask: 'Suki has 2 million people a day, and each opens 30 pages. Busy hours are three times the average. How many servers do you need, if one handles 400 a second? Leave some room, but do not buy twice as many as needed.',
    dials: [{ id: 'people', text: 'People per day, in millions', min: 1, max: 5, step: 1, start: 1 }, { id: 'pages', text: 'Pages each', min: 5, max: 60, step: 5, start: 10 }, { id: 'peak', text: 'Busy hour, times', min: 1, max: 5, step: 1, start: 1 }, { id: 'servers', text: 'Servers', min: 1, max: 20, step: 1, start: 1 }],
    out: (v) => {
      const avg = (v.people! * 1e6 * v.pages!) / 86_400;
      const top = avg * v.peak!;
      return [{ text: 'On average', value: `${n(avg)} a second` }, { text: 'In the busy hour', value: `${n(top)} a second` }, { text: 'How full are the servers?', value: `${Math.round((top / (v.servers! * 400)) * 100)}%`, ok: top / (v.servers! * 400) <= 0.8 && top / (v.servers! * 400) >= 0.5 }];
    },
    goal: (v) => {
      const top = ((v.people! * 1e6 * v.pages!) / 86_400) * v.peak!;
      const full = top / (v.servers! * 400);
      return v.people === 2 && v.pages === 30 && v.peak === 3 && full <= 0.8 && full >= 0.5;
    },
    tip: (v) => (v.people !== 2 || v.pages !== 30 || v.peak !== 3 ? 'First set the three numbers from the task.' : 'Between 50 and 80% full is a good place to be.'),
    end: 'A day has 86,400 seconds. Call it 100,000 and you can do it in your head: 60 million pages are 600 a second, times three is 1,800, and that is about 6 servers. Being off by a factor of two is fine. Being off by a hundred is not.',
  },
  nines: {
    title: 'A chain and its spare parts',
    ask: 'Each part works 99.5% of the time. A request needs the app and the database. Get the whole thing above 99.9%.',
    dials: [{ id: 'app', text: 'App servers side by side', min: 1, max: 4, step: 1, start: 1 }, { id: 'db', text: 'Databases side by side', min: 1, max: 4, step: 1, start: 1 }],
    out: (v) => {
      const p = (k: number) => 1 - 0.005 ** k;
      const all = p(v.app!) * p(v.db!) * 100;
      const down = (1 - all / 100) * 365 * 24 * 60;
      return [{ text: 'Works', value: `${all.toFixed(3)}%`, ok: all > 99.9 }, { text: 'Down in a year', value: down > 1440 ? `${(down / 1440).toFixed(1)} days` : down > 60 ? `${(down / 60).toFixed(1)} hours` : `${Math.round(down)} minutes` }];
    },
    goal: (v) => (1 - 0.005 ** v.app!) * (1 - 0.005 ** v.db!) > 0.999,
    tip: () => 'If one half has no spare part, that half decides.',
    end: 'One after another, the chances multiply, and it gets worse with every link. Side by side, the failures multiply, and it gets better quickly. That holds only if they fail independently. Two servers on one power plug are one server.',
  },
  jitter: {
    title: 'Everybody comes back at once',
    ask: '900 clients lost their connection in the same second and will try again. The server can take 120 a second.',
    dials: [{ id: 'wait', text: 'Wait', min: 1, max: 20, step: 1, start: 2, unit: 's' }, { id: 'jit', text: 'Plus a random part of up to', min: 0, max: 20, step: 1, start: 0, unit: 's' }],
    out: (v) => {
      const top = 900 / Math.max(1, v.jit!);
      return [{ text: 'Busiest second', value: `${Math.round(top)} requests`, ok: top <= 120 }, { text: 'The last one is back after', value: `${v.wait! + v.jit!} s`, ok: v.wait! + v.jit! <= 15 }];
    },
    goal: (v) => 900 / Math.max(1, v.jit!) <= 120 && v.wait! + v.jit! <= 15,
    tip: (v) => (900 / Math.max(1, v.jit!) > 120 ? 'If all wait equally long, they come back together, only later.' : 'Not too long, people are waiting. At most 15 seconds.'),
    end: 'Waiting longer only moves the wave. Chance flattens it. This random part is called jitter, and it belongs into every retry, every timer and every TTL that many share.',
  },
  bcrypt: {
    title: 'Slow on purpose',
    ask: 'Every step more doubles the work for one password hash. A login may take at most 250 ms. A thief with the stolen table and 1,000 fast processors should need more than a week for ten billion guesses.',
    dials: [{ id: 'cost', text: 'Cost', min: 4, max: 16, step: 1, start: 4 }],
    out: (v) => {
      const one = 0.05 * 2 ** v.cost!;
      const days = (1e10 * (one / 1000)) / 1000 / 86_400;
      return [{ text: 'One login', value: ms(one), ok: one <= 250 }, { text: 'The thief needs', value: days < 1 ? `${(days * 24).toFixed(1)} hours` : days < 365 ? `${Math.round(days)} days` : `${(days / 365).toFixed(1)} years`, ok: days > 7 }];
    },
    goal: (v) => {
      const one = 0.05 * 2 ** v.cost!;
      return one <= 250 && (1e10 * (one / 1000)) / 1000 / 86_400 > 7;
    },
    tip: (v) => (0.05 * 2 ** v.cost! > 250 ? 'Too slow for your customers.' : 'You do not notice 200 ms once. The thief notices it ten billion times.'),
    end: 'For passwords you want a hash that is slow and salted: Argon2id, scrypt or bcrypt. SHA-256 is made to be fast, and that is exactly wrong here. The salt makes sure that two equal passwords do not look equal.',
  },
  nplus: {
    title: 'One query, or a hundred and one',
    ask: 'The page shows 100 orders with their customers. Each trip to the database takes 2 ms, plus 0.05 ms per row. Get it under 20 ms and still show all 100.',
    dials: [{ id: 'orders', text: 'Orders on the page', min: 10, max: 100, step: 10, start: 100 }, { id: 'batch', text: 'Customers fetched per query', min: 1, max: 100, step: 1, start: 1 }],
    out: (v) => {
      const q = 1 + Math.ceil(v.orders! / v.batch!);
      const time = q * 2 + v.orders! * 2 * 0.05;
      return [{ text: 'Queries', value: String(q), ok: q <= 5 }, { text: 'Time', value: ms(time), ok: time < 20 }];
    },
    goal: (v) => v.orders! === 100 && (1 + Math.ceil(v.orders! / v.batch!)) * 2 + v.orders! * 0.1 < 20,
    tip: (v) => (v.orders! < 100 ? 'Do not cheat, the page has to show all 100.' : 'The rows are cheap. The trips are expensive.'),
    end: 'This is the N+1 problem: one query for the list, and then one more per row. An ORM does it silently when you touch order.customer in a loop. Use a JOIN, or fetch all customers at once with WHERE id IN (…).',
  },
  slo: {
    title: 'How much may break?',
    ask: 'You promise 99.9% per month. There are 10 million requests a month. A risky release breaks 2% of the requests until you notice. How fast do you have to notice, and how often may you try?',
    dials: [{ id: 'mins', text: 'Minutes until you roll back', min: 5, max: 240, step: 5, start: 120 }, { id: 'times', text: 'Risky releases a month', min: 1, max: 20, step: 1, start: 4 }],
    out: (v) => {
      const lost = (1e7 / 43_200) * v.mins! * 0.02 * v.times!;
      return [{ text: 'Budget for errors', value: '10,000 requests' }, { text: 'Used', value: n(lost), ok: lost <= 10_000 }];
    },
    goal: (v) => v.times! >= 8 && (1e7 / 43_200) * v.mins! * 0.02 * v.times! <= 10_000,
    tip: (v) => (v.times! < 8 ? 'The team wants to release at least 8 times a month.' : 'Notice it faster.'),
    end: 'The 0.1% that may fail is your error budget. If some is left, take risks. If it is used up, work on stability. That ends the quarrel between "faster" and "safer", because now it is a number.',
  },
  bigo: {
    title: 'When does the clever one win?',
    ask: 'The simple method needs n × n steps. The clever one needs 50 × n steps, because it first has to prepare a lot. Find the smallest n from which the clever one is faster.',
    dials: [{ id: 'n', text: 'Items (n)', min: 5, max: 200, step: 1, start: 10 }],
    out: (v) => [{ text: 'Simple, n × n', value: n(v.n! ** 2) }, { text: 'Clever, 50 × n', value: n(50 * v.n!), ok: 50 * v.n! < v.n! ** 2 }],
    goal: (v) => v.n === 51,
    chart: (v) => ({ say: 'Yellow: n × n. Green: 50 × n.', lines: [{ tone: 'gold', pts: curve((x) => (x * 100) ** 2 / 10_000) }, { tone: 'ok', pts: curve((x) => (50 * x * 100) / 10_000) }], dot: [Math.min(1, v.n! / 100), Math.min(1, v.n! ** 2 / 10_000)] }),
    tip: (v) => (v.n! <= 50 ? 'The simple one is still at least as fast. Take more.' : 'The clever one wins here, but does it win a little earlier, too?'),
    end: 'Below 51 items the simple one wins. Big O only says who wins in the end. That is why the sort function of your language switches to insertion sort for short lists.',
  },
  ttl: {
    title: 'How old may it be?',
    ask: 'A product page is asked for 200 times a second, and its price changes about once an hour. Nobody may see a price that is older than 60 seconds, and the database should get less than 5 queries a minute for it.',
    dials: [{ id: 'ttl', text: 'TTL', min: 1, max: 600, step: 1, start: 1, unit: 's' }],
    out: (v) => [{ text: 'Queries a minute', value: n(60 / v.ttl!), ok: 60 / v.ttl! < 5 }, { text: 'Oldest price that somebody sees', value: `${v.ttl} s`, ok: v.ttl! <= 60 }],
    goal: (v) => v.ttl! <= 60 && 60 / v.ttl! < 5,
    tip: (v) => (v.ttl! > 60 ? 'Too old. Somebody would pay the wrong price.' : 'It still runs out too often.'),
    end: 'Instead of 12,000 queries a minute there are 4 or fewer, and nobody notices the difference. A TTL is a deal: a bit of truth for a lot of speed. Ask the business how old is still fine, it is their decision.',
  },
  sample: {
    title: 'How many copies have to answer?',
    ask: 'Five copies of the data. You want to read and write even if one of them is down, and every read has to see the last write.',
    dials: [{ id: 'w', text: 'Write to (W)', min: 1, max: 5, step: 1, start: 1 }, { id: 'r', text: 'Read from (R)', min: 1, max: 5, step: 1, start: 1 }],
    out: (v) => [{ text: 'W + R', value: `${v.w! + v.r!} of 5`, ok: v.w! + v.r! > 5 }, { text: 'Copies that may be down for writing', value: String(5 - v.w!), ok: v.w! <= 4 }, { text: 'Copies that may be down for reading', value: String(5 - v.r!), ok: v.r! <= 4 }],
    goal: (v) => v.w! + v.r! > 5 && v.w! <= 4 && v.r! <= 4,
    tip: (v) => (v.w! + v.r! <= 5 ? 'A read could meet only copies that missed the write. The two groups have to overlap.' : 'If all five have to answer, one failure stops everything.'),
    end: 'W + R > N. With 3 and 3 both sides can lose two copies. With W = 4 and R = 2, reads get faster and writes more fragile. Cassandra and Dynamo let you choose this for every single query.',
  },
  short: {
    title: 'How long is a short link?',
    ask: 'The code uses 62 signs: a to z, A to Z, 0 to 9. You make 5 million links a day, for ten years. So that nobody finds links by guessing, at most one in a hundred possible codes should be in use. How short can it be?',
    dials: [{ id: 'len', text: 'Signs in the code', min: 4, max: 11, step: 1, start: 4 }],
    out: (v) => {
      const all = 62 ** v.len!;
      const used = (5e6 * 365 * 10) / all;
      return [{ text: 'Possible codes', value: all >= 1e15 ? `${(all / 1e15).toFixed(0)} quadrillion` : all >= 1e12 ? `${(all / 1e12).toFixed(1)} trillion` : n(all) }, { text: 'In use after ten years', value: used > 1 ? 'more than there are' : `${(used * 100).toFixed(used < 0.001 ? 4 : 1)}%`, ok: used <= 0.01 }, { text: 'Easy to type', value: v.len! <= 7 ? 'yes' : 'longer than needed', ok: v.len! <= 7 }];
    },
    goal: (v) => (5e6 * 365 * 10) / 62 ** v.len! <= 0.01 && v.len! <= 7,
    tip: (v) => (v.len! > 7 ? 'It works, but one sign less would do as well.' : 'Each additional sign makes 62 times as many codes.'),
    end: '18 billion links and 3.5 trillion codes: seven signs are enough. Exponential growth is often the enemy, but here it works for you. The code itself comes from a counter that is written in base 62, or from chance with a look whether it is taken.',
  },
  inside: {
    title: 'How many are inside at once?',
    ask: 'Suki gets 1,200 requests a second. You have 4 servers. Each has room for 100 requests at the same time and should be at most 80% full. How fast does a request have to be done?',
    dials: [{ id: 'servers', text: 'Servers', min: 1, max: 20, step: 1, start: 4 }, { id: 'ms', text: 'Time per request', min: 20, max: 1000, step: 20, start: 500, unit: 'ms' }],
    out: (v) => {
      const inside = (1200 * v.ms!) / 1000;
      const full = inside / (v.servers! * 100);
      return [{ text: 'Inside at the same moment', value: n(inside) }, { text: 'Room for', value: n(v.servers! * 100) }, { text: 'Full', value: `${Math.round(full * 100)}%`, ok: full <= 0.8 }];
    },
    goal: (v) => v.servers! <= 4 && (1200 * v.ms!) / 1000 / (v.servers! * 100) <= 0.8,
    tip: (v) => (v.servers! > 4 ? 'That works, but you only have four. Find the other way.' : 'Too many are inside at once. They have to get out faster.'),
    end: 'Little\'s law: requests per second × seconds per request = how many are inside at once. At half a second you would need 8 servers, at a quarter of a second 4 are enough. So a faster query can be worth as much as twice the servers. It also works against you: if a partner answers ten times slower, you suddenly need ten times the room, although not one more customer came.',
  },
  knee: {
    title: 'Full is too full',
    ask: 'At noon 1,800 requests a second come in. One server handles 400 a second and needs 20 ms for each. On average nobody should wait longer than 60 ms, and every server costs money. How few are enough?',
    dials: [{ id: 'servers', text: 'Servers', min: 5, max: 14, step: 1, start: 5 }],
    out: (v) => {
      const u = 1800 / (v.servers! * 400);
      return [{ text: 'How busy they are', value: `${Math.round(u * 100)}%` }, { text: 'Average answer', value: ms(20 / (1 - u)), ok: 20 / (1 - u) <= 60 }, { text: 'Servers to pay', value: String(v.servers), ok: v.servers! <= 7 }];
    },
    goal: (v) => v.servers === 7,
    chart: (v) => {
      const u = 1800 / (v.servers! * 400);
      return { say: 'To the right: how busy the servers are. Up: how long an answer takes. The dashed line is 60 ms.', lines: [{ tone: 'gold', pts: curve((x) => 20 / (1 - Math.min(x, 0.96)) / 300) }, { tone: 'dim', pts: [[0, 0.2], [1, 0.2]] }], dot: [u, Math.min(1, 20 / (1 - u) / 300)] };
    },
    tip: (v) => (v.servers! < 7 ? 'They would manage all the work, but everybody stands in line.' : 'That works. Does one less do it, too?'),
    end: 'Five servers do manage all the work, and still everybody waits ten times as long as needed. Requests do not come evenly, so lines form, and the busier a server is, the longer a line stays. Twice as long at 50%, five times at 80%, ten times at 90%. So plan for 50 to 70%, not for 100. The curve is the simplest model of a line. Real servers bend a bit differently, but they all bend.',
  },
  fanout: {
    title: 'The slowest one counts',
    ask: 'A page asks 40 small services at the same time and shows up when the last one has answered. Now and then a service needs a whole second. At most 5% of the pages may be slow. How rare do slow answers have to be?',
    dials: [{ id: 'k', text: 'Services per page', min: 1, max: 100, step: 1, start: 40 }, { id: 'p', text: 'Slow answers, out of 1,000', min: 1, max: 20, step: 1, start: 10 }],
    out: (v) => {
      const slow = (1 - (1 - v.p! / 1000) ** v.k!) * 100;
      return [{ text: 'Each service is fast in', value: `${(100 - v.p! / 10).toFixed(1)}%` }, { text: 'Pages that are slow', value: `${slow.toFixed(1)}%`, ok: slow <= 5 }];
    },
    goal: (v) => v.k! >= 40 && (1 - (1 - v.p! / 1000) ** v.k!) * 100 <= 5,
    chart: (v) => ({ say: 'To the right: services per page, up to 100. Up: pages that are slow.', lines: [{ tone: 'bad', pts: curve((x) => 1 - (1 - v.p! / 1000) ** (x * 100)) }, { tone: 'dim', pts: [[0, 0.05], [1, 0.05]] }], dot: [v.k! / 100, 1 - (1 - v.p! / 1000) ** v.k!] }),
    tip: (v) => (v.k! < 40 ? 'Asking fewer services is a very good idea. But this page needs all 40.' : 'One percent sounds rare. With 40 of them, somebody is slow all the time.'),
    end: 'If every service is slow only once in a hundred times, every third page with 40 services is slow, and with 100 services it is 63%. The average shows nothing of this. That is why you look at p99 and p99.9, and why a page should ask as few services as possible. Two engineers at Google described it in 2013 as "the tail at scale".',
  },
  line: {
    title: 'How long may the line be?',
    ask: 'For some minutes 600 requests a second come in, but the server only manages 400. The others wait in line. After 2 seconds a customer gives up, and the server does not notice it. How long may the line be?',
    dials: [{ id: 'max', text: 'Longest line', min: 0, max: 3000, step: 100, start: 3000 }],
    out: (v) => {
      const wait = v.max! / 400;
      return [{ text: 'Wait at the end of the line', value: `${wait.toFixed(2)} s`, ok: wait < 2 }, { text: 'Answers that still reach somebody', value: wait < 2 ? '400 a second' : 'none', ok: wait < 2 }, { text: 'Sent away at once', value: '200 a second' }];
    },
    goal: (v) => v.max! > 0 && v.max! / 400 < 2,
    chart: (v) => ({ say: 'To the right: how long the line may be. Up: answers a second that still reach somebody.', lines: [{ tone: 'ok', pts: [[0, 0.8], [0.2666, 0.8], [0.2667, 0], [1, 0]] }], dot: [v.max! / 3000, v.max! / 400 < 2 ? 0.8 : 0] }),
    tip: (v) => (v.max ? 'Whoever stands at the end has given up long before it is their turn. The server works for nobody.' : 'With no line at all, the server stands idle between two requests. A short one does no harm.'),
    end: 'With a long line the server works at full power, but only for people who have left. Nothing is broken, and still nobody gets an answer. So a line needs an end. Whoever does not fit in gets a 503 right away, and 400 a second are served well. That is called load shedding: better two thirds well than all of them too late.',
  },
  night: {
    title: 'Servers that come and go',
    ask: 'A program looks at the load every minute and starts or stops servers. A new one needs 4 minutes until it can work. In the evening at 19:30 a live sale begins, and the load jumps up. Lose nobody at all, and stay under 170 server hours a day.',
    dials: [{ id: 'full', text: 'Add a server when they are fuller than', min: 30, max: 95, step: 5, start: 95, unit: '%' }, { id: 'min', text: 'Never fewer than', min: 1, max: 14, step: 1, start: 1 }],
    out: (v) => {
      const d = day(v.full!, v.min!);
      return [{ text: 'Requests lost', value: d.lost ? `${(d.lost * 1000).toFixed(1)} of 1,000` : 'none', ok: !d.lost }, { text: 'Server hours a day', value: String(Math.round(d.hours)), ok: d.hours < 170 }];
    },
    goal: (v) => {
      const d = day(v.full!, v.min!);
      return !d.lost && d.hours < 170;
    },
    chart: (v) => {
      const d = day(v.full!, v.min!);
      const pts = (f: (i: number) => number) => d.load.flatMap((_, i): [number, number][] => (i % 10 ? [] : [[i / 1440, Math.min(1, f(i) / 6000)]]));
      return { say: 'One day from midnight to midnight. Green: what your servers can take. Yellow: what comes in.', lines: [{ tone: 'ok', pts: pts((i) => d.ready[i]! * SERVER) }, { tone: 'gold', pts: pts((i) => d.load[i]!) }] };
    },
    tip: (v) => (day(v.full!, v.min!).lost ? 'When the wave comes, the new servers are 4 minutes too late. The spare room has to be there before.' : 'Nobody is lost, but at night many servers stand around for nothing.'),
    end: 'New servers need minutes, a wave needs seconds. So there has to be spare room before the wave comes: add servers at 60%, not at 95%. At night only a few run, and that is where you save. If you know the hour of the sale, start them before it, by hand or by timetable. And set an upper limit, or a bug can order a thousand servers in one night.',
  },
  light: {
    title: 'Nothing is faster than light',
    ask: 'Your customers sit in Manila. To open a page, the phone has to go to the server and back several times, one after the other. At least 3 round trips are needed, and the server works for 40 ms. Get it under 200 ms.',
    dials: [{ id: 'place', text: 'Where the server stands', min: 1, max: 6, step: 1, start: 6, name: (x) => PLACES[x - 1]![0] }, { id: 'trips', text: 'Round trips', min: 3, max: 12, step: 1, start: 8 }],
    out: (v) => {
      const km = PLACES[v.place! - 1]![1];
      const rtt = (2 * km) / 200;
      return [{ text: 'How far away', value: `${n(km)} km` }, { text: 'One round trip, at best', value: ms(rtt) }, { text: 'Until the page is there', value: ms(rtt * v.trips! + 40), ok: rtt * v.trips! + 40 < 200 }];
    },
    goal: (v) => v.place! > 1 && ((2 * PLACES[v.place! - 1]![1]) / 200) * v.trips! + 40 < 200,
    tip: (v) => (v.place === 1 ? 'There is no big data center of your cloud provider in Manila. Which one is near?' : v.place! > 3 ? 'Even with the fewest trips it is too far away.' : 'Close enough. Now go there less often.'),
    end: 'In glass fiber, light covers about 200 km per millisecond, and nobody can sell you a faster one. Real cables take detours, so count on one and a half to two times as much. That leaves two ways: be closer, or go there less often. Fewer trips means keeping connections open, TLS 1.3 or HTTP/3, and asking for everything at once instead of one after the other.',
  },
  wires: {
    title: 'Each with each?',
    ask: 'Every connection between two systems has its own format and its own bugs. Your team can look after 30 of them. How many systems can you connect if each talks to each? And how many if all of them only talk to something in the middle?',
    dials: [{ id: 'mesh', text: 'Systems, each with each', min: 2, max: 40, step: 1, start: 12 }, { id: 'hub', text: 'Systems around a middle', min: 2, max: 40, step: 1, start: 12 }],
    out: (v) => [{ text: 'Connections, each with each', value: n((v.mesh! * (v.mesh! - 1)) / 2), ok: (v.mesh! * (v.mesh! - 1)) / 2 <= 30 }, { text: 'Connections to the middle', value: String(v.hub), ok: v.hub! <= 30 }],
    goal: (v) => v.mesh === 8 && v.hub === 30,
    chart: (v) => ({ say: 'To the right: systems. Up: connections. Yellow: each with each. Green: around a middle.', lines: [{ tone: 'gold', pts: curve((x) => (x * 40 * (x * 40 - 1)) / 2 / 120) }, { tone: 'ok', pts: curve((x) => (x * 40) / 120) }, { tone: 'dim', pts: [[0, 0.25], [1, 0.25]] }], dot: [v.mesh! / 40, Math.min(1, (v.mesh! * (v.mesh! - 1)) / 2 / 120)] }),
    tip: (v) => ((v.mesh! * (v.mesh! - 1)) / 2 > 30 ? 'Each with each: that grows with the square.' : v.mesh! < 8 || v.hub! < 30 ? 'There is still room for more.' : 'The middle has more connections than you can look after.'),
    end: '8 systems against 30. Each with each grows like n², through a middle it grows one by one. That is why companies put a message broker, an event bus or an integration platform there. The price: the middle must never be down. And it should only carry messages, not know the business. As soon as rules for prices hide in there, nobody dares to touch it any more.',
  },
  theirlimit: {
    title: 'Their limit, your night',
    ask: 'Every night you copy 300,000 products from a partner. They allow 5 requests a second and at most 250 products in one answer. Other programs of yours need 2 of the 5. It has to be done within 10 minutes.',
    dials: [{ id: 'size', text: 'Products per request', min: 10, max: 250, step: 10, start: 10 }, { id: 'rate', text: 'Requests a second', min: 1, max: 10, step: 1, start: 10 }],
    out: (v) => {
      const calls = Math.ceil(300_000 / v.size!);
      const s = calls / v.rate!;
      return [{ text: 'Requests in one night', value: n(calls) }, { text: 'Time', value: s >= 60 ? `${(s / 60).toFixed(1)} min` : ms(s * 1000), ok: s <= 600 }, { text: 'Left for the others', value: `${Math.max(0, 5 - v.rate!)} a second`, ok: v.rate! <= 3 }];
    },
    goal: (v) => v.rate! <= 3 && Math.ceil(300_000 / v.size!) / v.rate! <= 600,
    tip: (v) => (v.rate! > 5 ? 'They would answer 429 to every second request.' : v.rate! > 3 ? 'Your other programs get nothing any more.' : 'Too slow. What about fewer, bigger requests?'),
    end: 'Fewer and bigger requests, and always a bit below the limit. If a 429 comes all the same, read Retry-After and wait that long. The best trick comes last: do not fetch everything, but only what has changed since yesterday. Then 300,000 products become 2,000.',
  },
  sockets: {
    title: 'A line that stays open',
    ask: '200,000 people have the chat open. Each open connection needs 40 KB of memory. A server has 8 GB, and at most half of it may go to connections. If one server dies, the others have to take over its people. How few servers are enough?',
    dials: [{ id: 'servers', text: 'Servers', min: 1, max: 12, step: 1, start: 1 }],
    out: (v) => {
      const gb = (k: number) => (k > 0 ? (200_000 / k) * 40e3 / 1e9 : Infinity);
      const show = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} GB` : 'nobody is left');
      return [{ text: 'Memory for connections', value: show(gb(v.servers!)), ok: gb(v.servers!) <= 4 }, { text: 'If one of them dies', value: show(gb(v.servers! - 1)), ok: gb(v.servers! - 1) <= 4 }, { text: 'Servers to pay', value: String(v.servers), ok: v.servers! <= 3 }];
    },
    goal: (v) => v.servers === 3,
    tip: (v) => (v.servers! < 3 ? 'It has to be enough even if one is missing.' : 'That works. Does one less do it, too?'),
    end: 'Open connections cost memory, even if nobody says a word. And if one of the three dies, 67,000 phones connect again in the same second. So let each of them wait for a random moment first. On a release it is the same: take the servers out one by one, and slowly.',
  },
  birthday: {
    title: 'The same birthday',
    ask: 'How many people do you need, until it is more likely than not that two of them have the same birthday? Guess first, then turn.',
    dials: [{ id: 'k', text: 'People in the room', min: 2, max: 80, step: 1, start: 6 }],
    out: (v) => {
      const p = same(v.k!, 365);
      return [{ text: 'Pairs that can match', value: n((v.k! * (v.k! - 1)) / 2) }, { text: 'Two with the same birthday', value: `${(p * 100).toFixed(1)}%`, ok: p > 0.5 }];
    },
    goal: (v) => v.k === 23,
    chart: (v) => ({ say: 'To the right: people, up to 80. Up: how likely it is. The dashed line is one half.', lines: [{ tone: 'gold', pts: curve((x) => same(x * 80, 365)) }, { tone: 'dim', pts: [[0, 0.5], [1, 0.5]] }], dot: [v.k! / 80, same(v.k!, 365)] }),
    tip: (v) => (v.k! < 23 ? 'Still less than half.' : 'Yes, but fewer are enough already.'),
    end: '23. Most people guess 180. It is not about your birthday, but about any two: 23 people are 253 pairs. The rule of thumb: with N possibilities, the first double comes after about the square root of N. So 32 random bits are not 4 billion safe IDs. After 77,000 of them, the chance for two equal ones is one half.',
  },
  codes: {
    title: 'Codes that never meet',
    ask: 'Your system makes 10 million random codes, each from 32 different signs, without looking whether one is taken. That two are equal should happen at most once in a million such systems. How short may they be?',
    dials: [{ id: 'len', text: 'Signs in a code', min: 4, max: 20, step: 1, start: 6 }],
    out: (v) => {
      const p = -Math.expm1(-(1e7 * 1e7) / 2 / 32 ** v.len!);
      return [{ text: 'Bits of chance', value: String(v.len! * 5) }, { text: 'Two equal ones', value: p > 0.99 ? 'practically certain' : p > 1e-3 ? `${(p * 100).toFixed(1)}%` : `1 in ${n(1 / p)}`, ok: p <= 1e-6 }, { text: 'One stranger guesses one', value: `1 in ${n(32 ** v.len! / 1e7)}` }];
    },
    goal: (v) => v.len === 14,
    tip: (v) => (v.len! < 14 ? 'Think of the birthdays. It is about any two of the ten million.' : 'That is safe, but a shorter one would do.'),
    end: '14 signs, 70 bits. A UUID, the long random ID that you see in many systems, has 122 bits of chance. So nobody has to look whether it is taken. If you want shorter codes, you have to look each time, or count. And a code that opens something, like a link to a private file, needs at least 128 bits of secure chance.',
  },
  tenth: {
    title: 'One tenth in binary',
    ask: 'With bits behind the dot you can only write halves, quarters, eighths and so on. How many bits do you need so that 0.1 is right to a thousandth?',
    dials: [{ id: 'bits', text: 'Bits behind the dot', min: 1, max: 24, step: 1, start: 2 }],
    out: (v) => {
      const d = 2 ** v.bits!;
      const k = Math.round(0.1 * d);
      const off = Math.abs(k / d - 0.1);
      return [{ text: 'The nearest one', value: `${n(k)} / ${n(d)}` }, { text: 'That is', value: String(Number((k / d).toFixed(9))) }, { text: 'Wrong by', value: off < 1e-6 ? off.toExponential(1) : off.toFixed(6), ok: off < 0.001 }];
    },
    goal: (v) => v.bits === 9,
    tip: (v) => (v.bits! < 9 ? 'Not close enough yet.' : 'Close enough. Do fewer bits do it, too?'),
    end: 'It gets closer and closer, and it never comes out even, not with a million bits. It is like one third in our numbers. A normal "double" has 53 bits, so it is wrong in about the 17th digit. That is why 0.1 + 0.2 == 0.3 is false. Compare with a small distance, and count money in whole centavos.',
  },
  cities: {
    title: 'The shortest round trip',
    ask: 'A rider visits every customer once and comes back. Your computer checks a billion routes a second, and simply tries all of them. How many customers can it do within one hour, at most?',
    dials: [{ id: 'k', text: 'Customers', min: 3, max: 30, step: 1, start: 8 }],
    out: (v) => {
      const routes = Array.from({ length: v.k! - 1 }, (_, i) => i + 1).reduce((a, b) => a * b, 1) / 2;
      const s = routes / 1e9;
      const y = s / 3.156e7;
      return [{ text: 'Possible routes', value: routes < 1e12 ? n(routes) : `a number with ${Math.floor(Math.log10(routes)) + 1} digits` }, { text: 'Time for all of them', value: s < 1 ? 'less than a second' : s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172_800 ? `${Math.round(s / 3600)} hours` : y < 1 ? `${Math.round(s / 86_400)} days` : y > 1.4e10 ? 'longer than the world exists' : `${n(y)} years`, ok: s <= 3600 }];
    },
    goal: (v) => v.k === 16,
    tip: (v) => (v.k! < 16 ? 'That fits into an hour. Are more possible?' : 'Too long. Each additional customer multiplies the time.'),
    end: '16, and with 17 it already takes almost three hours, with 20 nearly two years, with 30 longer than the world exists. A computer that is a thousand times faster only manages three more. So nobody tries everything. You take a good rule of thumb, for example always the nearest one next, and then improve it here and there. That is a few percent longer than the best route, and it takes milliseconds.',
  },
  slope: {
    title: 'How big a step?',
    ask: 'In the fog, always downhill. One side of the valley is steep, the other one is nearly flat. How big should each step be, so that you are at the bottom after 30 steps?',
    dials: [{ id: 'r', text: 'Size of a step', min: 5, max: 120, step: 5, start: 10 }],
    out: (v) => {
      const w = worst(v.r! / 100);
      const left = w ** 30;
      return [{ text: 'Distance after 30 steps', value: left > 1 ? 'farther away than before' : left < 0.001 ? 'less than 0.1%' : `${(left * 100).toFixed(1)}%`, ok: left <= 0.01 }, { text: 'At the bottom (1% left)', value: w >= 1 ? 'never' : `after ${Math.ceil(Math.log(0.01) / Math.log(w))} steps` }];
    },
    goal: (v) => worst(v.r! / 100) ** 30 <= 0.01,
    chart: (v) => ({ say: 'To the right: 30 steps. Up: how wrong the model still is.', lines: [{ tone: worst(v.r! / 100) >= 1 ? 'bad' : 'gold', pts: Array.from({ length: 31 }, (_, i): [number, number] => [i / 30, Math.min(1, ((1 - 2 * (v.r! / 100)) ** (2 * i) + 0.3 * (1 - 0.2 * (v.r! / 100)) ** (2 * i)) / 1.3)]) }, { tone: 'dim', pts: [[0, 0], [1, 0]] }] }),
    tip: (v) => (v.r! < 75 ? 'You are getting there, but too slowly on the flat side.' : 'On the steep side you jump over the bottom and land on the other slope. Smaller.'),
    end: 'Too small, and it takes forever. Too big, and you jump across the valley, higher each time. This number is called the learning rate, and people who train models look at this curve all day. A real model does not have two sides, but billions of directions. The idea stays the same: feel where it goes down, take a step, feel again. That is called gradient descent.',
  },
  filter: {
    title: 'When does the alarm ring?',
    ask: '10,000 payments a day, and 100 of them are fraud. Your model gives each one points from 0 to 100. From how many points on do you block? Catch at least 80 frauds, and block at most 100 honest customers.',
    dials: [{ id: 't', text: 'Block from', min: 20, max: 95, step: 1, start: 90, unit: ' points' }],
    out: (v) => {
      const caught = Math.round(100 * above(v.t!, 72, 14));
      const blocked = Math.round(9900 * above(v.t!, 30, 12));
      return [{ text: 'Frauds caught', value: `${caught} of 100`, ok: caught >= 80 }, { text: 'Honest customers blocked', value: n(blocked), ok: blocked <= 100 }, { text: 'Alarms that are right', value: caught + blocked ? `${Math.round((caught / (caught + blocked)) * 100)}%` : 'no alarms' }, { text: 'Right in total', value: `${((caught + 9900 - blocked) / 100).toFixed(1)}%` }];
    },
    goal: (v) => Math.round(100 * above(v.t!, 72, 14)) >= 80 && Math.round(9900 * above(v.t!, 30, 12)) <= 100,
    chart: (v) => ({ say: 'To the right: points. Green: honest payments. Red: frauds. Whatever is to the right of the line gets blocked.', lines: [{ tone: 'dim', pts: [[v.t! / 100, 0], [v.t! / 100, 1]] }, { tone: 'ok', pts: curve((x) => 0.9 * Math.exp(-(((x * 100 - 30) / 12) ** 2) / 2)) }, { tone: 'bad', pts: curve((x) => 0.78 * Math.exp(-(((x * 100 - 72) / 14) ** 2) / 2)) }], dot: [v.t! / 100, 0.02] }),
    tip: (v) => (Math.round(100 * above(v.t!, 72, 14)) < 80 ? 'Too many frauds slip through. Ring earlier.' : 'Too many honest people stand in front of a closed door. Ring later.'),
    end: 'Now look at the last line while you turn it all the way to the right. It blocks nobody any more, and it is still right 99% of the time. So this number says nothing here. The first line is called recall: how many of the frauds do you find? The third is called precision: how often is the alarm right? You cannot have both for free. Where you stop depends on what a mistake costs.',
  },
  history: {
    title: 'It remembers nothing',
    ask: 'A chat with 16,000 questions a day. With each one you send the instructions, some pages from the handbook, and the last messages. Input costs 10 centavos for 1,000 tokens, answers cost 50. Stay under 6,000 pesos a day.',
    dials: [{ id: 'd', text: 'Pages from the handbook', min: 1, max: 12, step: 1, start: 12 }, { id: 'k', text: 'Last messages', min: 0, max: 30, step: 1, start: 30 }],
    out: (v) => {
      const tokens = 500 + 300 * v.d! + 150 * v.k!;
      const found = 1 - 0.45 ** v.d!;
      return [{ text: 'Tokens with each question', value: n(tokens) }, { text: 'The right page is among them', value: `${Math.round(found * 100)}%`, ok: found >= 0.95 }, { text: 'It still knows what was said', value: v.k! >= 6 ? 'yes' : 'no, too few messages', ok: v.k! >= 6 }, { text: 'Costs a day', value: `₱ ${n(cost(v))}`, ok: cost(v) <= 6000 }];
    },
    goal: (v) => 1 - 0.45 ** v.d! >= 0.95 && v.k! >= 6 && cost(v) <= 6000,
    tip: (v) => (1 - 0.45 ** v.d! < 0.95 ? 'The page with the answer has to be among them in 95 of 100 cases.' : v.k! < 6 ? 'With fewer than six messages it asks things that the customer has already said.' : 'Too expensive. What of all that does it really need?'),
    end: 'A model remembers nothing between two calls. You send everything along, every single time, and you pay for it every single time. So send what helps, not what you have. The instructions that are always the same are cheaper with many providers if they come again soon. That is called prompt caching. And put a limit on each customer, or one bored person empties your account.',
  },
};
