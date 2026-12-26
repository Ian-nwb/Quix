import type { Save } from '../state/save.ts';
import { MACHINE_BOARD } from './boards/b1-machine.ts';
import { STRUCTURE_BOARD } from './boards/b2-structures.ts';
import { ALGORITHM_BOARD } from './boards/b3-algorithms.ts';
import { NETWORK_BOARD } from './boards/b4-network.ts';
import { API_BOARD } from './boards/b5-apis.ts';
import { IDEAS_BOARD } from './boards/b5a-ideas.ts';
import { SQL_BOARD } from './boards/b6-sql.ts';
import { INSIDE_BOARD } from './boards/b7-inside.ts';
import { CACHE_BOARD } from './boards/b8-caching.ts';
import { TOGETHER_BOARD } from './boards/b9-together.ts';
import { SCALING_BOARD } from './boards/b10a-scaling.ts';
import { DESIGN_BOARD } from './boards/b10-design.ts';
import { CRAFT_BOARD } from './boards/b10b-craft.ts';
import { ARCHITECTURE_BOARD } from './boards/b11-architecture.ts';
import { CONNECT_BOARD } from './boards/b11a-connect.ts';
import { LEARNING_BOARD } from './boards/b11b-learning.ts';
import { RUNNING_BOARD } from './boards/b12-running.ts';
import { INTERVIEW_BOARD } from './boards/b13-interview.ts';
import { LANG_BOARDS } from './tracks/boards-lang.ts';
import { FRAME_BOARDS } from './tracks/boards-web.ts';
import type { Real } from './tracks/index.ts';
import type { Board, Chip, Step } from './types.ts';

/** From zero up to running a system. After that come the language, the framework and the interview. */
export const BOARDS: Board[] = [MACHINE_BOARD, STRUCTURE_BOARD, ALGORITHM_BOARD, NETWORK_BOARD, API_BOARD, IDEAS_BOARD, SQL_BOARD, INSIDE_BOARD, CACHE_BOARD, TOGETHER_BOARD, SCALING_BOARD, DESIGN_BOARD, CRAFT_BOARD, ARCHITECTURE_BOARD, CONNECT_BOARD, LEARNING_BOARD, RUNNING_BOARD];
export const CHIPS: Chip[] = BOARDS.flatMap((b) => b.chips);

/** The whole way of one person, with the tracks that they have picked. */
export const boardsOf = (s: Pick<Save, 'track' | 'frame'>): Board[] => [...BOARDS, ...(s.track ? [LANG_BOARDS[s.track as Real]] : []), ...(s.frame ? [FRAME_BOARDS[s.frame]!] : []), INTERVIEW_BOARD];
/** All that there is, also the tracks that nobody has picked. */
export const ALL_BOARDS: Board[] = [...BOARDS, ...Object.values(LANG_BOARDS), ...Object.values(FRAME_BOARDS), INTERVIEW_BOARD];

/** The parts of a lesson that can be done again with new numbers. */
export const replays = (c: Chip): Step[] => c.steps.filter((s) => s.t !== 'say' && s.t !== 'report').map((s) => (s.t === 'fix' ? { t: 'fix', id: s.id } : s));
export type { Board, Chip, Step } from './types.ts';
