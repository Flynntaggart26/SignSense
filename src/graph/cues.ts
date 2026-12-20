import type {Point} from './types';
export function cueGate(){let prev:number|undefined;const active=new Set<string>();let lastCue=-Infinity;return(points:Point[],x:number,width:number):Point[]=>{
 const radius=Math.abs(width)*.005,rearm=Math.abs(width)*.015;if(prev===undefined){prev=x;for(const p of points)if(Math.abs(p.x-x)<=radius)active.add(`${p.kind}:${p.curve}:${p.x}`);return points.filter(p=>Math.abs(p.x-x)<=radius)}
 const lo=Math.min(prev,x),hi=Math.max(prev,x),out=points.filter(p=>{const key=`${p.kind}:${p.curve}:${p.x}`,dist=Math.abs(p.x-x);if(dist>rearm)active.delete(key);if((p.x>=lo&&p.x<=hi||dist<=radius)&&!active.has(key)){active.add(key);return true}return false});prev=x;if(out.length&&performance.now()-lastCue<120)return[];if(out.length)lastCue=performance.now();return out;
}}
