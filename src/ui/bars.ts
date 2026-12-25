/** Clock and battery have to stay readable on our colours. */
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

export function paintBars(night: boolean): void {
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#14151f' : '#c5dcf2');
  if (Capacitor.isNativePlatform()) void SystemBars.setStyle({ style: night ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
}
