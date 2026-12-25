export interface Bug {
  /** Text in the right version, and what stands there instead. An empty one means that the whole line fell off. */
  from: string;
  to: string;
  /** Said after it works again. */
  why: string;
}
export interface View {
  /** A list drawn as boxes, with arrows for the names that point into it. */
  list: string;
  at?: string[];
}
export interface Fun {
  id: string;
  title: string;
  /** What it is supposed to do. */
  job: string;
  src: string;
  tests: unknown[][];
  bugs: Bug[];
  /** The names that a person has to work out by hand when they play the processor. */
  watch?: string[];
  view?: View[];
  /** A small input for playing it by hand. */
  hand?: unknown[];
}
