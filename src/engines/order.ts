/** Things that have to happen in the right order. Every order that breaks no rule is accepted. */
export interface OrderStep {
  id: string;
  text: string;
}
export interface OrderTask {
  title: string;
  ask: string;
  steps: OrderStep[];
  /** a has to come before b, or else this happens. */
  rules: { a: string; b: string; or: string }[];
  end: string;
}
export const broken = (t: OrderTask, order: string[]): OrderTask['rules'] => t.rules.filter((r) => order.indexOf(r.a) > order.indexOf(r.b));
/** An order that keeps all rules. */
export function solveOrder(t: OrderTask): string[] {
  const left = t.steps.map((s) => s.id);
  const out: string[] = [];
  while (left.length) {
    const i = left.findIndex((id) => !t.rules.some((r) => r.b === id && left.includes(r.a)));
    if (i < 0) throw new Error(`${t.title}: the rules contradict each other`);
    out.push(...left.splice(i, 1));
  }
  return out;
}
export interface SortTask {
  title: string;
  ask: string;
  bins: { id: string; text: string; sub?: string }[];
  items: { text: string; bin: string | string[]; why: string }[];
  end: string;
}
/** Sliders that change a small model of a system. The goal is a state of the model, not a certain number. */
export interface DialTask {
  title: string;
  ask: string;
  dials: { id: string; text: string; min: number; max: number; step: number; start: number; unit?: string; name?: (x: number) => string }[];
  /** What comes out. A gauge can have a limit. */
  out: (v: Record<string, number>) => { text: string; value: string; ok?: boolean }[];
  goal: (v: Record<string, number>) => boolean;
  /** A picture that follows the sliders. Everything goes from 0 to 1, from the left and from the bottom. */
  chart?: (v: Record<string, number>) => DialChart;
  /** Said while the goal is not reached. */
  tip: (v: Record<string, number>) => string;
  end: string;
}
export interface DialChart {
  /** What is to the right and what is up. */
  say: string;
  lines: { pts: [number, number][]; tone: 'gold' | 'ok' | 'bad' | 'dim'; text?: string }[];
  dot?: [number, number];
}
/** Tries every setting there is, and takes the first one that works. */
export function solveDial(t: DialTask): Record<string, number> | null {
  const go = (i: number, v: Record<string, number>): Record<string, number> | null => {
    const d = t.dials[i];
    if (!d) return t.goal(v) ? v : null;
    for (let x = d.min; x <= d.max; x += d.step) {
      const r = go(i + 1, { ...v, [d.id]: x });
      if (r) return r;
    }
    return null;
  };
  return go(0, {});
}
