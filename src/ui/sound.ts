/** Small sounds, made on the spot. Relays, a good contact, a bad one. */
import { getSave } from '../state/save.ts';

let ctx: AudioContext | null = null;
function tone(from: number, to: number, ms: number, type: OscillatorType, loud: number, at = 0): void {
  ctx ??= new AudioContext();
  void ctx.resume();
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + ms / 1000);
}
export function play(what: 'tap' | 'good' | 'bad' | 'done' | 'power'): void {
  if (!getSave().sound) return;
  try {
    if (what === 'tap') tone(1500, 500, 28, 'square', 0.03);
    if (what === 'good') tone(620, 930, 110, 'triangle', 0.09);
    if (what === 'bad') (tone(170, 90, 170, 'sawtooth', 0.05), navigator.vibrate?.(35));
    if (what === 'done') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 190, 'triangle', 0.08, i * 0.085));
    if (what === 'power') (tone(60, 240, 620, 'sawtooth', 0.035), tone(880, 1760, 420, 'triangle', 0.05, 0.32));
  } catch {
    /* No sound is no reason to stop. */
  }
}
