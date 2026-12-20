import {describe,it,expect} from 'vitest';
import {analyze,sample} from '../src/graph/mathAnalyzer';
import type {Bounds} from '../src/graph/types';

const b:Bounds={xMin:-4,xMax:4,yMin:-6,yMax:12};
describe('graph math analysis',()=>{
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
  const e=analyze({f:'x'}, {xMin:0,xMax:2,yMin:-1,yMax:3});
  expect(e.points.some(q=>q.kind==='root'&&q.x===0)).toBe(true);
  expect(analyze({f:'tan(x)'},{xMin:1,xMax:2,yMin:-10,yMax:10}).segments.f.length).toBeGreaterThan(1);
 });
 it('keeps CSV vertices and interpolates only within data',()=>{
  const p=analyze({rows:[{x:0,y:1},{x:1,y:0},{x:2,y:1}]},{xMin:0,xMax:2,yMin:-1,yMax:2});
  expect(p.points.some(q=>q.kind==='min'&&q.x===1)).toBe(true);
  expect(sample(p,'f',2.5)).toBeNull();
 });
});
