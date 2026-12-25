import { useEffect, useRef, useState, type ReactNode } from 'react';
import { replays, type Board, type Chip, type Step } from '../content/index.ts';
import type { Play } from '../App.tsx';
import { change, charge, forget, fromText, isDue, learned, toText, uptime, useSave } from '../state/save.ts';
import { Icon, Led, Text } from './bits.tsx';
import { Sheet } from './Lesson.tsx';

export function Bottom({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label={label} tabIndex={-1} ref={ref}>
        {children}
      </div>
    </div>
  );
}

const KIND: Record<Step['t'], string> = {
  say: 'explained',
  lab: 'do it by hand',
  trace: 'play the processor',
  fix: 'repair it',
  build: 'put it together',
  gate: 'answer requests',
  sql: 'repair a query',
  index: 'choose an index',
  guard: 'set the rules',
  race: 'check every order',
  order: 'find the order',
  sort: 'sort it',
  dial: 'work it out',
  system: 'build a system',
  outage: 'end an outage',
  mongo: 'repair a MongoDB query',
  redis: 'repair Redis commands',
  patch: 'repair real code',
};
export const inside = (c: Chip): string => [...new Set(c.steps.filter((s) => s.t !== 'say').map((s) => KIND[s.t]))].join(', ');

export function ChipSheet({ chip, onClose, onStart, onProve }: { chip: Chip; onClose: () => void; onStart: (c: Chip) => void; onProve: (c: Chip) => void }) {
  const save = useSave();
  const k = save.chips[chip.id];
  const open = save.open[chip.id];
  return (
    <Bottom label={chip.title} onClose={onClose}>
      <div className="stack">
        <div>
          <h2 style={{ fontSize: 25 }}>{chip.title}</h2>
          <p className="muted">{chip.sub}</p>
        </div>
        <p>
          <span className="muted">What you will do:</span> {inside(chip)}.
        </p>
        {k ? (
          <>
            <button className="btn wide" onClick={() => onProve(chip)}>
              Practise it with new numbers
            </button>
            <button className="btn plain wide" onClick={() => onStart(chip)}>
              Read it again
            </button>
            <Sheet chip={chip} />
          </>
        ) : (
          <>
            <button className="btn wide" onClick={() => onStart(chip)} data-start>
              {open ? 'Go on' : 'Start'}
            </button>
            <button className="btn plain wide" onClick={() => onProve(chip)}>
              I know this. Only the exercises
            </button>
          </>
        )}
      </div>
    </Bottom>
  );
}

export function Rack({ boards, at, onClose, onShow, onPlay }: { boards: Board[]; at: string; onClose: () => void; onShow: (id: string) => void; onPlay: (p: Play) => void }) {
  const save = useSave();
  const prove = (b: Board) => {
    const left = b.chips.filter((c) => !save.chips[c.id] && replays(c).length);
    const picks = left.map((c) => {
      const r = replays(c);
      return r[Math.floor(Math.random() * r.length)]!;
    });
    onPlay({ title: b.title, steps: picks, finish: 'Done', mask: b.mask, onEnd: (ok) => ok.forEach((x, i) => x && learned(left[i]!.id, true)) });
  };
  return (
    <Bottom label="All boards" onClose={onClose}>
      <div className="stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 25 }}>All boards</h2>
        <p className="small muted">They build on each other, but nothing is locked. Start wherever you like.</p>
        {boards.map((b) => {
          const on = b.chips.filter((c) => save.chips[c.id]).length;
          return (
            <div key={b.id} className="item" style={b.id === at ? { boxShadow: '0 0 0 2.5px var(--gold)' } : { background: 'var(--paper-2)' }}>
              <button className="grow" style={{ textAlign: 'left' }} onClick={() => onShow(b.id)} data-board={b.id}>
                <b>{b.title}</b>
                <br />
                <span className="small muted">{b.sub}</span>
                <span className="bar" style={{ display: 'block', marginTop: 7 }}>
                  <i style={{ width: `${b.chips.length ? (on / b.chips.length) * 100 : 0}%` }} />
                </span>
              </button>
              {on < b.chips.length && b.chips.length > 0 && (
                <button className="link small" onClick={() => prove(b)} aria-label={`${b.title}: prove that you know it`}>
                  Prove it
                </button>
              )}
              {on > 0 && on === b.chips.length && <Led on="ok" />}
            </div>
          );
        })}
        <p className="small muted">"Prove it" gives you one exercise from each chip that is still off. What you solve without help is switched on.</p>
      </div>
    </Bottom>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const [sure, setSure] = useState(false);
  const learnt = Object.values(save.chips);
  return (
    <Bottom label="Settings" onClose={onClose}>
      <div className="stack">
        <div className="row apart">
          <h2 style={{ fontSize: 25 }}>Settings</h2>
          <button className="iconbtn" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="row apart">
          <span>Light</span>
          <div className="row" style={{ gap: 4 }}>
            {(['auto', 'day', 'night'] as const).map((t) => (
              <button key={t} className="opt" aria-pressed={save.theme === t} onClick={() => change(() => ({ theme: t }))}>
                {t === 'auto' ? 'like the phone' : t}
              </button>
            ))}
          </div>
        </div>
        <div className="row apart">
          <span>Sounds</span>
          <button className="opt" aria-pressed={save.sound} onClick={() => change((s) => ({ sound: !s.sound }))}>
            {save.sound ? 'on' : 'off'}
          </button>
        </div>
        <table className="plain-table">
          <tbody>
            <tr>
              <td>Chips on</td>
              <td>{learnt.length}</td>
            </tr>
            <tr>
              <td>Fully charged</td>
              <td>{learnt.filter((k) => !isDue(k) && charge(k) > 0.5).length}</td>
            </tr>
            <tr>
              <td>Days in a row</td>
              <td>{uptime(save)}</td>
            </tr>
          </tbody>
        </table>
        <div className="stack" style={{ gap: 8 }}>
          <b>Take it to another phone</b>
          <p className="small muted">There is no account. Copy this text and paste it over there.</p>
          <div className="row">
            <button className="btn plain small" onClick={() => void navigator.clipboard.writeText(toText()).then(() => setSaid('Copied.'), () => (setText(toText()), setSaid('Copy it from the field below.')))}>
              Copy my progress
            </button>
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a copied progress here" rows={2} aria-label="Copied progress" />
          {text && (
            <button className="btn plain small" onClick={() => (fromText(text) ? (setSaid('Loaded.'), setText('')) : setSaid('That is not a text from Quix.'))}>
              Load it
            </button>
          )}
          {said && <p className="small">{said}</p>}
        </div>
        <button className="link small" style={{ textAlign: 'left' }} onClick={() => (sure ? (forget(), onClose()) : setSure(true))}>
          {sure ? 'Tap again to really delete everything' : 'Delete my progress and start again'}
        </button>
        <p className="small muted">
          <Text>Quix needs no internet, has no ads and sends nothing anywhere. Everything that you do stays on this phone.</Text>
        </p>
      </div>
    </Bottom>
  );
}
