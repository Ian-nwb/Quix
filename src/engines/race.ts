/**
 * Two or more actors that work at the same time. First the person looks for an order that breaks something,
 * then installs a protection. Then every possible order is tried, so "it is safe" is not a guess.
 */
export type World = Record<string, number | string | boolean | null | number[] | string[]>;
export interface Act {
  text: string;
  /** Changes the world. Gives back false if the actor has to wait, or 'end' if it is finished early. */
  do: (w: World) => void | false | 'end';
}
export interface Actor {
  name: string;
  acts: Act[];
}
export interface Guard {
  id: string;
  text: string;
  /** What it costs, in one sentence. */
  price: string;
}
export interface RaceTask {
  id: string;
  title: string;
  story: string;
  /** What must never happen. */
  never: string;
  start: () => World;
  actors: (guard: string) => Actor[];
  bad: (w: World) => string | null;
  show: (w: World) => [string, string][];
  /** The first one is always "nothing". */
  guards: Guard[];
  end: string;
}
export interface State {
  w: World;
  at: number[];
  over: boolean[];
}
const clone = (s: State): State => ({ w: structuredClone(s.w), at: [...s.at], over: [...s.over] });

export const startRace = (t: RaceTask, guard: string): State => ({ w: t.start(), at: t.actors(guard).map(() => 0), over: t.actors(guard).map((a) => !a.acts.length) });
/** Lets one actor take its next step. Null if it has to wait. */
export function step(actors: Actor[], s: State, i: number): State | null {
  if (s.over[i]) return null;
  const n = clone(s);
  const r = actors[i]!.acts[n.at[i]!]!.do(n.w);
  if (r === false) return null;
  n.at[i]!++;
  if (r === 'end' || n.at[i]! >= actors[i]!.acts.length) n.over[i] = true;
  return n;
}
export interface Verdict {
  orders: number;
  bad: number;
  /** One order that breaks it. */
  example: number[] | null;
  message: string | null;
  stuck: number;
}
/** Tries every order there is. */
export function tryAll(t: RaceTask, guard: string): Verdict {
  const actors = t.actors(guard);
  const v: Verdict = { orders: 0, bad: 0, example: null, message: null, stuck: 0 };
  const seen = new Map<string, { orders: number; bad: number; stuck: number }>();
  const go = (s: State, path: number[]): { orders: number; bad: number; stuck: number } => {
    const key = JSON.stringify([s.w, s.at, s.over]);
    const old = seen.get(key);
    if (old) return old;
    const sum = { orders: 0, bad: 0, stuck: 0 };
    const fail = (m: string) => {
      sum.orders = 1;
      sum.bad = 1;
      if (!v.example || path.length < v.example.length) (v.example = path), (v.message = m);
    };
    if (s.over.every(Boolean)) {
      const m = t.bad(s.w);
      if (m) fail(m);
      else sum.orders = 1;
    } else {
      let moved = false;
      for (let i = 0; i < actors.length; i++) {
        const n = step(actors, s, i);
        if (!n) continue;
        moved = true;
        const r = go(n, [...path, i]);
        sum.orders += r.orders;
        sum.bad += r.bad;
        sum.stuck += r.stuck;
      }
      if (!moved) {
        fail('Everybody waits for somebody else. Nothing moves any more.');
        sum.stuck = 1;
      }
    }
    seen.set(key, sum);
    return sum;
  };
  const r = go(startRace(t, guard), []);
  return { ...v, orders: r.orders, bad: r.bad, stuck: r.stuck };
}
/** Who can move now? */
export const canMove = (actors: Actor[], s: State): boolean[] => actors.map((_, i) => step(actors, s, i) !== null);
