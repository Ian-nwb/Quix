/** The back button of the phone closes whatever is on top. So does Escape. */
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';

const open: { current: () => void }[] = [];

export function useBack(active: boolean, close: () => void): void {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!active) return;
    open.push(ref);
    return () => void open.splice(open.indexOf(ref), 1);
  }, [active]);
}
addEventListener('keydown', (e) => e.key === 'Escape' && open.at(-1)?.current());
if (Capacitor.isNativePlatform())
  void App.addListener('backButton', () => {
    const top = open.at(-1);
    if (top) top.current();
    else void App.minimizeApp();
  });
