import type { Database } from 'sql.js';
import { useEffect, useMemo, useState } from 'react';
import { guardTask, indexTask, sqlTask } from '../../content/sql.ts';
import SOLUTIONS from '../../content/solutions.json';
import { apply, firstWrong, type Turn } from '../../engines/help.ts';
import { explain, judge, openShop, planWords, runGuards, runTask, toLines, toSql, type Out, type Plan, type SqlLine } from '../../engines/sql.ts';
import { Arrive, Icon, Led, Task, type PlayProps, Dial, hang, Help, LUCK } from '../bits.tsx';
import { play } from '../sound.ts';

function Table({ out, max = 8 }: { out: Out; max?: number }) {
  if (out.error) return <div className="note bad small mono">{out.error}</div>;
  if (!out.rows.length) return <div className="small muted">No rows.</div>;
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {out.cols.map((c, i) => (
              <th key={i}>{c.length > 16 ? `${c.slice(0, 15)}…` : c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {out.rows.slice(0, max).map((r, i) => (
            <tr key={i}>
              {r.map((v, k) => (
                <td key={k} className={v === null ? 'null' : ''}>
                  {v === null ? 'NULL' : typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {out.rows.length > max && <div className="small muted">and {out.rows.length - max} more</div>}
    </div>
  );
}
function SqlView({ lines, sel, mark, onWord, onLine }: { lines: SqlLine[]; sel?: string | null; mark?: number | null; onWord?: (l: number, w: number) => void; onLine?: (l: number) => void }) {
  return (
    <div className="code">
      {lines.map((l, i) => (
        <div key={i} className={`ln ${mark === i ? 'hint' : ''}`} style={l.on ? undefined : { opacity: 0.55 }}>
          {onLine ? (
            <button className="no" aria-label={`Line ${i + 1}: ${l.on ? 'switch off' : 'switch on'}`} onClick={() => onLine(i)}>
              {i + 1}
            </button>
          ) : (
            <span className="no">{i + 1}</span>
          )}
          <span className="tx" style={hang(l.words.map((w) => w.s).join(''))}>
            {!l.on && <span className="k-com">-- </span>}
            {l.words.map((w, k) =>
              w.options && onWord && l.on ? (
                <button key={k} className={`knob k-${w.kind} ${sel === `${i}.${k}` ? 'sel' : ''}`} onClick={() => onWord(i, k)} data-word={`${i}.${k}`}>
                  {w.s}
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
  );
}

export function SqlStep({ id, onDone }: PlayProps & { id: string }) {
  const t = sqlTask(id);
  const [db, setDb] = useState<Database | null>(null);
  const [other, setOther] = useState<Database | null>(null);
  const [lines, setLines] = useState(() => toLines(t.sql));
  const good = useMemo(() => apply(toLines(t.sql), (SOLUTIONS.sql as unknown as Record<string, Turn[]>)[id]!), [t, id]);
  const [hint, setHint] = useState<number | null>(null);
  const [luck, setLuck] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [turns, setTurns] = useState(0);
  const [peek, setPeek] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const live: Database[] = [];
    let gone = false;
    for (const [far, set] of [[false, setDb], [true, setOther]] as const) void openShop(far).then((d) => (gone ? d.close() : (live.push(d), set(d))));
    return () => ((gone = true), live.forEach((d) => d.close()));
  }, []);
  const want = useMemo(() => db && runTask(db, t, t.want), [db, t]);
  const got = useMemo(() => db && runTask(db, t, toSql(lines)), [db, t, lines]);
  const change = (next: SqlLine[], shown = false) => {
    if (done || !db || !other) return;
    setLines(next);
    setTurns(turns + 1);
    setHint(null);
    const r = judge(t, toSql(next), db, other);
    setLuck(r === 'luck');
    if (r === 'yes') (setDone(true), setSel(null), play('done'), onDone(!shown && turns < 9));
    else play('tap');
  };
  const [a, b] = sel ? (sel.split('.').map(Number) as [number, number]) : [0, 0];
  const word = sel ? lines[a]!.words[b] : null;
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="pcb">
        <SqlView lines={lines} sel={sel} mark={hint} onWord={done ? undefined : (l, w) => setSel(sel === `${l}.${w}` ? null : `${l}.${w}`)} onLine={done ? undefined : (l) => change(lines.map((x, i) => (i === l ? { ...x, on: !x.on } : x)))} />
        {word?.options && (
          <Dial on={sel}>
            {word.options.map((o) => (
              <button key={o} className="opt" aria-pressed={o === word.s} onClick={() => change(lines.map((l, i) => (i === a ? { ...l, words: l.words.map((w, k) => (k === b ? { ...w, s: o } : w)) } : l)))}>
                {o}
              </button>
            ))}
          </Dial>
        )}
        <div className="fingers" />
      </div>
      {!done && <p className="small muted">Tap an underlined word to change it. Tap a line number to switch that line off or on. The result follows at once.</p>}
      {luck && <div className="note bad">{LUCK}</div>}
      <div className="paper stack">
        <div>
          <div className="row">
            <Led on={done ? 'ok' : 'bad'} />
            <b>What you get</b>
          </div>
          {got ? <Table out={got} /> : <p className="muted">Starting the database …</p>}
        </div>
        {!done && want && (
          <div>
            <button className="link small" onClick={() => setPeek(!peek)} aria-expanded={peek}>
              {peek ? 'Hide' : 'Compare with'} what it should be
            </button>
            {peek && <Table out={want} />}
          </div>
        )}
      </div>
      {!done && other && <Help hinted={hint !== null} onHint={() => (setHint(firstWrong(lines, good)), play('tap'))} onShow={() => change(good, true)} />}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{t.why}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}

export function IndexStep({ id, onDone }: PlayProps & { id: string }) {
  const t = indexTask(id);
  const [cols, setCols] = useState<string[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [bare, setBare] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(true);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    let gone = false;
    void explain(t.sql, t.table, []).then((p) => !gone && (setBare(p), setPlan(p), setBusy(false)));
    return () => void (gone = true);
  }, [t]);
  const build = async (mine = cols, shown = false) => {
    setBusy(true);
    setCols(mine);
    const p = await explain(t.sql, t.table, mine);
    setBusy(false);
    setPlan(p);
    setTries(tries + 1);
    if (t.goal(p.steps)) (setDone(true), play('done'), onDone(!shown && tries < 4));
    else play('bad');
  };
  const ms = (x: number) => (x < 0.1 ? `${(x * 1000).toFixed(0)} µs` : `${x.toFixed(2)} ms`);
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="pcb stack">
        <SqlView lines={toLines(t.sql)} />
        <div>
          <div className="small muted">CREATE INDEX ON {t.table}</div>
          <div className="cells tight">
            {Array.from({ length: t.max }, (_, i) => (
              <div key={i} className={`cell ${cols[i] ? 't-gold' : 't-dim'}`}>
                {cols[i] ?? `column ${i + 1}`}
              </div>
            ))}
          </div>
        </div>
      </div>
      {!done && (
        <div className="paper stack">
          <b>Choose the columns, in order</b>
          <div className="cells">
            {t.cols.map((c) => (
              <button key={c} className="opt mono" aria-pressed={cols.includes(c)} onClick={() => (play('tap'), setCols(cols.includes(c) ? cols.filter((x) => x !== c) : cols.length < t.max ? [...cols, c] : [...cols.slice(0, -1), c]))} data-id={c}>
                {c}
              </button>
            ))}
          </div>
          <button className="btn" disabled={busy || !cols.length} onClick={() => void build()} data-run>
            <Icon name="play" size={20} /> Build it and ask for the plan
          </button>
          {tries > 1 && !busy && <Help hinted onShow={() => void build((SOLUTIONS.index as Record<string, string[]>)[id]!, true)} />}
        </div>
      )}
      {plan && (
        <div className="paper stack">
          <b>{tries ? 'The plan of the database' : 'The plan without your index'}</b>
          {plan.steps.map((s, i) => (
            <div key={i} className="row small" style={{ alignItems: 'start' }}>
              <Led on={/^SCAN|TEMP/.test(s) ? 'bad' : 'ok'} />
              <span className="grow">
                {planWords(s)}
                <br />
                <code className="muted">{s}</code>
              </span>
            </div>
          ))}
          <div className="row small" style={{ flexWrap: 'wrap' }}>
            <span>
              Measured on this phone: <b>{ms(plan.ms)}</b>
            </span>
            {tries > 0 && bare && <span className="muted">without index {ms(bare.ms)}</span>}
          </div>
          {tries > 0 && !done && <div className="note">{t.tip}</div>}
        </div>
      )}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{t.why}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}

export function GuardStep({ id, onDone }: PlayProps & { id: string }) {
  const t = guardTask(id);
  const [on, setOn] = useState<number[]>([]);
  const [res, setRes] = useState<{ ok: boolean; message: string }[] | null>(null);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  let n = -1;
  const go = async (mine = on, shown = false) => {
    let i = 0;
    setOn(mine);
    const r = await runGuards(t, t.table.replace(/\{\{(.+?)\}\}/g, (_, x: string) => (mine.includes(i++) ? x : '')));
    setRes(r);
    setTries(tries + 1);
    if (r.every((x, i) => x.ok === t.tries[i]!.ok)) (setDone(true), play('done'), onDone(!shown && tries < 4));
    else play('bad');
  };
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="pcb">
        <div className="code">
          {t.table.split('\n').map((l, i) => (
            <div className="ln" key={i}>
              <span className="no">{i + 1}</span>
              <span className="tx" style={hang(l)}>
                {l.split(/(\{\{.+?\}\})/g).map((x, k) => {
                  if (!x.startsWith('{{')) return <span key={k}>{x}</span>;
                  const me = ++n;
                  return (
                    <span key={k}>
                      {' '}
                      <button className={`knob ${on.includes(me) ? 'sel' : ''}`} style={{ padding: '5px 7px' }} disabled={done} aria-pressed={on.includes(me)} onClick={() => (play('tap'), setRes(null), setOn(on.includes(me) ? on.filter((y) => y !== me) : [...on, me]))} data-rule={me}>
                        {x.slice(3, -2)}
                      </button>
                    </span>
                  );
                })}
              </span>
            </div>
          ))}
        </div>
        <div className="fingers" />
      </div>
      <div className="paper stack">
        <b>What people try to save</b>
        <div className="tests">
          {t.tries.map((x, i) => {
            const r = res?.[i];
            return (
              <div key={i} className="test">
                <Led on={r ? (r.ok === x.ok ? 'ok' : 'bad') : ''} />
                <span>
                  {x.say}
                  <br />
                  <span className="muted">
                    {x.ok ? 'has to work' : 'has to be refused'}
                    {r && `, and ${r.ok ? 'it was saved' : 'it was refused'}`}
                  </span>
                  {r && !r.ok && <code className="muted"> {r.message}</code>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {!done && (
        <button className="btn wide" onClick={() => void go()} data-run>
          <Icon name="play" size={20} /> Create the table and try
        </button>
      )}
      {!done && tries > 1 && <Help hinted onShow={() => void go((SOLUTIONS.guard as Record<string, number[]>)[id]!, true)} />}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{t.why}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
