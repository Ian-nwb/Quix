import type { SqlLine } from './sql.ts';

/** One turn of a word: line, word, what it becomes. Word -1 is the line itself, "on" or "off". */
export type Turn = [line: number, word: number, to: string];

export const apply = (lines: SqlLine[], turns: Turn[]): SqlLine[] =>
  turns.reduce((all, [i, j, to]) => all.map((l, k) => (k !== i ? l : j < 0 ? { ...l, on: to === 'on' } : { ...l, words: l.words.map((w, m) => (m === j ? { ...w, s: to } : w)) })), lines);

/** The first line that still differs from the solution. */
export function firstWrong(lines: SqlLine[], good: SqlLine[]): number {
  const text = (l: SqlLine) => (l.on ? l.words.map((w) => w.s).join('') : '');
  return lines.findIndex((l, i) => text(l) !== text(good[i]!));
}
