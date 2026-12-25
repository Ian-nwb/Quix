import { useMemo, useState } from 'react';
import { fun } from '../../content/code/index.ts';
import { answers, assemble, breakIt, isBuilt, knob, moveLine, plain, plantBug, putIn, scatter, shiftLine, takeOff, toCode, tryOut, turn, type Bugged, type Code, type TestResult } from '../../lang/edit.ts';
import type { Flat } from '../../lang/parse.ts';
import { print, type Line } from '../../lang/print.ts';
import { run, show } from '../../lang/run.ts';
import { useSave } from '../../state/save.ts';
import { Arrive, Icon, Led, Task, type PlayProps } from '../bits.tsx';
import { CodeView, LangPicker, Memory } from '../Code.tsx';
import { play } from '../sound.ts';

const input = (f: string, args: unknown[], src: string): string => {
  const top = toCode(src).fns.at(-1)!;
  return `${top.name}(${args.map((a) => show(a as never).replaceAll('nil', '-')).join(', ')})`;
};
/** Prints as much as possible of a program that is not finished. */
function printable(code: Code, lang: Parameters<typeof print>[1]): { lines: Line[]; bad: { stmt: number; message: string } | null } {
  const b = assemble(code);
  if (isBuilt(b)) return { lines: print(b.prog, lang, b.info), bad: null };
  // It does not hold together yet, so it is shown the plain way, line by line.
  const lines: Line[] = [];
  code.fns.forEach((f) => {
    lines.push({ ind: 0, toks: [{ s: 'function ', c: 'kw' }, { s: `${f.name}(${f.params.map((p) => p.n).join(', ')})`, c: 'fn' }] });
    f.lines.forEach((l) => lines.push({ ind: l.ind + 1, toks: [{ s: plain(l), c: 'var' }], stmt: l.s.id }));
  });
  const f = code.fns[b.fn]!;
  return { lines, bad: { stmt: f.lines[Math.min(b.line, f.lines.length - 1)]?.s.id ?? -1, message: f.lines.length ? b.message : 'Nothing is on the board yet.' } };
}

