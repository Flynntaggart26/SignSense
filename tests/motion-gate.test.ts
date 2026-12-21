import {it,expect} from 'vitest';
import {makeGate,threshold} from '../src/motionGate';
it('R1 distinct units',()=>{
 for(const [p,t,g] of [['small',7,.06],['standard',12,.09],['large',18,.14]] as const){
  expect(threshold('tilt',p)).toBe(t);expect(threshold('gaze',p)).toBe(g);
 }
});
it('R2 R3 one step per hold, then rearm',()=>{
 const gate=makeGate(12,700),step=gate.step;
 expect([0,350,699].map(t=>step(-12,t))).toEqual([null,null,null]);
 expect(step(-12,700)).toBe('next');
 for(const t of [900,1200,1500])expect(step(-12,t)).toBeNull();
 step(0,1600);step(0,1949);
 for(const t of [1950,2300,2650])expect(step(13,t)).toBeNull();
 step(0,2700);step(0,3050);step(12,3100);step(12,3450);
 expect(step(12,3800)).toBe('back');
});
it('R4 gaps and reversal discard prior dwell',()=>{
 const {step}=makeGate(7,500);
 step(-8,0);step(-8,250);step(null,300);expect(step(-8,500)).toBeNull();
 expect(step(-8,900)).toBeNull();step(8,1100);expect(step(8,1400)).toBeNull();
 expect(step(8,1600)).toBe('back');
});

