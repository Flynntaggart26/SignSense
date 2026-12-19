import type {Command} from './study';
export type Point={x:number;y:number;z:number};
export type Label='neutral'|'point'|'fist'|'palm'|'pinch';
export type Prediction={label:Label;score:number};
export function features(points:Point[]):number[]|null{
 if(points.length!==21||points.some(p=>![p.x,p.y,p.z].every(Number.isFinite)))return null;
 const wrist=points[0],anchor=points[9],scale=Math.hypot(anchor.x-wrist.x,anchor.y-wrist.y,anchor.z-wrist.z);
 if(!Number.isFinite(scale)||scale<1e-6)return null;
 const flip=points[5].x<points[17].x?-1:1;
 return points.flatMap(p=>{const x=((p.x-wrist.x)*flip)/scale;return [x===0?0:x,(p.y-wrist.y)/scale,(p.z-wrist.z)/scale];});
}
export function gate(dwellMs=400,onProgress?:(fraction:number)=>void):(p:Prediction|null,ms:number)=>Command|null{
 let armed=false,neutralSince:number|null=null,active:Label|null=null,since=0,last:number|null=null;
 const reset=()=>{active=null;last=null;onProgress?.(0);};
 return (prediction,ms)=>{
  const valid=prediction!==null&&prediction.score>=.8&&Number.isFinite(ms)&& (last===null||ms-last<=150);
  if(!valid){neutralSince=null;armed=false;reset();last=Number.isFinite(ms)?ms:null;return null;}
  last=ms;
  if(prediction!.label==='neutral'){
   reset();if(neutralSince===null)neutralSince=ms;
   if(ms-neutralSince>=250)armed=true;
   return null;
  }
  neutralSince=null;
  if(!armed){reset();return null;}
  if(active!==prediction!.label){active=prediction!.label;since=ms;onProgress?.(0);}
  const fraction=Math.max(0,Math.min(1,(ms-since)/dwellMs));onProgress?.(fraction);
  if(fraction<1)return null;
  const command:Record<Exclude<Label,'neutral'>,Command>={point:'next',fist:'back',palm:'flip',pinch:'mark'};
  armed=false;neutralSince=null;reset();return command[prediction!.label as Exclude<Label,'neutral'>];
 };
}
