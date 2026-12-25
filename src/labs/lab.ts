/**
 * A lab is a machine that you operate by hand. It knows at every moment which move is right and why another is wrong.
 * It draws itself as a scene, so none of the labs needs its own screen.
 */
export type Tone = 'on' | 'ok' | 'bad' | 'dim' | 'gold' | 'wait';
export interface Cell {
  id?: string;
  text: string;
  sub?: string;
  tone?: Tone;
}
export interface Row {
  label?: string;
  cells: Cell[];
  /** Boxes that touch each other, like places in memory. */
  tight?: boolean;
}
export interface Node {
  id: string;
  /** From 0 to 100, left to right. */
  x: number;
  /** In the same measure, top to bottom. */
  y: number;
  text: string;
  sub?: string;
  tone?: Tone;
  shape?: 'round' | 'box';
}
export interface Edge {
  a: string;
  b: string;
  tone?: Tone;
  arrow?: boolean;
  text?: string;
}
export interface Scene {
  nodes?: Node[];
  edges?: Edge[];
  /** Height of the picture with nodes. */
  h?: number;
  rows?: Row[];
  /** Things to do that are not a place in the picture. */
  buttons?: { id: string; text: string }[];
  facts?: [string, string][];
}
export interface Lab<S = unknown> {
  id: string;
  title: string;
  start(rnd: () => number): S;
  scene(s: S): Scene;
  /** What to do now. */
  ask(s: S): string;
  /** The moves that are right at this moment. */
  right(s: S): string[];
  next(s: S, id: string): S;
  /** Said when a move is wrong. */
  why(s: S, id: string): string;
  done(s: S): boolean;
  /** Said at the end. */
  end(s: S): string;
  /** Moves that change something and can be taken back, so they are never called wrong. */
  free?(s: S, id: string): boolean;
}

export const pick = <T>(rnd: () => number, list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
export const int = (rnd: () => number, from: number, to: number): number => from + Math.floor(rnd() * (to - from + 1));
export function shuffle<T>(rnd: () => number, list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1));
    [a[i], a[k]] = [a[k]!, a[i]!];
  }
  return a;
}
/** Different numbers from a range. */
export function some(rnd: () => number, n: number, from: number, to: number): number[] {
  const set = new Set<number>();
  while (set.size < n) set.add(int(rnd, from, to));
  return [...set];
}
/** Keeps the type of a lab's inside to itself. */
export const lab = <S>(l: Lab<S>): Lab => l as Lab;
