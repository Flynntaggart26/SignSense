import {describe, expect, it} from 'vitest';
import {detector} from '../src/sound/events';

describe('personal and general event merge', () => {
  it('coalesces a personal bell with the general bell while preserving the alarm', () => {
    const step = detector(['alarm', 'bell', 'personal'], 'bell');
    const scores = new Float32Array(521);
    scores[349] = scores[394] = .95;
    step(scores, 0, .95);
    expect(step(scores, 480, .95).map(x => x.kind)).toEqual(['alarm', 'personal']);
    expect(step(scores, 960, .95)).toEqual([]);
  });

  it('requires two personal positives and three low frames to rearm', () => {
    const step = detector(['personal'], 'kettle');
    const scores = new Float32Array(521);
    expect(step(scores, 0, .9)).toEqual([]);
    expect(step(scores, 480, .9).map(x => x.kind)).toEqual(['personal']);
    expect(step(scores, 960, .9)).toEqual([]);
    expect(step(scores, 1440, 0)).toEqual([]);
    expect(step(scores, 1920, 0)).toEqual([]);
    expect(step(scores, 2400, 0)).toEqual([]);
    expect(step(scores, 2880, .9)).toEqual([]);
    expect(step(scores, 3360, .9).map(x => x.kind)).toEqual(['personal']);
  });
});
