import { useMemo, useState } from 'react';
import { raceById } from '../../content/races.ts';
import { canMove, startRace, step, tryAll, type Verdict } from '../../engines/race.ts';
import { Arrive, Help, Icon, Led, Task, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';

const HUE = ['#ffd27a', '#9fd4ff', '#b9f0c6'];

/** First you break it by hand. Then you protect it, and every order there is gets tried. */
export function RaceStep({ id, onDone }: PlayProps & { id: string }) {
  const t = raceById(id);
  const [guard, setGuard] = useState('none');
  const [broke, setBroke] = useState(false);
  const actors = useMemo(() => t.actors(guard), [t, guard]);
  const [path, setPath] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<Record<string, Verdict>>({});
  const [done, setDone] = useState(false);
  const [help, setHelp] = useState(false);
  const [shown, setShown] = useState(false);
  const s = useMemo(() => path.reduce((a, i) => step(actors, a, i) ?? a, startRace(t, guard)), [path, actors, t, guard]);
  const can = canMove(actors, s);
  const over = s.over.every(Boolean);
  const stuck = !over && can.every((x) => !x);
  const message = over ? t.bad(s.w) : stuck ? 'Everybody waits for somebody else. Nothing moves any more.' : null;
  const go = (i: number) => {
    const n = step(actors, s, i);
    if (!n) return;
    play('tap');
    setPath([...path, i]);
    const end = n.over.every(Boolean);
    const m = end ? t.bad(n.w) : canMove(actors, n).every((x) => !x) ? 'stuck' : null;
    if (m) (setBroke(true), play(guard === 'none' ? 'good' : 'bad'));
  };
  const choose = (g: string) => {
    setGuard(g);
    setPath([]);
    play('tap');
  };
  const check = () => {
    const v = tryAll(t, guard);
    setVerdict({ ...verdict, [guard]: v });
    if (v.bad === 0) (setDone(true), play('done'), onDone(!shown && Object.keys(verdict).length < 3));
    else (play('bad'), v.example && setPath(v.example));
  };
  const v = verdict[guard];
  return (
    <div className="stack">
      <Task title={t.title}>{t.story}</Task>
      <div className="note">
        <b>{broke ? 'Must never happen:' : 'Your job is to make this happen:'}</b> {t.never}
      </div>
      <div className="pcb stack">
        <div className="facts">
          {t.show(s.w).map(([a, b]) => (
            <div key={a}>
              <span>{a}</span>
              <b>{b}</b>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${actors.length}, minmax(0, 1fr))`, gap: 8 }}>
          {actors.map((a, i) => (
            <div key={a.name} className="stack" style={{ gap: 6, alignContent: 'start' }}>
              <b className="small" style={{ color: HUE[i % 3] }}>
                {a.name}
              </b>
              {a.acts.map((x, k) => {
                const past = k < s.at[i]!;
                const now = k === s.at[i] && !s.over[i];
                const skipped = s.over[i] && !past;
                return (
                  <div key={k} className="cell" style={{ minWidth: 0, minHeight: 0, padding: '6px 7px', fontSize: 12.6, textAlign: 'left', placeContent: 'start', fontVariationSettings: "'MONO' 0, 'CASL' .3", opacity: past || skipped ? 0.5 : 1, borderColor: now ? HUE[i % 3] : undefined, textDecoration: skipped ? 'line-through' : undefined, overflowWrap: 'anywhere' }}>
                    {past ? `✓ ${x.text}` : x.text}
                  </div>
                );
              })}
              <button className="btn small" style={{ background: HUE[i % 3], boxShadow: 'none', color: '#15203a', padding: '6px 4px' }} disabled={!can[i] || done} onClick={() => go(i)} data-go={i}>
                {s.over[i] ? 'done' : can[i] ? 'Next' : 'waits'}
              </button>
            </div>
          ))}
        </div>
      </div>
      {message && (
        <Arrive on={path.length}>
          <div className={`note ${guard === 'none' && !v ? 'ok' : 'bad'}`}>
            {guard === 'none' && !v ? <b>There it is. </b> : null}
            {message}
          </div>
        </Arrive>
      )}
      {over && !message && !done && <div className="note">This time it went well. That is the nasty thing about it: most of the time it does. Try another order.</div>}
      {!done && (
        <div className="row">
          <button className="btn plain small grow" onClick={() => setPath([])} disabled={!path.length}>
            Start over
          </button>
          <button className="btn plain small grow" onClick={() => setPath(path.slice(0, -1))} disabled={!path.length}>
            One step back
          </button>
        </div>
      )}
      {!broke && help && <div className="note">Let one actor begin, and stop it in the middle. Let the other one do everything. Then let the first one go on with what it knows.</div>}
      {!broke && <Help hinted={help} onHint={() => setHelp(true)} onShow={() => (setPath(tryAll(t, 'none').example ?? []), setBroke(true), setShown(true), play('good'))} />}
      {broke && (
        <Arrive>
          <div className="paper stack">
            <b>Now protect it</b>
            <div className="choices">
              {t.guards.map((g) => {
                const r = verdict[g.id];
                return (
                  <button key={g.id} className="choice" aria-pressed={guard === g.id} style={guard === g.id ? { boxShadow: '0 0 0 3px var(--gold)' } : undefined} disabled={done} onClick={() => choose(g.id)} data-guard={g.id}>
                    <span className="row">
                      <Led on={r ? (r.bad ? 'bad' : 'ok') : ''} />
                      <span className="grow">
                        {g.text}
                        {g.price && <small>{g.price}</small>}
                        {r && <small>{r.bad ? `breaks in ${r.bad.toLocaleString('en')} of ${r.orders.toLocaleString('en')} orders` : `holds in all ${r.orders.toLocaleString('en')} orders`}</small>}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {!done && (
              <button className="btn" onClick={check} data-run>
                <Icon name="play" size={20} /> Try every possible order
              </button>
            )}
            {v && v.bad > 0 && !done && <div className="note bad">It still breaks. One such order is played above.</div>}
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
