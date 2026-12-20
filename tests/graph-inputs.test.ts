import {describe, expect, it} from 'vitest';
import {compileCurve, validateBounds} from '../src/graph/expressions';
import {parseCSV} from '../src/graph/csv';

describe('graph inputs',()=>{
  it('limits the mathematical language',()=>{
    expect(compileCurve('x^3 - 3*x')(2)).toBe(2);
    expect(compileCurve('1/x')(0)).toBeNull();
    expect(compileCurve('sqrt(x)')(-1)).toBeNull();
    for(const s of ['x=1','f(x)=x','[1,2]','a.b','1;2','random()','2^3^4']) expect(()=>compileCurve(s)).toThrow();
    expect(()=>compileCurve('x'.repeat(257))).toThrow();
    expect(()=>compileCurve('y+1')).toThrow();
    expect(parseCSV('X,Y\n0,1\n2,3')).toEqual([{x:0,y:1},{x:2,y:3}]);
    expect(()=>parseCSV('0,1\n0,2')).toThrow();
    expect(()=>parseCSV('\uFEFFX,Y\n0,1\n2,3')).toThrow();
    expect(()=>parseCSV('0,1\n2')).toThrow();
    expect(()=>validateBounds({xMin:1,xMax:1,yMin:0,yMax:1})).toThrow();
    expect(()=>validateBounds({xMin:2,xMax:1,yMin:0,yMax:1})).toThrow();
  });
});
