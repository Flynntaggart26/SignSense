import type {Bounds,Point} from './types';

export type Tone={pan:number;hz:number;wave:OscillatorType};
export type SoundStyle='soft'|'detailed';

export function tone(bounds:Bounds,x:number,y:number|null):Tone|null {
 if(y===null||!Number.isFinite(x)||!Number.isFinite(y)||x<bounds.xMin||x>bounds.xMax||y<bounds.yMin||y>bounds.yMax||bounds.xMax<=bounds.xMin||bounds.yMax<=bounds.yMin)return null;
 const u=(x-bounds.xMin)/(bounds.xMax-bounds.xMin);
 const v=(y-bounds.yMin)/(bounds.yMax-bounds.yMin);
 return {pan:Math.max(-1,Math.min(1,2*u-1)),hz:Math.max(220,Math.min(880,220*4**v)),wave:y<0?'triangle':'sine'};
}

// Longer fades and gentler gains make graph audio softer and less abrupt.
const FADE_SECONDS=.05;
// Slow parameter sweeps keep the tone from clicking between points.
const SMOOTH_TIME=.12;
// Tone output gain and cue peak, scaled down from the old harsh values.
const TONE_GAIN=.1;
const CUE_PEAK=.45;
// Cue bursts are shorter and softer than before.
const CUE_SHORT_SECONDS=.06;
const CUE_LONG_SECONDS=.1;
// Soft style tames the bright square/sawtooth harmonics with a gentle lowpass.
const SOFT_CUTOFF=3000;
const SOFT_Q=.7;
type CueVoice={oscillator:OscillatorNode;gain:GainNode};

