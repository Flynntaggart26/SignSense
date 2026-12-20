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

  it('requires two positives, releases after three lows, and respects cooldown',()=>{
    const step=detector(['bell']), scores=new Float32Array(521), low=new Float32Array(521);
    scores[349]=0.7;
    low[349]=0.1;
    expect(step(scores,0)).toEqual([]);
    expect(step(scores,480).map(h=>h.kind)).toEqual(['bell']);
    expect(step(low,960)).toEqual([]);
    expect(step(low,1440)).toEqual([]);
    expect(step(low,1920)).toEqual([]);
    expect(step(scores,2400)).toEqual([]);
    expect(step(scores,2880)).toEqual([]);
    expect(step(scores,6480)).toEqual([]);
    expect(step(scores,6960).map(h=>h.kind)).toEqual(['bell']);
  });
});
