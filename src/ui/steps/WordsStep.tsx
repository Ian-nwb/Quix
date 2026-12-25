import { useMemo, useState } from 'react';
import { mongoTask } from '../../content/mongo.ts';
import { redisTask } from '../../content/redis.ts';
import { mongoOk, runMongo } from '../../engines/mongo.ts';
import { redisOk, runRedis } from '../../engines/redis.ts';
import { toText, toWords } from '../../engines/words.ts';
import { Arrive, Led, Task, type PlayProps } from '../bits.tsx';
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
  const text = toText(lines);
  const got = useMemo(() => (kind === 'mongo' ? runMongo(text, t.look) : null), [kind, text, t]);
  const want = useMemo(() => (kind === 'mongo' ? runMongo(t.want, t.look) : null), [kind, t]);
  const change = (next: typeof lines) => {
    setLines(next);
    setTurns(turns + 1);
    if ((kind === 'mongo' ? mongoOk : redisOk)(t, toText(next))) (setDone(true), play('done'), onDone(turns < 9));
    else play('tap');
  };
  const canSwitch = t.src.split('\n').some((l) => l.startsWith('//'));
  return (
    <div className="stack">
      <Task title={t.title}>{t.ask}</Task>
      <div className="pcb">
        <WordsView lines={lines} off="//" onChange={done ? undefined : change} canSwitch={canSwitch} />
        <div className="fingers" />
      </div>
      {!done && (
        <p className="small muted">
          Tap an underlined word to change it.{canSwitch && ' Tap a line number to switch that line off or on.'} It runs at once.
        </p>
      )}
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
