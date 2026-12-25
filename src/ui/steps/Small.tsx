import { useMemo, useState } from 'react';
import { DIALS } from '../../content/dials.ts';
import { ORDERS } from '../../content/orders.ts';
import { SORTS } from '../../content/sorts.ts';
import { broken, solveDial, solveOrder, type DialChart } from '../../engines/order.ts';
import { shuffle } from '../../labs/lab.ts';
import { seeded } from '../../lang/edit.ts';
import { Arrive, Help, Icon, Led, Task, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';

/* ------------------------------------------------------- the right order */

export function OrderStep({ id, seed, onDone }: PlayProps & { id: string }) {
  const t = ORDERS[id]!;
  const start = useMemo(() => {
    const rnd = seeded(seed);
    const ids = t.steps.map((s) => s.id);
    for (;;) {
      const o = shuffle(rnd, ids);
      if (broken(t, o).length > 2) return o;
    }
  }, [t, seed]);
  const [order, setOrder] = useState(start);
  const [bad, setBad] = useState<ReturnType<typeof broken>[0] | null>(null);
  const [tries, setTries] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const move = (i: number, by: number) => {
    const k = i + by;
    if (k < 0 || k >= order.length) return;
    const o = [...order];
    [o[i], o[k]] = [o[k]!, o[i]!];
    setOrder(o);
    setSel(order[i]!);
    setBad(null);
    play('tap');
  };
  const check = () => {
    const b = broken(t, order);
    setTries(tries + 1);
    if (!b.length) (setDone(true), setBad(null), setSel(null), play('done'), onDone(tries < 4));
    // The first thing that goes wrong is the one to talk about.
    else (setBad(b.sort((x, y) => order.indexOf(x.b) - order.indexOf(y.b))[0]!), play('bad'));
  };
  const text = (x: string) => t.steps.find((s) => s.id === x)!.text;
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="stack" style={{ gap: 8 }}>
        {order.map((x, i) => (
          <div key={x} className={`item ${sel === x ? 'lift' : ''} ${bad?.b === x ? 'wrong' : ''}`} data-step={x}>
            <b className="muted" style={{ width: 18 }}>
              {i + 1}
            </b>
            <span className="grow">{text(x)}</span>
            {!done && (
              <span className="arrows">
                <button aria-label={`${text(x)}: up`} disabled={!i} onClick={() => move(i, -1)}>
                  <Icon name="up" />
                </button>
                <button aria-label={`${text(x)}: down`} disabled={i === order.length - 1} onClick={() => move(i, 1)}>
                  <Icon name="down" />
                </button>
              </span>
            )}
          </div>
        ))}
      </div>
      {!done && (
        <div className="row">
          <button className="btn grow" onClick={check} data-run>
            <Icon name="play" size={20} /> Play it through
          </button>
          {tries > 2 && (
            <button className="btn plain" onClick={() => (setOrder(solveOrder(t)), setBad(null), setTries(9))}>
              Show me
            </button>
          )}
        </div>
      )}
      {bad && (
        <Arrive on={tries}>
          <div className="note bad">
            It stops at "{text(bad.b)}". {bad.or}
          </div>
        </Arrive>
      )}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{t.end}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}

/* ------------------------------------------------------- where it belongs */

export function SortStep({ id, seed, onDone }: PlayProps & { id: string }) {
  const t = SORTS[id]!;
  const items = useMemo(() => shuffle(seeded(seed), t.items), [t, seed]);
  const [i, setI] = useState(0);
  const [slips, setSlips] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [last, setLast] = useState<{ text: string; why: string } | null>(null);
  const it = items[i];
  const put = (bin: string) => {
    if (!it) return;
    if (![it.bin].flat().includes(bin)) return play('bad'), setWrong(bin), setSlips(slips + 1), setLast(null);
    play(i + 1 === items.length ? 'done' : 'good');
    setWrong(null);
    setLast({ text: it.text, why: it.why });
    setI(i + 1);
    if (i + 1 === items.length) onDone(slips < 3);
  };
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      {last && (
        <div className="note ok small">
          <b>{last.text}</b>
          <br />
          {last.why}
        </div>
      )}
      {it && (
        <div className="pcb">
          <div className="row apart small muted">
            <span>Where does this go?</span>
            <span>
              {i + 1}/{items.length}
            </span>
          </div>
          <div className="ask" style={{ marginTop: 6 }}>
            {it.text}
          </div>
        </div>
      )}
      {it && (
        <div className={`choices ${t.bins.length > 2 && t.bins.every((b) => b.text.length < 15) ? 'two' : ''}`}>
          {t.bins.map((b) => (
            <button key={b.id} className={`choice ${wrong === b.id ? 'wrong' : ''}`} onClick={() => put(b.id)} data-id={b.id}>
              {b.text}
              {b.sub && <small>{b.sub}</small>}
            </button>
          ))}
        </div>
      )}
      {wrong && <div className="note bad">Not there. Ask yourself what would have to change if this rule changed, or what this thing needs to do its job.</div>}
      {!it && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{t.end}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- the sliders */

const INK = { gold: 'var(--gold)', ok: 'var(--led-ok)', bad: '#ff8f98', dim: '#ffffff8c' };
function DialPicture({ c }: { c: DialChart }) {
  const y = (v: number) => 41 - v * 38;
  return (
    <div>
      <svg className="graph" viewBox="0 0 100 44" role="img" aria-label={c.say}>
        <path d="M0 41.5H100" stroke="#ffffff50" strokeWidth=".4" />
        {c.lines.map((l, i) => (
          <path key={i} d={l.pts.map(([a, b], k) => `${k ? 'L' : 'M'}${(a * 100).toFixed(2)} ${y(b).toFixed(2)}`).join('')} fill="none" stroke={INK[l.tone]} strokeWidth={l.tone === 'dim' ? 0.5 : 1.1} strokeDasharray={l.tone === 'dim' ? '2 1.6' : undefined} strokeLinejoin="round" />
        ))}
        {c.dot && <circle cx={c.dot[0] * 100} cy={y(c.dot[1])} r="2" fill="#fff" stroke="var(--mask-3)" strokeWidth=".7" />}
      </svg>
      <p className="small muted">{c.say}</p>
    </div>
  );
}

export function DialStep({ id, onDone }: PlayProps & { id: string }) {
  const t = DIALS[id]!;
  const [v, setV] = useState(() => Object.fromEntries(t.dials.map((d) => [d.id, d.start])));
  const [tip, setTip] = useState(false);
  const [done, setDone] = useState(false);
  const [tries, setTries] = useState(0);
  const ok = t.goal(v);
  const finish = () => (ok ? (setDone(true), play('done'), onDone(true)) : (setTip(true), setTries(tries + 1), play('bad')));
  const show = () => {
    const w = solveDial(t);
    if (w) (setV(w), setTip(false), setDone(true), play('done'), onDone(false));
  };
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="pcb stack">
        {t.dials.map((d) => (
          <label key={d.id}>
            <span className="row apart">
              <span>{d.text}</span>
              <b className="mono" style={{ whiteSpace: 'nowrap' }}>
                {d.name ? d.name(v[d.id]!) : v[d.id]!.toLocaleString('en')}
                {d.unit ? ` ${d.unit}` : ''}
              </b>
            </span>
            <input type="range" min={d.min} max={d.max} step={d.step} value={v[d.id]} disabled={done} onChange={(e) => (setV({ ...v, [d.id]: Number(e.target.value) }), setTip(false))} data-dial={d.id} />
          </label>
        ))}
        {t.chart && <DialPicture c={t.chart(v)} />}
        <div className="stack" style={{ gap: 6 }}>
          {t.out(v).map((o) => (
            <div key={o.text} className="row">
              <Led on={o.ok === undefined ? '' : o.ok ? 'ok' : 'bad'} />
              <span className="grow">{o.text}</span>
              <b className="mono" style={{ textAlign: 'right' }}>{o.value}</b>
            </div>
          ))}
        </div>
      </div>
      {!done && (
        <button className="btn wide" onClick={finish} data-run>
          This is my setting
        </button>
      )}
      {tip && !done && <div className="note bad">{t.tip(v)}</div>}
      {tries > 2 && !done && <Help hinted onShow={show} />}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{t.end}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
