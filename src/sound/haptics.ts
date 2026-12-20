import type {Kind} from './events';
import {catalog} from './catalog';
let alertUntil=0;

export function stopHaptics():void {
  try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(0); } catch { /* visual alert remains available */ }
}

export function vibrate(kind:Kind,enabled:boolean):boolean {
  if (!enabled) return false;
  try {const ok=typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.vibrate(catalog[kind].pattern);if(ok)alertUntil=Date.now()+catalog[kind].pattern.reduce((a,b)=>a+b,0);return ok; }
  catch { return false; }
}

export function vibrateGraph(pattern:number|number[],enabled:boolean):boolean {
 if(!enabled||Date.now()<alertUntil)return false;
 try{return typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'&&navigator.vibrate(pattern)}catch{return false}
}