export function createEngine(){
 let context:AudioContext|undefined;
 let toneOutput:GainNode|undefined;
 let cueOutput:GainNode|undefined;
 let panner:StereoPannerNode|undefined;
 let toneOscillator:OscillatorNode|undefined;
 let toneVoice:GainNode|undefined;
 let toneFilter:BiquadFilterNode|undefined;
 let toneWave:OscillatorType|undefined;
 let toneStyle:SoundStyle|undefined;
 let styleValue:SoundStyle='soft';
 let levelValue=.2;
 let muted=false;
 let toneActive=false;
 const cues=new Set<CueVoice>();

 const ramp=(node:AudioParam,value:number,now:number,duration=FADE_SECONDS)=>{
  node.cancelScheduledValues(now);
  node.setValueAtTime(node.value,now);
  node.linearRampToValueAtTime(value,now+duration);
 };

 const makeVoice=(wave:OscillatorType,force=false)=>{
  if(!context||!toneOutput)return;
  if(toneOscillator&&toneVoice&&toneWave===wave&&toneStyle===styleValue&&!force)return;
  const now=context.currentTime;
  const oldOscillator=toneOscillator;
  const oldVoice=toneVoice;
  const oldFilter=toneFilter;
  const oscillator=context.createOscillator();
  const voice=context.createGain();
  oscillator.type=wave;
  voice.gain.value=0;
  oscillator.connect(voice);
  let filter:BiquadFilterNode|undefined;
  const needsFilter=styleValue==='soft'&&(wave==='square'||wave==='sawtooth')&&typeof context.createBiquadFilter==='function';
  if(needsFilter){
   filter=context.createBiquadFilter();
   filter.type='lowpass';
   filter.frequency.value=SOFT_CUTOFF;
   filter.Q.value=SOFT_Q;
   voice.connect(filter);
   filter.connect(panner??toneOutput);
  }else{
   voice.connect(panner??toneOutput);
  }
  oscillator.start(now);
  ramp(voice.gain,1,now);
  if(oldOscillator&&oldVoice){
   ramp(oldVoice.gain,0,now);
   oldOscillator.stop(now+FADE_SECONDS+.002);
   oldOscillator.onended=()=>{oldOscillator.disconnect();oldVoice.disconnect();oldFilter?.disconnect()};
  }
  toneOscillator=oscillator;
  toneVoice=voice;
  toneFilter=filter;
  toneWave=wave;
  toneStyle=styleValue;
 };

 const stopTone=()=>{
  if(!context)return;
  const now=context.currentTime;
  if(toneVoice&&toneOscillator){
   ramp(toneVoice.gain,0,now);
   toneOscillator.stop(now+FADE_SECONDS+.002);
   const oscillator=toneOscillator,voice=toneVoice,filter=toneFilter;
   oscillator.onended=()=>{oscillator.disconnect();voice.disconnect();filter?.disconnect()};
  }
  toneOscillator=undefined;
  toneVoice=undefined;
  toneFilter=undefined;
  toneWave=undefined;
  toneStyle=undefined;
 };

 const stopCues=()=>{
  if(!context)return;
  const now=context.currentTime;
  for(const cue of cues){
   ramp(cue.gain.gain,0,now);
   cue.oscillator.stop(now+FADE_SECONDS+.002);
  }
 };

 const unlock=async()=>{
  if(!context){
   context=new AudioContext();
   toneOutput=context.createGain();
   toneOutput.gain.value=0;
   toneOutput.connect(context.destination);
   cueOutput=context.createGain();
   cueOutput.gain.value=0;
   cueOutput.connect(context.destination);
   panner=context.createStereoPanner?.();
   panner?.connect(toneOutput);
  }
  if(context.state==='suspended')await context.resume();
  const now=context.currentTime;
  ramp(cueOutput!.gain,muted?0:levelValue*.4,now);
 };

 const update=(value:Tone|null)=>{
  if(!context||!toneOutput)return;
  const now=context.currentTime;
  toneActive=!!value&&!muted;
  ramp(toneOutput.gain,toneActive?levelValue*TONE_GAIN:0,now);
  if(!value||muted){stopTone();return}
  makeVoice(value.wave);
  toneOscillator!.frequency.setTargetAtTime(value.hz,now,SMOOTH_TIME);
  if(panner)panner.pan.setTargetAtTime(value.pan,now,SMOOTH_TIME);
 };

 const cue=(point:Point)=>{
  if(!context||!cueOutput||muted)return;
  const frequencies=point.kind==='intersection'?[440,550,660]:point.kind==='root'?[760]:point.kind==='max'?[660,830]:[440,330];
  const now=context.currentTime;
  const duration=point.kind==='intersection'?CUE_LONG_SECONDS:CUE_SHORT_SECONDS;
  for(const frequency of frequencies){
   const oscillator=context.createOscillator();
   const voice=context.createGain();
   oscillator.frequency.value=frequency;
   oscillator.type='sine';
   voice.gain.value=0;
   oscillator.connect(voice);
   voice.connect(cueOutput);
   const attack=Math.min(FADE_SECONDS,duration/2);
   const release=Math.min(FADE_SECONDS,duration/2);
   ramp(voice.gain,CUE_PEAK,now,attack);
   voice.gain.setValueAtTime(CUE_PEAK,now+duration-release);
   voice.gain.linearRampToValueAtTime(0,now+duration);
   oscillator.start(now);
   oscillator.stop(now+duration+.01);
   const cueVoice={oscillator,gain:voice};
   cues.add(cueVoice);
   oscillator.onended=()=>{cues.delete(cueVoice);oscillator.disconnect();voice.disconnect()};
  }
 };

 return {
  unlock,
  update,
  cue,
  style(value:SoundStyle){
   styleValue=value==='detailed'?'detailed':'soft';
   if(context&&toneOscillator&&toneWave)makeVoice(toneWave,true);
  },
  level(value:number){
   levelValue=Math.max(0,Math.min(1,value));
   if(!context)return;
   const now=context.currentTime;
   ramp(toneOutput!.gain,toneActive&&!muted?levelValue*TONE_GAIN:0,now);
   ramp(cueOutput!.gain,muted?0:levelValue*.4,now);
  },
  mute(value:boolean){
   muted=value;
   if(!context)return;
   const now=context.currentTime;
   ramp(toneOutput!.gain,toneActive&&!muted?levelValue*TONE_GAIN:0,now);
   ramp(cueOutput!.gain,muted?0:levelValue*.4,now);
   if(muted)stopCues();
  },
  stop(){toneActive=false;stopTone();stopCues();if(context&&toneOutput)ramp(toneOutput.gain,0,context.currentTime)},
  async dispose(){
   this.stop();
   panner?.disconnect();toneOutput?.disconnect();cueOutput?.disconnect();
   if(context){await context.close();context=undefined}
   toneOutput=undefined;cueOutput=undefined;panner=undefined;
  },
 };
}
