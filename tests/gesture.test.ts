import {describe,it,expect} from 'vitest';
import {features,gate,type Prediction} from '../src/gesture';
describe('gesture features',()=>{
 it('normalizes reflection, translation and scale',()=>{const p=Array.from({length:21},(_,i)=>({x:i,y:i,z:i}));expect(features(p)).toHaveLength(63);expect(features(p.map(({x,y,z})=>({x:5-2*x,y:2*y,z:2*z})))).toEqual(features(p));expect(features(p.fill(p[0]))).toBeNull();});
 it('rejects malformed vectors',()=>{expect(features([])).toBeNull();const p=Array.from({length:21},()=>({x:0,y:0,z:0}));p[3].x=Infinity;expect(features(p)).toBeNull();});
});
describe('gesture gate',()=>{
 it('requires reset after loss and fires once',()=>{const g=gate(),n={label:'neutral',score:1} as const,a={label:'point',score:.9} as const;let t=0;const run=(v:Prediction|null,k:number)=>Array.from({length:k},()=>g(v,100*t++));expect(run(n,10).filter(Boolean)).toEqual([]);run(a,3);run(null,1);expect(run(a,8).filter(Boolean)).toEqual([]);run(n,4);expect(run(a,12).filter(Boolean)).toEqual(['next']);});
 it('clears on low confidence and gaps',()=>{let progress=0;const g=gate(400,p=>progress=p);g({label:'neutral',score:1},0);g({label:'neutral',score:1},250);g({label:'point',score:.9},300);expect(g({label:'point',score:.7},350)).toBeNull();expect(progress).toBe(0);});
 it('requires fresh neutral after gaps during reset and action',()=>{const n={label:'neutral',score:1} as const,a={label:'point',score:1} as const;const first=gate();first(n,0);first(n,300);expect(Array.from({length:10},(_,i)=>first(a,400+i*100)).filter(Boolean)).toEqual([]);const second=gate();second(n,0);second(n,100);second(n,200);second(n,300);second(a,350);expect(second(a,600)).toBeNull();expect(Array.from({length:5},(_,i)=>second(a,700+i*100)).filter(Boolean)).toEqual([]);});
});
