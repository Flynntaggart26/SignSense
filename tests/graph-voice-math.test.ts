import { describe, expect, it } from 'vitest';
import { parseDesmosData, spokenMath } from '../src/graph/voiceMath';

describe('graph voice math', () => {
  it('converts English and Turkish spoken operators to graph expressions', () => {
    expect(spokenMath('x squared minus 4', 'en')).toBe('x^2 - 4');
    expect(spokenMath('İks kare eksi dört.', 'tr')).toBe('x^2 - 4');
    expect(spokenMath('iks kare eksi dört', 'tr')).toBe('x^2 - 4');
  });
  it('imports official getExpressions data and graphpaper bounds', () => {
    const parsed = parseDesmosData(JSON.stringify({ expressions: [{ id: '1', type: 'expression', latex: 'y=x^2-4' }, { id: '2', type: 'expression', latex: 'y=2x+3' }], graphpaperBounds: { mathCoordinates: { left: -4, right: 4, bottom: -6, top: 12 } } }));
    expect(parsed.f).toBe('x^2-4');
    expect(parsed.g).toBe('2*x+3');
    expect(parsed.bounds).toEqual({ xMin: -4, xMax: 4, yMin: -6, yMax: 12 });
  });
});

