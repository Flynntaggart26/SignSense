import {describe,it,expect} from 'vitest';
import {createHeadFilter} from '../src/graph/headFilter';
import type {Bounds} from '../src/graph/types';

const bounds:Bounds={xMin:-2,xMax:8,yMin:-1,yMax:1};

describe('graph head filter',()=>{
 it('centers and rejects jitter or stale input',()=>{
  const h=createHeadFilter(bounds,{range:20,dead:2,invert:false});
  h.calibrate(10);
  expect(h.move(11,0)).toBe(0);
  for(let i=1;i<=30;i++) h.move(30,i*40);
  expect(h.move(30,1240)).toBeCloseTo(8,2);
  expect(h.move(30,1600)).toBeNull();
  expect(h.move(30,1640)).toBeNull();
  h.calibrate(30);
  expect(h.move(30,1680)).toBe(0);
 });
 it('maps the left end and supports inversion',()=>{
  const h=createHeadFilter(bounds,{range:20,dead:2,invert:false});h.calibrate(0);
  expect(h.move(-20,0)).toBeCloseTo(-2,5);
  const rev=createHeadFilter(bounds,{range:20,dead:2,invert:true});rev.calibrate(0);
  expect(rev.move(20,0)).toBeCloseTo(-2,5);
 });
 it('clamps options, supports a positive-only X range, and rejects invalid order',()=>{
  const h=createHeadFilter({xMin:2,xMax:8,yMin:-1,yMax:1},{range:2,dead:3,invert:false});
  expect(h.move(0,0)).toBeNull();h.calibrate(0);
  expect(h.move(100,10)).toBeCloseTo(8,5);
  expect(h.move(100,10)).toBeNull();
 });
 it('has similar settled output at 15, 30 and 60 FPS and suppresses center jitter',()=>{
  const sample=(fps:number)=>{const h=createHeadFilter(bounds,{range:20,dead:2,invert:false});h.calibrate(0);let out=0;for(let i=0;i<=fps*2;i++)out=h.move(10,i*1000/fps)!;return out;};
  expect(sample(15)).toBeCloseTo(sample(30),1);expect(sample(30)).toBeCloseTo(sample(60),1);
  const h=createHeadFilter(bounds,{range:20,dead:2,invert:false});h.calibrate(0);
  for(let i=0;i<100;i++)expect(h.move(i%2?1:-1,i*16)).toBe(0);
 });
});
