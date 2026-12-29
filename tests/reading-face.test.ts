// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import type {HeadFrame} from '../src/graph/headSource';
import {mountReadingFace} from '../src/readingFace';
import {makeGate,horizontalThreshold,Hold} from '../src/motionGate';

let emit:(frame:HeadFrame)=>void;
vi.mock('../src/graph/headSource',()=>({createFaceSource:()=>({
  subscribe(fn:typeof emit){emit=fn},start:async()=>{},stop:vi.fn()
})}));

it.each(['tilt','gaze'])('vertical scrolls immediately for %s',async method=>{
  const host=document.createElement('div'),navigate=vi.fn(),scroll=vi.fn();
  const api=mountReadingFace(host,navigate,scroll);
  const start=host.querySelector<HTMLButtonElement>('#motion-start')!;
  const calibrate=host.querySelector<HTMLButtonElement>('#motion-calibrate')!;
  const select=host.querySelector<HTMLSelectElement>('#motion-method')!;
  select.value=method;select.dispatchEvent(new Event('change'));
  let at=0;
  const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
  function frames(pitch:number,yaw:number,n:number){
    for(let i=0;i<n;i++){at+=100;emit({at,yaw,pitch,gazeX:0})}
  }
  try{
    start.click();await Promise.resolve();
    frames(0,0,5);calibrate.click();frames(0,0,5);
    expect(scroll).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    if (method === 'tilt') {
      frames(-20,0,14);expect(scroll.mock.calls).toEqual([['down']]);
      frames(0,0,6);frames(20,0,9);expect(scroll.mock.calls).toEqual([['down'],['up']]);
      // Re-arm and fire again
      frames(0,0,6);frames(-20,0,1);expect(scroll.mock.calls.length).toBeGreaterThan(2);
    }
    api.stop();
  }finally{clock.mockRestore()}
});
it('gaze horizontal threshold values', () => {
  expect(horizontalThreshold('gaze', 'small')).toBe(0.06);
  expect(horizontalThreshold('gaze', 'standard')).toBe(0.09);
  expect(horizontalThreshold('gaze', 'large')).toBe(0.14);
});

it('gaze gate fires after 1s hold with negative gazeX', () => {
  const gate = makeGate(horizontalThreshold('gaze', 'standard'), 1000 as Hold);
  let result: 'next' | 'back' | null = null;
  // First frame: candidate set, not enough hold yet
  result = gate.step(-0.1, 100);
  expect(result).toBeNull();
  // Same direction, continuous hold: after 1s, fires 'next'
  expect(gate.step(-0.1, 200)).toBeNull();
  expect(gate.step(-0.1, 300)).toBeNull();
  expect(gate.step(-0.1, 400)).toBeNull();
  expect(gate.step(-0.1, 500)).toBeNull();
  expect(gate.step(-0.1, 600)).toBeNull();
  expect(gate.step(-0.1, 700)).toBeNull();
  expect(gate.step(-0.1, 800)).toBeNull();
  expect(gate.step(-0.1, 900)).toBeNull();
  expect(gate.step(-0.1, 1000)).toBeNull();
  expect(gate.step(-0.1, 1100)).toBe('next');
});

it('scroll fires on downward nose, up on return to center, with cooldown',async()=>{
  const host=document.createElement('div'),go=vi.fn(),scroll=vi.fn(),api=mountReadingFace(host,go,scroll);
  const start=host.querySelector<HTMLButtonElement>('#motion-start')!;
  let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
  const feed=(noseY:number,from:number,to:number)=>{for(let t=from;t<=to;t+=100){at=t;emit({at:t,yaw:0,pitch:null,gazeX:null,noseY})}};
  try{
   expect(host.querySelector<HTMLSelectElement>('#motion-method')!.value).toBe('nose');
   start.click();await Promise.resolve();
   feed(.45,100,600);
   expect(go).not.toHaveBeenCalled();
   expect(scroll).not.toHaveBeenCalled();
   feed(.5,700,1400);
   expect(scroll.mock.calls).toEqual([['down']]);
   expect(go).not.toHaveBeenCalled();
   feed(.4,1500,2600);
   expect(scroll.mock.calls).toEqual([['down']]);
   feed(.45,2900,3300);
   expect(scroll.mock.calls).toEqual([['down']]);
   feed(.45,3500,3800);
   feed(.4,3900,4600);
   expect(scroll.mock.calls).toEqual([['down'],['up']]);
   feed(.5,4700,6100);
   expect(scroll.mock.calls).toEqual([['down'],['up']]);
   api.stop();
  }finally{api.stop();clock.mockRestore()}
});
it('horizontal turn requires 1s hold, left=back right=next',async()=>{
  const host=document.createElement('div'),go=vi.fn(),scroll=vi.fn(),api=mountReadingFace(host,go,scroll);
  const start=host.querySelector<HTMLButtonElement>('#motion-start')!;
  let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
  const feed=(noseY:number,yaw:number,from:number,to:number)=>{for(let t=from;t<=to;t+=100){at=t;emit({at:t,yaw,pitch:null,gazeX:null,noseY})}};
  try{
   start.click();await Promise.resolve();
   feed(.45,0,100,600);
   feed(.5,0,700,1400);
   expect(scroll.mock.calls).toEqual([['down']]);
   feed(.45,-16,700,1400);
   expect(go).not.toHaveBeenCalled();
   at+=1000;feed(.45,-16,2400,3400);
   expect(go.mock.calls).toEqual([['next']]);
   feed(.45,16,3500,4600);
   expect(go.mock.calls).toEqual([['next']]);
   feed(.45,16,4900,5300);
   expect(go.mock.calls).toEqual([['next']]);
   feed(.45,0,5500,5800);
   feed(.45,16,5900,6200);
   at+=1000;feed(.45,16,6300,7300);
   expect(go.mock.calls).toEqual([['next'],['back']]);
   api.stop();
  }finally{api.stop();clock.mockRestore()}
});
it('recalibration re-arms scroll after practice mode',async()=>{
  const host=document.createElement('div'),go=vi.fn(),scroll=vi.fn(),api=mountReadingFace(host,go,scroll);
  const click=(id:string)=>host.querySelector<HTMLButtonElement>('#'+id)!.click();
  const choose=(id:string,v:string)=>{const el=host.querySelector<HTMLSelectElement>('#'+id)!;
  el.value=v;el.dispatchEvent(new Event('change'))};
  let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
  const feed=(pitch:number,n:number)=>{for(let i=0;i<n;i++)emit({at:at+=100,pitch,yaw:0})};
  try{
   choose('motion-method','tilt');choose('motion-profile','small');choose('motion-hold','500');
   click('motion-start');await Promise.resolve();feed(0,5);click('motion-calibrate');feed(-20,6);
   expect(scroll.mock.calls).toContainEqual(['down']);
   // Practice mode blocks navigation but scroll gate still tracks state.
   click('motion-practice');feed(-20,10);expect(go).not.toHaveBeenCalled();
   // Leave practice mode, return to center + recalibrate re-arms the gate.
   click('motion-practice');feed(0,10);click('motion-calibrate');feed(-20,6);
   expect(scroll).toHaveBeenCalledTimes(2);
   // Cooldown after scroll: rapid repeat is ignored.
   at+=1100;feed(0,6);feed(20,8);expect(go).toHaveBeenCalledTimes(0);
   api.stop();
  }finally{api.stop();clock.mockRestore()}
});
