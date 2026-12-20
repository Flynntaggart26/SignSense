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
