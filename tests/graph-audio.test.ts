import {describe,it,expect,vi} from 'vitest';
import {tone} from '../src/graph/sonificationEngine';
import {cueGate} from '../src/graph/cues';
import {createPlayback,sweepX} from '../src/graph/playback';
import {vibrate,vibrateGraph,stopHaptics} from '../src/sound/haptics';

describe('graph audio',()=>{
 it('maps pitch, pan, silence and fast crossings',()=>{
  const b={xMin:-2,xMax:2,yMin:-1,yMax:1};
  expect(tone(b,-2,-1)).toEqual({pan:-1,hz:220,wave:'triangle'});
  expect(tone(b,0,0)).toEqual({pan:0,hz:440,wave:'sine'});
  expect(tone(b,2,1)?.hz).toBe(880);
  for(const y of [null,NaN,Infinity,2]) expect(tone(b,0,y)).toBeNull();
  expect(sweepX(b,1750)).toBe(0); expect(sweepX(b,3500)).toBe(2);
  const gate=cueGate(), p=[{kind:'root' as const,curve:'f' as const,x:0,y:0}];
  gate(p,-1,4); expect(gate(p,.1,4)).toHaveLength(1); expect(gate(p,.1,4)).toHaveLength(0);
 });
 it('deduplicates colocated cues by priority and gates each crossing once',()=>{
  const gate=cueGate(), points=[{kind:'max' as const,curve:'f' as const,x:0,y:1},{kind:'root' as const,curve:'f' as const,x:0,y:0},{kind:'intersection' as const,curve:'both' as const,x:0,y:0}];
  gate(points,-1,4);expect(gate(points,.5,4)).toEqual([points[2]]);expect(gate(points,.6,4)).toEqual([]);
  expect(gate(points,-1,4)).toEqual([points[2]]);
 });
 it('playback cancels pending frames and lands at the final bound',()=>{
  let cb:FrameRequestCallback|undefined,cancelled:number|undefined;const step=vi.fn();vi.spyOn(performance,'now').mockReturnValue(0);
  vi.stubGlobal('requestAnimationFrame',(f:FrameRequestCallback)=>{cb=f;return 7});vi.stubGlobal('cancelAnimationFrame',(id:number)=>{cancelled=id});
  const p=createPlayback(step),b={xMin:-2,xMax:2,yMin:-1,yMax:1};p.play(b);expect(p.active()).toBe(true);cb?.(1750);expect(step).toHaveBeenLastCalledWith(0,false);cb?.(3500);expect(step).toHaveBeenLastCalledWith(2,true);expect(p.active()).toBe(false);p.play(b);p.stop();expect(cancelled).toBe(7);expect(p.active()).toBe(false);
  vi.unstubAllGlobals();
 });
 it('keeps graph vibration behind an active environment alert',()=>{
  const calls:unknown[]=[];vi.stubGlobal('navigator',{vibrate:(pattern:unknown)=>{calls.push(pattern);return true}});vi.spyOn(Date,'now').mockReturnValue(100);
  expect(vibrate('bell',true)).toBe(true);const alertCount=calls.length;expect(vibrateGraph(40,true)).toBe(false);expect(calls).toHaveLength(alertCount);
  vi.spyOn(Date,'now').mockReturnValue(10000);expect(vibrateGraph(40,true)).toBe(true);expect(calls.at(-1)).toBe(40);stopHaptics();vi.unstubAllGlobals();
 });
});
