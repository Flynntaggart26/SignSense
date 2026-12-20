import {compileCurve} from './expressions';
import type {Bounds,Curve,Fn,Plot,Point,Source,XY} from './types';

const finite=(v:number|null):v is number=>v!==null&&Number.isFinite(v);
const clampY=(y:number,b:Bounds)=>y>=b.yMin&&y<=b.yMax;
function dedupe(points:Point[],width:number):Point[]{
 const out:Point[]=[]; for(const p of points.sort((a,b)=>a.x-b.x)){
  const old=out.find(q=>q.kind===p.kind&&q.curve===p.curve&&Math.abs(q.x-p.x)<=1.25e-7*width);
  if(!old) out.push(p);
 } return out;
}
function bisect(fn:Fn,a:number,fa:number,b:number,fb:number):number|null {
 for(let i=0;i<60;i++){const m=(a+b)/2,fm=fn(m);if(!finite(fm))return null;if(Math.abs(fm)<=1e-12||b-a<=1e-12)return Math.round(m*1e12)/1e12;if(Math.sign(fa)!==Math.sign(fm)){b=m;fb=fm}else{a=m;fa=fm}}
 return Math.abs(fn((a+b)/2)??Infinity)<=1e-7?(a+b)/2:null;
}
function continuousRoot(fn:Fn,x:number,b:Bounds):boolean {
 const y=fn(x); if(!finite(y)||Math.abs(y)>1e-7)return false;
 const d=Math.max((b.xMax-b.xMin)*1e-7,1e-9),l=fn(x-d),r=fn(x+d);
 return finite(l)&&finite(r)&&Math.abs(l)<1e7&&Math.abs(r)<1e7;
}
function extrema(fn:Fn,xs:number[],b:Bounds,c:Curve,points:Point[]):void {
 const h=(b.xMax-b.xMin)/4096;
 for(let i=1;i<xs.length-1;i++){
  const x=xs[i],yl=fn(xs[i-1]),y=fn(x),yr=fn(xs[i+1]); if(!finite(yl)||!finite(y)||!finite(yr))continue;
  const dl=y-yl,dr=yr-y;
  if(dl===0||dr===0||Math.sign(dl)===Math.sign(dr))continue;
  let lo=xs[i-1],hi=xs[i+1]; const isMin=dl<0&&dr>0;
  for(let k=0;k<32;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3,v1=fn(m1),v2=fn(m2);if(!finite(v1)||!finite(v2))break;if((v1<v2)===isMin)hi=m2;else lo=m1;}
  const ex=(lo+hi)/2,ey=fn(ex);if(finite(ey)&&clampY(ey,b)){points.push({x:ex,y:ey,kind:isMin?'min':'max',curve:c});if(Math.abs(ey)<=1e-7&&continuousRoot(fn,ex,b))points.push({x:ex,y:ey,kind:'root',curve:c});}
 }
 for(const x of [b.xMin,b.xMax]){const y=fn(x);if(finite(y)&&clampY(y,b)){const near=fn(x+(x===b.xMin?h:-h));if(finite(near)&&((x===b.xMin&&near>y)||(x===b.xMax&&near>y)))points.push({x,y,kind:'min',curve:c});else if(finite(near))points.push({x,y,kind:'max',curve:c});}}
}
export function analyze(s:Source,b:Bounds):Plot {
 const notes:string[]=[];const segments:Plot['segments']={f:[],g:[]};const points:Point[]=[];
 if('rows'in s){const rows=s.rows;segments.f=[rows.map(p=>({...p}))];
  for(let i=1;i<rows.length-1;i++){const a=rows[i-1],p=rows[i],z=rows[i+1];if((p.y-a.y)*(z.y-p.y)<=0&&(p.y!==a.y||p.y!==z.y))points.push({x:p.x,y:p.y,kind:(p.y<a.y&&p.y<z.y)?'min':'max',curve:'f'});if((a.y===0||p.y===0||a.y*p.y<0)&&i<=rows.length-1){const x=a.y===0?a.x:a.x+(p.x-a.x)*(-a.y)/(p.y-a.y);points.push({x,y:0,kind:'root',curve:'f'});}}
  return {bounds:b,segments,points:dedupe(points,b.xMax-b.xMin),notes};
 }
 const f=compileCurve(s.f),g=s.g===undefined?undefined:compileCurve(s.g),curves:Partial<Record<Curve,Fn>>={f};if(g)curves.g=g;
 const width=b.xMax-b.xMin,span=b.yMax-b.yMin,base=4096;let evaluations=0,uncertain=false;
 const evalFn=(fn:Fn,x:number)=>{if(++evaluations>65536){uncertain=true;return null}return fn(x)};
 for(const c of ['f','g'] as const){const fn=curves[c];if(!fn)continue;const xs:number[]=[],ys:(number|null)[]=[];
  const subdivide=(a:number,ya:number|null,z:number,yz:number|null,depth:number)=>{const m=(a+z)/2,ym=evalFn(fn,m);if(depth<8&&evaluations<65536&&(!finite(ya)||!finite(yz)||!finite(ym)||Math.abs(ym-(ya+yz)/2)>span*.0025)){subdivide(a,ya,m,ym,depth+1);subdivide(m,ym,z,yz,depth+1);}else{if(depth===8&&finite(ya)&&finite(yz)&&finite(ym)&&Math.abs(ym-(ya+yz)/2)>span*.0025)uncertain=true;xs.push(a);ys.push(ya);}};
  for(let i=0;i<base;i++){const a=b.xMin+width*i/base,z=b.xMin+width*(i+1)/base,ya=evalFn(fn,a),yz=evalFn(fn,z);subdivide(a,ya,z,yz,0);}xs.push(b.xMax);ys.push(evalFn(fn,b.xMax));
  const seg:XY[][]=[];let current:XY[]=[];
  const push=(x:number,y:number|null)=>{if(!finite(y)){if(current.length>1)seg.push(current);current=[];return}const p={x,y:Math.max(b.yMin,Math.min(b.yMax,y))};if(!clampY(y,b)){if(current.length>1)seg.push(current);current=[];return}current.push(p)};
  for(let i=0;i<base;i++){const x0=xs[i],x1=xs[i+1],y0=ys[i],y1=ys[i+1],xm=(x0+x1)/2,ym=evalFn(fn,xm);if(!finite(y0)||!finite(y1)||!finite(ym)){push(x0,null);push(x1,y1);continue}if(Math.abs(ym-(y0+y1)/2)>span*.0025){uncertain=true;}
   push(x0,y0);if(y0===0||y0*y1<0){const root=y0===0?x0:bisect(fn,x0,y0,x1,y1);if(root!==null&&continuousRoot(fn,root,b)){const ry=fn(root)!;points.push({x:root,y:ry,kind:'root',curve:c});}}
  }push(xs[base],ys[base]);if(current.length>1)seg.push(current);segments[c]=seg;
  for(const x of [b.xMin,b.xMax]){const y=fn(x);if(finite(y)&&Math.abs(y)<=1e-7&&continuousRoot(fn,x,b))points.push({x,y,kind:'root',curve:c});}extrema(fn,xs,b,c,points);
 }
 if(g&&s.f!==s.g){const diff:Fn=x=>{const a=f(x),z=g(x);return finite(a)&&finite(z)?a-z:null};const n=4096;let px=b.xMin,py=diff(px);if(py===0&&f(px)!==null&&g(px)!==null)points.push({x:px,y:f(px)!,kind:'intersection',curve:'both'});
  for(let i=1;i<=n;i++){const x=b.xMin+width*i/n,y=diff(x);if(finite(py)&&finite(y)&&(py===0||y===0||py*y<0)){const rx=py===0?px:bisect(diff,px,py,x,y);if(rx!==null&&continuousRoot(diff,rx,b)){const fy=f(rx),gy=g(rx);if(finite(fy)&&finite(gy)&&Math.abs(fy-gy)<=1e-7)points.push({x:rx,y:(fy+gy)/2,kind:'intersection',curve:'both'});}}px=x;py=y;}
  const approx:Point[]=[];extrema(diff,Array.from({length:n+1},(_,i)=>b.xMin+width*i/n),b,'f',approx);for(const q of approx){if(Math.abs(q.y)<=1e-7){const fy=f(q.x),gy=g(q.x);if(finite(fy)&&finite(gy)&&Math.abs(fy-gy)<=1e-7)points.push({x:q.x,y:(fy+gy)/2,kind:'intersection',curve:'both'});}}
 }
 if(g&&s.f===s.g)notes.push('The curves overlap across the plotted interval.');
 if(uncertain)notes.push('Approximate results — narrow the range');
 return {bounds:b,segments,points:dedupe(points,width),notes};
}
export function sample(p:Plot,c:Curve,x:number):number|null {
 if(!Number.isFinite(x))return null;for(const seg of p.segments[c])for(let i=1;i<seg.length;i++){const a=seg[i-1],z=seg[i];if(x>=a.x&&x<=z.x){if(x===a.x)return a.y;if(x===z.x)return z.y;return a.y+(z.y-a.y)*(x-a.x)/(z.x-a.x);}}return null;
}
