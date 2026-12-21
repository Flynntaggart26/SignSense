import type {Plot,Curve,Point,XY} from './types';

export type Run={from:number,to:number,direction:'rising'|'falling'|'flat'};
export function describePlot(plot:Plot,curve:Curve):{runs:Run[],total:number,points:Point[]} {
  const {xMin,xMax,yMin,yMax}=plot.bounds;
  const visible=({x,y}:XY)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=xMin&&x<=xMax&&y>=yMin&&y<=yMax;
  const tolerance=1e-8*Math.max(1,yMax-yMin);
  const runs:Run[]=[];
  let total=0;
  for(const segment of plot.segments[curve]){
    let current:Run|undefined;
    for(let i=1;i<segment.length;i++){
      const a=segment[i-1],b=segment[i];
      // A gap is a hard boundary even if the slope resumes in the same direction.
      if(!visible(a)||!visible(b)||b.x<=a.x){current=undefined;continue}
      const dy=b.y-a.y;
      const direction=Math.abs(dy)<=tolerance?'flat':dy>0?'rising':'falling';
      if(current?.direction===direction)current.to=b.x;
      else{
        current={from:a.x,to:b.x,direction};
        if(++total<=8)runs.push(current);
      }
    }
  }
  const points=plot.points.filter(p=>visible(p)&&(p.curve===curve||p.curve==='both')).sort((a,b)=>a.x-b.x);
  return {runs,total,points};
}
