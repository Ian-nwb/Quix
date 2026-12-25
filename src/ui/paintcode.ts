/** Colours for real code. It does not have to be perfect, only pleasant to read. */
import type { Real } from '../content/tracks/index.ts';

const W = (s: string) => new Set(s.split(' '));
const WORDS: Record<Real | 'sh', Set<string>> = {
  ts: W('const let var function return if else for of in new class extends async await import export from throw try catch finally typeof instanceof interface type private readonly this true false null undefined switch case default as'),
  py: W('def class return if elif else for in while import from as with try except finally raise yield lambda not and or is None True False async await pass assert self'),
  go: W('package import func var const type struct interface return if else for range go defer select case switch default chan map nil true false make'),
  java: W('package import class record interface sealed permits implements extends public private protected static final void int long boolean double new return if else for while switch case default try catch finally throw throws var this super null true false'),
  cs: W('using var new class record return if else for foreach in out ref async await try catch finally throw public private static void int string double decimal bool long switch null true false is as with this'),
  php: W('function fn return if else foreach for as new class extends implements interface public private readonly static use try catch finally throw match default true false null echo declare'),
  rust: W('fn let mut struct enum impl trait for in if else match return use pub move async await loop while true false self Self as dyn where derive'),
  sh: W('npm npx node bun cargo go python pip java mvn dotnet composer php docker git curl'),
};
const TOKEN = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|(\b\d[\d_]*(?:\.\d+)?[a-z]*\b)|(\$?[A-Za-z_][\w]*)|(\s+)|(.)/g;

export function tokens(text: string, lang: Real | 'sh'): { s: string; c: string }[] {
  if (lang === 'py' && text.trimStart().startsWith('#')) return [{ s: text, c: 'com' }];
  const out: { s: string; c: string }[] = [];
  for (const m of text.matchAll(TOKEN)) {
    const s = m[0];
    const next = text[m.index + s.length];
    out.push({ s, c: m[1] ? 'str' : m[2] ? 'num' : m[3] ? (WORDS[lang].has(s) ? 'kw' : next === '(' ? 'fn' : /^[A-Z]/.test(s) ? 'ty' : 'var') : 'p' });
  }
  return out;
}
