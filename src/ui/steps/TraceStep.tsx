import { useMemo, useState } from 'react';
import { fun } from '../../content/code/index.ts';
import { assemble, toCode, type Built } from '../../lang/edit.ts';
import { run, show, type Shot } from '../../lang/run.ts';
import { print } from '../../lang/print.ts';
import { useSave } from '../../state/save.ts';
import { Arrive, Help, Task, type PlayProps } from '../bits.tsx';
import { CodeView, LangPicker, Memory, shotText } from '../Code.tsx';
import { play } from '../sound.ts';

interface Ask {
  /** Before this step the person decides. */
  at: number;
  kind: 'line' | 'value' | 'result';
  name?: string;
  want?: Shot;
}
/** Picks the moments that are worth a question: every fork, and every value that matters. */
export function questions(id: string, args: unknown[]): { asks: Ask[]; built: Built; steps: ReturnType<typeof run>['steps']; shown: string } {
  const f = fun(id);
  const built = assemble(toCode(f.src)) as Built;
  const r = run(built.prog, built.prog.fns.at(-1)!.name, args, { record: true });
  const asks: Ask[] = [];
  const get = (i: number, n: string) => r.steps[i]?.vars.find(([x]) => x === n)?.[1];
  for (let i = 0; i < r.steps.length - 1; i++) {
    const s = r.steps[i]!;
    const n = r.steps[i + 1]!;
    if (s.cond !== undefined && n.fn === s.fn && n.depth === s.depth) asks.push({ at: i, kind: 'line' });
    else if (n.depth === s.depth)
      for (const w of f.watch ?? []) {
        const [a, b] = [get(i, w), get(i + 1, w)];
        const assigns = built.prog.fns.some((g) => JSON.stringify(g.body).includes(`"id":${s.id},"s":"assign"`));
        if (assigns && b !== undefined && b !== a && typeof b === 'number') asks.push({ at: i, kind: 'value', name: w, want: b });
      }
  }
  // After a while the rest runs by itself. The very last question is about what comes out.
  const some = asks.slice(0, 14);
  if (some.length < 14 && typeof r.value === 'number') some.push({ at: r.steps.length - 1, kind: 'result', want: r.value });
  return { asks: some, built, steps: r.steps, shown: r.shown };
}

export function TraceStep({ id, onDone }: PlayProps & { id: string }) {
  const f = fun(id);
  const { lang } = useSave();
  const args = useMemo(() => f.hand ?? f.tests[0]!, [f]);
  const q = useMemo(() => questions(id, args), [id, args]);
  const lines = useMemo(() => print(q.built.prog, lang, q.built.info), [q, lang]);
  const [n, setN] = useState(0);
  const [slips, setSlips] = useState(0);
  const [here, setHere] = useState(0);
  const [wrong, setWrong] = useState('');
  const [typed, setTyped] = useState('');
  const done = n >= q.asks.length;
  const ask = q.asks[n];
  const at = done ? q.steps.length - 1 : ask!.at;
  const s = q.steps[at]!;
  const right = (help = 0) => {
    play(n + 1 >= q.asks.length ? 'done' : 'good');
    setHere(0);
    setSlips(slips + help);
    setWrong(help && ask!.kind !== 'line' ? `It was ${shotText(ask!.want ?? null, s.heap)}.` : '');
    setTyped('');
    setN(n + 1);
    if (n + 1 >= q.asks.length) onDone(slips + help < 4);
  };
  const miss = (why: string) => (play('bad'), setSlips(slips + 1), setHere(here + 1), setWrong(why));
  const line = (stmt: number) => {
    const want = q.steps[at + 1]!.id;
    if (stmt === want) return right();
    miss(`The condition is ${s.cond ? 'true' : 'false'} with these values. ${s.cond ? 'So it goes on inside the block.' : 'So the block is skipped.'} After a loop has run its body, it comes back to its first line.`);
  };
  const value = () => (Number(typed) === ask!.want ? right() : miss(`Not ${typed}. Work it out with the values that you see right now.`));
  const key = (c: string) => setTyped(c === '⌫' ? typed.slice(0, -1) : c === '−' ? (typed.startsWith('-') ? typed.slice(1) : `-${typed}`) : `${typed}${c}`.slice(0, 7));
  const top = q.built.prog.fns.at(-1)!;
  return (
    <div className="stack">
      <Task title="Play the processor">{`${f.job} It is called with ${top.params.map((p, i) => `${p.n} = ${show(args[i] as never)}`).join(', ')}.`}</Task>
      <div className="pcb stack">
        <LangPicker />
        <CodeView lines={lines} mark={(x) => (x === s.id && !done ? 'at' : '')} onLine={!done && ask!.kind === 'line' ? line : undefined} />
        <Memory step={s} views={f.view} />
      </div>
      {!done ? (
        <div className="paper stack">
          <div className="row apart">
            <div className="ask">{ask!.kind === 'line' ? 'The marked line runs. Tap the line that comes next.' : ask!.kind === 'result' ? 'What does the function give back in the end?' : `The marked line runs. What is ${ask!.name} afterwards?`}</div>
            <span className="small muted">
              {n + 1}/{q.asks.length}
            </span>
          </div>
          {ask!.kind !== 'line' && (
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <div className="cell mono" style={{ minWidth: 78, color: 'var(--ink)', borderColor: 'var(--ink-2)', background: 'var(--paper-2)' }} aria-live="polite">
                {typed || '?'}
              </div>
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '−', '⌫'].map((c) => (
                <button key={c} className="opt mono" onClick={() => key(c)} aria-label={c === '⌫' ? 'delete' : c === '−' ? 'minus' : c}>
                  {c}
                </button>
              ))}
              <button className="btn small" disabled={!/\d/.test(typed)} onClick={value} data-ok>
                That is it
              </button>
            </div>
          )}
          {wrong && (
            <Arrive on={slips}>
              <div className={`note ${here ? 'bad' : ''}`}>{wrong}</div>
            </Arrive>
          )}
          {here > 1 && <Help hinted onShow={() => right(2)} />}
        </div>
      ) : (
        <Arrive>
          <div className="paper">
            <div className="note ok">
              The result is <code>{q.shown}</code>. {slips === 0 ? 'Not one slip.' : `${slips} ${slips === 1 ? 'slip' : 'slips'} on the way.`} Whoever can run code in their head finds bugs without a debugger.
            </div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
export { shotText };
