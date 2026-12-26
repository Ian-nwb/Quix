import { DATA } from './data.ts';
import { GRAPHS } from './graphs.ts';
import { IDEAS } from './ideas.ts';
import type { Lab } from './lab.ts';
import { LEARN } from './learn.ts';
import { MACHINE } from './machine.ts';
import { NET } from './net.ts';
import { STRUCT } from './structures.ts';
import { SYSTEMS } from './systems.ts';

export type { Cell, Edge, Lab, Node, Row, Scene, Tone } from './lab.ts';
export const LABS: Lab[] = [...MACHINE, ...STRUCT, ...GRAPHS, ...NET, ...DATA, ...SYSTEMS, ...IDEAS, ...LEARN];
const byId = new Map(LABS.map((l) => [l.id, l]));
export const labById = (id: string): Lab => {
  const l = byId.get(id);
  if (!l) throw new Error(`No lab ${id}`);
  return l;
};
