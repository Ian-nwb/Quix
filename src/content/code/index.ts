import { ALGORITHMS } from './algorithms.ts';
import { BACKEND } from './backend.ts';
import { BASICS } from './basics.ts';
import { CONNECT } from './connect.ts';
import { STRUCTURES } from './structures.ts';
import type { Fun } from './types.ts';

export type { Bug, Fun, View } from './types.ts';
export const FUNS: Fun[] = [...BASICS, ...STRUCTURES, ...ALGORITHMS, ...BACKEND, ...CONNECT].map((f) => ({ ...f, src: `${f.src.trim()}\n` }));
const byId = new Map(FUNS.map((f) => [f.id, f]));
export const fun = (id: string): Fun => {
  const f = byId.get(id);
  if (!f) throw new Error(`No function ${id}`);
  return f;
};
