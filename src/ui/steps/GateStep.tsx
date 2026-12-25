import { useMemo, useState } from 'react';
import { CODES, gateById, gateRun } from '../../engines/gate.ts';
import { seeded } from '../../lang/edit.ts';
import { Arrive, Task, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';

export function GateStep({ id, seed, onDone }: PlayProps & { id: string }) {
  const level = gateById(id);
  const reqs = useMemo(() => gateRun(level, seeded(seed)), [level, seed]);
  const [i, setI] = useState(0);
  const [got, setGot] = useState<number | null>(null);
  const [slips, setSlips] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const q = reqs[i];
  const ok = q && got === q.want;
  const stamp = (c: number) => {
    if (!q || ok) return;
    setGot(c);
    if (c === q.want) play('good');
    else (play('bad'), setSlips(slips + 1), setTried([...tried, c]));
  };
  const next = () => {
    setGot(null);
    setTried([]);
    setI(i + 1);
    if (i + 1 === reqs.length) (play('done'), onDone(slips < 3));
  };
  if (!q)
    return (
      <div className="stack">
        <Task title={level.title}>The line is empty.</Task>
        <div className="paper">
          <div className="note ok">
            {reqs.length} requests answered, {slips ? `${slips} wrong ${slips === 1 ? 'stamp' : 'stamps'}` : 'every one right at once'}. 2xx: it worked. 3xx: look somewhere else. 4xx: the client has to change something. 5xx: we have to change something.
          </div>
        </div>
      </div>
    );
  const family = (c: number) => ({ 2: 'It is fine', 3: 'Look elsewhere', 4: 'Your mistake', 5: 'Our mistake' })[Math.floor(c / 100)]!;
  const groups = [...new Set(level.codes.map((c) => Math.floor(c / 100)))];
  return (
    <div className="stack">
      <Task title={level.title}>You are the API. Read the request and stamp the right answer on it.</Task>
      <div className="paper mono small" key={i} style={{ position: 'relative' }}>
        <div className="row apart" style={{ fontVariationSettings: "'MONO' 0, 'CASL' .55" }}>
          <span className="muted">
            Request {i + 1} of {reqs.length}
          </span>
        </div>
        <div style={{ fontSize: 17, fontWeight: 720, margin: '6px 0', overflowWrap: 'anywhere' }}>
          {q.method} {q.path}
        </div>
        {q.headers.map(([a, b]) => (
          <div key={a} style={{ overflowWrap: 'anywhere' }}>
            <span className="muted">{a}:</span> {b}
          </div>
        ))}
        {q.body && <div style={{ marginTop: 8, overflowWrap: 'anywhere' }}>{q.body}</div>}
        {ok && (
          <div aria-hidden="true" className="stamp">
            {got}
          </div>
        )}
      </div>
      {q.inside && (
        <div className="note small">
          <b>Only you know:</b> {q.inside}
        </div>
      )}
      {!ok ? (
        <div className="stack" style={{ gap: 10 }}>
          {groups.map((g) => (
            <div key={g}>
              <div className="small muted" style={{ marginBottom: 4 }}>
                {family(g * 100)}
              </div>
              <div className="cells">
                {level.codes
                  .filter((c) => Math.floor(c / 100) === g)
                  .map((c) => (
                    <button key={c} className={`choice ${tried.includes(c) ? 'wrong' : ''}`} style={{ flex: '1 1 44%' }} onClick={() => stamp(c)} data-id={c}>
                      <span className="mono">{c}</span>
                      <small>{CODES[c]}</small>
                    </button>
                  ))}
              </div>
            </div>
          ))}
          {got !== null && <div className="note bad">{got} means "{CODES[got]}". {hint(got, q.want)}</div>}
        </div>
      ) : (
        <Arrive>
          <div className="stack">
            <div className="note ok">{q.why}</div>
            <button className="btn wide" onClick={next} data-next>
              {i + 1 < reqs.length ? 'Next request' : 'Close the gate'}
            </button>
          </div>
        </Arrive>
      )}
    </div>
  );
}
function hint(got: number, want: number): string {
  const [a, b] = [Math.floor(got / 100), Math.floor(want / 100)];
  if (a === b) return 'The right family, but there is one that says it more exactly.';
  if (b === 4) return 'Who has to change something so that it works next time? Here it is the client.';
  if (b === 5) return 'The client did nothing wrong here.';
  if (b === 2) return 'Nothing went wrong here.';
  return 'The client can get what it wants somewhere else, or it already has it.';
}
