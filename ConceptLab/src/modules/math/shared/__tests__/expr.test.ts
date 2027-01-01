import { describe, expect, it } from 'vitest';
import { compile, diff } from '../expr';

describe('safe expressions', () => {
  it('evaluates', () => {
    expect(compile('x^2 - 4').call(3)).toBe(5);
    expect(compile('sin(pi/2)').call(0)).toBeCloseTo(1, 12);
    expect(compile('x*y', ['x', 'y']).call(3, 4)).toBe(12);
  });
  it('differentiates', () => {
    const d = diff(compile('x^3 - 2*x + 1'), 'x');
    expect(d.call(2)).toBeCloseTo(10, 12);
    expect(diff(compile('x^2*y', ['x', 'y']), 'y').call(3, 5)).toBeCloseTo(9, 12);
  });
  it('rejects dangerous or unknown input', () => {
    for (const bad of ['import("fs")', 'x; y', 'evaluate("1")', 'a+1', 'x = 3', '[1,2]', '"abc"', 'x.y', 'f(x)', 'x!', 'sin', 'x>1', 'x and y', '{a:1}'])
      expect(() => compile(bad), bad).toThrow(RangeError);
    expect(() => compile('x+'.repeat(60) + '1')).toThrow(/too long/);
    expect(() => compile('')).toThrow(/Enter a formula/);
  });
  it('turns complex results into NaN', () => { expect(compile('sqrt(x)').call(-1)).toBeNaN(); });
});