export function FixStep({ id, bug, build, seed, onDone }: PlayProps & { id: string; bug?: number; build?: boolean }) {
  const f = fun(id);
  const { lang } = useSave();
  const tests = useMemo(() => answers(f.src, f.tests), [f]);
  const planted: Bugged | null = useMemo(() => {
    if (build) return null;
    const b = bug === undefined ? null : f.bugs[bug]!;
    return b ? plantBug(f.src, b.from, b.to) : (breakIt(f.src, f.tests, seed) ?? plantBug(f.src, f.bugs[0]!.from, f.bugs[0]!.to));
  }, [f, bug, build, seed]);
  const start = useMemo(() => planted?.code ?? scatter(f.src, seed), [planted, f, seed]);
  const [code, setCode] = useState<Code>(start);
  const [sel, setSel] = useState<number | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [res, setRes] = useState<TestResult[] | null>(null);
  const [note, setNote] = useState('');
  const [runs, setRuns] = useState(0);
  const [hint, setHint] = useState(0);
  const [look, setLook] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const { lines, bad } = useMemo(() => printable(code, lang), [code, lang]);
  const k = sel === null ? null : knob(code, sel);
  const where = (stmt: number) => {
    for (let fn = 0; fn < code.fns.length; fn++) {
      const at = code.fns[fn]!.lines.findIndex((l) => l.s.id === stmt);
      if (at >= 0) return { fn, at };
    }
    return null;
  };
  const edit = (c: Code) => {
    setCode(c);
    setRes(null);
    setNote('');
    setLook(null);
    play('tap');
  };
  const go = () => {
    setSel(null);
    setLine(null);
    if (code.loose.length && build) return setNote(`${code.loose.length} ${code.loose.length === 1 ? 'line is' : 'lines are'} still lying next to the board.`), play('bad');
    const r = tryOut(code, tests);
    setRuns(runs + 1);
    if (!Array.isArray(r)) return setNote(r.message), play('bad');
    setRes(r);
    if (r.every((x) => x.ok)) {
      setDone(true);
      play('done');
      onDone(hint < (build ? 1 : 3));
    } else {
      play('bad');
      setLook(r.findIndex((x) => !x.ok));
    }
  };
  const place = (stmt: number | null) => {
    if (held === null) return;
    const fn = code.fns.length - 1;
    const p = stmt === null ? { fn: planted ? planted.fn : fn, at: 0 } : where(stmt)!;
    const before = code.fns[p.fn]!.lines[p.at];
    const opens = before && ['if', 'elif', 'else', 'while', 'range', 'each'].includes(before.s.s);
    const at = stmt === null ? 0 : p.at + 1;
    const l = code.loose[held]!;
    const back = l.s.s === 'else' || l.s.s === 'elif';
    const ind = stmt === null ? 0 : Math.max(0, before!.ind + (opens ? 1 : 0) - (back && !opens ? 1 : 0));
    const next = putIn(code, held, p.fn, at, ind);
    edit(next);
    setHeld(null);
    setLine(l.s.id);
  };

  const sick = planted && planted.line >= 0 ? code.fns[planted.fn]?.lines[planted.line]?.s.id : undefined;
  const gap = planted && planted.line < 0 ? -planted.line - 1 : null;
  const say = build
    ? 'Start with the lines that make something new. Then look for the loop, and ask what has to happen in every round.'
    : gap !== null
      ? `One line fell off. It belongs ${gap === 0 ? 'to the very beginning' : `right after line ${gap + 1} of the function`}.`
      : hint === 1
        ? 'Look at the marked line. Read it aloud and compare it with what the function should do.'
        : planted?.knob
          ? `The marked word used to be "${planted.knob.was}".`
          : 'Compare the marked line with the job, word by word.';
  const solve = () => {
    const good = toCode(f.src);
    edit(good);
    setHint(9);
  };
  const p = line === null ? null : where(line);
  const why = bug === undefined ? null : f.bugs[bug]!.why;

  return (
    <div className="stack">
      <Task title={f.title}>{f.job}</Task>
      <div className="pcb">
        <LangPicker />
        <CodeView
          lines={lines}
          code={code}
          sel={sel}
          hintKnob={hint >= 2 && planted?.knob ? planted.knob.id : undefined}
          onKnob={done || held !== null || bad ? undefined : (x) => (setSel(sel === x ? null : x), setLine(null), play('tap'))}
          onLine={held !== null ? place : undefined}
          onNo={done || held !== null ? undefined : (x) => (setLine(line === x ? null : x), setSel(null))}
          mark={(s) => (s === undefined ? '' : s === line ? 'at' : note && bad?.stmt === s ? 'bad' : hint > 0 && s === sick ? 'hint' : done ? '' : '')}
        />
        {k && (
          <div className="dialbox mono">
            {k.kind === 'number' ? (
              <>
                <button className="opt" aria-label="one less" onClick={() => edit(turn(code, sel!, String(Number(k.value) - 1)))}>
                  −
                </button>
                <b style={{ minWidth: 40, textAlign: 'center' }}>{k.value}</b>
                <button className="opt" aria-label="one more" onClick={() => edit(turn(code, sel!, String(Number(k.value) + 1)))}>
                  +
                </button>
              </>
            ) : (
              k.options.map((o) => (
                <button key={o} className="opt" aria-pressed={o === k.value} onClick={() => edit(turn(code, sel!, o))}>
                  {o}
                </button>
              ))
            )}
          </div>
        )}
        {p && !done && (
          <div className="dialbox">
            <span className="small grow">Move this line</span>
            <div className="arrows">
              <button aria-label="up" onClick={() => edit(moveLine(code, p.fn, p.at, -1))}><Icon name="up" /></button>
              <button aria-label="down" onClick={() => edit(moveLine(code, p.fn, p.at, 1))}><Icon name="down" /></button>
              <button aria-label="out of the block" onClick={() => edit(shiftLine(code, p.fn, p.at, -1))}><Icon name="left" /></button>
              <button aria-label="into the block" onClick={() => edit(shiftLine(code, p.fn, p.at, 1))}><Icon name="right" /></button>
              <button aria-label="take it off" onClick={() => (edit(takeOff(code, p.fn, p.at)), setLine(null))}><Icon name="take" /></button>
            </div>
          </div>
        )}
        <div className="fingers" />
      </div>

      {code.loose.length > 0 && !done && (
        <div className="paper stack">
          <div className="row apart">
            <b>{build ? 'Loose lines' : 'This fell off the board'}</b>
            {held !== null && (
              <button className="link small" onClick={() => place(null)}>
                Put it at the top
              </button>
            )}
          </div>
          <p className="small muted">{held === null ? 'Tap a line to pick it up.' : 'Now tap the line on the board that should stand right above it.'}</p>
          <div className="choices">
            {code.loose.map((l: Flat, i) => (
              <button key={l.s.id} className="choice mono" aria-pressed={held === i} style={held === i ? { boxShadow: '0 0 0 3px var(--gold)' } : undefined} onClick={() => (setHeld(held === i ? null : i), setSel(null), setLine(null), play('tap'))} data-loose={i}>
                {plain(l)}
              </button>
            ))}
          </div>
        </div>
      )}

      {!done && (
        <div className="row">
          <button className="btn grow" onClick={go} data-run>
            <Icon name="play" size={20} /> Run it
          </button>
          <button className="btn plain" onClick={() => (hint >= (build ? 1 : 2) ? solve() : setHint(hint + 1))}>
            <Icon name="hint" size={20} /> {hint >= (build ? 1 : 2) ? 'Show me' : 'Hint'}
          </button>
        </div>
      )}
      {note && (
        <Arrive on={runs}>
          <div className="note bad">{note}</div>
        </Arrive>
      )}
      {hint > 0 && hint < 9 && !done && <div className="note">{say}</div>}
      {res && (
        <Arrive on={runs}>
          <div className="paper stack">
            <b>{done ? 'All tests pass.' : `${res.filter((r) => r.ok).length} of ${res.length} tests pass. Tap one to watch it step by step.`}</b>
            <div className="tests">
              {res.map((r, i) => (
                <button key={i} className="test" onClick={() => setLook(look === i ? null : i)} aria-expanded={look === i}>
                  <Led on={r.ok ? 'ok' : 'bad'} />
                  <span>
                    <code>{input(id, r.input, f.src)}</code>
                    <br />
                    {r.ok ? (
                      <code>{r.got}</code>
                    ) : (
                      <>
                        should be <code>{r.want}</code>, {r.error ? 'but' : 'got'} <code>{r.got}</code>
                      </>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </Arrive>
      )}
      {look !== null && res && <Replay code={code} args={res[look]!.input} id={id} key={`${look} ${runs}`} />}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{why ?? (build ? 'It holds together, and every test passes.' : `Repaired in ${runs} ${runs === 1 ? 'run' : 'runs'}. ${runs === 1 ? 'You read it before you tried it. That is how the good ones do it.' : 'Next time, watch a failing test step by step before you change anything.'}`)}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}

/** One run, step by step, with everything that is in memory. */
export function Replay({ code, args, id }: { code: Code; args: unknown[]; id: string }) {
  const { lang } = useSave();
  const f = fun(id);
  const built = useMemo(() => assemble(code), [code]);
  const steps = useMemo(() => (isBuilt(built) ? run(built.prog, built.prog.fns.at(-1)!.name, args, { record: true }).steps : []), [built, args]);
  const [i, setI] = useState(0);
  if (!isBuilt(built) || !steps.length) return null;
  const s = steps[Math.min(i, steps.length - 1)]!;
  const lines = print(built.prog, lang, built.info);
  return (
    <div className="pcb stack">
      <div className="row apart">
        <b>Step by step</b>
        <span className="small muted">
          {i + 1} of {steps.length}
        </span>
      </div>
      <CodeView lines={lines} mark={(x) => (x === s.id ? 'at' : '')} />
      {s.cond !== undefined && <div className="small">This condition is {s.cond ? 'true' : 'false'}.</div>}
      {s.depth > 1 && <div className="small muted">Inside {s.depth} calls</div>}
      <Memory step={s} views={f.view} />
      <input type="range" min={0} max={steps.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Step" />
      <div className="row">
        <button className="btn plain small grow" disabled={i === 0} onClick={() => setI(i - 1)}>
          Back
        </button>
        <button className="btn plain small grow" disabled={i >= steps.length - 1} onClick={() => setI(i + 1)}>
          Forward
        </button>
      </div>
    </div>
  );
}
