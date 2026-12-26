export type Topic = 'you' | 'cs' | 'code' | 'net' | 'api' | 'db' | 'cache' | 'scale' | 'design' | 'link' | 'ai' | 'ops' | 'lang' | 'frame';
export interface Question {
  id: string;
  topic: Topic;
  /** For questions about one language or framework. */
  only?: string;
  q: string;
  /** What a good answer mentions. The person ticks what they really said. */
  points: string[];
  /** How it could sound. */
  say: string;
  /** Interviewers never stop at the first question. */
  next: [q: string, a: string];
  /** Chips to look at again. */
  chips: string[];
}
type Row = [id: string, q: string, points: string[], say: string, next: [string, string], chips?: string[]];
export const about = (topic: Topic, rows: Row[], only?: string): Question[] => rows.map(([id, q, points, say, next, chips]) => ({ id: only ? `${only}-${id}` : id, topic, only, q, points, say, next, chips: chips ?? [] }));
