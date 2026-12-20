import type {Kind} from './events';
import {catalog} from './catalog';

export function stopHaptics():void {
  try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(0); } catch { /* visual alert remains available */ }
}

export function vibrate(kind:Kind,enabled:boolean):boolean {
  if (!enabled) return false;
  try { return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.vibrate(catalog[kind].pattern); }
  catch { return false; }
}
