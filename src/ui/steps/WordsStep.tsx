import { useMemo, useState } from 'react';
import { mongoTask } from '../../content/mongo.ts';
import { redisTask } from '../../content/redis.ts';
import SOLUTIONS from '../../content/solutions.json';
import { apply, firstWrong, type Turn } from '../../engines/help.ts';
import { judgeMongo, runMongo } from '../../engines/mongo.ts';
import { judgeRedis, runRedis } from '../../engines/redis.ts';
import { toText, toWords } from '../../engines/words.ts';
import { Arrive, Help, Led, LUCK, Task, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';
import { WordsView } from '../Words.tsx';

function Docs({ rows, error }: { rows: string[]; error?: string }) {
  if (error) return <div className="note bad small mono">{error}</div>;
  if (!rows.length) return <div className="small muted">Nothing found. No error either.</div>;
  return (
    <div className="mono small stack" style={{ gap: 6 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ overflowWrap: 'anywhere', borderLeft: '3px solid var(--line)', paddingLeft: 9 }}>
          {r}
        </div>
      ))}
    </div>
  );
}
function Replies({ text }: { text: string }) {
  return (
    <div className="mono small stack" style={{ gap: 5 }}>
      {runRedis(text).map((l, i) =>
        l.wait ? (
          <div key={i} className="muted">
            {l.text.replace('wait ', '')} seconds go by
          </div>
        ) : (
          <div key={i}>
            <span className="muted" style={{ overflowWrap: 'anywhere' }}>
              &gt; {l.text}
            </span>
            <div style={{ whiteSpace: 'pre-wrap', fontWeight: 640 }}>{l.reply}</div>
          </div>
        ),
      )}
    </div>
  );
}
/** MongoDB and Redis: turn words until the answer is right. */
export function WordsStep({ kind, id, onDone }: PlayProps & { kind: 'mongo' | 'redis'; id: string }) {
  const t = kind === 'mongo' ? mongoTask(id) : redisTask(id);
  const [lines, setLines] = useState(() => toWords(t.src, kind === 'mongo' ? '//' : '#'));
  const [turns, setTurns] = useState(0);
  const [peek, setPeek] = useState(false);
  const [done, setDone] = useState(false);
  const good = useMemo(() => apply(toWords(t.src, kind === 'mongo' ? '//' : '#'), (SOLUTIONS[kind] as unknown as Record<string, Turn[]>)[id]!), [t, kind, id]);
  const [hint, setHint] = useState<number | null>(null);
  const [luck, setLuck] = useState(false);
  const text = toText(lines);
  const got = useMemo(() => (kind === 'mongo' ? runMongo(text, t.look) : null), [kind, text, t]);
  const want = useMemo(() => (kind === 'mongo' ? runMongo(t.want, t.look) : null), [kind, t]);
  const change = (next: typeof lines, shown = false) => {
    setLines(next);
    setTurns(turns + 1);
    setHint(null);
    const r = (kind === 'mongo' ? judgeMongo : judgeRedis)(t, toText(next));
    setLuck(r === 'luck');
    if (r === 'yes') (setDone(true), play('done'), onDone(!shown && turns < 9));
    else play('tap');
  };
  const canSwitch = t.src.split('\n').some((l) => l.startsWith('//'));
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="pcb">
        <WordsView lines={lines} off="//" onChange={done ? undefined : (l) => change(l)} canSwitch={canSwitch} mark={(i) => (i === hint ? 'hint' : '')} />
        <div className="fingers" />
      </div>
      {!done && (
        <p className="small muted">
          Tap an underlined word to change it.{canSwitch && ' Tap a line number to switch that line off or on.'} It runs at once.
        </p>
      )}
      {luck && <div className="note bad">{LUCK}</div>}
      <div className="paper stack">
        <div>
          <div className="row" style={{ marginBottom: 6 }}>
            <Led on={done ? 'ok' : 'bad'} />
            <b>{t.look ? 'The data afterwards' : 'What you get'}</b>
          </div>
          {got ? <Docs {...got} /> : <Replies text={text} />}
        </div>
        {!done && (
          <div>
            <button className="link small" onClick={() => setPeek(!peek)} aria-expanded={peek}>
              {peek ? 'Hide' : 'Compare with'} what it should be
            </button>
            {peek && (want ? <Docs {...want} /> : <Should want={t.want} />)}
          </div>
        )}
      </div>
      {!done && <Help hinted={hint !== null} onHint={() => (setHint(firstWrong(lines, good)), play('tap'))} onShow={() => change(good, true)} />}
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
/** Only the answers, not the commands. Those have to be found. */
function Should({ want }: { want: string }) {
  return (
    <div className="mono small stack" style={{ gap: 5 }}>
      {runRedis(want).map((l, i) => (
        <div key={i} style={{ whiteSpace: 'pre-wrap', fontWeight: l.wait ? undefined : 640 }} className={l.wait ? 'muted' : ''}>
          {l.wait ? `${l.text.replace('wait ', '')} seconds go by` : l.reply}
        </div>
      ))}
    </div>
  );
}
