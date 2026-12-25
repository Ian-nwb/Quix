import type { Play } from '../App.tsx';
import { replays, type Board, type Chip, type Step } from '../content/index.ts';
import { charge, isDue, learned, useSave } from '../state/save.ts';

const MANY = 5;
/** One exercise that is good for repeating. Things that change every time are better than things that stay the same. */
function pick(c: Chip): Step | undefined {
  const all = replays(c);
  const fresh = all.filter((s) => ['fix', 'lab', 'build', 'gate', 'trace'].includes(s.t));
  const from = fresh.length && Math.random() < 0.75 ? fresh : all;
  return from[Math.floor(Math.random() * from.length)];
}
export function Rounds({ boards, onPlay, onOpen }: { boards: Board[]; onPlay: (p: Play) => void; onOpen: (c: Chip) => void }) {
  const save = useSave();
  const all = boards.flatMap((b) => b.chips).filter((c) => save.chips[c.id] && replays(c).length);
  const known = all.map((c) => ({ c, k: save.chips[c.id]!, p: charge(save.chips[c.id]!) })).sort((a, b) => a.k.due - b.k.due);
  const due = known.filter((x) => isDue(x.k));
  const go = (list: typeof known) => {
    // Different subjects in turn are harder than one after the other, and that is why more of it stays.
    const now = [...list].slice(0, MANY).sort(() => Math.random() - 0.5);
    onPlay({
      title: 'The round',
      steps: now.map((x) => pick(x.c)!),
      finish: 'End of the round',
      onEnd: (ok) => now.forEach((x, i) => learned(x.c.id, ok[i] ?? false)),
    });
  };
  const wait = known[0] ? Math.max(1, Math.ceil((known[0].k.due - Date.now()) / 3_600_000)) : 0;
  if (!known.length)
    return (
      <div className="paper stack">
        <h2>Nothing to look after yet</h2>
        <p>Every chip that you switch on is charged. The charge goes down with time, just like memory does. Shortly before it is empty, the chip shows up here for one more exercise, and after that it lasts longer.</p>
        <p>Switch on your first chip, and come back tomorrow.</p>
      </div>
    );
  return (
    <>
      <div className="pcb stack">
        <h2>{due.length ? `${due.length} ${due.length === 1 ? 'chip is' : 'chips are'} running low` : 'Everything is charged'}</h2>
        <p>
          {due.length
            ? 'One exercise each, mixed up, with new numbers. It goes well: the pause gets longer. It does not: the chip comes back sooner.'
            : `The next one is due in ${wait < 36 ? `${wait} ${wait === 1 ? 'hour' : 'hours'}` : `${Math.round(wait / 24)} days`}. You can go round now if you want.`}
        </p>
        <button className="btn wide" onClick={() => go(due.length ? due : known)} data-round>
          {due.length ? `Make the round (${Math.min(MANY, due.length)})` : 'Go round anyway'}
        </button>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {known.map(({ c, p }) => (
          <button key={c.id} className="item" onClick={() => onOpen(c)}>
            <span className="grow">
              <span className="row apart">
                <b>{c.title}</b>
                <span className="small muted">{p <= 0 ? 'empty' : `${Math.round(p * 100)}%`}</span>
              </span>
              <span className="bar" style={{ display: 'block', marginTop: 6 }}>
                <i style={{ width: `${Math.max(3, p * 100)}%`, background: p <= 0 ? 'var(--bad)' : p < 0.35 ? 'var(--gold-2)' : 'var(--ok)' }} />
              </span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
