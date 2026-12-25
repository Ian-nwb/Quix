import { MACHINE_BOARD } from './boards/b1-machine.ts';
import type { Board, Chip, Step } from './types.ts';

export const BOARDS: Board[] = [MACHINE_BOARD];
export const CHIPS: Chip[] = BOARDS.flatMap((b) => b.chips);
const byId = new Map(CHIPS.map((c) => [c.id, c]));
export const chipById = (id: string): Chip | undefined => byId.get(id);
export const boardOf = (id: string): Board => BOARDS.find((b) => b.chips.some((c) => c.id === id)) ?? BOARDS[0]!;
/** The parts of a lesson that can be done again with new numbers. */
export const replays = (c: Chip): Step[] => c.steps.filter((s) => s.t !== 'say');
export type { Board, Chip, Step } from './types.ts';
