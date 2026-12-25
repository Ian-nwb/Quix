import type { Save } from '../state/save.ts';
import { MACHINE_BOARD } from './boards/b1-machine.ts';
import type { Board, Chip, Step } from './types.ts';

/** From zero up to running a system. After that come the language and the framework. */
export const BOARDS: Board[] = [MACHINE_BOARD];
export const CHIPS: Chip[] = BOARDS.flatMap((b) => b.chips);

/** The whole way of one person, with the tracks that they have picked. */
export const boardsOf = (_s: Save): Board[] => BOARDS;

/** The parts of a lesson that can be done again with new numbers. */
export const replays = (c: Chip): Step[] => c.steps.filter((s) => s.t !== 'say').map((s) => (s.t === 'fix' ? { t: 'fix', id: s.id } : s));
export type { Board, Chip, Step } from './types.ts';
