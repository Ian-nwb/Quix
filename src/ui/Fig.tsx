import { useEffect, useState } from 'react';
import { fun } from '../content/code/index.ts';
import { assemble, toCode, type Built } from '../lang/edit.ts';
import { print } from '../lang/print.ts';
import { useSave } from '../state/save.ts';
import { CodeView, LangPicker } from './Code.tsx';
import { Icon, Text, hang } from './bits.tsx';
import { Scene } from './Scene.tsx';
import { Paint } from './steps/PatchStep.tsx';
import type { Real } from '../content/tracks/index.ts';

/** A picture inside an explanation. Most of them react when you touch them. */
export type Fig =
  /** Things with arrows. Goes through the hops one by one. */
  | { f: 'flow'; h?: number; nodes: [id: string, text: string, x: number, y: number][]; hops: [from: string, to: string, say: string][] }
  /** Lines of a message or a file. Tap one to learn what it is for. */
  | { f: 'read'; lines: [text: string, say: string][]; lang?: Real | 'sh' }
  | { f: 'table'; cols: string[]; rows: string[][]; caption?: string }
  | { f: 'cells'; label?: string; items: string[]; subs?: string[]; on?: number[] }
  /** Bars, longest on top. "log" for things that differ by a factor of a million. */
  | { f: 'bars'; items: [name: string, value: number, shown: string][]; log?: boolean }
  | { f: 'curves' }
  | { f: 'code'; id: string }
  | { f: 'layers'; items: [name: string, say: string][] };

