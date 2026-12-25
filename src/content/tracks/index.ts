import type { LangId } from '../../lang/print.ts';
import { CS } from './lang-cs.ts';
import { GO } from './lang-go.ts';
import { JAVA } from './lang-java.ts';
import { PHP } from './lang-php.ts';
import { PY } from './lang-py.ts';
import { RUST } from './lang-rust.ts';
import { TS } from './lang-ts.ts';
import type { Patch, Record_ } from './patch.ts';
import recorded from './recorded.json';
import { ACTIX } from './web-actix.ts';
import { ASPNET } from './web-aspnet.ts';
import { AXUM } from './web-axum.ts';
import { ELYSIA } from './web-elysia.ts';
import { EXPRESS } from './web-express.ts';
import { FASTAPI } from './web-fastapi.ts';
import { FIBER } from './web-fiber.ts';
import { GIN } from './web-gin.ts';
import { LARAVEL } from './web-laravel.ts';
import { NEST } from './web-nest.ts';
import { SPRING } from './web-spring.ts';

export type Real = Exclude<LangId, 'plain'>;
export const LANG_PATCHES: Record<Real, Patch[]> = { ts: TS, py: PY, go: GO, java: JAVA, cs: CS, php: PHP, rust: RUST };
export interface Frame {
  id: string;
  name: string;
  lang: Real;
  /** In a few words, for choosing. */
  say: string;
  patches: Patch[];
}
export const FRAMES: Frame[] = [
  { id: 'express', name: 'Express', lang: 'ts', say: 'Small, old, known by everybody', patches: EXPRESS },
  { id: 'nest', name: 'NestJS', lang: 'ts', say: 'Order for big projects, with decorators', patches: NEST },
  { id: 'elysia', name: 'Elysia', lang: 'ts', say: 'Very fast, on Bun, with types from end to end', patches: ELYSIA },
  { id: 'fastapi', name: 'FastAPI', lang: 'py', say: 'Types are the rules, documentation for free', patches: FASTAPI },
  { id: 'gin', name: 'Gin', lang: 'go', say: 'The one most Go teams use', patches: GIN },
  { id: 'fiber', name: 'Fiber', lang: 'go', say: 'Feels like Express, very fast', patches: FIBER },
  { id: 'spring', name: 'Spring Boot', lang: 'java', say: 'What big companies run on', patches: SPRING },
  { id: 'aspnet', name: 'ASP.NET Core', lang: 'cs', say: 'Everything in one, fast and well documented', patches: ASPNET },
  { id: 'laravel', name: 'Laravel', lang: 'php', say: 'Everything on board, quick to a finished product', patches: LARAVEL },
  { id: 'axum', name: 'Axum', lang: 'rust', say: 'From the makers of Tokio, checked by the compiler', patches: AXUM },
  { id: 'actix', name: 'Actix Web', lang: 'rust', say: 'Mature and extremely fast', patches: ACTIX },
];
const REC = recorded as unknown as Record<string, Record_ | undefined>;
const all = new Map<string, { patch: Patch; lang: Real }>();
for (const [l, list] of Object.entries(LANG_PATCHES)) for (const p of list) all.set(p.id, { patch: p, lang: l as Real });
for (const f of FRAMES) for (const p of f.patches) all.set(p.id, { patch: p, lang: f.lang });

export const PATCHES = [...all.values()];
/** A puzzle whose answers have not been recorded cannot be played. */
export const isReady = (id: string): boolean => !!REC[id];
export function patchById(id: string): { patch: Patch; lang: Real; rec: Record_ } {
  const p = all.get(id);
  const rec = REC[id];
  if (!p || !rec) throw new Error(`No recorded puzzle ${id}`);
  return { ...p, rec };
}
