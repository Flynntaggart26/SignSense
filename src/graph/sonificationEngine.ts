import type {Bounds,Point} from './types';
export type Tone={pan:number;hz:number;wave:OscillatorType};
export function tone(b:Bounds,x:number,y:number|null):Tone|null {
 if(y===null||!Number.isFinite(x)||!Number.isFinite(y)||x<b.xMin||x>b.xMax||y<b.yMin||y>b.yMax||b.xMax<=b.xMin||b.yMax<=b.yMin)return null;
 const u=(x-b.xMin)/(b.xMax-b.xMin),v=(y-b.yMin)/(b.yMax-b.yMin);
 return {pan:Math.max(-1,Math.min(1,2*u-1)),hz:Math.max(220,Math.min(880,220*4**v)),wave:y<0?'triangle':'sine'};
}
export function createEngine(){
 let ctx:AudioContext|undefined,osc:OscillatorNode|undefined,pan:StereoPannerNode|undefined,gain:GainNode|undefined,levelValue=.2,muted=false;
 const unlock=async()=>{if(!ctx){ctx=new AudioContext();gain=ctx.createGain();gain.gain.value=levelValue*.15;gain.connect(ctx.destination);osc=ctx.createOscillator();pan=ctx.createStereoPanner?.();if(pan){osc.connect(pan);pan.connect(gain)}else osc.connect(gain);osc.start()}if(ctx.state==='suspended')await ctx.resume()};
 const update=(t:Tone|null)=>{if(!ctx||!gain||!osc)return;const now=ctx.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(t&&!muted?levelValue*.15:0,now,.012);if(t){osc.frequency.setTargetAtTime(t.hz,now,.012);osc.type=t.wave;if(pan)pan.pan.setTargetAtTime(t.pan,now,.012)}};
 const cue=(p:Point)=>{if(!ctx||!gain||muted)return;const now=ctx.currentTime, frequencies=p.kind==='intersection'?[440,550,660]:p.kind==='root'?[760]:p.kind==='max'?[660,830]:[440,330]; frequencies.forEach((hz,i)=>{const o=ctx!.createOscillator(),g=ctx!.createGain();o.frequency.value=hz;o.type='sine';const start=now+(frequencies.length===1?0:i*.09),dur=.055;g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(1,start+.005);g.gain.setValueAtTime(1,start+dur-.005);g.gain.linearRampToValueAtTime(0,start+dur);o.connect(g);g.connect(gain!);o.start(start);o.stop(start+dur+.01)})};
 return {unlock,update,cue,level:(v:number)=>{levelValue=Math.max(0,Math.min(1,v));if(gain&&ctx)gain.gain.setTargetAtTime(muted?0:levelValue*.15,ctx.currentTime,.012)},mute:(v:boolean)=>{muted=v;if(gain&&ctx)gain.gain.setTargetAtTime(muted?0:levelValue*.15,ctx.currentTime,.008)},stop:()=>update(null),dispose:async()=>{update(null);if(osc){try{osc.stop()}catch{}osc.disconnect()}pan?.disconnect();gain?.disconnect();if(ctx){await ctx.close();ctx=undefined}osc=undefined;pan=undefined;gain=undefined}};
}
