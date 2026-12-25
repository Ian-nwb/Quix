import { useEffect, useMemo, useRef, useState } from 'react';
import { levelById } from '../../content/levels.ts';
import { BARE, cheapest, priceOf, simulate, type Build, type Report } from '../../engines/system.ts';
import { Arrive, Icon, Led, Task, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';

const PARTS: { k: keyof Build; name: string; say: string; list?: number[]; price: string }[] = [
  { k: 'cdn', name: 'CDN', say: 'Copies of pictures, close to the people', price: '15' },
  { k: 'limiter', name: 'Rate limiter', say: 'Turns away whoever asks too often', price: '5' },
  { k: 'lb', name: 'Load balancer', say: 'Shares requests among the app servers', price: '15' },
  { k: 'apps', name: 'App servers', say: 'About 400 requests a second each', list: [1, 2, 3, 4, 5, 6, 8, 10, 12], price: '20 each' },
  { k: 'cache', name: 'Cache', say: 'Remembers answers in memory', price: '30' },
  { k: 'db', name: 'Database size', say: 'Small, medium, large', list: [1, 2, 3], price: '40, 90, 200' },
  { k: 'replicas', name: 'Read copies', say: 'Each costs as much as the database', list: [0, 1, 2, 3, 4], price: 'as the database' },
  { k: 'shards', name: 'Shards', say: 'Splits the data into parts', list: [1, 2, 3, 4], price: 'times the database' },
  { k: 'queue', name: 'Queue', say: 'Slow work can wait here', price: '10' },
  { k: 'workers', name: 'Workers', say: 'About 25 jobs a second each', list: [0, 2, 4, 6, 8, 12], price: '10 each' },
  { k: 'breaker', name: 'Circuit breaker', say: 'Stops calling a partner that sleeps', price: 'free' },
];

export function SystemStep({ id, onDone }: PlayProps & { id: string }) {
  const l = levelById(id);
  const [b, setB] = useState<Build>({ ...BARE, ...l.start });
  const [rep, setRep] = useState<Report | null>(null);
  const [t, setT] = useState(0);
  const [tries, setTries] = useState(0);
  const [tip, setTip] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => cancelAnimationFrame(timer.current), []);
  const cost = priceOf(b);
  const set = (k: keyof Build, v: unknown) => {
    play('tap');
    setRep(null);
    setB({ ...b, [k]: v } as Build);
  };
  const go = () => {
    const r = simulate(l, b);
    setRep(r);
    setTries(tries + 1);
    play('power');
    const from = performance.now();
    const fast = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 4200;
    const tick = (now: number) => {
      const x = Math.min(59, Math.floor(((now - from) / fast) * 60));
      setT(x);
      if (x < 59) timer.current = requestAnimationFrame(tick);
      else if (r.passed) (setDone(true), play('done'), onDone(tries < 6));
      else play('bad');
    };
    cancelAnimationFrame(timer.current);
    timer.current = requestAnimationFrame(tick);
  };
  const over = rep && t >= 59;
  return (
    <div className="stack">
      <Task title={l.title}>{l.story}</Task>
      <Picture level={id} b={b} rep={rep} t={t} />
      <div className="paper stack" style={{ gap: 6 }}>
        <Goal text="Requests that work" value={over ? `${rep.up.toFixed(1)}%` : '?'} want={`at least ${l.up}%`} ok={over ? rep.up >= l.up : null} />
        <Goal text="Wait, for the slowest tenth" value={over ? `${Math.round(rep.wait)} ms` : '?'} want={`at most ${l.wait} ms`} ok={over ? rep.wait <= l.wait : null} />
        <Goal text="Cost a month" value={`$${cost}`} want={`at most $${l.budget}`} ok={cost <= l.budget} />
        {rep && <Chart rep={rep} t={t} limit={l.wait} />}
      </div>
      {over && !rep.passed && (
        <Arrive on={tries}>
          <div className="note bad">
            {rep.sore} {tip && l.tip}
          </div>
        </Arrive>
      )}
      {!done && (
        <>
          <div className="stack" style={{ gap: 8 }}>
            {PARTS.filter((x) => l.parts.includes(x.k)).map((x) => (
              <div key={x.k} className="item" style={{ flexWrap: 'wrap' }}>
                <span className="grow">
                  <b>{x.name}</b>
                  <br />
                  <span className="small muted">
                    {x.say}, ${x.price}
                  </span>
                </span>
                {x.list ? (
                  <span className="row" style={{ gap: 4 }}>
                    <button className="opt" aria-label={`${x.name}: fewer`} disabled={x.list.indexOf(b[x.k] as number) <= 0} onClick={() => set(x.k, x.list![x.list!.indexOf(b[x.k] as number) - 1])} data-less={x.k}>
                      −
                    </button>
                    <b className="mono" style={{ minWidth: 26, textAlign: 'center' }}>
                      {x.k === 'db' ? ['S', 'M', 'L'][(b.db as number) - 1] : String(b[x.k])}
                    </b>
                    <button className="opt" aria-label={`${x.name}: more`} disabled={x.list.indexOf(b[x.k] as number) >= x.list.length - 1} onClick={() => set(x.k, x.list![x.list!.indexOf(b[x.k] as number) + 1])} data-more={x.k}>
                      +
                    </button>
                  </span>
                ) : (
                  <button className="opt" aria-pressed={!!b[x.k]} onClick={() => set(x.k, !b[x.k])} data-flip={x.k}>
                    {b[x.k] ? 'in use' : 'add'}
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="row">
            <button className="btn grow" onClick={go} disabled={!!rep && !over} data-run>
              <Icon name="bolt" size={20} /> Let them in
            </button>
            {tries > 0 && (
              <button className="btn plain" onClick={() => (tip && tries > 3 ? (setB(cheapest(l)!), setRep(null), setTries(9)) : setTip(true))}>
                <Icon name="hint" size={20} /> {tip && tries > 3 ? 'Show me' : 'Hint'}
              </button>
            )}
          </div>
          {tip && !over && <div className="note">{l.tip}</div>}
        </>
      )}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{l.end}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
const Goal = ({ text, value, want, ok }: { text: string; value: string; want: string; ok: boolean | null }) => (
  <div className="row">
    <Led on={ok === null ? '' : ok ? 'ok' : 'bad'} />
    <span className="grow">
      {text} <span className="small muted">{want}</span>
    </span>
    <b className="mono">{value}</b>
  </div>
);
function Chart({ rep, t, limit }: { rep: Report; t: number; limit: number }) {
  const seen = rep.ticks.slice(0, t + 1);
  const top = Math.max(...rep.ticks.map((x) => x.load));
  const line = (f: (x: Report['ticks'][0]) => number) => seen.map((x, i) => `${i ? 'L' : 'M'}${(x.t / 59) * 100} ${34 - Math.max(0, Math.min(1, f(x))) * 30}`).join('');
  return (
    <div>
      <svg viewBox="0 0 100 36" style={{ width: '100%', display: 'block' }} role="img" aria-label="Requests and those that worked, over one minute">
        <line x1="0" x2="100" y1="34" y2="34" stroke="var(--line)" strokeWidth=".5" />
        <path d={`${line((x) => x.load / top)}`} fill="none" stroke="var(--ink-2)" strokeWidth=".9" strokeDasharray="2 1.4" />
        <path d={`${line((x) => (x.load / top) * x.ok)}`} fill="none" stroke="var(--ok)" strokeWidth="1.5" />
        <path d={`${line((x) => Math.min(1, x.wait / (limit * 4)))}`} fill="none" stroke="var(--bad)" strokeWidth="1" />
      </svg>
      <div className="row small muted" style={{ flexWrap: 'wrap', gap: '2px 14px' }}>
        <span>Dashed: requests</span>
        <span style={{ color: 'var(--ok)' }}>Green: answered</span>
        <span style={{ color: 'var(--bad)' }}>Red: waiting time</span>
      </div>
    </div>
  );
}

/** The whole system from above. Boxes fill up with their load, dots are requests. */
function Picture({ level, b, rep, t }: { level: string; b: Build; rep: Report | null; t: number }) {
  const l = levelById(level);
  const x = rep?.ticks[t];
  const dead = x && l.event === 'dbDies' && t >= 20 && t < (b.replicas > 0 ? 24 : 50);
  const appDead = x && l.event === 'appDies' && t >= 20 && t < 40;
  const boxes = useMemo(() => {
    const out: { id: string; x: number; y: number; w: number; text: string; fill?: 'app' | 'primary' | 'replica' }[] = [{ id: 'people', x: 50, y: 6, w: l.bots ? 40 : 26, text: l.bots ? 'people + scripts' : 'people' }];
    if (b.cdn) out.push({ id: 'cdn', x: 86, y: 20, w: 22, text: 'CDN' });
    const door = [b.limiter ? 'limiter' : '', b.lb ? 'balancer' : ''].filter(Boolean).join(' + ');
    if (door) out.push({ id: 'door', x: 50, y: 20, w: Math.max(26, door.length * 2.4), text: door });
    const n = Math.min(b.apps, 6);
    for (let i = 0; i < n; i++) out.push({ id: `app${i}`, x: 50 + (i - (n - 1) / 2) * 15.5, y: 37, w: 13.5, text: i === 5 && b.apps > 6 ? `+${b.apps - 5}` : 'app', fill: b.lb || i === 0 ? 'app' : undefined });
    if (b.cache) out.push({ id: 'cache', x: 14, y: 54, w: 20, text: 'cache' });
    if (b.queue) out.push({ id: 'queue', x: 86, y: 54, w: 20, text: 'queue' }, { id: 'work', x: 86, y: 69, w: 24, text: `${b.workers} workers` });
    const c = b.replicas;
    out.push({ id: 'db', x: 50 - (c ? 18 : 0), y: 69, w: 24, text: b.shards > 1 ? `main × ${b.shards}` : 'main DB', fill: 'primary' });
    if (c) out.push({ id: 'rep', x: 58, y: 69, w: 24, text: `${c} ${c > 1 ? 'copies' : 'copy'}`, fill: 'replica' });
    return out;
  }, [b, l]);
  const at = (id: string) => boxes.find((o) => o.id === id);
  const wires: [string, string][] = [];
  const door = at('door') ? 'door' : 'people';
  if (door === 'door') wires.push(['people', 'door']);
  if (b.cdn) wires.push(['people', 'cdn']);
  for (let i = 0; i < Math.min(b.apps, 6); i++) if (b.lb || i === 0) wires.push([door, `app${i}`]);
  if (b.cache) wires.push(['app0', 'cache']);
  wires.push(['app0', 'db']);
  if (b.replicas) wires.push(['app0', 'rep'], ['db', 'rep']);
  if (b.queue) wires.push([`app${Math.min(b.lb ? b.apps : 1, 6) - 1}`, 'queue'], ['queue', 'work']);
  const load = (f?: 'app' | 'primary' | 'replica') => (x && f ? Math.min(1, x[f]) : 0);
  return (
    <div className="pcb">
      <svg className="graph" viewBox="-2 0 104 77" role="img" aria-label="Your system">
        {wires.map(([p, q], i) => {
          const [u, v] = [at(p)!, at(q)!];
          const d = `M${u.x} ${u.y + 4}L${u.x} ${(u.y + v.y) / 2}L${v.x} ${(u.y + v.y) / 2}L${v.x} ${v.y - 4}`;
          const flat = u.y === v.y;
          const path = flat ? `M${u.x + u.w / 2} ${u.y}L${v.x - v.w / 2} ${v.y}` : d;
          return (
            <g key={i}>
              <path d={path} className="edge" style={{ stroke: rep ? 'var(--gold)' : undefined }} />
              {rep && t < 59 && (
                <circle r="1.1" fill="#fff">
                  <animateMotion dur={`${0.7 + (i % 3) * 0.2}s`} repeatCount="indefinite" path={path} />
                </circle>
              )}
            </g>
          );
        })}
        {boxes.map((o) => {
          const u = load(o.fill);
          const bad = (o.id === 'db' && dead) || (o.id === 'app0' && appDead);
          const color = bad ? '#ff6470' : u >= 0.97 ? '#ff6470' : u > 0.75 ? '#ffb84d' : '#35d08a';
          return (
            <g key={o.id}>
              <rect className="shape" x={o.x - o.w / 2} y={o.y - 4.6} width={o.w} height={9.2} rx={1.4} />
              {o.fill && x && <rect x={o.x - o.w / 2 + 0.8} y={o.y + 2.5} width={(o.w - 1.6) * (bad ? 1 : u)} height={1.4} rx={0.7} fill={color} />}
              <text x={o.x} y={o.y + (o.fill ? 0.7 : 1.4)} fontSize={3.7}>
                {bad ? 'dead' : o.text}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
