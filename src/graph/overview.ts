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

const SPEECH={
  en:{
    noSamples:'No continuous samples in view.',
    gap:'Showing first intervals.',
    from:'from',to:'to',
    directions:{rising:'rising',falling:'falling',flat:'flat'},
    pointLabels:{root:'Root',min:'Minimum',max:'Maximum',intersection:'Intersection'},
    atX:'at x',
    intro:(curve:string)=>`Graph overview for ${curve}(x).`,
  },
  tr:{
    noSamples:'Görünümde sürekli örnek yok.',
    gap:'İlk aralıklar gösteriliyor.',
    from:'başlangıç',to:'bitiş',
    directions:{rising:'yükselen',falling:'düşen',flat:'yatay'},
    pointLabels:{root:'Kök',min:'En düşük nokta',max:'En yüksek nokta',intersection:'Kesişim'},
    atX:'x noktasında',
    intro:(curve:string)=>`${curve}(x) grafiğine genel bakış.`,
  },
} as const;

const spokenNumber=(n:number)=>Number(n.toFixed(3)).toFixed(3);

// Plain-language summary of the visible overview for the selected voice language.
export function overviewSpeech(plot:Plot,curve:Curve,lang:'en'|'tr'):string{
  const {runs,total,points}=describePlot(plot,curve);
  const words=SPEECH[lang];
  const lines:string[]=[words.intro(curve)];
  if(!runs.length)lines.push(words.noSamples);
  else{
    for(const run of runs)lines.push(`${words.directions[run.direction]} ${words.from} ${spokenNumber(run.from)} ${words.to} ${spokenNumber(run.to)}.`);
    if(total>runs.length)lines.push(words.gap);
  }
  for(const point of points)lines.push(`${words.pointLabels[point.kind]} ${words.atX} ${spokenNumber(point.x)}.`);
  return lines.join(' ');
}
