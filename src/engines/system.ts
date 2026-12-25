/**
 * A small model of a web system under load. It is simple on purpose, but it behaves like the real thing where it counts:
 * queues grow without limit near full load, replicas do not help with writes, and a slow partner eats your workers.
 */
export interface Build {
  apps: number;
  lb: boolean;
  cdn: boolean;
  limiter: boolean;
  cache: boolean;
  db: 1 | 2 | 3;
  replicas: number;
  shards: number;
  queue: boolean;
  workers: number;
  breaker: boolean;
}
export const BARE: Build = { apps: 1, lb: false, cdn: false, limiter: false, cache: false, db: 1, replicas: 0, shards: 1, queue: false, workers: 0, breaker: false };

export interface Level {
  id: string;
  title: string;
  story: string;
  /** Requests per second at the busiest moment. */
  reads: number;
  writes: number;
  images?: number;
  bots?: number;
  /** Work of 300 milliseconds that hangs on every write: mails, invoices, pictures. */
  heavy?: boolean;
  shape?: 'flat' | 'ramp' | 'spike';
  event?: 'appDies' | 'dbDies' | 'partnerSlow';
  /** How often the same thing is asked again. 0 to 1. */
  repeat?: number;
  budget: number;
  /** Longest wait that is still fine, in milliseconds. */
  wait: number;
  /** Share of requests that has to work, in percent. */
  up: number;
  parts: (keyof Build)[];
  start?: Partial<Build>;
  tip: string;
  end: string;
}
export interface Tick {
  t: number;
  load: number;
  ok: number;
  wait: number;
  app: number;
  primary: number;
  replica: number;
  backlog: number;
}
export interface Report {
  ticks: Tick[];
  up: number;
  wait: number;
  cost: number;
  backlog: number;
  passed: boolean;
  /** What hurt the most, in a sentence. */
  sore: string;
}
const APP = 400;
const DB = { 1: 600, 2: 1300, 3: 2800 } as const;
const DB_PRICE = { 1: 40, 2: 90, 3: 200 } as const;
export const priceOf = (b: Build): number =>
  b.apps * 20 + (b.lb ? 15 : 0) + (b.cdn ? 15 : 0) + (b.limiter ? 5 : 0) + (b.cache ? 30 : 0) + DB_PRICE[b.db] * (1 + b.replicas) * b.shards + (b.queue ? 10 : 0) + b.workers * 10;

const shapes = { flat: () => 1, ramp: (t: number) => Math.min(1, 0.25 + t / 40), spike: (t: number) => (t < 15 ? 0.15 : t < 45 ? 1 : 0.4) };

