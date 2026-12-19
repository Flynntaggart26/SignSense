import {it,expect} from 'vitest';
import {probabilities,predict,type Model} from '../src/predict';
const model:Model={version:1,labels:['neutral','point','fist','palm','pinch'],mean:Array(63).fill(0),scale:Array(63).fill(1),W:Array.from({length:5},(_,i)=>Array.from({length:63},(_,j)=>i===j?1:0)),b:[0,1,2,3,4],kind:'softmax'};
it('normalizes scores and returns the highest class',()=>{const p=probabilities(model,Array(63).fill(0));expect(p).toHaveLength(5);expect(p.reduce((a,b)=>a+b,0)).toBeCloseTo(1);expect(predict(model,Array(63).fill(0))).toEqual({label:'pinch',score:p[4]});});
it('supports normalized one-vs-rest sigmoid probabilities',()=>{const p=probabilities({...model,kind:'ovr'},Array(63).fill(0));expect(p.reduce((a,b)=>a+b,0)).toBeCloseTo(1);});
it('rejects incompatible shapes, invalid scale and nonfinite inputs',()=>{expect(()=>probabilities({...model,scale:[0,...Array(62).fill(1)]},Array(63).fill(0))).toThrow();expect(()=>probabilities(model,Array(62).fill(0))).toThrow();expect(()=>probabilities(model,[Infinity,...Array(62).fill(0)])).toThrow();});
