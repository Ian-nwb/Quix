/** Real code with a few words to turn. Every possible version was run for real, and the app shows what came out. */
export interface Patch {
  id: string;
  title: string;
  /** What it should do. */
  ask: string;
  /** «a¦*b¦c»: starts as a, b is right. */
  src: string;
  why: string;
  /** For web frameworks: what is asked after the start. */
  calls?: Call[];
}
/** "POST /orders", the body, more headers. */
export type Call = [line: string, body?: unknown, headers?: Record<string, string>];

export interface Slot {
  options: string[];
  right: number;
}
const SLOT = /«([^»]*)»/g;
export const slotsOf = (src: string): Slot[] =>
  [...src.matchAll(SLOT)].map((m) => {
    const raw = m[1]!.split('¦');
    return { options: raw.map((o) => o.replace(/^\*/, '')), right: Math.max(0, raw.findIndex((o) => o.startsWith('*'))) };
  });
/** The number of one version among all. */
export const indexOf = (slots: Slot[], pick: number[]): number => slots.reduce((n, s, i) => n * s.options.length + pick[i]!, 0);
export function every(slots: Slot[]): number[][] {
  return slots.reduce<number[][]>((all, s) => all.flatMap((a) => s.options.map((_, i) => [...a, i])), [[]]);
}
export function textOf(src: string, pick: number[]): string {
  let i = 0;
  const slots = slotsOf(src);
  // A line that is left with nothing disappears.
  return src
    .split('\n')
    .flatMap((l) => {
      const had = l.includes('«');
      const out = l.replace(SLOT, () => slots[i]!.options[pick[i++]!]!);
      return had && !out.trim() ? [] : [out];
    })
    .join('\n');
}
/** What was recorded: all different results, and which version gave which. */
export interface Record_ {
  out: string[];
  map: number[];
}
export const patch = (id: string, title: string, ask: string, src: string, why: string, calls?: Call[]): Patch => ({ id, title, ask, src: src.replace(/^\n/, '').trimEnd(), why, calls });

/** How many lines at the top only fetch libraries. A screen has better things to show. */
export function headOf(src: string): number {
  let block = false;
  let n = 0;
  for (const [i, raw] of src.split('\n').entries()) {
    const l = raw.trim();
    if (raw.includes('«')) break;
    if (!block && l && !/^(package|import|from|use|using|namespace|declare|require|<\?php)\b|^<\?php/.test(l)) break;
    block = block ? !/^[)}]/.test(l) : /[({]$/.test(l);
    n = i + 1;
  }
  return n > 2 && !block ? n : 0;
}
