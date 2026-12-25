import { useState } from 'react';
import type { Play } from '../App.tsx';
import { FUNS } from '../content/code/index.ts';
import { DIALS } from '../content/dials.ts';
import { LEVELS } from '../content/levels.ts';
import { ORDERS } from '../content/orders.ts';
import { SORTS } from '../content/sorts.ts';
import { MONGO_TASKS } from '../content/mongo.ts';
import { OUTAGES } from '../content/outages.ts';
import { RACES } from '../content/races.ts';
import { REDIS_TASKS } from '../content/redis.ts';
import { GUARD_TASKS, INDEX_TASKS, SQL_TASKS } from '../content/sql.ts';
import { TOPICS, type Topic } from '../content/interview/index.ts';
import { FRAMES, LANG_PATCHES } from '../content/tracks/index.ts';
import { LANGS } from '../lang/print.ts';
import type { Step } from '../content/types.ts';
import { GATES } from '../engines/gate.ts';
import { LABS } from '../labs/index.ts';
import { Icon } from './bits.tsx';

interface Shelf {
  name: string;
  say: string;
  items: { title: string; step: Step }[];
}
const SHELVES: Shelf[] = [
  { name: 'Repair', say: 'A working function with a new bug every time', items: FUNS.map((f) => ({ title: f.title, step: { t: 'fix', id: f.id } })) },
  { name: 'Put together', say: 'All lines are there, but none is in its place', items: FUNS.filter((f) => f.src.split('\n').length > 5 && f.src.split('\n').length < 14).map((f) => ({ title: f.title, step: { t: 'build', id: f.id } })) },
  { name: 'Play the processor', say: 'Go through the code line by line in your head', items: FUNS.filter((f) => f.hand).map((f) => ({ title: f.title, step: { t: 'trace', id: f.id } })) },
  { name: 'Labs', say: 'Be the machine yourself', items: LABS.map((l) => ({ title: l.title, step: { t: 'lab', id: l.id } })) },
  { name: 'The gate', say: 'Answer requests with the right status code', items: GATES.map((g) => ({ title: g.title, step: { t: 'gate', id: g.id } })) },
  { name: 'SQL', say: 'Queries, indexes and rules on a real database', items: [...SQL_TASKS.map((t) => ({ title: t.title, step: { t: 'sql', id: t.id } as Step })), ...INDEX_TASKS.map((t) => ({ title: t.title, step: { t: 'index', id: t.id } as Step })), ...GUARD_TASKS.map((t) => ({ title: t.title, step: { t: 'guard', id: t.id } as Step }))] },
  { name: 'MongoDB', say: 'Documents and pipelines', items: MONGO_TASKS.map((t) => ({ title: t.title, step: { t: 'mongo', id: t.id } })) },
  { name: 'Redis', say: 'Commands for caches, locks, limits and lines', items: REDIS_TASKS.map((t) => ({ title: t.title, step: { t: 'redis', id: t.id } })) },
  { name: 'Dials', say: 'Turn the numbers until the system holds', items: Object.entries(DIALS).map(([id, t]) => ({ title: t.title, step: { t: 'dial', id } })) },
  { name: 'Sorting', say: 'What belongs where, and why?', items: Object.entries(SORTS).map(([id, t]) => ({ title: t.title, step: { t: 'sort', id } })) },
  { name: 'Right order', say: 'What has to happen first?', items: Object.entries(ORDERS).map(([id, t]) => ({ title: t.title, step: { t: 'order', id } })) },
  { name: 'Races', say: 'Find the order that breaks it, then the cure', items: RACES.map((t) => ({ title: t.title, step: { t: 'race', id: t.id } })) },
  { name: 'Load tests', say: 'Build a system that survives', items: LEVELS.map((t) => ({ title: t.title, step: { t: 'system', id: t.id } })) },
  { name: 'Real code', say: 'Seven languages and eleven frameworks', items: [...Object.entries(LANG_PATCHES).flatMap(([l, list]) => list.map((p) => ({ title: `${LANGS.find((x) => x.id === l)!.name}: ${p.title}`, step: { t: 'patch', id: p.id } as Step }))), ...FRAMES.flatMap((f) => f.patches.map((p) => ({ title: `${f.name}: ${p.title}`, step: { t: 'patch', id: p.id } as Step })))] },
  { name: 'Interview questions', say: 'Answer out loud, then see what counts', items: (Object.keys(TOPICS) as Topic[]).map((t) => ({ title: TOPICS[t], step: { t: 'ask', topics: [t], n: 3 } })) },
  { name: 'Outages', say: 'Find the cause while the clock is running', items: OUTAGES.map((t) => ({ title: t.title, step: { t: 'outage', id: t.id } })) },
];

export function Bench({ onPlay }: { onPlay: (p: Play) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const go = (x: { title: string; step: Step }) => onPlay({ title: x.title, steps: [x.step], finish: 'Back to the bench' });
  return (
    <>
      <div>
        <h1 className="big">The bench</h1>
        <p className="muted">Everything in here, in any order, as often as you like.</p>
      </div>
      {SHELVES.map((s) => (
        <div key={s.name} className="paper" style={{ padding: 0 }}>
          <button className="row" style={{ width: '100%', padding: '13px 16px', textAlign: 'left' }} aria-expanded={open === s.name} onClick={() => setOpen(open === s.name ? null : s.name)} data-shelf={s.name}>
            <span className="grow">
              <b>{s.name}</b> <span className="small muted">{s.items.length}</span>
              <br />
              <span className="small muted">{s.say}</span>
            </span>
            <Icon name={open === s.name ? 'up' : 'down'} />
          </button>
          {open === s.name && (
            <div className="stack" style={{ gap: 2, padding: '0 8px 10px' }}>
              <button className="btn small" style={{ margin: '2px 8px 8px' }} onClick={() => go(s.items[Math.floor(Math.random() * s.items.length)]!)}>
                Surprise me
              </button>
              {s.items.map((x) => (
                <button key={x.step.t + x.title} className="pickrow" onClick={() => go(x)}>
                  {x.title}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
