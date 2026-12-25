import { useEffect, useMemo, useState } from 'react';
import { choose, TOPICS, type Question, type Topic } from '../../content/interview/index.ts';
import { seeded } from '../../lang/edit.ts';
import { change, getSave } from '../../state/save.ts';
import { Arrive, Icon, Led, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';

/** What was said in this conversation. The report at the end reads it. */
export const talk: { q: Question; score: number }[] = [];

function Clock({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <span className="mono muted" aria-hidden="true">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}
/** One question: answer aloud, then tick what was really said. Nobody can guess here. */
function One({ q, no, of, onEnd }: { q: Question; no: number; of: number; onEnd: (score: number) => void }) {
  const [since] = useState(Date.now);
  const [stage, setStage] = useState<'talk' | 'tick' | 'next' | 'last'>('talk');
  const [said, setSaid] = useState<number[]>([]);
  const [sure, setSure] = useState<boolean | null>(null);
  const flip = (i: number) => (play('tap'), setSaid(said.includes(i) ? said.filter((x) => x !== i) : [...said, i]));
  const score = said.length / q.points.length;
  return (
    <div className="stack">
      <div className="pcb stack">
        <div className="row apart small">
          <span className="muted">{TOPICS[q.topic]}</span>
          <span className="muted">
            {of > 1 ? `Question ${no} of ${of}` : ''}
          </span>
        </div>
        <h2 style={{ fontSize: 24 }}>{q.q}</h2>
        {stage === 'talk' && (
          <div className="row apart">
            <span className="small">Answer out loud, as if somebody sat opposite you.</span>
            <Clock since={since} />
          </div>
        )}
      </div>
      {stage === 'talk' && (
        <button className="btn wide" onClick={() => (setStage('tick'), play('tap'))} data-said>
          I have answered
        </button>
      )}
      {stage !== 'talk' && (
        <Arrive>
          <div className="paper stack">
            <b>{stage === 'tick' ? 'Tap what you really said' : 'A good answer mentions'}</b>
            <div className="stack" style={{ gap: 6 }}>
              {q.points.map((p, i) => (
                <button key={p} className="test" style={{ fontSize: 15.5 }} aria-pressed={said.includes(i)} disabled={stage !== 'tick'} onClick={() => flip(i)} data-point={i}>
                  <Led on={said.includes(i) ? 'ok' : stage === 'tick' ? '' : 'bad'} />
                  <span>{p}</span>
                </button>
              ))}
            </div>
            {stage === 'tick' && (
              <button className="btn" onClick={() => (setStage('next'), play(score >= 0.6 ? 'good' : 'tap'))} data-ticked>
                {said.length ? `${said.length} of ${q.points.length}. Go on` : 'None of them. Go on'}
              </button>
            )}
          </div>
        </Arrive>
      )}
      {(stage === 'next' || stage === 'last') && (
        <Arrive>
          <div className="paper stack">
            <b>It could sound like this</b>
            <p>{q.say}</p>
          </div>
        </Arrive>
      )}
      {(stage === 'next' || stage === 'last') && (
        <div className="pcb stack">
          <span className="small muted">And then they ask:</span>
          <h3 style={{ fontSize: 19 }}>{q.next[0]}</h3>
          {stage === 'next' ? (
            <button className="btn" onClick={() => (setStage('last'), play('tap'))} data-followed>
              I have answered this, too
            </button>
          ) : (
            <Arrive>
              <p>{q.next[1]}</p>
            </Arrive>
          )}
        </div>
      )}
      {stage === 'last' && (
        <div className="row">
          {([true, false] as const).map((x) => (
            <button key={String(x)} className={`btn grow ${x ? '' : 'plain'}`} disabled={sure !== null} onClick={() => (setSure(x), onEnd(score * 0.8 + (x ? 0.2 : 0)))} data-sure={String(x)}>
              {x ? 'I had that' : 'Not yet'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function AskStep({ topics, n, seed, onDone }: PlayProps & { topics: Topic[]; n: number }) {
  const list = useMemo(() => choose(getSave(), topics, n, seeded(seed)), [topics, n, seed]);
  const [i, setI] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const end = (score: number) => {
    const q = list[i]!;
    const all = [...scores, score];
    setScores(all);
    talk.push({ q, score });
    change((s) => ({ asked: { ...s.asked, [q.id]: s.asked[q.id] === undefined ? score : s.asked[q.id]! * 0.4 + score * 0.6 } }));
    if (i + 1 < list.length) return setI(i + 1), play('tap');
    play('done');
    onDone(all.reduce((a, b) => a + b, 0) / all.length >= 0.6);
  };
  const done = scores.length === list.length;
  return (
    <div className="stack">
      {!done && <One key={list[i]!.id} q={list[i]!} no={i + 1} of={list.length} onEnd={end} />}
      {done && (
        <Arrive>
          <div className="paper stack">
            <h2>That was {scores.length === 1 ? 'one question' : `${scores.length} questions`}</h2>
            {list.map((q, k) => (
              <div key={q.id}>
                <div className="row apart" style={{ alignItems: 'flex-start' }}>
                  <span className="grow">{q.q}</span>
                  <b className="mono">{Math.round(scores[k]! * 100)}%</b>
                </div>
                <div className="bar" style={{ marginTop: 5 }}>
                  <i style={{ width: `${Math.max(3, scores[k]! * 100)}%`, background: scores[k]! >= 0.6 ? 'var(--ok)' : 'var(--bad)' }} />
                </div>
              </div>
            ))}
            <p className="small muted">What went badly comes back first the next time.</p>
          </div>
        </Arrive>
      )}
    </div>
  );
}
export { Icon };
