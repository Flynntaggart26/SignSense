import {existsSync,readFileSync} from 'node:fs';
import {it,expect,vi} from 'vitest';
import {probabilities,predict,dispatchLive,canRunLive,type Model} from '../src/predict';
import {gate} from '../src/gesture';
const model:Model={version:1,labels:['neutral','point','fist','palm','pinch'],mean:Array(63).fill(0),scale:Array(63).fill(1),W:Array.from({length:5},(_,i)=>Array.from({length:63},(_,j)=>i===j?1:0)),b:[0,1,2,3,4],kind:'softmax'};
it('normalizes scores and returns the highest class',()=>{const p=probabilities(model,Array(63).fill(0));expect(p).toHaveLength(5);expect(p.reduce((a,b)=>a+b,0)).toBeCloseTo(1);expect(predict(model,Array(63).fill(0))).toEqual({label:'pinch',score:p[4]});});
it('supports normalized one-vs-rest sigmoid probabilities',()=>{const p=probabilities({...model,kind:'ovr'},Array(63).fill(0));expect(p.reduce((a,b)=>a+b,0)).toBeCloseTo(1);});
it('preserves relative probability for very negative OVR logits',()=>{const m={...model,kind:'ovr' as const,b:[-60,-61,-62,-63,-64]};const p=probabilities(m,Array(63).fill(0));expect(p[0]).toBeCloseTo(.6364,3);expect(p[1]).toBeCloseTo(.2341,3);});
it('rejects incompatible shapes, invalid scale and nonfinite inputs',()=>{expect(()=>probabilities({...model,scale:[0,...Array(62).fill(1)]},Array(63).fill(0))).toThrow();expect(()=>probabilities(model,Array(62).fill(0))).toThrow();expect(()=>probabilities(model,[Infinity,...Array(62).fill(0)])).toThrow();});
it('dispatches a gated live command only while study mode is active',()=>{const m={...model,b:[10,0,0,0,0],W:model.W.map(r=>r.slice())};m.W[1][0]=20;const x=Array(63).fill(0),point=Array(63).fill(0);point[0]=1;const g=gate(),emit=vi.fn(),run=(features:number[],ms:number,studyActive:boolean)=>dispatchLive(m,features,ms,ms,canRunLive(true,false,studyActive),g,emit);for(const t of [0,100,200,300])run(x,t,true);for(const t of [350,450,550,650,750])run(point,t,true);expect(emit).toHaveBeenCalledWith('next');expect(emit).toHaveBeenCalledTimes(1);const gated=gate(),blocked=vi.fn();for(const t of [0,100,200,300])dispatchLive(m,x,t,t,canRunLive(true,false,false),gated,blocked);for(const t of [350,450,550,650,750])dispatchLive(m,point,t,t,canRunLive(true,false,false),gated,blocked);expect(blocked).not.toHaveBeenCalled();expect(canRunLive(true,true,true)).toBe(false);});

const weights = 'public/model.json', parity = 'tests/parity.json';
it.skipIf(!existsSync(weights) && !existsSync(parity))('matches the Python estimator probabilities to six decimal places', () => {
  expect(existsSync(weights), 'Missing public/model.json from the Python export').toBe(true);
  expect(existsSync(parity), 'Missing tests/parity.json from the Python export').toBe(true);
  const exported: Model = JSON.parse(readFileSync(weights, 'utf8'));
  const fixture: {x:number[], probs:number[]} = JSON.parse(readFileSync(parity, 'utf8'));
  expect(fixture.probs).toHaveLength(5);
  probabilities(exported, fixture.x).forEach((p, i) => expect(p).toBeCloseTo(fixture.probs[i], 6));
});
