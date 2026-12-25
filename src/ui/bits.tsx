import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/** Bold with two stars, code with backticks. Nothing else is needed. */
export function Text({ children }: { children: string }) {
  return (
    <>
      {children.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((x, i) =>
        x.startsWith('**') ? <strong key={i}>{x.slice(2, -2)}</strong> : x.startsWith('`') ? <code key={i}>{x.slice(1, -1)}</code> : x,
      )}
    </>
  );
}

const PATHS: Record<string, string> = {
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 6l-6 6 6 6M20 12H9',
  right: 'M9 6l6 6-6 6M4 12h11',
  board: 'M4 4h16v16H4zM8 9v6h5M16 8h.01M16 15h.01',
  rounds: 'M4 12a8 8 0 0 1 14-5l2 2M20 5v4h-4M20 12a8 8 0 0 1-14 5l-2-2M4 19v-4h4',
  bench: 'M14 6a4 4 0 0 0 5 5l-9 9-4-4 9-9M4 20l2-2',
  notes: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3',
  gear: 'M4 7h7M17 7h3M14 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4 17h3M13 17h7M10 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  play: 'M7 5l12 7-12 7z',
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.300 1 2.100h5c0-.8.400-1.600 1-2.100A6 6 0 0 0 12 3z',
  take: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
};
export const Icon = ({ name, size = 24 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

/** Scrolls to something when it appears. */
export function Arrive({ children, on }: { children: ReactNode; on?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [on]);
  return <div ref={ref}>{children}</div>;
}
/** A long line goes on below, a little further in. So nothing hides to the right of a phone. */
export const hang = (text: string | number): CSSProperties => {
  const n = (typeof text === 'number' ? text : /^[ \t]*/.exec(text)![0].replaceAll('\t', '    ').length) + 3;
  return { paddingLeft: `${n}ch`, textIndent: `-${n}ch` };
};
/** The choices for what is selected. They stay in sight, however long the code is. */
export function Dial({ children, on, plain }: { children: ReactNode; on: unknown; plain?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const it = ref.current?.parentElement?.querySelector<HTMLElement>('.knob.sel, .ln.at');
    if (!it) return;
    it.style.scrollMarginBottom = `${ref.current!.offsetHeight + 26}px`;
    it.scrollIntoView({ block: 'nearest' });
  }, [on]);
  return (
    <div ref={ref} className={`dialbox ${plain ? '' : 'mono'}`}>
      {children}
    </div>
  );
}
/** First a hint, then the solution. Nobody has to give up in the middle of a lesson. */
export const Help = ({ hinted, onHint, onShow }: { hinted: boolean; onHint?: () => void; onShow: () => void }) => (
  <button className="btn plain small" style={{ justifySelf: 'start' }} onClick={hinted || !onHint ? onShow : onHint} data-help>
    <Icon name="hint" size={18} /> {hinted || !onHint ? 'Show me' : 'Hint'}
  </button>
);
export const LUCK = 'It fits, but only by chance. If there were other data in there, this answer would be wrong. Read the task once more.';
export const Led = ({ on }: { on: 'ok' | 'bad' | 'wait' | '' }) => <span className={`led ${on}`} aria-hidden="true" />;

/** What every exercise gets and gives. */
export interface PlayProps {
  seed: number;
  /** Call it once when it is solved. "Clean" means without the solution being shown. */
  onDone: (clean: boolean) => void;
}
export function Task({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="task">
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}