export function Figure({ fig }: { fig: Fig }) {
  switch (fig.f) {
    case 'flow':
      return <Flow fig={fig} />;
    case 'read':
      return <Read lines={fig.lines} mono lang={fig.lang} />;
    case 'layers':
      return <Read lines={fig.items} />;
    case 'table':
      return (
        <div className="pcb">
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  {fig.cols.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fig.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, k) => (
                      <td key={k} className={c === 'NULL' ? 'null' : ''} style={{ whiteSpace: c.length > 24 ? 'normal' : undefined }}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {fig.caption && <p className="small muted">{fig.caption}</p>}
        </div>
      );
    case 'cells':
      return (
        <div className="pcb">
          <Scene scene={{ rows: [{ label: fig.label, tight: true, cells: fig.items.map((t, i) => ({ text: t, sub: fig.subs?.[i], tone: fig.on?.includes(i) ? 'gold' : undefined })) }] }} />
        </div>
      );
    case 'bars': {
      const max = Math.max(...fig.items.map((x) => x[1]));
      const w = (v: number) => (fig.log ? (Math.log10(v) + 0.6) / (Math.log10(max) + 0.6) : v / max) * 100;
      return (
        <div className="pcb stack" style={{ gap: 9 }}>
          {fig.items.map(([n, v, s]) => (
            <div key={n}>
              <div className="row apart small">
                <span>{n}</span>
                <b className="mono">{s}</b>
              </div>
              <div className="bar" style={{ marginTop: 3 }}>
                <i style={{ width: `${Math.max(1.5, w(v))}%`, background: 'var(--gold)' }} />
              </div>
            </div>
          ))}
          {fig.log && <p className="small muted">Each step to the right is ten times as much.</p>}
        </div>
      );
    }
    case 'curves':
      return <Curves />;
    case 'code':
      return <Code id={fig.id} />;
  }
}
function Code({ id }: { id: string }) {
  const { lang } = useSave();
  const b = assemble(toCode(fun(id).src)) as Built;
  return (
    <div className="pcb">
      <LangPicker />
      <CodeView lines={print(b.prog, lang, b.info)} />
    </div>
  );
}
function Read({ lines, mono, lang }: { lines: [string, string][]; mono?: boolean; lang?: Real | 'sh' }) {
  const [at, setAt] = useState(0);
  return (
    <div className="pcb">
      <div className={mono ? 'code' : 'stack'} style={{ gap: 6 }}>
        {lines.map(([t], i) =>
          mono ? (
            <button key={i} className={`ln ${i === at ? 'at' : ''}`} onClick={() => setAt(i)}>
              <span className="no" />
              <span className="tx" style={hang(t)}>{lang ? <Paint text={t || ' '} lang={lang} /> : t || ' '}</span>
            </button>
          ) : (
            <button key={i} className={`cell ${i === at ? 't-gold' : ''}`} style={{ width: '100%', fontVariationSettings: 'inherit' }} onClick={() => setAt(i)}>
              {t}
            </button>
          ),
        )}
      </div>
      <p style={{ marginTop: 10, minHeight: 50 }} aria-live="polite">
        <Text>{lines[at]![1]}</Text>
      </p>
    </div>
  );
}
function Flow({ fig }: { fig: Extract<Fig, { f: 'flow' }> }) {
  const [i, setI] = useState(0);
  const hop = fig.hops[i]!;
  const at = (id: string) => fig.nodes.find((n) => n[0] === id)!;
  const [a, b] = [at(hop[0]), at(hop[1])];
  const [k, setK] = useState(0);
  useEffect(() => setK((x) => x + 1), [i]);
  return (
    <div className="pcb">
      <svg className="graph" viewBox={`-3 0 106 ${fig.h ?? 46}`} role="img" aria-label={hop[2]}>
        {[...new Set(fig.hops.map((h) => [h[0], h[1]].sort().join('|')))].map((e) => {
          const [p, q] = e.split('|').map((x) => at(x!)) as [typeof a, typeof a];
          return <line key={e} className="edge" x1={p[2]} y1={p[3]} x2={q[2]} y2={q[3]} />;
        })}
        {a !== b && (
          <circle key={k} r="2" fill="var(--gold)">
            <animate attributeName="cx" from={a[2]} to={b[2]} dur="0.7s" fill="freeze" />
            <animate attributeName="cy" from={a[3]} to={b[3]} dur="0.7s" fill="freeze" />
          </circle>
        )}
        {fig.nodes.map(([id, t, x, y]) => {
          const w = Math.max(14, t.length * 2.5 + 5);
          return (
            <g key={id} className={id === hop[1] ? 'n-gold' : id === hop[0] ? 'n-on' : ''}>
              <rect className="shape" x={x - w / 2} y={y - 4.8} width={w} height={9.6} rx={1.4} />
              <text x={x} y={y + 1.4} fontSize={4}>
                {t}
              </text>
            </g>
          );
        })}
      </svg>
      <p style={{ minHeight: 74 }} aria-live="polite">
        <span className="muted">{i + 1}. </span>
        <Text>{hop[2]}</Text>
      </p>
      <div className="row apart">
        <button className="opt" disabled={!i} onClick={() => setI(i - 1)} aria-label="Back" style={{ display: 'grid', placeItems: 'center', opacity: i ? 1 : 0.4 }}>
          <span style={{ color: 'var(--ink)' }}>
            <Icon name="back" />
          </span>
        </button>
        <span className="small muted">
          {i + 1} of {fig.hops.length}
        </span>
        <button className="opt" disabled={i === fig.hops.length - 1} onClick={() => setI(i + 1)} aria-label="Next" style={{ display: 'grid', placeItems: 'center', opacity: i < fig.hops.length - 1 ? 1 : 0.4 }}>
          <span style={{ color: 'var(--ink)' }}>
            <Icon name="next" />
          </span>
        </button>
      </div>
    </div>
  );
}
const CURVES: [string, (n: number) => number, string][] = [
  ['O(1)', () => 1, '#9fe8b9'],
  ['O(log n)', (n) => Math.log2(n + 1), '#a9ecec'],
  ['O(n)', (n) => n, '#ffd27a'],
  ['O(n log n)', (n) => n * Math.log2(n + 1), '#ffb38a'],
  ['O(n²)', (n) => n * n, '#ff8f98'],
];
function Curves() {
  const [n, setN] = useState(12);
  const top = 160;
  const show = (x: number) => (x >= 1000 ? Math.round(x).toLocaleString('en') : x < 10 && x % 1 ? x.toFixed(1) : String(Math.round(x)));
  return (
    <div className="pcb">
      <svg className="graph" viewBox="0 0 100 56" role="img" aria-label="How the work grows with the number of items">
        {CURVES.map(([o, f, c]) => (
          <path key={o} d={Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${(i / 60) * 100} ${54 - Math.min(1.05, f((i / 60) * 40) / top) * 52}`).join('')} fill="none" stroke={c} strokeWidth="1.3" />
        ))}
        <line x1={(n / 40) * 100} x2={(n / 40) * 100} y1="0" y2="54" stroke="#ffffff80" strokeWidth=".4" />
      </svg>
      <label>
        <span className="row apart">
          <span>Items</span>
          <b className="mono">{n}</b>
        </span>
        <input type="range" min={1} max={40} value={n} onChange={(e) => setN(Number(e.target.value))} />
      </label>
      <div className="facts mono">
        {CURVES.map(([o, f, c]) => (
          <div key={o}>
            <span style={{ color: c }}>{o}</span>
            <b>{show(f(n))}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
