import { useMemo, useState } from 'react';
import { labById } from '../../labs/index.ts';
import { seeded } from '../../lang/edit.ts';
import { Arrive, Help, Task, type PlayProps } from '../bits.tsx';
import { Scene } from '../Scene.tsx';
import { play } from '../sound.ts';

export function LabStep({ id, seed, onDone }: PlayProps & { id: string }) {
  const lab = labById(id);
  const first = useMemo(() => lab.start(seeded(seed)), [lab, seed]);
  const [s, setS] = useState(first);
  const [wrong, setWrong] = useState<{ id: string; why: string; n: number } | null>(null);
  const [slips, setSlips] = useState(0);
  /** Wrong moves on this question. In labs where nothing is wrong, all moves count. */
  const [here, setHere] = useState(0);
  const done = lab.done(s);
  const scene = lab.scene(s);
  const tap = (move: string, extra = 0) => {
    if (extra) setSlips((x) => x + extra);
    if (done) return;
    if (!lab.free?.(s, move) && !lab.right(s).includes(move)) {
      play('bad');
      setSlips(slips + 1);
      setHere(here + 1);
      setWrong({ id: move, why: lab.why(s, move), n: slips + 1 });
      return;
    }
    const n = lab.next(s, move);
    setHere(lab.free?.(s, move) ? here + 0.15 : 0);
    setWrong(null);
    setS(n);
    if (lab.done(n)) (play('done'), onDone(slips + extra < 4));
    else play('good');
  };
  return (
    <div className="stack">
      <Task title={lab.title}>{done ? '' : 'You are the machine now. Tap the right thing.'}</Task>
      <div className="pcb">
        <Scene scene={scene} onTap={done ? undefined : (x) => tap(x)} wrong={wrong?.id} />
      </div>
      {!done && (
        <div className="paper stack" aria-live="polite">
          <div className="ask">{lab.ask(s)}</div>
          {scene.buttons && scene.buttons.length > 0 && (
            <div className={`choices ${scene.buttons.every((b) => b.text.length < 17) ? 'two' : ''}`}>
              {scene.buttons.map((b) => (
                <button key={b.id} className={`choice ${wrong?.id === b.id ? 'wrong' : ''}`} onClick={() => tap(b.id)} data-id={b.id}>
                  {b.text}
                </button>
              ))}
            </div>
          )}
          {wrong && (
            <Arrive on={wrong.n}>
              <div className="note bad">{wrong.why}</div>
            </Arrive>
          )}
          {here >= 2 && lab.right(s).length > 0 && <Help hinted onShow={() => tap(lab.right(s)[0]!, 2)} />}
        </div>
      )}
      {done && (
        <Arrive>
          <div className="paper">
            <div className="note ok">{lab.end(s)}</div>
          </div>
        </Arrive>
      )}
    </div>
  );
}
