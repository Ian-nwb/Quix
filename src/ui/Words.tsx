import { useState } from 'react';
import type { SqlLine } from '../engines/sql.ts';
import { Dial, hang } from './bits.tsx';

/** Text in which some words can be turned and some lines switched off. */
export function WordsView({ lines, off, onChange, canSwitch, mark }: { lines: SqlLine[]; off: string; onChange?: (l: SqlLine[]) => void; canSwitch?: boolean; mark?: (line: number) => string }) {
  const [sel, setSel] = useState<string | null>(null);
  const [a, b] = sel ? (sel.split('.').map(Number) as [number, number]) : [0, 0];
  const word = sel && onChange ? lines[a]?.words[b] : null;
  const show = (s: string) => (s === '' ? '(nothing)' : s);
  return (
    <>
      <div className="code">
        {lines.map((l, i) => (
          <div key={i} className={`ln ${mark?.(i) ?? ''}`} style={l.on ? undefined : { opacity: 0.55 }}>
            {onChange && canSwitch ? (
              <button className="no" aria-label={`Line ${i + 1}: ${l.on ? 'switch off' : 'switch on'}`} onClick={() => onChange(lines.map((x, k) => (k === i ? { ...x, on: !x.on } : x)))} data-line={i}>
                {i + 1}
              </button>
            ) : (
              <span className="no">{i + 1}</span>
            )}
            <span className="tx" style={hang(l.words.map((w) => w.s).join(''))}>
              {!l.on && <span className="k-com">{off} </span>}
              {l.words.map((w, k) =>
                w.options && onChange && l.on ? (
                  <button key={k} className={`knob k-${w.kind} ${sel === `${i}.${k}` ? 'sel' : ''}`} onClick={() => setSel(sel === `${i}.${k}` ? null : `${i}.${k}`)} data-word={`${i}.${k}`}>
                    {w.s === '' ? ' ⋯ ' : w.s}
                  </button>
                ) : (
                  <span key={k} className={`k-${w.kind}`}>
                    {w.s}
                  </span>
                ),
              )}
            </span>
          </div>
        ))}
      </div>
      {word?.options && (
        <Dial on={sel}>
          {word.options.map((o) => (
            <button key={o} className="opt" aria-pressed={o === word.s} onClick={() => onChange!(lines.map((l, i) => (i === a ? { ...l, words: l.words.map((w, k) => (k === b ? { ...w, s: o } : w)) } : l)))}>
              {show(o)}
            </button>
          ))}
        </Dial>
      )}
    </>
  );
}
