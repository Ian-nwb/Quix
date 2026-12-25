import { useMemo, useRef, useState } from 'react';
import { headOf, indexOf, slotsOf } from '../../content/tracks/patch.ts';
import { patchById, type Real } from '../../content/tracks/index.ts';
import { Arrive, Dial, hang, Icon, Led, Task, type PlayProps } from '../bits.tsx';
import { tokens } from '../paintcode.ts';
import { play } from '../sound.ts';

export const Paint = ({ text, lang }: { text: string; lang: Real | 'sh' }) => (
  <>
    {tokens(text, lang).map((t, i) => (
      <span key={i} className={`k-${t.c}`}>
        {t.s}
      </span>
    ))}
  </>
);
/** What a web framework answered, request by request. */
function Answers({ text, want }: { text: string; want?: string }) {
  const blocks = text.split(/\n(?=> |log: )/);
  const right = want?.split(/\n(?=> |log: )/);
  return (
    <div className="stack" style={{ gap: 9 }}>
      {blocks.map((b, i) => {
        const [head, ...rest] = b.split('\n');
        if (!head!.startsWith('> '))
          return (
            <div key={i} className="mono small" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
              {b}
            </div>
          );
        const answer = rest.join('\n');
        const code = /^\d{3}/.exec(answer)?.[0];
        return (
          <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 6 }}>
            {right && <Led on={right[i] === b ? 'ok' : 'bad'} />}
            <div className="mono small grow" style={{ overflowWrap: 'anywhere' }}>
              <div className="muted">{head!.slice(2)}</div>
              <div>
                {code && <b>{code}</b>}
                {code ? answer.slice(3) : answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
const Out = ({ text, web, want }: { text: string; web: boolean; want?: string }) =>
  web && text.startsWith('> ') ? (
    <Answers text={text} want={want} />
  ) : (
    <div className="mono small" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
      {text}
    </div>
  );

/** Real code with real answers: every version was run beforehand, on the real compiler or server. */
export function PatchStep({ id, onDone }: PlayProps & { id: string }) {
  const { patch: p, lang, rec } = useMemo(() => patchById(id), [id]);
  const slots = useMemo(() => slotsOf(p.src), [p]);
  const [pick, setPick] = useState(() => slots.map(() => 0));
  const [sel, setSel] = useState<number | null>(null);
  const [ran, setRan] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState(0);
  const [hint, setHint] = useState(-1);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  const head = useMemo(() => headOf(p.src), [p]);
  const want = rec.map[indexOf(slots, slots.map((s) => s.right))]!;
  const web = !!p.calls;

  const turn = (o: number) => {
    setPick(pick.map((x, i) => (i === sel ? o : x)));
    setRan(null);
    setHint(-1);
    play('tap');
  };
  const run = () => {
    setSel(null);
    setBusy(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const out = rec.map[indexOf(slots, pick)]!;
      setBusy(false);
      setRan(out);
      setRuns((r) => r + 1);
      if (out === want) (setDone(true), play('done'), onDone(!shown && runs < 6));
      else play('bad');
    }, 420);
  };
  const help = () => {
    const wrong = slots.findIndex((s, i) => pick[i] !== s.right);
    if (hint >= 0) {
      setPick(slots.map((s) => s.right));
      setShown(true);
      setHint(-1);
      setRan(null);
    } else setHint(wrong);
  };
  // Lines are counted the way the compiler sees them. A line with nothing in it is not there.
  let k = 0;
  let no = 0;
  const lines = p.src.split('\n').map((raw) => {
    const parts = raw.split(/(«[^»]*»)/).map((s) => (s.startsWith('«') ? { slot: k++ } : { text: s }));
    const text = parts.map((x) => ('slot' in x ? slots[x.slot!]!.options[pick[x.slot!]!]! : x.text)).join('');
    const gone = raw.includes('«') && !text.trim();
    return { parts, no: gone ? '' : ++no, gone };
  });
  return (
    <div className="stack">
      <Task title={p.title}>{p.ask}</Task>
      <div className="pcb">
        <div className="code">
          {head > 0 && !open && (
            <button className="ln" onClick={() => setOpen(true)} data-open>
              <span className="no">1</span>
              <span className="tx muted">{head} lines of imports</span>
            </button>
          )}
          {lines.map((l, i) => i < head && !open ? null : (
            <div key={i} className="ln">
              <span className="no">{l.no}</span>
              <span className="tx" style={hang(l.parts[0]!.text ?? '')}>
                {l.parts.map((x, j) =>
                  'slot' in x ? (
                    done ? (
                      <Paint key={j} text={slots[x.slot!]!.options[pick[x.slot!]!]!} lang={lang} />
                    ) : (
                      <button key={j} className={`knob ${sel === x.slot ? 'sel' : ''} ${hint === x.slot ? 'hint' : ''}`} onClick={() => (setSel(sel === x.slot ? null : x.slot!), play('tap'))} data-slot={x.slot}>
                        {slots[x.slot!]!.options[pick[x.slot!]!]! ? sel === x.slot ? slots[x.slot!]!.options[pick[x.slot!]!] : <Paint text={slots[x.slot!]!.options[pick[x.slot!]!]!} lang={lang} /> : ' ⋯ '}
                      </button>
                    )
                  ) : (
                    <Paint key={j} text={x.text!.replaceAll('\t', '    ')} lang={lang} />
                  ),
                )}
                {!l.parts.some((x) => 'slot' in x || x.text) && ' '}
              </span>
            </div>
          ))}
        </div>
        {sel !== null && (
          <Dial on={sel}>
            {slots[sel]!.options.map((o, i) => (
              <button key={i} className="opt long" aria-pressed={pick[sel] === i} onClick={() => turn(i)} data-option={i}>
                {o || '(nothing)'}
              </button>
            ))}
          </Dial>
        )}
        <div className="fingers" />
      </div>
      {!done && (
        <div className="row">
          <button className="btn grow" onClick={run} disabled={busy} data-run>
            <Icon name="play" size={20} /> {busy ? 'Running …' : 'Run it'}
          </button>
          <button className="btn plain" onClick={help}>
            <Icon name="hint" size={20} /> {hint >= 0 ? 'Show me' : 'Hint'}
          </button>
        </div>
      )}
      {ran !== null && (
        <Arrive on={runs}>
          <div className="paper">
            <div className="row" style={{ marginBottom: 6 }}>
              <Led on={done ? 'ok' : 'bad'} />
              <b>What really comes out</b>
            </div>
            <Out text={rec.out[ran]!} web={web} want={rec.out[want]} />
          </div>
        </Arrive>
      )}
      {!done && (
        <div className="paper">
          <b>What should come out</b>
          <div style={{ marginTop: 6 }}>
            <Out text={rec.out[want]!} web={web} />
          </div>
        </div>
      )}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{p.why}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
