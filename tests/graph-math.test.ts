import { equationBody } from '../src/graph/voiceMath';
import {describe,it,expect} from 'vitest';
import {analyze,sample} from '../src/graph/mathAnalyzer';
import type {Bounds} from '../src/graph/types';
import {compileCurve} from '../src/graph/expressions';

const b:Bounds={xMin:-4,xMax:4,yMin:-6,yMax:12};
describe('graph math analysis',()=>{
 it('accepts familiar labeled and implicit-multiplication equations',()=>{
  expect(compileCurve(equationBody('y = 2x'))(3)).toBe(6);
  expect(compileCurve(equationBody('f(x) = x²'))(3)).toBe(9);
  expect(compileCurve(equationBody('g(x)=2x+1'))(3)).toBe(7);
 });
 it('finds a CSV root in the last or only sampled segment',()=>{
  expect(analyze({rows:[{x:0,y:1},{x:1,y:-1}]},b).points).toContainEqual({x:.5,y:0,kind:'root',curve:'f'});
  expect(analyze({rows:[{x:0,y:1},{x:1,y:1},{x:2,y:-1}]},b).points).toContainEqual({x:1.5,y:0,kind:'root',curve:'f'});
 });
 it('distinguishes poles, roots and tangencies',()=>{
  const roots=(f:string)=>analyze({f},b).points.filter(p=>p.kind==='root');
  expect(roots('x^2-4').map(p=>p.x)).toEqual([-2,2]);
  expect(roots('1/(x-0.123)')).toHaveLength(0);
  expect(roots('(x-0.3)^2')[0].x).toBeCloseTo(.3,5);
  expect(sample(analyze({f:'1/x'},b),'f',0)).toBeNull();
  const cross=(g:string)=>analyze({f:'x^2',g},b).points.filter(p=>p.kind==='intersection');
  expect(cross('2*x+3').map(p=>p.x)).toEqual([-1,3]);
  expect(cross('0')).toHaveLength(1);
  expect(cross('x^2')).toHaveLength(0);
 });
 it('finds extrema, endpoints and rejects non-continuous root candidates',()=>{
  const p=analyze({f:'(x-1)^2'},b);
  expect(p.points.some(q=>q.kind==='min'&&Math.abs(q.x-1)<1e-6)).toBe(true);
  expect(p.points.some(q=>q.kind==='max'&&(q.x===b.xMin||q.x===b.xMax))).toBe(false);
  const e=analyze({f:'x'}, {xMin:0,xMax:2,yMin:-1,yMax:3});
  expect(e.points.some(q=>q.kind==='root'&&q.x===0)).toBe(true);
  expect(analyze({f:'tan(x)'},{xMin:1,xMax:2,yMin:-10,yMax:10}).segments.f.length).toBeGreaterThan(1);
 });
 it('keeps CSV vertices and interpolates only within data',()=>{
  const p=analyze({rows:[{x:0,y:1},{x:1,y:0},{x:2,y:1}]},{xMin:0,xMax:2,yMin:-1,yMax:2});
  expect(p.points.some(q=>q.kind==='min'&&q.x===1)).toBe(true);
  expect(sample(p,'f',2.5)).toBeNull();
 });
 it('finds endpoint and off-grid tangencies, cuts poles and limits coincidence output',()=>{
  expect(analyze({f:'sin(x)'},{xMin:-Math.PI,xMax:Math.PI,yMin:-2,yMax:2}).points.filter(p=>p.kind==='root').map(p=>p.x)).toEqual(expect.arrayContaining([-Math.PI,0,Math.PI]));
  const tangent=analyze({f:'(x-0.3)^2',g:'0'},b).points.filter(p=>p.kind==='intersection');
  expect(tangent.some(p=>Math.abs(p.x-.3)<1e-6)).toBe(true);
  expect(analyze({f:'1/(x-0.123)'},b).segments.f.length).toBeGreaterThan(1);
  const same=analyze({f:'x^2',g:'x^2'},b);expect(same.points.filter(p=>p.kind==='intersection')).toHaveLength(0);expect(same.notes.length).toBeGreaterThan(0);
  expect(analyze({f:'1/x'},{xMin:-1,xMax:1,yMin:-.1,yMax:.1}).notes).toContain('Approximate results — narrow the range');
 });
});
