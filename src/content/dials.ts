import type { DialTask } from '../engines/order.ts';

const n = (x: number) => (x >= 1e9 ? `${(x / 1e9).toFixed(1)} billion` : x >= 1e6 ? `${(x / 1e6).toFixed(1)} million` : x >= 1000 ? Math.round(x).toLocaleString('en') : String(Math.round(x * 10) / 10));
const ms = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(1)} s` : `${x < 10 ? x.toFixed(1) : Math.round(x)} ms`);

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
};
