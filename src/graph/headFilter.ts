import type {Bounds} from './types';

type Options={range:number;dead:number;invert:boolean};
type HeadFilter={calibrate:(yaw:number)=>void;move:(yaw:number|null,ms:number)=>number|null;reset:()=>void};

const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

export function createHeadFilter(b:Bounds,opts:Options):HeadFilter {
 const range=clamp(Number.isFinite(opts.range)?opts.range:20,5,35);
 const dead=clamp(Number.isFinite(opts.dead)?opts.dead:2,0,Math.min(4,range-0.001));
 const xCenter=b.xMin<=0&&b.xMax>=0?0:(b.xMin+b.xMax)/2;
 let center:number|null=null,filtered:number|null=null,lastMs:number|null=null;
 const reset=()=>{center=null;filtered=null;lastMs=null;};
 const calibrate=(yaw:number)=>{if(!Number.isFinite(yaw)){reset();return;}center=yaw;filtered=null;lastMs=null;};
 const move=(yaw:number|null,ms:number):number|null=>{
  if(yaw===null||!Number.isFinite(yaw)||!Number.isFinite(ms)){reset();return null;}
  if(center===null)return null;
  if(lastMs!==null&&(ms<=lastMs||ms-lastMs>250)){reset();return null;}
  const diff=yaw-center;
  let t=Math.sign(diff)*clamp((Math.abs(diff)-dead)/(range-dead),0,1);
  if(opts.invert)t=-t;
  const target=t>=0?xCenter+t*(b.xMax-xCenter):xCenter+t*(xCenter-b.xMin);
  if(filtered===null) filtered=target;
  else {const dt=ms-lastMs!;const alpha=1-Math.exp(-dt/90);filtered+=alpha*(target-filtered);}
  lastMs=ms;
  return clamp(filtered,b.xMin,b.xMax);
 };
 return {calibrate,move,reset};
}
