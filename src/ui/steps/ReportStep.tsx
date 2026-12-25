import { useEffect, useMemo } from 'react';
import { boardsOf, type Step } from '../../content/index.ts';
import { TOPICS, type Topic } from '../../content/interview/index.ts';
import { useSave } from '../../state/save.ts';
import { Led, type PlayProps } from '../bits.tsx';
import { play } from '../sound.ts';
import { talk } from './AskStep.tsx';

const ROUND: Partial<Record<Step['t'], string>> = { fix: 'Reading and repairing code', build: 'Putting code together', trace: 'Running code in your head', sql: 'SQL', index: 'Indexes', system: 'Designing a system', outage: 'The outage', race: 'Things at the same time', patch: 'Real code', gate: 'Status codes', lab: 'By hand' };

/** What an interviewer would write down afterwards. */
export function ReportStep({ steps, ok, onDone }: PlayProps & { steps: Step[]; ok: Record<number, boolean> }) {
  const save = useSave();
  useEffect(() => (play('done'), onDone(true)), []);
  const rows = useMemo(() => {
    const by = new Map<string, number[]>();
    const asks = steps.filter((s) => s.t === 'ask').reduce((n, s) => n + (s as { n: number }).n, 0);
    const mine = talk.slice(-asks);
    for (const { q, score } of mine) by.set(TOPICS[q.topic as Topic], [...(by.get(TOPICS[q.topic as Topic]) ?? []), score]);
    steps.forEach((s, i) => ROUND[s.t] && i in ok && by.set(ROUND[s.t]!, [...(by.get(ROUND[s.t]!) ?? []), ok[i] ? 1 : 0.35]));
    const list = [...by].map(([name, v]) => ({ name, k: v.reduce((a, b) => a + b, 0) / v.length }));
    return { list, weak: mine.filter((x) => x.score < 0.6).flatMap((x) => x.q.chips) };
  }, [steps, ok]);
  const all = rows.list.reduce((a, r) => a + r.k, 0) / Math.max(1, rows.list.length);
  const chips = boardsOf(save).flatMap((b) => b.chips.map((c) => ({ c, b })));
  const back = [...new Set(rows.weak)].flatMap((id) => chips.filter((x) => x.c.id === id)).slice(0, 7);
  return (
    <div className="stack">
      <div className="pcb" style={{ textAlign: 'center', padding: 24 }}>
        <div className="muted">After the interview</div>
        <h2 style={{ fontSize: 30, margin: '6px 0' }}>{all >= 0.8 ? 'We would like to have you' : all >= 0.6 ? 'A good conversation, with gaps' : 'Not yet, but you know where to work'}</h2>
        <p>{Math.round(all * 100)} of 100</p>
      </div>
      <div className="paper stack">
        {rows.list.map((r) => (
          <div key={r.name}>
            <div className="row apart">
              <span className="row" style={{ gap: 4 }}>
                <Led on={r.k >= 0.75 ? 'ok' : r.k >= 0.5 ? 'wait' : 'bad'} />
                {r.name}
              </span>
              <b className="mono">{Math.round(r.k * 100)}</b>
            </div>
          </div>
        ))}
      </div>
      {back.length > 0 && (
        <div className="paper stack" style={{ gap: 8 }}>
          <b>Go through these again</b>
          {back.map(({ c, b }) => (
            <div key={c.id}>
              {c.title} <span className="small muted">on the board "{b.title}"</span>
            </div>
          ))}
        </div>
      )}
      <p className="small muted">You judge your own answers here, so be strict. A real interviewer cannot see what you meant, only what you said.</p>
    </div>
  );
}
