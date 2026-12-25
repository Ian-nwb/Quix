import { useMemo } from 'react';
import { knob, type Code as CodeT, type Built } from '../lang/edit.ts';
import { LANGS, print, type LangId, type Line } from '../lang/print.ts';
import type { Shot, Step } from '../lang/run.ts';
import type { View } from '../content/code/types.ts';
import { change, useSave } from '../state/save.ts';
import { hang } from './bits.tsx';

/** The language that everything is shown in. It can be switched at any time. */
export function LangPicker() {
  const { lang } = useSave();
  return (
    <div className="langs" role="group" aria-label="Show the code in">
      {LANGS.map((l) => (
        <button key={l.id} aria-pressed={l.id === lang} onClick={() => change(() => ({ lang: l.id }))}>
          {l.name}
        </button>
      ))}
    </div>
  );
}

export function CodeView({ lines, code, sel, mark, onKnob, onLine, onNo, hintKnob }: { lines: Line[]; code?: CodeT; sel?: number | null; mark?: (stmt: number | undefined, i: number) => string; onKnob?: (id: number) => void; onLine?: (stmt: number) => void; onNo?: (stmt: number) => void; hintKnob?: number }) {
  // Working out what can be turned takes a moment, so it is only done when the program changes.
  const knobs = useMemo(() => {
    const set = new Set<number>();
    if (code && onKnob) for (const l of lines) for (const t of l.toks) if (t.id !== undefined && !set.has(t.id) && knob(code, t.id)) set.add(t.id);
    return set;
  }, [lines, code, onKnob]);
  let n = 0;
  return (
    <div className="code" role={onLine ? 'group' : undefined}>
      {lines.map((l, i) => {
        const cls = `ln ${mark?.(l.stmt, i) ?? ''}`;
        const words = (
          <span className="tx" style={hang(l.ind * 2)}>
            {'  '.repeat(l.ind)}
            {l.toks.map((t, k) =>
              t.id !== undefined && knobs.has(t.id) ? (
                <button key={k} className={`knob k-${t.c} ${sel === t.id ? 'sel' : ''} ${hintKnob === t.id ? 'hint' : ''}`} onClick={() => onKnob!(t.id!)}>
                  {t.s}
                </button>
              ) : (
                <span key={k} className={`k-${t.c}`}>
                  {t.s}
                </span>
              ),
            )}
            {!l.toks.length && ' '}
          </span>
        );
        const no = l.toks.length ? ++n : '';
        if (onLine && l.stmt !== undefined)
          return (
            <button key={i} className={cls} onClick={() => onLine(l.stmt!)}>
              <span className="no">{no}</span>
              {words}
            </button>
          );
        return (
          <div key={i} className={cls}>
            {onNo && l.stmt !== undefined ? (
              <button className="no" aria-label={`Line ${no}: move it`} onClick={() => onNo(l.stmt!)}>
                {no}
              </button>
            ) : (
              <span className="no">{no}</span>
            )}
            {words}
          </div>
        );
      })}
    </div>
  );
}
export const usePrinted = (b: Built, lang: LangId): Line[] => useMemo(() => print(b.prog, lang, b.info), [b, lang]);

/* ---------------------------------------------------- what is in memory */

export function shotText(v: Shot, heap: Step['heap']): string {
  if (v === null) return 'nil';
  if (typeof v === 'string') return `"${v}"`;
  if (typeof v !== 'object') return v === 1_000_000_000 ? 'INF' : String(v);
  if ('l' in v) return `[${v.l.map((x) => shotText(x, heap)).join(', ')}]`;
  if ('set' in v) return v.set.length ? `{${v.set.map((x) => shotText(x, heap)).join(', ')}}` : 'empty';
  if ('m' in v) return v.m.length ? `{${v.m.map(([a, b]) => `${shotText(a, heap)}: ${shotText(b, heap)}`).join(', ')}}` : 'empty';
  return `node ${heap[v.n]?.v ?? '?'}`;
}

