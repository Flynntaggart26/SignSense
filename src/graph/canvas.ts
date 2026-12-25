import type {Curve,Plot} from './types';
import {sample} from './mathAnalyzer';

const number=(value:number)=>Number(value.toPrecision(3)).toString();

export function draw(canvas:HTMLCanvasElement,plot:Plot,x:number,active:Curve):void {
 const rect=canvas.getBoundingClientRect(),ratio=Math.min(3,Math.max(2,window.devicePixelRatio||1));
 const width=Math.max(1,rect.width),height=Math.max(1,rect.height);
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
 const margin={left:58,right:18,top:18,bottom:40};
 const plotWidth=Math.max(1,width-margin.left-margin.right),plotHeight=Math.max(1,height-margin.top-margin.bottom);
 const bounds=plot.bounds;
 const px=(value:number)=>margin.left+(value-bounds.xMin)/(bounds.xMax-bounds.xMin)*plotWidth;
 const py=(value:number)=>margin.top+plotHeight-(value-bounds.yMin)/(bounds.yMax-bounds.yMin)*plotHeight;

 ctx.fillStyle='#101b2a';ctx.fillRect(0,0,width,height);
 ctx.fillStyle='#111f31';ctx.fillRect(margin.left,margin.top,plotWidth,plotHeight);
 ctx.font='12px system-ui';ctx.lineWidth=1;
 for(let i=0;i<=4;i++){
  const fraction=i/4,xValue=bounds.xMin+fraction*(bounds.xMax-bounds.xMin),yValue=bounds.yMax-fraction*(bounds.yMax-bounds.yMin);
  const x=margin.left+fraction*plotWidth,y=margin.top+fraction*plotHeight;
  ctx.strokeStyle='#33465c';ctx.beginPath();ctx.moveTo(x,margin.top);ctx.lineTo(x,margin.top+plotHeight);ctx.moveTo(margin.left,y);ctx.lineTo(margin.left+plotWidth,y);ctx.stroke();
  ctx.fillStyle='#e7eef7';ctx.textAlign=i===0?'left':i===4?'right':'center';ctx.fillText(number(xValue),x,margin.top+plotHeight+20);
  ctx.textAlign='right';ctx.fillText(number(yValue),margin.left-8,y+4);
 }
 ctx.strokeStyle='#a6b8cc';ctx.lineWidth=1.5;
 if(bounds.xMin<=0&&bounds.xMax>=0){ctx.beginPath();ctx.moveTo(px(0),margin.top);ctx.lineTo(px(0),margin.top+plotHeight);ctx.stroke()}
 if(bounds.yMin<=0&&bounds.yMax>=0){ctx.beginPath();ctx.moveTo(margin.left,py(0));ctx.lineTo(margin.left+plotWidth,py(0));ctx.stroke()}
 ctx.strokeStyle='#a7bacf';ctx.strokeRect(margin.left,margin.top,plotWidth,plotHeight);

 for(const curve of ['f','g'] as const){
  ctx.strokeStyle=curve==='f'?'#51e2c2':'#ffc66d';ctx.lineWidth=curve===active?3.5:2.5;ctx.setLineDash(curve==='g'?[9,6]:[]);
  for(const segment of plot.segments[curve]){ctx.beginPath();segment.forEach((point,index)=>index?ctx.lineTo(px(point.x),py(point.y)):ctx.moveTo(px(point.x),py(point.y)));ctx.stroke()}
  ctx.setLineDash([]);
 }
 for(const point of plot.points){
  if(point.curve!=='both'&&point.curve!==active)continue;
  ctx.beginPath();ctx.arc(px(point.x),py(point.y),5,0,Math.PI*2);ctx.fillStyle=point.kind==='intersection'?'#fff':point.kind==='root'?'#ffd36a':'#b6a8ff';ctx.fill();ctx.strokeStyle='#07111d';ctx.lineWidth=2;ctx.stroke();
 }
 const y=sample(plot,active,x),cx=px(x);
 ctx.strokeStyle='#ffd36a';ctx.lineWidth=2.5;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(cx,margin.top);ctx.lineTo(cx,margin.top+plotHeight);ctx.stroke();ctx.setLineDash([]);
 if(y!==null&&y>=bounds.yMin&&y<=bounds.yMax){
  const cy=py(y);
  const turn=plot.points.find(p=>p.curve===active&&(p.kind==='min'||p.kind==='max')&&Math.abs(px(p.x)-cx)<3);
  if(turn&&width>220){
   ctx.save();ctx.font='600 12px Segoe UI, sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
   const label='('+Number(turn.x.toFixed(3))+', '+Number(turn.y.toFixed(3))+') · '+turn.kind;
   const size=ctx.measureText(label).width+16;
   const left=Math.max(margin.left,Math.min(cx+16,margin.left+plotWidth-size));
   const top=cy<margin.top+45?cy+15:cy-39;
   ctx.fillStyle='#101727';ctx.fillRect(left,top,size,24);ctx.fillStyle='#ffcc62';ctx.fillText(label,left+8,top+12);ctx.restore();
  }
  ctx.beginPath();ctx.arc(cx,cy,9,0,Math.PI*2);ctx.fillStyle='#ffd36a';ctx.fill();ctx.strokeStyle='#07111d';ctx.lineWidth=3;ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx-13,cy);ctx.lineTo(cx+13,cy);ctx.moveTo(cx,cy-13);ctx.lineTo(cx,cy+13);ctx.strokeStyle='#ffd36a';ctx.lineWidth=2;ctx.stroke();
 }
}
