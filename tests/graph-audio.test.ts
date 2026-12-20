import {describe,it,expect,vi} from 'vitest';
import {tone} from '../src/graph/sonificationEngine';
import {cueGate} from '../src/graph/cues';
import {sweepX} from '../src/graph/playback';

describe('graph audio',()=>{
 it('maps pitch, pan, silence and fast crossings',()=>{
  const b={xMin:-2,xMax:2,yMin:-1,yMax:1};
  expect(tone(b,-2,-1)).toEqual({pan:-1,hz:220,wave:'triangle'});
  expect(tone(b,0,0)).toEqual({pan:0,hz:440,wave:'sine'});
  expect(tone(b,2,1)?.hz).toBe(880);
  for(const y of [null,NaN,Infinity,2]) expect(tone(b,0,y)).toBeNull();
  expect(sweepX(b,1750)).toBe(0); expect(sweepX(b,3500)).toBe(2);
  const gate=cueGate(), p=[{kind:'root' as const,curve:'f' as const,x:0,y:0}];
  gate(p,-1,4); expect(gate(p,.1,4)).toHaveLength(1); expect(gate(p,.1,4)).toHaveLength(0);
 });
});
