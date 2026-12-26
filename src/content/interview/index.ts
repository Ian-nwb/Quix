import type { Save } from '../../state/save.ts';
import { CRAFT_QUESTIONS } from './craft.ts';
import { GENERAL } from './general.ts';
import { LEARN_QUESTIONS } from './learn.ts';
import { SPECIAL } from './special.ts';
import { SYSTEM_QUESTIONS } from './systems.ts';
import type { Question, Topic } from './types.ts';

export type { Question, Topic } from './types.ts';
export const QUESTIONS: Question[] = [...GENERAL, ...CRAFT_QUESTIONS, ...SYSTEM_QUESTIONS, ...LEARN_QUESTIONS, ...SPECIAL];
export const TOPICS: Record<Topic, string> = { you: 'About you', cs: 'Computer science', code: 'Good code', net: 'Networks and HTTP', api: 'APIs and security', db: 'Databases', cache: 'Caching and queues', scale: 'Scaling', design: 'System design', link: 'Connecting systems', ai: 'AI in the backend', ops: 'Running it', lang: 'Your language', frame: 'Your framework' };

/** What was never asked comes first, then what went badly. */
export function choose(s: Save, topics: Topic[], n: number, rnd: () => number): Question[] {
  const fits = (q: Question) => topics.includes(q.topic) && (!q.only || q.only === s.track || q.only === s.frame);
  // Without a language there are no questions about one. Then it is about APIs and databases instead.
  if (!QUESTIONS.some(fits)) return choose(s, ['api', 'db'], n, rnd);
  const list = QUESTIONS.filter(fits).map((q) => ({ q, k: (s.asked[q.id] ?? -0.4) + rnd() * 0.5 }));
  const out: Question[] = [];
  // From each topic in turn, so that no topic is left out.
  for (const x of list.sort((a, b) => a.k - b.k)) {
    if (out.length >= n) break;
    const fair = Math.ceil(n / topics.length);
    if (out.filter((q) => q.topic === x.q.topic).length < fair) out.push(x.q);
  }
  // One topic may have too few. The others fill the gap.
  for (const x of list) if (out.length < n && !out.includes(x.q)) out.push(x.q);
  return out;
}
