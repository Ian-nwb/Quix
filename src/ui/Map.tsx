import { useEffect, useMemo, useRef, useState } from 'react';
import type { Board } from '../content/types.ts';
import { isDue, useSave, type Save } from '../state/save.ts';
import { Board3D, type MapChip } from './board3d.ts';
import { Led } from './bits.tsx';

export function chipStates(b: Board, s: Save, next: string | undefined): MapChip[] {
  return b.chips.map((c) => {
    const k = s.chips[c.id];
    return { id: c.id, title: c.title, boss: c.boss, state: k ? (isDue(k) ? 'due' : 'on') : c.id === next ? 'now' : 'off' };
  });
}
const WORD = { on: 'on', due: 'needs a refresh', now: 'next', off: 'off' };

export function BoardMap({ board, next, night, awake, onOpen, onSwipe }: { board: Board; next?: string; night: boolean; awake: boolean; onOpen: (id: string) => void; onSwipe: (d: number) => void }) {
  const save = useSave();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const three = useRef<Board3D | null>(null);
  const labels = useRef<(HTMLButtonElement | null)[]>([]);
  const [flat, setFlat] = useState(false);
  const shown = useRef('');
  const swipe = useRef(onSwipe);
  swipe.current = onSwipe;
  const chips = useMemo(() => chipStates(board, save, next), [board, save, next]);
  const focus = Math.max(0, chips.findIndex((c) => c.state === 'now' || c.state === 'due'));

  useEffect(() => {
    if (!canvas.current) return;
    let b: Board3D;
    try {
      b = new Board3D(canvas.current);
    } catch {
      return setFlat(true);
    }
    three.current = b;
    b.onPlace = (at) =>
      at.forEach((p, i) => {
        const el = labels.current[i];
        if (!el) return;
        const right = i % 2 === 1;
        el.style.transform = `translate(${p.x}px, ${p.y}px) translate(${right ? '-100%' : '0'}, 0)`;
        el.style.visibility = p.show ? 'visible' : 'hidden';
      });
    const ro = new ResizeObserver(() => b.resize());
    ro.observe(box.current!);
    return () => (ro.disconnect(), b.dispose(), void (three.current = null));
  }, []);
  useEffect(() => {
    // The names are printed on the board, so the font has to be there first.
    let gone = false;
    void document.fonts.load("700 40px 'Recursive Variable'").finally(() => {
      if (gone) return;
      three.current?.show(chips, board.title, board.mask[night ? 1 : 0], night, focus, shown.current !== board.id);
      shown.current = board.id;
    });
    return () => void (gone = true);
  }, [chips, board, night, focus]);
  useEffect(() => (awake ? three.current?.wake() : three.current?.pause()), [awake]);

  useEffect(() => {
    const el = box.current;
    if (!el || flat) return;
    let [y, x0, y0] = [0, 0, 0];
    let moved = 0;
    let down = false;
    const start = (e: PointerEvent) => (([y, x0, y0] = [e.clientY, e.clientX, e.clientY]), (moved = 0), (down = true));
    const move = (e: PointerEvent) => {
      if (!down) return;
      const d = e.clientY - y;
      y = e.clientY;
      moved = Math.max(moved, Math.hypot(e.clientX - x0, e.clientY - y0));
      if (moved > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      if (moved > 6) three.current?.drag(d);
    };
    const end = (e: PointerEvent) => {
      const dx = e.clientX - x0;
      if (down && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.6) swipe.current(dx < 0 ? 1 : -1);
      else if (down && moved > 6) three.current?.fling();
      down = false;
    };
    // A drag that ends on a label is no tap.
    const click = (e: MouseEvent) => moved > 6 && (e.stopPropagation(), e.preventDefault());
    const wheel = (e: WheelEvent) => (e.preventDefault(), three.current?.wheel(e.deltaY));
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', click, true);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', start);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      el.removeEventListener('click', click, true);
      el.removeEventListener('wheel', wheel);
    };
  }, [flat]);

  if (flat)
    return (
      <div className="scroll" style={{ paddingTop: 76, paddingBottom: 90 }}>
        <div className="wrap" style={{ gap: 8 }}>
          {board.chips.map((c, i) => (
            <button key={c.id} className="item" onClick={() => onOpen(c.id)}>
              <Led on={({ on: 'ok', due: 'wait', now: 'wait', off: '' } as const)[chips[i]!.state]} />
              <span className="grow">
                <b>{c.title}</b>
                <br />
                <span className="small muted">{c.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  return (
    <div className="map" ref={box}>
      <canvas ref={canvas} />
      {board.chips.map((c, i) => (
        <button key={c.id} ref={(el) => void (labels.current[i] = el)} className={`map-label ${i % 2 ? 'right' : ''} ${chips[i]!.state === 'now' ? 'now' : ''}`} style={{ visibility: 'hidden' }} onClick={() => onOpen(c.id)} onFocus={(e) => e.target.matches(':focus-visible') && three.current?.goTo(i)} data-chip={c.id}>
          <b>{c.title}</b>
          <small>{c.sub}</small>
          <span className="sr">{WORD[chips[i]!.state]}</span>
        </button>
      ))}
    </div>
  );
}
