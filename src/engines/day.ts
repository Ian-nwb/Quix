/** One day of a store whose servers are started and stopped by a program. Minute by minute. */
export const SERVER = 400;
const HOURS: [hour: number, rps: number][] = [[0, 900], [2, 500], [4, 300], [6, 400], [8, 900], [10, 1400], [12, 2000], [14, 1700], [16, 1800], [18, 2200], [19.5, 2600], [19.55, 4200], [20.5, 3900], [22, 2300], [24, 900]];
export function loadAt(minute: number): number {
  const h = minute / 60;
  const i = Math.max(1, HOURS.findIndex((p) => p[0] >= h));
  const [a, b] = [HOURS[i - 1]!, HOURS[i]!];
  return a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0]);
}
const START = 4;
const cache = new Map<string, Day>();
export interface Day {
  load: number[];
  /** Servers that can work, for each minute. */
  ready: number[];
  /** Share of all requests that nobody could take. */
  lost: number;
  hours: number;
}
/** "full" is how busy a server may be, in percent. "least" is the smallest number of servers. */
export function day(full: number, least: number): Day {
  const key = `${full}/${least}`;
  const old = cache.get(key);
  if (old) return old;
  const want = (rps: number) => Math.max(least, Math.ceil(rps / ((SERVER * full) / 100)));
  let ready = want(loadAt(0));
  let coming: number[] = [];
  let calm = 0;
  const d: Day = { load: [], ready: [], lost: 0, hours: 0 };
  let all = 0;
  for (let t = 0; t < 1440; t++) {
    const load = loadAt(t);
    ready += coming.filter((x) => x === t).length;
    coming = coming.filter((x) => x > t);
    const need = want(load);
    for (let k = ready + coming.length; k < need; k++) coming.push(t + START);
    // Stopping is done slowly: only after ten quiet minutes, and one at a time.
    calm = need < ready ? calm + 1 : 0;
    if (calm >= 10) (ready--, (calm = 5));
    d.load.push(load);
    d.ready.push(ready);
    d.lost += Math.max(0, load - ready * SERVER);
    d.hours += (ready + coming.length) / 60;
    all += load;
  }
  d.lost /= all;
  cache.set(key, d);
  return d;
}
