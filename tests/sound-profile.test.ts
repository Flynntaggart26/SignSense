import { describe, expect, it } from 'vitest';
import { fit, match, type Trial } from '../src/sound/profile';

describe('personal sound profiles', () => {
  it('rejects repeats, silence and background', () => {
    const v = new Float32Array(1024), bg = new Float32Array(1024);
    v[0] = bg[1] = 1;
    const t: Trial[] = [1, 2, 3].map(id => ({ id, v, rmsDb: -20, clipped: 0 }));
    expect(() => fit([t[0], t[0], t[2]], bg)).toThrow();
    expect(() => fit([{ ...t[0], rmsDb: -80 }, ...t.slice(1)], bg)).toThrow();
    expect(() => fit(t, v)).toThrow();
    expect(match(fit(t, bg), v)).toBeCloseTo(1);
    expect(match(fit(t, bg), bg)).toBe(0);
  });

  it('rejects invalid vectors, clipped samples, and unrelated examples', () => {
    const bg = new Float32Array(1024); bg[9] = 1;
    const base = new Float32Array(1024); base[0] = 1;
    const trials: Trial[] = [1, 2, 3].map(id => ({ id, v: base, rmsDb: -20, clipped: 0 }));
    expect(() => fit([{ ...trials[0], v: new Float32Array(3) }, ...trials.slice(1)], bg)).toThrow();
    const nan = base.slice(); nan[0] = Number.NaN;
    expect(() => fit([{ ...trials[0], v: nan }, ...trials.slice(1)], bg)).toThrow();
    expect(() => fit([{ ...trials[0], clipped: 0.01 }, ...trials.slice(1)], bg)).toThrow();
    expect(() => fit(trials, base)).toThrow();
    const opposite = base.map(x => -x);
    expect(() => fit([trials[0], trials[1], { ...trials[2], v: opposite }], bg)).toThrow();
  });
});
