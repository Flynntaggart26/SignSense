import {describe, expect, it} from 'vitest';
import {detector} from '../src/sound/events';

describe('sound event detector',()=>{
  it('sustained and concurrent',()=>{
    const step=detector(['alarm','bell']);
    const x=new Float32Array(521);
    x[349]=x[394]=0.9;
    expect(step(x,0)).toEqual([]);
    expect(step(x,480).map(h=>h.kind)).toEqual(['alarm','bell']);
    for(let i=2;i<32;i++) expect(step(x,i*480)).toEqual([]);
  });

  it('does not bridge lost frames',()=>{
    const step=detector(['bell']), x=new Float32Array(521);
    x[349]=1;
    step(x,0);
    expect(step(x,1500)).toEqual([]);
  });

  it('allows one 0.80 knock and rejects disabled categories',()=>{
    const knock=detector(['knock']), scores=new Float32Array(521);
    scores[353]=0.8;
    expect(knock(scores,0).map(h=>h.kind)).toEqual(['knock']);
    const disabled=detector(['bell']);
    expect(disabled(scores,0)).toEqual([]);
  });

  it('does not trigger from three subthreshold scores',()=>{
    const step=detector(['bell']), scores=new Float32Array(521);
    scores[349]=0.3;
    expect(step(scores,0)).toEqual([]);
    expect(step(scores,480)).toEqual([]);
    expect(step(scores,960)).toEqual([]);
  });
});
