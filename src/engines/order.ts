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
  dials: { id: string; text: string; min: number; max: number; step: number; start: number; unit?: string }[];
  /** What comes out. A gauge can have a limit. */
  out: (v: Record<string, number>) => { text: string; value: string; ok?: boolean }[];
  goal: (v: Record<string, number>) => boolean;
  /** Said while the goal is not reached. */
  tip: (v: Record<string, number>) => string;
  end: string;
}
