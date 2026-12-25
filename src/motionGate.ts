export type Profile='small'|'standard'|'large';
export type Hold=500|700|1100;
export type Method='nose'|'tilt'|'gaze';
type Direction='next'|'back';

export const NOSE_COOLDOWN_MS=3000;

const limits={tilt:{small:7,standard:12,large:18},gaze:{small:.06,standard:.09,large:.14},nose:{small:.02,standard:.035,large:.06}};
const turnLimits={small:8,standard:14,large:22};

export function threshold(method:Method,profile:Profile):number {
  return limits[method][profile];
}

// The horizontal axis: a sideways head turn (yaw, degrees) for the nose and
// tilt methods; eye gaze keeps its own calibrated ratio.
export function horizontalThreshold(method:Method,profile:Profile):number {
  return method==='gaze'?limits.gaze[profile]:turnLimits[profile];
}

// A sustained movement produces one step. Returning to center arms the next step.
// A cooldown keeps the return motion after a step from being read as the opposite step.
export function makeGate(limit:number,hold:Hold,cooldown=0) {
  let candidate:Direction|undefined, neutralSince:number|undefined;
  let since=0, last=-Infinity, armed=true, pausedUntil=-Infinity;
  const interrupt=()=>{candidate=undefined; neutralSince=undefined};
  function step(delta:number|null,at:number):Direction|null{
    if(!Number.isFinite(at)||at<=last){interrupt();return null}
    if(at-last>350)interrupt();
    last=at;
    if(at<pausedUntil){interrupt();return null}
    if(delta===null||!Number.isFinite(delta)){interrupt();return null}
    if(Math.abs(delta)<limit){
      candidate=undefined;
      if(Math.abs(delta)<limit*.55){
        neutralSince??=at;
        if(at-neutralSince>=350)armed=true;
      }else neutralSince=undefined;
      return null;
    }
    neutralSince=undefined;
    if(!armed)return null;
    const direction=delta<0?'next':'back';
    if(candidate!==direction){candidate=direction;since=at}
    if(at-since<hold)return null;
    armed=false;candidate=undefined;
    if(cooldown>0)pausedUntil=at+cooldown;
    return direction;
  }
  return {step,reset(){interrupt();last=-Infinity;armed=true;pausedUntil=-Infinity},cooldownLeft(at:number){return Math.max(0,pausedUntil-at)}};
}
