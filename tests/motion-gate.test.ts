import {it,expect} from 'vitest';
import {makeGate,threshold,horizontalThreshold,NOSE_COOLDOWN_MS,NOSE_UP_EASE} from '../src/motionGate';
it('R1 distinct units',()=>{
 for(const [p,t,g] of [['small',7,.06],['standard',12,.09],['large',18,.14]] as const){
  expect(threshold('tilt',p)).toBe(t);expect(threshold('gaze',p)).toBe(g);
 }
 expect(threshold('nose','small')).toBe(.02);
 expect(threshold('nose','standard')).toBe(.035);
 expect(threshold('nose','large')).toBe(.06);
});
it('horizontal thresholds are head turn degrees, gaze keeps its ratio',()=>{
 for(const [p,t] of [['small',8],['standard',14],['large',22]] as const){
  expect(horizontalThreshold('nose',p)).toBe(t);
  expect(horizontalThreshold('tilt',p)).toBe(t);
 }
 expect(horizontalThreshold('gaze','standard')).toBe(.09);
});
it('R2 R3 one step per hold, then rearm',()=>{
 const gate=makeGate(12,700),step=gate.step;
 expect([0,350,699].map(t=>step(-12,t))).toEqual([null,null,null]);
 expect(step(-12,700)).toBe('next');
 for(const t of [900,1200,1500])expect(step(-12,t)).toBeNull();
 step(0,1600);step(0,1849);
 for(const t of [1900,2250,2600])expect(step(13,t)).toBeNull();
 step(0,2700);step(0,2950);step(12,3000);step(12,3350);
 expect(step(12,3700)).toBe('back');
});
it('R4 gaps and reversal discard prior dwell',()=>{
 const {step}=makeGate(7,500);
 step(-8,0);step(-8,250);step(null,300);expect(step(-8,500)).toBeNull();
 expect(step(-8,900)).toBeNull();step(8,1100);expect(step(8,1400)).toBeNull();
 expect(step(8,1600)).toBe('back');
});
it('R6 a cooldown ignores the return motion, then the opposite hold steps',()=>{
 const gate=makeGate(.035,700,NOSE_COOLDOWN_MS), steps:Record<number,string|null>={};
 const feed=(delta:number,from:number,to:number)=>{
  let hit:string|null=null;
  for(let t=from;t<=to;t+=100){const step=gate.step(delta,t);steps[t]=step;if(step)hit=step}
  return hit;
 };
 // Nose down fires one next step at 700 ms.
 expect(feed(-.05,0,700)).toBe('next');
 expect(steps[700]).toBe('next');
 // Moving the nose back up during the cooldown never fires back.
 expect(feed(.05,800,2100)).toBeNull();
 // After the cooldown, holding the other way fires back directly.
 expect(feed(.05,2200,2800)).toBeNull();
 expect(feed(.05,2900,2900)).toBe('back');
 // Returning down during the next cooldown is ignored too.
 expect(feed(-.05,3000,4300)).toBeNull();
 // A neutral dwell re-arms, and nose down fires next again.
 expect(feed(0,4400,4700)).toBeNull();
 expect(feed(-.05,4800,5500)).toBe('next');
});
it('R7 holding the opposite direction after the cooldown steps back directly',()=>{
 const gate=makeGate(14,700,NOSE_COOLDOWN_MS);
 const feed=(delta:number,from:number,to:number)=>{let hit:string|null=null;for(let t=from;t<=to;t+=100){const step=gate.step(delta,t);if(step)hit=step}return hit};
 // Nose down fires one next step.
 expect(feed(-16,0,700)).toBe('next');
 // Turning the other way inside the cooldown is ignored.
 expect(feed(16,800,2100)).toBeNull();
 // Once the cooldown passes, holding the opposite direction fires back
 // without a center stop.
 expect(feed(16,2200,2800)).toBeNull();
 expect(feed(16,2900,2900)).toBe('back');
});
it('R8 a near-center dwell during the cooldown re-arms early',()=>{
 const {step}=makeGate(12,700,NOSE_COOLDOWN_MS);
 step(-13,0);step(-13,350);
 expect(step(-13,700)).toBe('next');
 // Back near center during the cooldown: a short dwell lifts the pause.
 expect(step(0,1000)).toBeNull();
 expect(step(0,1250)).toBeNull();
 step(13,1300);
 expect(step(13,1650)).toBeNull();
 expect(step(13,2000)).toBe('back');
});
it('R9 an easier up threshold lifts the nose without extra effort',()=>{
 const gate=makeGate(10,500,0,NOSE_UP_EASE),step=gate.step;
 // Down still needs the full threshold.
 step(-9,0);step(-9,250);
 expect(step(-9,500)).toBeNull();
 expect(step(-9,600)).toBeNull();
 expect(step(-9,650)).toBeNull();
 // Up triggers at 60% of the down threshold.
 step(0,700);step(0,950);
 step(6,1000);
 expect(step(6,1300)).toBeNull();
 expect(step(6,1500)).toBe('back');
});
