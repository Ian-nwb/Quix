import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { boardsOf, replays, type Chip, type Step } from './content/index.ts';
import { change, getSave, isDue, learned, useSave, type Save } from './state/save.ts';
import { useBack } from './ui/back.ts';
import { paintBars } from './ui/bars.ts';
import { Icon } from './ui/bits.tsx';
import { Bench } from './ui/Bench.tsx';
import { Lesson, Player } from './ui/Lesson.tsx';
import { Notes } from './ui/Notes.tsx';
import { Rounds } from './ui/Rounds.tsx';
import { ChipSheet, Choose, Rack, Settings } from './ui/Sheets.tsx';
import { Intro } from './ui/Intro.tsx';

const BoardMap = lazy(() => import('./ui/Map.tsx').then((m) => ({ default: m.BoardMap })));

export interface Play {
  title: string;
  steps: Step[];
  finish: string;
  mask?: [string, string];
  onEnd?: (clean: boolean[]) => void;
}
type Tab = 'board' | 'rounds' | 'bench' | 'notes';
const TABS: [Tab, string, string][] = [
  ['board', 'Board', 'board'],
  ['rounds', 'Rounds', 'rounds'],
  ['bench', 'Bench', 'bench'],
  ['notes', 'Notes', 'notes'],
];
const dark = matchMedia('(prefers-color-scheme: dark)');

export const nextChip = (s: Save): Chip | undefined => {
  const all = boardsOf(s).flatMap((b) => b.chips);
  // Whoever starts in the middle goes on from there, and comes back to the gaps later.
  const last = all.findLastIndex((c) => s.chips[c.id]);
  return all.slice(last + 1).find((c) => !s.chips[c.id]) ?? all.find((c) => !s.chips[c.id]);
};

export function App() {
  const save = useSave();
  const [tab, setTab] = useState<Tab>('board');
  const [lesson, setLesson] = useState<Chip | null>(null);
  const [run, setRun] = useState<(Play & { seed: number }) | null>(null);
  const [sheet, setSheet] = useState<Chip | 'rack' | 'settings' | 'choose' | null>(null);
  const [sys, setSys] = useState(dark.matches);
  const boards = useMemo(() => boardsOf(save), [save.track, save.frame]);
  const next = nextChip(save);
  const [at, setAt] = useState(() => Math.max(0, boards.findIndex((b) => b.chips.some((c) => c.id === next?.id))));
  const board = boards[Math.min(at, boards.length - 1)]!;
  const night = save.theme === 'night' || (save.theme === 'auto' && sys);
  const due = Object.values(save.chips).filter((k) => isDue(k)).length;

  useEffect(() => {
    const f = () => setSys(dark.matches);
    dark.addEventListener('change', f);
    return () => dark.removeEventListener('change', f);
  }, []);
  useEffect(() => paintBars(night), [night]);
  useBack(!!sheet, () => setSheet(null));
  useBack(!!lesson, () => setLesson(null));
  useBack(!!run, () => setRun(null));
  useBack(tab !== 'board' && !lesson && !run && !sheet, () => setTab('board'));

  const start = (c: Chip) => (setSheet(null), setLesson(c));
  const play = (p: Play) => (setSheet(null), setRun({ ...p, seed: Math.floor(Math.random() * 1e6) }));
  const prove = (c: Chip) =>
    play({
      title: c.title,
      steps: replays(c),
      finish: 'Done',
      mask: boards.find((b) => b.chips.includes(c))?.mask,
      onEnd: (r) => learned(c.id, r.every(Boolean)),
    });
  // The list may have changed a moment ago, so it is read anew.
  const show = (id: string) => (setAt(Math.max(0, boardsOf(getSave()).findIndex((b) => b.id === id))), setSheet(null), setTab('board'));
  const swipe = (d: number) => setAt(Math.max(0, Math.min(boards.length - 1, at + d)));
  const busy = !!lesson || !!run;
  const here = board.chips.filter((c) => save.chips[c.id]).length;
  const goal = board.chips.some((c) => c.id === next?.id) ? next : (board.chips.find((c) => !save.chips[c.id]) ?? next);

  if (!save.met) return <Intro onStart={() => change(() => ({ met: true }))} />;
  return (
    <>
      <div className="app" inert={busy || !!sheet}>
        <div className="view" hidden={tab !== 'board'}>
          <Suspense>
            <BoardMap board={board} next={goal?.id} night={night} awake={tab === 'board' && !busy} onOpen={(id) => setSheet(board.chips.find((c) => c.id === id)!)} onSwipe={swipe} />
          </Suspense>
          <header className="map-head">
            <button className="iconbtn" aria-label="All boards" onClick={() => setSheet('rack')}>
              <Icon name="list" />
            </button>
            <div className="grow" style={{ textAlign: 'center' }}>
              <h1>{board.title}</h1>
              <div className="small muted">
                {here} of {board.chips.length} chips on
              </div>
            </div>
            <button className="iconbtn" aria-label="Settings" onClick={() => setSheet('settings')}>
              <Icon name="gear" />
            </button>
          </header>
          {goal && (
            <div className="map-go">
              {/* All concepts are on: now it is time to choose. */}
              {!save.track && goal.id.startsWith('iv-') ? (
                <button className="btn wide" onClick={() => setSheet('choose')} data-choose>
                  Choose your language
                </button>
              ) : (
                <button className="btn wide" onClick={() => start(goal)} data-go-on>
                  {save.open[goal.id] ? 'Go on with' : 'Next'}: {goal.title}
                </button>
              )}
            </div>
          )}
        </div>
        {tab !== 'board' && (
          <div className="view">
            <div className="scroll" key={tab}>
              <div className="wrap">
                {tab === 'rounds' && <Rounds boards={boards} onPlay={play} onOpen={setSheet} />}
                {tab === 'bench' && <Bench onPlay={play} />}
                {tab === 'notes' && <Notes boards={boards} onOpen={setSheet} />}
              </div>
            </div>
          </div>
        )}
        <nav className="tabs">
          {TABS.map(([id, name, icon]) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <Icon name={icon} />
              {name}
              {id === 'rounds' && due > 0 && <i aria-label={`${due} due`}>{due}</i>}
            </button>
          ))}
        </nav>
      </div>
      {lesson && (
        <Lesson
          key={lesson.id}
          chip={lesson}
          mask={boards.find((b) => b.chips.includes(lesson))?.mask}
          onClose={() => setLesson(null)}
          onPower={() => {
            setLesson(null);
            const n = nextChip(getSave());
            const i = boards.findIndex((b) => b.chips.some((c) => c.id === n?.id));
            if (i > at && board.chips.every((c) => getSave().chips[c.id])) setAt(i);
          }}
        />
      )}
      {run && (
        <Player
          key={run.seed}
          mask={run.mask}
          steps={run.steps}
          title={run.title}
          seed={run.seed}
          finish={run.finish}
          onClose={() => setRun(null)}
          onEnd={(c) => {
            run.onEnd?.(c);
            setRun(null);
          }}
        />
      )}
      {sheet === 'rack' && <Rack boards={boards} at={board.id} onClose={() => setSheet(null)} onShow={show} onPlay={play} onChoose={() => setSheet('choose')} />}
      {sheet === 'choose' && <Choose onClose={() => setSheet(null)} onShow={show} />}
      {sheet === 'settings' && <Settings onClose={() => setSheet(null)} onChoose={() => setSheet('choose')} />}
      {sheet && typeof sheet === 'object' && <ChipSheet chip={sheet} onClose={() => setSheet(null)} onStart={start} onProve={prove} />}
    </>
  );
}
