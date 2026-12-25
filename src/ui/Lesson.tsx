import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { Chip, Step } from '../content/types.ts';
import { change, count, getSave, learned } from '../state/save.ts';
import { Arrive, Icon, Text } from './bits.tsx';
import { Figure } from './Fig.tsx';
import { play } from './sound.ts';
import { AskStep } from './steps/AskStep.tsx';
import { FixStep } from './steps/FixStep.tsx';
import { GateStep } from './steps/GateStep.tsx';
import { LabStep } from './steps/LabStep.tsx';
import { OutageStep } from './steps/OutageStep.tsx';
import { PatchStep } from './steps/PatchStep.tsx';
import { RaceStep } from './steps/RaceStep.tsx';
import { ReportStep } from './steps/ReportStep.tsx';
import { DialStep, OrderStep, SortStep } from './steps/Small.tsx';
import { SystemStep } from './steps/SystemStep.tsx';
import { TraceStep } from './steps/TraceStep.tsx';


// Databases are big. They are only loaded when somebody needs one.
const SqlStep = lazy(() => import('./steps/SqlSteps.tsx').then((m) => ({ default: m.SqlStep })));
const IndexStep = lazy(() => import('./steps/SqlSteps.tsx').then((m) => ({ default: m.IndexStep })));
const GuardStep = lazy(() => import('./steps/SqlSteps.tsx').then((m) => ({ default: m.GuardStep })));
const WordsStep = lazy(() => import('./steps/WordsStep.tsx').then((m) => ({ default: m.WordsStep })));

export function StepView({ step, seed, onDone, all = [], ok = {} }: { step: Step; seed: number; onDone: (clean: boolean) => void; all?: Step[]; ok?: Record<number, boolean> }) {
  const p = { seed, onDone };
  switch (step.t) {
    case 'say':
      return (
        <div className="stack">
          <div className="paper say">
            <h2>{step.h}</h2>
            {step.p.map((x, i) => (
              <p key={i}>
                <Text>{x}</Text>
              </p>
            ))}
          </div>
          {step.fig && <Figure fig={step.fig} />}
        </div>
      );
    case 'lab':
      return <LabStep id={step.id} {...p} />;
    case 'trace':
      return <TraceStep id={step.id} {...p} />;
    case 'fix':
      return <FixStep id={step.id} bug={step.bug} {...p} />;
    case 'build':
      return <FixStep id={step.id} build {...p} />;
    case 'gate':
      return <GateStep id={step.id} {...p} />;
    case 'sql':
      return <SqlStep id={step.id} {...p} />;
    case 'index':
      return <IndexStep id={step.id} {...p} />;
    case 'guard':
      return <GuardStep id={step.id} {...p} />;
    case 'race':
      return <RaceStep id={step.id} {...p} />;
    case 'order':
      return <OrderStep id={step.id} {...p} />;
    case 'sort':
      return <SortStep id={step.id} {...p} />;
    case 'dial':
      return <DialStep id={step.id} {...p} />;
    case 'system':
      return <SystemStep id={step.id} {...p} />;
    case 'outage':
      return <OutageStep id={step.id} {...p} />;
    case 'mongo':
    case 'redis':
      return <WordsStep kind={step.t} id={step.id} {...p} />;
    case 'patch':
      return <PatchStep id={step.id} {...p} />;
    case 'ask':
      return <AskStep topics={step.topics} n={step.n} {...p} />;
    case 'report':
      return <ReportStep steps={all} ok={ok} {...p} />;
  }
}

