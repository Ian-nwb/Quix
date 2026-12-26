import { useMemo, useState } from 'react';
import { outageById } from '../../content/outages.ts';
import { shuffle } from '../../labs/lab.ts';
import { seeded } from '../../lang/edit.ts';
import { Arrive, Icon, Led, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';

const TOOLS = { graphs: 'Graphs', logs: 'Logs', changes: 'Changes', traces: 'Trace', database: 'Database', config: 'Config' };

/** Looking costs time, and so does every wrong move. At the end you write the report. */
export function OutageStep({ id, seed, onDone }: PlayProps & { id: string }) {
  const o = outageById(id);
  const [mins, setMins] = useState(0);
  const [open, setOpen] = useState<string[]>([]);
  const [show, setShow] = useState<string | null>(null);
  const [moves, setMoves] = useState<string[]>([]);
  const [last, setLast] = useState<string | null>(null);
  const [fixed, setFixed] = useState(false);
  const chain = useMemo(() => shuffle(seeded(seed + 5), o.chain.map((_, i) => i)), [o, seed]);
  const [told, setTold] = useState<number[]>([]);
  const [slip, setSlip] = useState<number | null>(null);
  const done = told.length === o.chain.length;
  const foundKey = o.clues.some((c) => c.key && open.includes(c.id));
  const look = (c: (typeof o.clues)[0]) => {
    play('tap');
    if (!open.includes(c.id)) (setOpen([...open, c.id]), setMins(mins + c.mins));
    setShow(show === c.id ? null : c.id);
  };
  const act = (m: (typeof o.moves)[0]) => {
    setMoves([...moves, m.id]);
    setMins(mins + m.mins);
    setLast(m.id);
    if (m.does === 'ok') (setFixed(true), play('good'));
    else play('bad');
  };
  const tell = (i: number) => {
    if (i !== told.length) return setSlip(i), play('bad');
    setSlip(null);
    const n = [...told, i];
    setTold(n);
    if (n.length === o.chain.length) (play('done'), onDone(moves.length < 3));
    else play('good');
  };
  const lastMove = o.moves.find((m) => m.id === last);
  const sum = o.clues.filter((c) => c.key).reduce((a, c) => a + c.mins, 0) + o.moves.find((m) => m.does === 'ok')!.mins;
  return (
    <div className="stack">
      <div className="pcb stack">
        <div className="row apart">
          <h2>{o.title}</h2>
          <span className="row" style={{ flex: 'none' }}>
            <Led on={fixed ? 'ok' : 'bad'} />
            <b className="mono">{mins} min</b>
          </span>
        </div>
        <p>{o.call}</p>
        <div>
          <div className="row apart small">
            <span>{o.gauge ?? 'Requests that fail'}</span>
            <b className="mono">{fixed ? 0 : o.pain}%</b>
          </div>
          <div className="bar" style={{ marginTop: 4 }}>
            <i style={{ width: `${fixed ? 0 : o.pain}%`, background: 'var(--led-bad)', transition: 'width 1.2s' }} />
          </div>
        </div>
      </div>
      {!fixed && (
        <div className="paper stack">
          <b>Look around</b>
          <p className="small muted">Each look takes time. Ask first: what changed?</p>
          <div className="stack" style={{ gap: 8 }}>
            {o.clues.map((c) => (
              <div key={c.id}>
                <button className="choice" style={{ width: '100%' }} aria-expanded={show === c.id} onClick={() => look(c)} data-clue={c.id}>
                  <span className="row apart">
                    <span>
                      <span className="muted">{TOOLS[c.tool]}:</span> {c.title}
                    </span>
                    <span className="small muted" style={{ whiteSpace: 'nowrap', flex: 'none' }}>{open.includes(c.id) ? 'seen' : `${c.mins} min`}</span>
                  </span>
                </button>
                {show === c.id && (
                  <div className="pcb mono small" style={{ margin: '8px 3px', whiteSpace: 'pre', overflowX: 'auto' }}>
                    {c.lines.join('\n')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {!fixed && (
        <div className="paper stack">
          <b>Do something</b>
          <div className="choices">
            {o.moves.map((m) => (
              <button key={m.id} className={`choice ${moves.includes(m.id) ? 'wrong' : ''}`} disabled={moves.includes(m.id)} onClick={() => act(m)} data-move={m.id}>
                {m.text}
                <small>{m.mins} min</small>
              </button>
            ))}
          </div>
          {lastMove && (
            <Arrive on={last}>
              <div className={`note ${lastMove.does === 'part' ? '' : 'bad'}`}>
                {lastMove.say} {!foundKey && 'You are guessing. Look for the cause first.'}
              </div>
            </Arrive>
          )}
        </div>
      )}
      {fixed && (
        <Arrive>
          <div className="paper stack">
            <div className="note ok">{lastMove?.say}</div>
            <p>
              It took you <b>{mins} minutes</b>. {mins <= sum + 6 ? 'That was close to perfect.' : `With only the clues that mattered, it would have been about ${sum}.`}
            </p>
          </div>
        </Arrive>
      )}
      {fixed && (
        <div className="paper stack">
          <b>Now the report. What caused what?</b>
          {told.length > 0 && (
            <ol style={{ margin: 0, paddingLeft: 22 }}>
              {told.map((i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  {o.chain[i]}
                </li>
              ))}
            </ol>
          )}
          {!done && <p className="small muted">{told.length ? 'And then?' : 'Tap the very first cause.'}</p>}
          <div className="choices">
            {chain
              .filter((i) => !told.includes(i))
              .map((i) => (
                <button key={i} className={`choice ${slip === i ? 'wrong' : ''}`} onClick={() => tell(i)} data-chain={i}>
                  {o.chain[i]}
                </button>
              ))}
          </div>
          {slip !== null && <div className="note bad">Something else had to happen before that.</div>}
        </div>
      )}
      {done && (
        <Arrive>
          <div className="paper stack">
            <div className="note ok">{o.lesson}</div>
            <div className="small">
              <b>
                <Icon name="bolt" size={15} /> This really happened.
              </b>{' '}
              {o.real.text} <span className="muted">({o.real.source})</span>
            </div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
