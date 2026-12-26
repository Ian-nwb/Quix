/**
 * Everything that is remembered. It stays on this phone.
 * The page writes its storage to the disk only once a minute or so. If Android ends the app before that, the last lesson
 * would be gone. So on a phone there is a second copy in the settings of the app, which is written at once.
 */
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { useSyncExternalStore } from 'react';
import type { LangId } from '../lang/print.ts';

export interface Known {
  /** When it was last practiced. */
  at: number;
  /** When it should come back. */
  due: number;
  /** How often it went well in a row. Each time the pause gets longer. */
  level: number;
}
export interface Save {
  v: 1;
  /** Goes up with every change. So the newer one of two copies is known. */
  n: number;
  chips: Record<string, Known>;
  /** Unfinished lessons: how far they got. */
  open: Record<string, number>;
  lang: LangId;
  theme: 'auto' | 'day' | 'night';
  sound: boolean;
  track: string | null;
  frame: string | null;
  days: string[];
  met: boolean;
  counts: Record<string, number>;
  /** Interview questions: which part of the answer was said, from 0 to 1. */
  asked: Record<string, number>;
}
const EMPTY: Save = { v: 1, n: 0, chips: {}, open: {}, lang: 'plain', theme: 'auto', sound: true, track: null, frame: null, days: [], met: false, counts: {}, asked: {} };
const KEY = 'quix';
const DAY = 86_400_000;
/** Days until something comes back. */
const PAUSE = [1, 3, 7, 16, 35, 90];

const parse = (text: string | null): Save => {
  try {
    const old = JSON.parse(text ?? 'null') as Save | null;
    return old?.v === 1 ? { ...EMPTY, ...old } : EMPTY;
  } catch {
    return EMPTY;
  }
};
const read = (): Save => {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return EMPTY;
  }
};
const phone = Capacitor.isNativePlatform();
let save = read();
/** Has to run before the first screen. Takes the second copy if it is newer. */
export async function wakeUp(): Promise<void> {
  if (!phone) return;
  const copy = parse((await Preferences.get({ key: KEY })).value);
  if (copy.n > save.n) save = copy;
}
const ears = new Set<() => void>();

export const getSave = (): Save => save;
export function change(f: (s: Save) => Partial<Save>): void {
  save = { ...save, ...f(save), n: save.n + 1 };
  if (phone) void Preferences.set({ key: KEY, value: JSON.stringify(save) });
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* Private mode: it lasts as long as the page is open. */
  }
  ears.forEach((e) => e());
}
export const useSave = (): Save =>
  useSyncExternalStore(
    (e) => (ears.add(e), () => ears.delete(e)),
    getSave,
    getSave,
  );

const today = (t = Date.now()) => new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const touch = (s: Save) => (s.days.includes(today()) ? s.days : [...s.days, today()].slice(-400));

/** Days in a row up to today. Today itself may still be open. */
export function uptime(s: Save): number {
  let n = 0;
  let t = Date.now();
  if (!s.days.includes(today(t))) t -= DAY;
  while (s.days.includes(today(t))) (n++, (t -= DAY));
  return n;
}
export function learned(id: string, clean: boolean): void {
  change((s) => {
    const old = s.chips[id];
    const now = Date.now();
    const level = old ? (clean ? Math.min(PAUSE.length - 1, old.level + 1) : Math.max(0, old.level - 1)) : 0;
    const open = { ...s.open };
    delete open[id];
    return { chips: { ...s.chips, [id]: { at: now, due: now + PAUSE[level]! * DAY, level } }, open, days: touch(s) };
  });
}
export const count = (what: string): void => change((s) => ({ counts: { ...s.counts, [what]: (s.counts[what] ?? 0) + 1 }, days: touch(s) }));
/** From 1, just practiced, down to 0, time to come back. */
export const charge = (k: Known, now = Date.now()): number => Math.max(0, Math.min(1, (k.due - now) / (k.due - k.at)));
export const isDue = (k: Known, now = Date.now()): boolean => k.due <= now;

export const toText = (): string => btoa(unescape(encodeURIComponent(JSON.stringify(save))));
export function fromText(text: string): boolean {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(text.trim())))) as Save;
    if (s.v !== 1 || typeof s.chips !== 'object') return false;
    change(() => ({ ...EMPTY, ...s }));
    return true;
  } catch {
    return false;
  }
}
export const forget = (): void => change(() => ({ ...EMPTY }));
