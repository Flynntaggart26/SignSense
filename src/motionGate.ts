export type Profile='small'|'standard'|'large';
export type Hold=300|500|700|1100;
export type Method='nose'|'tilt'|'gaze';
type Direction='next'|'back';
export type ScrollDirection='up'|'down';

export const NOSE_COOLDOWN_MS=1500;
// How long the user must stay near center to re-arm after a step.
export const NEUTRAL_DWELL_MS=250;
// Lifting the nose moves the tracked ratio less than nodding down, so the up
// (back) direction triggers at a lower threshold than the down direction.
export const NOSE_UP_EASE=0.6;
// Minimum time between any two head commands (page step or scroll).
export const COMMAND_COOLDOWN_MS=500;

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

// A sustained movement produces one step. After a step the gate disarms:
// a short dwell near center re-arms it (even during the cooldown, so the
// opposite direction stays usable), and with a cooldown, holding the opposite
// direction for the full hold once the cooldown passes also steps directly.
// The cooldown itself ignores the return motion right after a step.
export function makeGate(limit:number,hold:Hold,cooldown=0,upEase=1) {
  let candidate:Direction|undefined, neutralSince:number|undefined;
  let since=0, last=-Infinity, armed=true, pausedUntil=-Infinity;
  let lastFired:Direction|undefined;
  // The up direction may need an easier threshold than the down direction.
  const limitFor=(delta:number)=>delta<0?limit:limit*upEase;
  const interrupt=()=>{candidate=undefined; neutralSince=undefined};
  function step(delta:number|null,at:number):Direction|null{
    if(!Number.isFinite(at)||at<=last){interrupt();return null}
    if(at-last>350)interrupt();
    last=at;
    if(delta===null||!Number.isFinite(delta)){interrupt();return null}
    if(at<pausedUntil){
      // A near-center dwell ends the cooldown early; an overshoot keeps
      // waiting out the cooldown so the return motion is ignored.
      if(Math.abs(delta)<limitFor(delta)*.55){
        neutralSince??=at;
        if(at-neutralSince>=NEUTRAL_DWELL_MS){pausedUntil=-Infinity;armed=true;lastFired=undefined}
      }else interrupt();
      return null;
    }
    const direction:Direction=delta<0?'next':'back';
    const effective=limitFor(delta);
    if(Math.abs(delta)<effective){
      candidate=undefined;
      if(Math.abs(delta)<effective*.55){
        neutralSince??=at;
        if(at-neutralSince>=NEUTRAL_DWELL_MS){armed=true;lastFired=undefined}
      }else neutralSince=undefined;
      return null;
    }
    neutralSince=undefined;
    if(armed){
      if(candidate!==direction){candidate=direction;since=at}
      if(at-since<hold)return null;
    }else{
      // Without a center stop, holding the opposite direction after the
      // cooldown also steps, so "turn the other way and hold" works.
      if(!cooldown||!lastFired||direction===lastFired)return null;
      if(candidate!==direction){candidate=direction;since=at}
      if(at-since<hold)return null;
    }
    armed=false;candidate=undefined;lastFired=direction;
    if(cooldown>0)pausedUntil=at+cooldown;
    return direction;
  }
  return {step,reset(){interrupt();last=-Infinity;armed=true;pausedUntil=-Infinity;lastFired=undefined},cooldownLeft(at:number){return Math.max(0,pausedUntil-at)}};
}

// Scroll gate: fires immediately when the threshold is crossed (no hold),
// returns 'up' or 'down'. Only fires on the transition from within threshold
// to outside it (returning to center re-arms without firing).
// Enforces COMMAND_COOLDOWN_MS between scrolls.
export function makeScrollGate(limit:number) {
  let armed=true, lastFired=-Infinity;
  function step(delta:number|null,at:number):ScrollDirection|null{
    if(!Number.isFinite(at))return null;
    if(at<lastFired+COMMAND_COOLDOWN_MS)return null;
    if(delta===null||!Number.isFinite(delta)){armed=true;return null;}
    if(Math.abs(delta)<limit){armed=true;return null;}
    if(!armed)return null;
    armed=false;
    lastFired=at;
    return delta<0?'down':'up';
  }
  return {step,reset:()=>{armed=true;lastFired=-Infinity;},cooldownLeft:(at:number)=>Math.max(0,lastFired+COMMAND_COOLDOWN_MS-at)};
}