/** Everything on a board has the colour of its solder mask. */
export function paint(mask?: [string, string]): React.CSSProperties | undefined {
  if (!mask) return undefined;
  const m = mask[document.documentElement.dataset.theme === 'night' ? 1 : 0];
  return { '--mask': m, '--mask-2': `color-mix(in srgb, ${m} 84%, white)`, '--mask-3': `color-mix(in srgb, ${m} 74%, black)`, '--silk-2': `color-mix(in srgb, #f3f7ff 76%, ${m})` } as React.CSSProperties;
}
/** Runs through steps one after another. Lessons, rounds and free practice all use it. */
export function Player({ steps, title, from = 0, seed, onStep, onEnd, onClose, finish, mask }: { steps: Step[]; title: string; from?: number; seed: number; onStep?: (i: number) => void; onEnd: (clean: boolean[]) => void; onClose: () => void; finish: string; mask?: [string, string] }) {
  const [i, setI] = useState(from);
  const [ok, setOk] = useState<Record<number, boolean>>({});
  const body = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const s = steps[i]!;
  const ready = s.t === 'say' || i in ok;
  const last = i === steps.length - 1;
  useLayoutEffect(() => {
    body.current?.scrollTo(0, 0);
    if (!wrap.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = gsap.fromTo(wrap.current, { x: 34, opacity: 0 }, { x: 0, opacity: 1, duration: 0.32, ease: 'power3.out', clearProps: 'all' });
    return () => void t.kill();
  }, [i]);
  const next = () => {
    if (last) return onEnd(Object.values(ok));
    play('tap');
    setI(i + 1);
    onStep?.(i + 1);
  };
  return (
    <div className="lesson" role="dialog" aria-label={title} style={paint(mask)}>
      <div className="lesson-top">
        <button className="iconbtn" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
        <div className="trace" role="img" aria-label={`Step ${i + 1} of ${steps.length}`}>
          {steps.length > 1 && steps.map((_, k) => (
            <span key={k} style={{ display: 'contents' }}>
              {k > 0 && <span className={k <= i ? 'on' : ''} />}
              <i className={k === i ? 'at' : k < i ? 'on' : ''} />
            </span>
          ))}
        </div>
      </div>
      <div className="view">
        <div className="scroll" ref={body}>
          <div className="wrap" ref={wrap} key={i}>
            <Suspense>
              <StepView step={s} seed={seed + i * 101} all={steps} ok={ok} onDone={(clean) => (setOk((o) => (i in o ? o : { ...o, [i]: clean })), count(s.t))} />
            </Suspense>
          </div>
        </div>
      </div>
      {ready && (
        <div className="lesson-bar">
          <div className="inner">
            <button className="btn wide" onClick={next} data-continue>
              {last ? finish : 'Continue'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Lesson({ chip, mask, onClose, onPower }: { chip: Chip; mask?: [string, string]; onClose: () => void; onPower: () => void }) {
  const [seed] = useState(() => Math.floor(Math.random() * 1e6));
  const [end, setEnd] = useState<boolean | null>(null);
  const from = useMemo(() => Math.min(getSave().open[chip.id] ?? 0, chip.steps.length - 1), [chip]);
  if (end !== null) return <Powered chip={chip} mask={mask} clean={end} onClose={onPower} />;
  return (
    <Player
      steps={chip.steps}
      title={chip.title}
      from={from}
      seed={seed}
      mask={mask}
      finish="Power it on"
      onStep={(i) => change((s) => ({ open: { ...s.open, [chip.id]: i } }))}
      onClose={onClose}
      onEnd={(c) => {
        const clean = c.every(Boolean);
        learned(chip.id, clean);
        setEnd(clean);
        play('power');
      }}
    />
  );
}

/** The chip lights up, and shows its datasheet. */
function Powered({ chip, mask, clean, onClose }: { chip: Chip; mask?: [string, string]; clean: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const q = gsap.utils.selector(ref);
    const t = gsap.timeline();
    t.fromTo(q('.pw-line'), { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.7, stagger: 0.05, ease: 'power2.inOut' })
      .fromTo(q('.pw-led'), { opacity: 0.15 }, { opacity: 1, duration: 0.12, repeat: 3, yoyo: true }, '-=.1')
      .fromTo(q('.pw-text'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, stagger: 0.07 }, '-=.1');
    return () => void t.kill();
  }, []);
  return (
    <div className="lesson" ref={ref} style={paint(mask)}>
      <div className="view">
        <div className="scroll">
          <div className="wrap">
            <div className="pcb" style={{ textAlign: 'center', paddingBottom: 22 }}>
              <svg viewBox="0 0 200 110" style={{ width: '100%', maxHeight: 190 }} aria-hidden="true">
                {[-30, -18, -6, 6, 18, 30].map((y, i) => (
                  <g key={y} fill="none" stroke="var(--gold)" strokeWidth="2.4">
                    <path className="pw-line" pathLength={100} strokeDasharray="100" d={`M0 ${55 + y * 1.6 + (i % 2 ? 6 : -6)}H34L${40 + Math.abs(y) / 3} ${55 + y}H66`} />
                    <path className="pw-line" pathLength={100} strokeDasharray="100" d={`M200 ${55 + y * 1.6 + (i % 2 ? -6 : 6)}H166L${160 - Math.abs(y) / 3} ${55 + y}H134`} />
                  </g>
                ))}
                <rect x="62" y="17" width="76" height="76" rx="5" fill="var(--chip)" />
                <circle cx="71" cy="26" r="3" fill="none" stroke="#565b6d" strokeWidth="1.4" />
                <circle className="pw-led" cx="100" cy="55" r="9" fill="var(--led-ok)" style={{ filter: 'drop-shadow(0 0 9px var(--led-ok))' }} />
              </svg>
              <h2 className="pw-text big">{chip.title}</h2>
              <p className="pw-text muted">{clean ? 'is on. It comes back in a day, so that you do not forget it.' : 'is on. It comes back tomorrow for another try.'}</p>
            </div>
            <Sheet chip={chip} />
          </div>
        </div>
      </div>
      <div className="lesson-bar">
        <div className="inner">
          <button className="btn wide" onClick={onClose} data-continue>
            Back to the board
          </button>
        </div>
      </div>
    </div>
  );
}

/** What to remember about a chip. Real chips have one of these, too. */
export function Sheet({ chip }: { chip: Chip }) {
  return (
    <div className="paper stack pw-text">
      <h2>{chip.title}</h2>
      <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
        {chip.facts.map((f) => (
          <li key={f}>
            <Text>{f}</Text>
          </li>
        ))}
      </ul>
      {chip.specs && (
        <table className="plain-table">
          <tbody>
            {chip.specs.map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
export { Arrive };
