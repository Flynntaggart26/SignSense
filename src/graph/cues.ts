import type {Point} from './types';
export function cueGate(){let prev:number|undefined;const active=new Set<string>();return(points:Point[],x:number,width:number,scan=false):Point[]=>{
 const radius=Math.abs(width)*.005,rearm=Math.abs(width)*.015;if(prev===undefined){prev=x;for(const p of points)if(Math.abs(p.x-x)<=radius)active.add(`${p.kind}:${p.curve}:${p.x}`);return points.filter(p=>Math.abs(p.x-x)<=radius)}
 const lo=Math.min(prev,x),hi=Math.max(prev,x),crossed=points.filter(p=>p.x>=lo&&p.x<=hi||Math.abs(p.x-x)<=radius);for(const p of points){const key=`${p.kind}:${p.curve}:${p.x}`;if(Math.abs(p.x-x)>rearm)active.delete(key)}const out=crossed.filter(p=>{const key=`${p.kind}:${p.curve}:${p.x}`;if(active.has(key))return false;active.add(key);return true});prev=x;
 // Playback serializes distinct cues, even when a root is also a turning point.
 if(scan)return out;
 return out.filter(p=>!out.some(q=>q!==p&&Math.abs(q.x-p.x)<=radius&&priority(q.kind)>priority(p.kind)));
}}
function priority(k:Point['kind']):number{return k==='intersection'?3:k==='root'?2:1}
