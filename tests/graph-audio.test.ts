import {describe,it,expect,vi} from 'vitest';
import {createEngine,tone} from '../src/graph/sonificationEngine';
import {cueGate} from '../src/graph/cues';
import {createPlayback,sweepX} from '../src/graph/playback';
import {vibrateGraph,stopHaptics} from '../src/graph/haptics';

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
 it('only vibrates for graph cues when the opt-in is enabled',()=>{
  const calls:unknown[]=[];vi.stubGlobal('navigator',{vibrate:(pattern:unknown)=>{calls.push(pattern);return true}});vi.spyOn(Date,'now').mockReturnValue(100);
  expect(vibrateGraph(40,false)).toBe(false);expect(calls).toHaveLength(0);
  expect(vibrateGraph(40,true)).toBe(true);expect(calls.at(-1)).toBe(40);stopHaptics();expect(calls.at(-1)).toBe(0);vi.unstubAllGlobals();
 });
 it('keeps stopped audio silent and schedules an intersection as one 100 ms chord',async()=>{
  class Param {
   value=0;events:Array<{kind:string,value:number,time:number}> = [];
   cancelScheduledValues(time:number){this.events.push({kind:'cancel',value:this.value,time})}
   setValueAtTime(value:number,time:number){this.value=value;this.events.push({kind:'set',value,time})}
   linearRampToValueAtTime(value:number,time:number){this.value=value;this.events.push({kind:'ramp',value,time})}
   setTargetAtTime(value:number,time:number,_constant:number){this.value=value;this.events.push({kind:'target',value,time})}
  }
  class Gain {
   gain=new Param();connections:unknown[]=[];
   connect(target:unknown){this.connections.push(target);return target}
   disconnect(){}
  }
  class Oscillator {
   frequency=new Param();type:OscillatorType='sine';startAt:number|undefined;stopAt:number|undefined;onended:(()=>void)|null=null;
   connect(target:unknown){return target}
   start(time?:number){this.startAt=time}
   stop(time?:number){this.stopAt=time}
   disconnect(){}
  }
  class FakeContext {
   state='running';currentTime=5;destination={};gains:Gain[]=[];oscillators:Oscillator[]=[];
   createGain(){const node=new Gain();this.gains.push(node);return node as unknown as GainNode}
   createOscillator(){const node=new Oscillator();this.oscillators.push(node);return node as unknown as OscillatorNode}
   createStereoPanner(){return {pan:new Param(),connect:(target:unknown)=>target,disconnect(){}} as unknown as StereoPannerNode}
   async resume(){}
   async close(){this.state='closed'}
  }
  const contexts:FakeContext[]=[];vi.stubGlobal('AudioContext',class extends FakeContext{constructor(){super();contexts.push(this)}});
  const engine=createEngine();await engine.unlock();const ctx=contexts[0],toneGain=ctx.gains[0],cueGain=ctx.gains[1];
  expect(toneGain.gain.value).toBe(0);engine.level(.8);expect(toneGain.gain.value).toBe(0);
  engine.update({pan:0,hz:440,wave:'sine'});expect(toneGain.gain.value).toBeCloseTo(.08);
  engine.stop();engine.level(1);engine.mute(false);expect(toneGain.gain.value).toBe(0);
  engine.cue({kind:'intersection',curve:'both',x:0,y:0});
  const chord=ctx.oscillators.slice(1);expect(chord).toHaveLength(3);expect(chord.every(osc=>osc.startAt===5)).toBe(true);expect(chord.every(osc=>Math.abs((osc.stopAt??0)-5.11)<1e-9)).toBe(true);
  expect(chord.map(osc=>osc.frequency.value)).toEqual([440,550,660]);
  engine.mute(true);expect(cueGain.gain.value).toBe(0);await engine.dispose();vi.unstubAllGlobals();
 });
});

it('keeps both vertex and root cues on a skipped playback frame',()=>{
 const gate=cueGate();
 const points=[{kind:'root' as const,curve:'f' as const,x:0,y:0},{kind:'min' as const,curve:'f' as const,x:0,y:0}];
 gate(points,-1,4,true);
 expect(gate(points,.25,4,true)).toEqual(points);
 expect(gate(points,.3,4,true)).toEqual([]);
});