/** Draws the lists, chains and trees of one moment, and the plain values below. */
export function Memory({ step, views = [], hide = [] }: { step: Step; views?: View[]; hide?: string[] }) {
  const get = (n: string) => step.vars.find(([x]) => x === n)?.[1];
  const drawn = new Set<string>();
  const lists = views.flatMap((v) => {
    const raw = get(v.list);
    if (raw === undefined || raw === null) return [];
    const items: Shot[] = typeof raw === 'string' ? [...raw] : typeof raw === 'object' && 'l' in raw ? raw.l : [];
    if (typeof raw !== 'string' && !(typeof raw === 'object' && 'l' in raw)) return [];
    drawn.add(v.list);
    const at = (v.at ?? []).flatMap((n) => {
      const x = get(n);
      return typeof x === 'number' ? [[n, x] as const] : [];
    });
    return [{ name: v.list, items, at }];
  });
  const heads = step.vars.filter(([, v]) => v !== null && typeof v === 'object' && 'n' in v) as [string, { n: number }][];
  const isTree = Object.values(step.heap).some((h) => 'l' in h);
  if (Object.keys(step.heap).length) heads.forEach(([n]) => drawn.add(n));
  const rest = step.vars.filter(([n]) => !drawn.has(n) && !hide.includes(n));
  return (
    <div className="stack">
      {lists.map((l) => (
        <div key={l.name}>
          <div className="small muted">{l.name}</div>
          <div className="cells tight">
            {l.items.length === 0 && <div className="cell t-dim">empty</div>}
            {l.items.map((x, i) => {
              const here = l.at.filter(([, p]) => p === i).map(([n]) => n);
              return (
                <div key={i} className={`cell ${here.length ? 't-gold' : ''}`}>
                  {typeof x === 'string' ? x : shotText(x, step.heap)}
                  <small>{here.join(' ') || i}</small>
                </div>
              );
            })}
          </div>
          {l.at.some(([, p]) => p < 0 || p >= l.items.length) && (
            <div className="small muted">
              {l.at
                .filter(([, p]) => p < 0 || p >= l.items.length)
                .map(([n, p]) => `${n} is ${p}, outside the list`)
                .join(', ')}
            </div>
          )}
        </div>
      ))}
      {Object.keys(step.heap).length > 0 && (isTree ? <TreePic heap={step.heap} heads={heads} /> : <ChainPic heap={step.heap} heads={heads} />)}
      {rest.length > 0 && (
        <div className="facts mono">
          {rest.map(([n, v]) => (
            <div key={n}>
              <span>{n}</span>
              <b>{shotText(v, step.heap)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function ChainPic({ heap, heads }: { heap: Step['heap']; heads: [string, { n: number }][] }) {
  const next = new Set(Object.values(heap).map((h) => h.next));
  const starts = Object.keys(heap).map(Number).filter((n) => !next.has(n));
  const seen = new Set<number>();
  const chains = (starts.length ? starts : [Number(Object.keys(heap)[0])]).map((s) => {
    const c: number[] = [];
    for (let n: number | null | undefined = s; n && !seen.has(n); n = heap[n]!.next) seen.add(n), c.push(n);
    return { c, joins: c.length ? heap[c.at(-1)!]!.next : null };
  });
  return (
    <div className="stack">
      {chains.map(({ c, joins }) => (
        <div key={c[0]} className="cells">
          {c.map((n, i) => {
            const names = heads.filter(([, v]) => v.n === n).map(([x]) => x);
            return (
              <div key={n} className="row" style={{ gap: 7 }}>
                <div className={`cell ${names.length ? 't-gold' : ''}`}>
                  {heap[n]!.v}
                  {names.length > 0 && <small>{names.join(' ')}</small>}
                </div>
                <span aria-hidden="true">{i < c.length - 1 ? '→' : joins ? `→ ${heap[joins]!.v}` : '→ nil'}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
function TreePic({ heap, heads }: { heap: Step['heap']; heads: [string, { n: number }][] }) {
  const kids = new Set(Object.values(heap).flatMap((h) => [h.l, h.r]));
  const roots = Object.keys(heap).map(Number).filter((n) => !kids.has(n));
  const pos: { n: number; x: number; y: number; up?: { x: number; y: number } }[] = [];
  let deep = 0;
  roots.forEach((root, k) => {
    const go = (n: number, x: number, y: number, w: number, up?: { x: number; y: number }) => {
      pos.push({ n, x, y, up });
      deep = Math.max(deep, y);
      const h = heap[n]!;
      if (h.l) go(h.l, x - w, y + 17, w / 2, { x, y });
      if (h.r) go(h.r, x + w, y + 17, w / 2, { x, y });
    };
    go(root, ((k + 0.5) / roots.length) * 100, 8, 24 / roots.length);
  });
  return (
    <svg className="graph" viewBox={`0 0 100 ${deep + 12}`}>
      {pos.map((p) => p.up && <line key={`e${p.n}`} className="edge" x1={p.up.x} y1={p.up.y} x2={p.x} y2={p.y} />)}
      {pos.map((p) => {
        const names = heads.filter(([, v]) => v.n === p.n).map(([x]) => x);
        return (
          <g key={p.n} className={names.length ? 'n-gold' : ''}>
            <circle className="shape" cx={p.x} cy={p.y} r={5.4} />
            <text x={p.x} y={p.y + 1.6} fontSize={4.4}>
              {heap[p.n]!.v}
            </text>
            {names.length > 0 && (
              <text x={p.x + 6.6} y={p.y - 3} fontSize={3.6} style={{ fill: 'var(--gold)', textAnchor: 'start' }}>
                {names.join(' ')}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
