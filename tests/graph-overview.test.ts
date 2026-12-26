import {it,expect} from 'vitest';
import {describePlot,overviewSpeech} from '../src/graph/overview';
import {analyze} from '../src/graph/mathAnalyzer';
import type {Plot} from '../src/graph/types';
const bounds={xMin:-4,xMax:4,yMin:-6,yMax:12};
const p=analyze({f:'x^2-4'},bounds);
it('R1 parabola',()=>{
 const d=describePlot(p,'f');
 expect(d.runs.map(r=>r.direction)).toEqual(['falling','rising']);
 expect(d.points.filter(x=>x.kind==='root').map(x=>Math.round(x.x))).toEqual([-2,2]);
});
it('R2 gaps',()=>{
 const segments={f:[[{x:-2,y:0},{x:-1,y:1}],[{x:1,y:2},{x:2,y:3}]],g:[]};
 expect(describePlot({...p,segments},'f').runs.map(r=>[r.from,r.to])).toEqual([[-2,-1],[1,2]]);
});
it('R3 flat, clipped, empty and capped',()=>{
 const csv=analyze({rows:[{x:0,y:1},{x:1,y:1}]},bounds);
 expect(describePlot(csv,'f').runs[0].direction).toBe('flat');
 const make=(ys:number[]):Plot=>({...csv,segments:{f:[ys.map((y,i)=>({x:i/4,y}))],g:[]}});
 for(const ys of [[],[1,13,2],[1,NaN,2]])expect(describePlot(make(ys),'f').total).toBe(0);
 const d=describePlot(make([0,1,0,1,0,1,0,1,0,1]),'f');
 expect(d.total).toBe(9);expect(d.runs).toHaveLength(8);
});
it('R4 filters f while keeping intersections',()=>{
 const d=describePlot(analyze({f:'x^2',g:'2*x+3'},bounds),'g');
 expect(d.points.some(x=>x.curve==='f')).toBe(false);
 expect(d.points.filter(x=>x.kind==='intersection')).toHaveLength(2);
});
it('R6 overview speech is localized and mirrors visible runs and points',()=>{
 const en=overviewSpeech(p,'f','en');
 expect(en).toContain('Graph overview for f(x).');
 expect(en).toContain('falling from');
 expect(en).toContain('rising from');
 expect(en).toContain('Root at x -2.000.');
 const tr=overviewSpeech(p,'f','tr');
 expect(tr).toContain('grafiğine genel bakış');
 expect(tr).toContain('yükselen');
 expect(tr).toContain('Kök x noktasında 2.000.');
 const empty=overviewSpeech({...p,segments:{f:[],g:[]},points:[]},'f','en');
 expect(empty).toContain('No continuous samples in view.');
});

