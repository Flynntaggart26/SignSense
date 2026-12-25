// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import type {HeadFrame} from '../src/graph/headSource';
import {mountReadingFace} from '../src/readingFace';

let emit:(frame:HeadFrame)=>void;
vi.mock('../src/graph/headSource',()=>({createFaceSource:()=>({
  subscribe(fn:typeof emit){emit=fn},start:async()=>{},stop:vi.fn()
})}));

it.each(['tilt','gaze'])('requires dwell, neutral rearming and fresh calibration for %s',async method=>{
 const host=document.createElement('div'),navigate=vi.fn();
 const api=mountReadingFace(host,navigate);
 const start=host.querySelector<HTMLButtonElement>('#motion-start')!;
 const calibrate=host.querySelector<HTMLButtonElement>('#motion-calibrate')!;
 const select=host.querySelector('select')!;
 select.value=method;select.dispatchEvent(new Event('change'));
 let at=0;
 const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
 function frames(value:number,n:number){
   for(let i=0;i<n;i++){at+=100;emit({at,yaw:0,pitch:method==='tilt'?value*15:0,gazeX:method==='gaze'?value*.15:0})}
 }
 try{
   start.click();await Promise.resolve();
   frames(0,5);calibrate.click();frames(-1,5);
   expect(navigate).not.toHaveBeenCalled();
   frames(-1,14);expect(navigate.mock.calls).toEqual([['next']]);
   frames(0,6);frames(1,9);expect(navigate.mock.calls).toEqual([['next'],['back']]);
   api.stop();expect(api.active()).toBe(false);
   start.click();await Promise.resolve();frames(-1,10);
   expect(navigate).toHaveBeenCalledTimes(2);
   api.stop();
 }finally{clock.mockRestore()}
});
it('R5 practice never navigates and exiting requires calibration',async()=>{
 const host=document.createElement('div'),go=vi.fn(),api=mountReadingFace(host,go);
 const click=(id:string)=>host.querySelector<HTMLButtonElement>('#'+id)!.click();
 const choose=(id:string,v:string)=>{const el=host.querySelector<HTMLSelectElement>('#'+id)!;
 el.value=v;el.dispatchEvent(new Event('change'))};
 let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
 const feed=(pitch:number,n:number)=>{for(let i=0;i<n;i++)emit({at:at+=100,pitch,yaw:0})};
 try{
  choose('motion-method','tilt');choose('motion-profile','small');choose('motion-hold','500');click('motion-practice');
  click('motion-start');await Promise.resolve();feed(0,5);click('motion-calibrate');feed(-8,6);
  expect(host.querySelector('[role=status]')!.textContent).toContain('Practice: next');
  click('motion-practice');feed(-8,10);expect(go).not.toHaveBeenCalled();
  feed(0,10);click('motion-calibrate');feed(-8,6);expect(go).toHaveBeenCalledTimes(1);
  at+=1100;feed(0,6);feed(8,8);expect(go).toHaveBeenCalledTimes(1);
 }finally{api.stop();clock.mockRestore()}
});
it('defaults to nose-tip tracking, self-calibrates, and ignores the return motion during the cooldown',async()=>{
 const host=document.createElement('div'),go=vi.fn(),api=mountReadingFace(host,go);
 const start=host.querySelector<HTMLButtonElement>('#motion-start')!;
 let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
 const feed=(noseY:number,from:number,to:number)=>{for(let t=from;t<=to;t+=100){at=t;emit({at:t,yaw:0,pitch:null,gazeX:null,noseY})}};
 try{
  expect(host.querySelector<HTMLSelectElement>('#motion-method')!.value).toBe('nose');
  start.click();await Promise.resolve();
  feed(.45,100,600);
  expect(host.querySelector('[role=status]')!.textContent).toContain('Tracking your nose');
  expect(go).not.toHaveBeenCalled();
  feed(.5,700,1400);
  expect(go.mock.calls).toEqual([['next']]);
  feed(.4,1500,2600);
  expect(go.mock.calls).toEqual([['next']]);
  feed(.4,2900,3300);
  expect(go.mock.calls).toEqual([['next']]);
  feed(.45,3500,3800);
  feed(.4,3900,4600);
  expect(go.mock.calls).toEqual([['next'],['back']]);
  feed(.5,4700,6100);
  expect(go.mock.calls).toEqual([['next'],['back']]);
  expect(host.querySelector<HTMLVideoElement>('.motion-preview')!.hidden).toBe(false);
  api.stop();
  expect(host.querySelector<HTMLVideoElement>('.motion-preview')!.hidden).toBe(true);
 }finally{api.stop();clock.mockRestore()}
});
it('turns the head sideways as a second axis with its own cooldown',async()=>{
 const host=document.createElement('div'),go=vi.fn(),api=mountReadingFace(host,go);
 const start=host.querySelector<HTMLButtonElement>('#motion-start')!;
 let at=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>at);
 const feed=(noseY:number,yaw:number,from:number,to:number)=>{for(let t=from;t<=to;t+=100){at=t;emit({at:t,yaw,pitch:null,gazeX:null,noseY})}};
 try{
  start.click();await Promise.resolve();
  feed(.45,0,100,600);
  expect(host.querySelector('[role=status]')!.textContent).toContain('Tracking your nose');
  // Turning the head right fires next independently of the vertical axis.
  feed(.45,-16,700,1400);
  expect(go.mock.calls).toEqual([['next']]);
  // The return turn during the cooldown is ignored, as is staying turned.
  feed(.45,16,1500,2600);
  expect(go.mock.calls).toEqual([['next']]);
  feed(.45,16,2900,3300);
  expect(go.mock.calls).toEqual([['next']]);
  // Neutral rearms the gate; turning left now fires back.
  feed(.45,0,3500,3800);
  feed(.45,16,3900,4600);
  expect(go.mock.calls).toEqual([['next'],['back']]);
 }finally{api.stop();clock.mockRestore()}
});

