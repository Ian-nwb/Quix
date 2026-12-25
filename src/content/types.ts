import type { Fig } from '../ui/Fig.tsx';
import type { Topic } from './interview/types.ts';

export type Step =
  | { t: 'say'; h: string; p: string[]; fig?: Fig }
  | { t: 'lab'; id: string }
  | { t: 'trace'; id: string }
  | { t: 'fix'; id: string; bug?: number }
  | { t: 'build'; id: string }
  | { t: 'gate'; id: string }
  | { t: 'sql'; id: string }
  | { t: 'index'; id: string }
  | { t: 'guard'; id: string }
  | { t: 'race'; id: string }
  | { t: 'order'; id: string }
  | { t: 'sort'; id: string }
  | { t: 'dial'; id: string }
  | { t: 'system'; id: string }
  | { t: 'outage'; id: string }
  | { t: 'mongo'; id: string }
  | { t: 'redis'; id: string }
  | { t: 'patch'; id: string }
  /** Interview questions, answered aloud. */
  | { t: 'ask'; topics: Topic[]; n: number }
  | { t: 'report' };

export interface Chip {
  id: string;
  title: string;
  /** What it is good for, in a few words. Printed next to the chip. */
  sub: string;
  steps: Step[];
  /** The datasheet: what to remember. */
  facts: string[];
  /** Name and value, like "Search" and "O(log n)". */
  specs?: [string, string][];
  boss?: boolean;
}
export interface Board {
  id: string;
  title: string;
  sub: string;
  /** Colour of the solder mask, by day and by night. */
  mask: [string, string];
  chips: Chip[];
}

export const say = (h: string, p: string | string[], fig?: Fig): Step => ({ t: 'say', h, p: [p].flat(), fig });
type Kind = Exclude<Step['t'], 'say' | 'fix' | 'ask' | 'report'>;
const make =
  <K extends Kind>(t: K) =>
  (id: string): Step =>
    ({ t, id }) as Step;
export const lab = make('lab');
export const trace = make('trace');
export const build = make('build');
export const gate = make('gate');
export const sql = make('sql');
export const index = make('index');
export const guard = make('guard');
export const race = make('race');
export const order = make('order');
export const sort = make('sort');
export const dial = make('dial');
export const system = make('system');
export const outage = make('outage');
export const mongo = make('mongo');
export const redis = make('redis');
export const patch = make('patch');
/** Without a bug number a new bug is made up. */
export const fix = (id: string, bug?: number): Step => ({ t: 'fix', id, bug });

export const chip = (id: string, title: string, sub: string, steps: Step[], facts: string[], specs?: [string, string][]): Chip => ({ id, title, sub, steps, facts, specs });
export const boss = (id: string, title: string, sub: string, steps: Step[], facts: string[]): Chip => ({ id, title, sub, steps, facts, boss: true });
