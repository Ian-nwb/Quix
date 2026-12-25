import { describe, expect, it } from 'vitest';
import { FUNS, fun } from '../src/content/code/index.ts';
import { DIALS } from '../src/content/dials.ts';
import { ALL_BOARDS, type Step } from '../src/content/index.ts';
import { choose, QUESTIONS } from '../src/content/interview/index.ts';
import { every, indexOf, slotsOf, textOf } from '../src/content/tracks/patch.ts';
import { FRAMES, isReady, PATCHES, patchById } from '../src/content/tracks/index.ts';
import { LEVELS } from '../src/content/levels.ts';
import { MONGO_TASKS } from '../src/content/mongo.ts';
import { ORDERS } from '../src/content/orders.ts';
import { OUTAGES } from '../src/content/outages.ts';
import { RACES } from '../src/content/races.ts';
import { REDIS_TASKS } from '../src/content/redis.ts';
import { SORTS } from '../src/content/sorts.ts';
import { GUARD_TASKS, INDEX_TASKS, SQL_TASKS } from '../src/content/sql.ts';
import { GATES } from '../src/engines/gate.ts';
import { LABS } from '../src/labs/index.ts';
import { questions } from '../src/ui/steps/TraceStep.tsx';

const ids = (l: { id: string }[]) => new Set(l.map((x) => x.id));
const HAVE: Partial<Record<Step['t'], Set<string>>> = {
  lab: ids(LABS), trace: ids(FUNS), fix: ids(FUNS), build: ids(FUNS), gate: ids(GATES), sql: ids(SQL_TASKS), index: ids(INDEX_TASKS), guard: ids(GUARD_TASKS), race: ids(RACES), order: new Set(Object.keys(ORDERS)), sort: new Set(Object.keys(SORTS)), dial: new Set(Object.keys(DIALS)), system: ids(LEVELS), outage: ids(OUTAGES), mongo: ids(MONGO_TASKS), redis: ids(REDIS_TASKS), patch: new Set(PATCHES.map((p) => p.patch.id).filter(isReady)),
};
const CHIPS = ALL_BOARDS.flatMap((b) => b.chips);
const steps = CHIPS.flatMap((c) => c.steps.map((s) => ({ c, s })));

describe('the boards', () => {
  it('every chip has a name of its own, facts and an exercise', () => {
    expect(new Set(CHIPS.map((c) => c.id)).size).toBe(CHIPS.length);
    for (const c of CHIPS) {
      expect(c.facts.length, c.id).toBeGreaterThan(0);
      expect(c.steps.some((s) => s.t !== 'say'), c.id).toBe(true);
      expect(c.title.length, c.title).toBeLessThan(40);
    }
  });
  it('every exercise in a lesson exists', () => {
    for (const { c, s } of steps) if ('id' in s) expect(HAVE[s.t]?.has(s.id), `${c.id}: ${s.t} ${s.id}`).toBe(true);
  });
  it('every bug that a lesson plants exists', () => {
    for (const { c, s } of steps) if (s.t === 'fix' && s.bug !== undefined) expect(fun(s.id).bugs[s.bug], `${c.id}: ${s.id} ${s.bug}`).toBeTruthy();
  });
  it('every trace has something to ask', () => {
    for (const { c, s } of steps) if (s.t === 'trace') expect(questions(s.id, fun(s.id).hand ?? fun(s.id).tests[0]!).asks.length, `${c.id}: ${s.id}`).toBeGreaterThan(0);
  });
  it('pictures only point to what is in them', () => {
    for (const { c, s } of steps)
      if (s.t === 'say') {
        const f = s.fig;
        if (f?.f === 'flow') for (const h of f.hops) for (const e of [h[0], h[1]]) expect(f.nodes.some((n) => n[0] === e), `${c.id}: ${e}`).toBe(true);
        if (f?.f === 'code') expect(fun(f.id)).toBeTruthy();
        if (f?.f === 'table') for (const r of f.rows) expect(r.length, `${c.id}: ${r}`).toBe(f.cols.length);
        if (f?.f === 'cells' && f.subs) expect(f.subs.length, c.id).toBe(f.items.length);
      }
  });
  it('explanations are short enough to be read', () => {
    for (const { c, s } of steps)
      if (s.t === 'say') {
        const words = s.p.join(' ').split(/\s+/).length;
        expect(words, `${c.id}: ${s.h}`).toBeLessThan(125);
      }
  });
  it('nothing that was built is left over', () => {
    const used = new Set(steps.flatMap(({ s }) => (!('id' in s) ? [] : [`${s.t === 'build' || s.t === 'trace' ? 'fix' : s.t}.${s.id}`])));
    const rest = Object.entries(HAVE).flatMap(([t, set]) => (t === 'build' || t === 'trace' ? [] : [...set!].map((id) => `${t}.${id}`))).filter((x) => !used.has(x));
    expect(rest).toEqual([]);
  });
  it('the text is written the way the rest of the app is', () => {
    const text = JSON.stringify([ALL_BOARDS, QUESTIONS, PATCHES]);
    expect(text).not.toMatch(/—|–|·/);
  });
});
describe('real code', () => {
  it('every version of every puzzle was recorded', () => {
    for (const { patch } of PATCHES) {
      const { rec } = patchById(patch.id);
      const slots = slotsOf(patch.src);
      expect(rec.map.length, patch.id).toBe(every(slots).length);
      for (const o of rec.map) expect(rec.out[o], patch.id).toBeDefined();
    }
  });
  it('is broken at first, and only few versions work', () => {
    for (const { patch } of PATCHES) {
      const { rec } = patchById(patch.id);
      const slots = slotsOf(patch.src);
      const want = rec.map[indexOf(slots, slots.map((s) => s.right))];
      expect(rec.map[0], patch.id).not.toBe(want);
      expect(rec.map.filter((x) => x === want).length / rec.map.length, patch.id).toBeLessThan(0.51);
    }
  });
  it('leaves no marks of the puzzle in the code', () => {
    for (const { patch } of PATCHES) for (const w of every(slotsOf(patch.src))) expect(textOf(patch.src, w), patch.id).not.toMatch(/[«»¦]/);
  });
  it('every framework has its puzzles', () => {
    for (const f of FRAMES) expect(f.patches.length, f.name).toBeGreaterThan(6);
  });
});
describe('the interview', () => {
  it('every question has points to tick, an answer, and chips to go back to', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(q.points.length, q.id).toBeGreaterThan(2);
      expect(q.points.length, q.id).toBeLessThan(7);
      expect(q.say.split(' ').length, q.id).toBeLessThan(95);
      if (q.topic !== 'you') expect(q.chips.length, q.id).toBeGreaterThan(0);
      for (const c of q.chips) expect(CHIPS.some((x) => x.id === c), `${q.id}: ${c}`).toBe(true);
    }
  });
  it('always finds enough of them, whatever somebody has chosen', () => {
    const s = { track: null, frame: null, asked: {} } as never;
    for (const c of CHIPS) for (const x of c.steps) if (x.t === 'ask') expect(choose(s, x.topics, x.n, Math.random).length, c.id).toBe(x.n);
    for (const f of FRAMES) expect(choose({ track: f.lang, frame: f.id, asked: {} } as never, ['lang', 'frame'], 3, Math.random).length, f.id).toBe(3);
    expect(choose({ track: 'cs', frame: 'aspnet', asked: { 'cs-async': 1 } } as never, ['lang'], 1, () => 0)[0]!.id).not.toBe('cs-async');
  });
});
