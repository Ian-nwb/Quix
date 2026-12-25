/** Text with a few words that can be turned, and lines that can be switched off. «a|b» is a word with choices. */
import type { SqlLine, Word } from './sql.ts';

/** Lines that begin with the comment sign of their language are off. */
export function toWords(src: string, off: '//' | '#'): SqlLine[] {
  return src
    .trim()
    .split('\n')
    .map((raw) => {
      const on = !raw.trimStart().startsWith(off);
      const line = on ? raw : raw.replace(off, '');
      const words: Word[] = line.split(/(«[^»]*»|"[^"]*"|\$\w+|-?\b\d+(?:\.\d+)?\b|[A-Za-z_][\w:.-]*|\s+)/g).flatMap((s): Word[] => {
        if (!s) return [];
        if (s.startsWith('«')) {
          const options = s.slice(1, -1).split('|');
          const a = options[0]!;
          return [{ s: a, kind: a.startsWith('"') ? 'str' : /^-?\d/.test(a) ? 'num' : a.startsWith('$') || /^[A-Z]+$/.test(a) ? 'kw' : 'name', options, own: true }];
        }
        const kind: Word['kind'] = s.startsWith('"') ? 'str' : s.startsWith('$') ? 'kw' : /^-?\d/.test(s) ? 'num' : /^\s+$/.test(s) ? 'sp' : off === '#' && /^[A-Z]{2,}$/.test(s) ? 'kw' : /^[A-Za-z_]/.test(s) ? 'name' : 'p';
        return [{ s, kind }];
      });
      return { words, on };
    });
}
export const toText = (lines: SqlLine[]): string =>
  lines
    .filter((l) => l.on)
    .map((l) => l.words.map((w) => w.s).join(''))
    .join('\n');
/** Every text that is one turn away. */
export function turns(lines: SqlLine[]): SqlLine[][] {
  const out: SqlLine[][] = [];
  lines.forEach((l, i) => {
    out.push(lines.map((x, k) => (k === i ? { ...x, on: !x.on } : x)));
    if (l.on) l.words.forEach((w, j) => w.options?.forEach((o) => o !== w.s && out.push(lines.map((x, k) => (k === i ? { ...x, words: x.words.map((y, m) => (m === j ? { ...y, s: o } : y)) } : x)))));
  });
  return out;
}
export interface WordTask {
  id: string;
  title: string;
  ask: string;
  src: string;
  want: string;
  /** What to look at after a change. */
  look?: string;
  /** Does the order of the answer matter? */
  order?: boolean;
  why: string;
}