export function simulate(l: Level, b: Build): Report {
  const ticks: Tick[] = [];
  let backlog = 0;
  let good = 0;
  let all = 0;
  const hurt: Record<string, number> = {};
  const note = (k: string, n: number) => (hurt[k] = (hurt[k] ?? 0) + n);
  for (let t = 0; t < 60; t++) {
    const f = shapes[l.shape ?? 'flat'](t);
    const reads = l.reads * f;
    const writes = l.writes * f;
    const images = (l.images ?? 0) * f;
    const bots = (l.bots ?? 0) * f;
    const people = reads + writes + images;

    /* The door */
    const imgIn = b.cdn ? images * 0.05 : images;
    const botsIn = b.limiter ? bots * 0.03 : bots;

    /* The app servers */
    let apps = b.lb ? b.apps : 1;
    if (l.event === 'appDies' && t >= 20 && t < 40) apps -= 1;
    const partner = l.event === 'partnerSlow' && t >= 20 && t < 45;
    const sync = !!l.heavy && !b.queue;
    // Work that is done right away keeps the server busy for longer.
    const work = reads + botsIn + imgIn * 0.5 + writes * (sync ? 12 : 1);
    let cap = Math.max(0, apps) * APP;
    if (partner && !b.breaker) cap *= 0.08;
    const uApp = cap ? work / cap : 99;
    const okApp = Math.min(1, 1 / Math.max(uApp, 0.0001));

    /* The cache */
    const warm = b.cache ? Math.min(1, 0.7 + t / 10) * (l.repeat ?? 0.8) : 0;
    const readsIn = (reads + botsIn) * okApp;
    const toDb = readsIn * (1 - warm);
    const w = writes * okApp;

    /* The database. A write costs three times as much as a read, and every copy has to repeat it. */
    let size: number = DB[b.db] * b.shards;
    const dbDown = l.event === 'dbDies' && t >= 20 && t < (b.replicas > 0 ? 24 : 50);
    if (dbDown) size = 0;
    const copies = b.replicas - (l.event === 'dbDies' && t >= 24 && b.replicas > 0 ? 1 : 0);
    const readsPrimary = copies > 0 ? toDb * 0.1 : toDb;
    const uPrim = size ? (w * 3 + readsPrimary) / size : 99;
    const copyCap = DB[b.db] * b.shards;
    const uRep = b.replicas > 0 ? (copies > 0 ? (toDb * 0.9) / copies / copyCap : 0) + (w * 3) / copyCap : 0;
    const okPrim = Math.min(1, 1 / Math.max(uPrim, 0.0001));
    const okRep = b.replicas > 0 && copies > 0 ? Math.min(1, 1 / Math.max(uRep, 0.0001)) : okPrim;

    /* What waits for later */
    if (l.heavy && b.queue) backlog = Math.max(0, backlog + w * okPrim - b.workers * 25);

    const imgOk = b.cdn ? images * 0.95 + imgIn * okApp : images * okApp;
    const readOk = reads * okApp * (warm + (1 - warm) * (copies > 0 ? 0.9 * okRep + 0.1 * okPrim : okPrim));
    // While the partner sleeps, an open breaker answers "try again in a minute". That is no success, but nobody waits.
    const writeOk = writes * okApp * okPrim * (partner ? (b.breaker ? 0.35 : 0.1) : 1);
    const ok = imgOk + readOk + writeOk;
    good += ok;
    all += people;

    const slow = (u: number, base: number) => base / (1 - Math.min(u, 0.97));
    const dbWait = copies > 0 ? Math.max(slow(uRep, 8) * 0.9, slow(uPrim, 8) * 0.4) : slow(uPrim, 8);
    let wait = 25 + slow(uApp, 12) + dbWait * (1 - warm * 0.8) + (sync ? 300 : 0) + (partner && !b.breaker ? 9000 : 0);
    if (b.cdn) wait -= 10;
    if (uApp > 1) note('app', people * (1 - okApp));
    if (uPrim > 1) note(dbDown ? 'dbDown' : 'primary', people * (1 - okPrim));
    if (uRep > 1) note('replica', people * (1 - okRep));
    if (partner && !b.breaker) note('partner', people);
    if (wait > l.wait) note(uApp > 0.8 ? 'app' : uPrim > 0.8 ? 'primary' : sync ? 'sync' : uRep > 0.8 ? 'replica' : 'far', 1);
    ticks.push({ t, load: people + bots, ok: people ? ok / people : 1, wait: Math.min(wait, 10_000), app: uApp, primary: uPrim, replica: uRep, backlog });
  }
  const up = (good / all) * 100;
  // The slowest tenth decides, not the average.
  const waits = ticks.map((x) => x.wait).sort((a, b2) => a - b2);
  const wait = waits[Math.floor(waits.length * 0.9)]!;
  const cost = priceOf(b);
  const worst = Object.entries(hurt).sort((a, b2) => b2[1] - a[1])[0]?.[0];
  const SORE: Record<string, string> = {
    app: b.apps > 1 && !b.lb ? 'You pay for several app servers, but nobody shares the requests among them.' : 'The app servers cannot keep up.',
    primary: 'The main database is overloaded.',
    dbDown: 'The database died, and nobody could take its place.',
    replica: 'The read copies are overloaded. Remember that they have to repeat every write as well.',
    partner: 'All your workers sit and wait for the partner that does not answer.',
    sync: 'Everybody waits until the slow extra work is done.',
    far: 'It works, but it is slow.',
  };
  const late = backlog > 200;
  const passed = up >= l.up && wait <= l.wait && cost <= l.budget && !late;
  const sore = passed ? '' : cost > l.budget ? `It costs ${cost}, and you only have ${l.budget}.` : late ? `${Math.round(backlog)} jobs are still waiting. The workers are too slow.` : (SORE[worst ?? 'far'] ?? '');
  return { ticks, up, wait, cost, backlog, passed, sore };
}

/** Every sensible way to build it. For the tests, and for the hint. */
export function* allBuilds(l: Level): Generator<Build> {
  const has = (k: keyof Build) => l.parts.includes(k);
  const base = { ...BARE, ...l.start };
  const flag = (k: keyof Build): boolean[] => (has(k) ? [false, true] : [base[k] as boolean]);
  const num = (k: keyof Build, to: number): number[] => (has(k) ? Array.from({ length: to + 1 }, (_, i) => i) : [base[k] as number]);
  for (const apps of has('apps') ? [1, 2, 3, 4, 5, 6, 8, 10, 12] : [base.apps])
    for (const lb of flag('lb'))
      for (const cdn of flag('cdn'))
        for (const limiter of flag('limiter'))
          for (const cache of flag('cache'))
            for (const db of has('db') ? ([1, 2, 3] as const) : [base.db])
              for (const replicas of num('replicas', 4))
                for (const shards of has('shards') ? [1, 2, 3, 4] : [base.shards])
                  for (const queue of flag('queue'))
                    for (const workers of has('workers') ? [0, 2, 4, 6, 8, 12] : [base.workers])
                      for (const breaker of flag('breaker')) yield { apps, lb, cdn, limiter, cache, db, replicas, shards, queue, workers, breaker };
}
export const cheapest = (l: Level): Build | null => {
  let best: Build | null = null;
  for (const b of allBuilds(l)) if ((!best || priceOf(b) < priceOf(best)) && priceOf(b) <= l.budget && simulate(l, b).passed) best = b;
  return best;
};
