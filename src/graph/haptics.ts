let quietUntil=0;

export function stopHaptics():void {
  try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(0); } catch { /* vibration is optional */ }
}

export function vibrateGraph(pattern:number|number[],enabled:boolean):boolean {
  if(!enabled||Date.now()<quietUntil)return false;
  try{return typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'&&navigator.vibrate(pattern)}catch{return false}
}
