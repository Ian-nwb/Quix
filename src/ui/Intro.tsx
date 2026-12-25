import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import { play } from './sound.ts';

/** A dead board. One tap, and there is current. */
export function Intro({ onStart }: { onStart: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (calm || !ref.current) return;
    const q = gsap.utils.selector(ref);
    const t = gsap.fromTo(q('.in-led'), { opacity: 0.25 }, { opacity: 1, duration: 0.7, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    return () => void t.kill();
  }, [calm]);
  const go = () => {
    play('power');
    if (calm || !ref.current) return onStart();
    const q = gsap.utils.selector(ref);
    gsap
      .timeline({ onComplete: onStart })
      .to(q('.in-line'), { strokeDashoffset: 0, duration: 0.8, stagger: 0.06, ease: 'power2.inOut' })
      .to(q('.in-text'), { opacity: 0, y: -12, duration: 0.25 }, '-=.35');
  };
  return (
    <div className="app intro" ref={ref}>
      <svg viewBox="0 0 390 400" className="intro-pic" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="390" height="400" fill="var(--mask)" />
        {[
          'M-10 60H70L128 118V152', 'M-10 92H56L112 148V170', 'M400 70H322L262 130V152', 'M400 104H338L278 164V176', 'M-10 330H64L122 272V250', 'M-10 300H50L106 244V232', 'M400 322H330L268 260V250', 'M400 290H342L284 232V228',
        ].map((d, i) => (
          <g key={d} fill="none" strokeWidth="7" strokeLinejoin="round">
            <path d={d} stroke="var(--mask-2)" />
            <path d={d} pathLength={100} strokeDasharray="100" strokeDashoffset={i % 8 ? 100 : 100} className="in-line" stroke="var(--gold)" />
          </g>
        ))}
        <path d="M212 212L268 268H400" fill="none" stroke="var(--gold)" strokeWidth="26" strokeLinejoin="round" />
        <circle cx="186" cy="190" r="62" fill="var(--mask-3)" stroke="var(--gold)" strokeWidth="26" />
        <circle className="in-led" cx="186" cy="190" r="17" fill="var(--led-ok)" />
        {[[40, 200], [352, 196], [195, 40], [60, 372], [330, 372]].map(([x, y]) => (
          <g key={`${x}`}>
            <circle cx={x} cy={y} r="8" fill="var(--gold)" />
            <circle cx={x} cy={y} r="3.6" fill="#0c1020" />
          </g>
        ))}
      </svg>
      <div className="intro-text">
        <h1 className="in-text">Quix</h1>
        <p className="in-text">Learn how computers and backends work, from the first bit to a system that survives a big sale. You never write code. You play the machine, you repair what is broken, and you end outages.</p>
        <button className="btn wide in-text" onClick={go} data-power>
          Switch it on
        </button>
      </div>
    </div>
  );
}
