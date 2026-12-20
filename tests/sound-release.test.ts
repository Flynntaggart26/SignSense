import {describe, expect, it} from 'vitest';
import {eligible} from '../src/sound/release';

describe('sound release gate', () => {
  it('requires measured evidence', () => {
    const m = {events: 30, hours: 10, precision: .90, recall: .85, falsePerHour: .2, p95ms: 2500};
    expect(eligible(null)).toBe(false);
    expect(eligible(m)).toBe(true);
    expect(eligible({...m, events: 29})).toBe(false);
    expect(eligible({...m, p95ms: 2501})).toBe(false);
  });
});
