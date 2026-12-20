import type {Curve,Plot} from './types';
import {sample} from './mathAnalyzer';

export function draw(canvas:HTMLCanvasElement,p:Plot,x:number,c:Curve):void {
 const rect=canvas.getBoundingClientRect(),ratio=window.devicePixelRatio||1,w=Math.max(1,rect.width),h=Math.max(1,rect.height);
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const ctx=canvas.getContext('2d');if(!ctx)return;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 const m={l:48,r:16,t:16,b:34},pw=Math.max(1,w-m.l-m.r),ph=Math.max(1,h-m.t-m.b),b=p.bounds;
 const px=(v:number)=>m.l+(v-b.xMin)/(b.xMax-b.xMin)*pw,py=(v:number)=>m.t+ph-(v-b.yMin)/(b.yMax-b.yMin)*ph;
 ctx.fillStyle='#f4f7fb';ctx.fillRect(m.l,m.t,pw,ph);ctx.strokeStyle='#8998a8';ctx.strokeRect(m.l,m.t,pw,ph);
 ctx.strokeStyle='#aeb9c5';ctx.lineWidth=1;ctx.beginPath();if(b.xMin<=0&&b.xMax>=0){ctx.moveTo(px(0),m.t);ctx.lineTo(px(0),m.t+ph)}if(b.yMin<=0&&b.yMax>=0){ctx.moveTo(m.l,py(0));ctx.lineTo(m.l+pw,py(0))}ctx.stroke();
 for(const curve of ['f','g'] as const){ctx.strokeStyle=curve==='f'?'#7ee0c3':'#ffc778';ctx.lineWidth=curve===c?3:2;ctx.setLineDash(curve==='g'?[8,5]:[]);for(const seg of p.segments[curve]){ctx.beginPath();seg.forEach((q,i)=>i?ctx.lineTo(px(q.x),py(q.y)):ctx.moveTo(px(q.x),py(q.y)));ctx.stroke()}ctx.setLineDash([])}
 for(const point of p.points){if(point.curve!=='both'&&point.curve!==c)continue;ctx.beginPath();ctx.fillStyle='#182333';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.arc(px(point.x),py(point.y),5,0,Math.PI*2);ctx.fill();ctx.stroke()}
 const y=sample(p,c,x);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(px(x),m.t);ctx.lineTo(px(x),m.t+ph);ctx.stroke();ctx.setLineDash([]);if(y!==null&&y>=b.yMin&&y<=b.yMax){ctx.beginPath();ctx.arc(px(x),py(y),7,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke()}
 ctx.fillStyle='#fff';ctx.font='12px system-ui';ctx.fillText(String(b.xMin),m.l,m.t+ph+20);ctx.fillText(String(b.xMax),m.l+pw-24,m.t+ph+20);
}
