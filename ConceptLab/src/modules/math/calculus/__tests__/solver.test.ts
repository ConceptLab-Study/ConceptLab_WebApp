import { describe, expect, it } from 'vitest';
import { ALGORITHMS, LINES, IDS, traceBisection, traceDerivative, traceExtrema, traceIntegral, traceLimit, traceNewton, traceTaylor, rule } from '../solver';
import { compile } from '../../shared/expr';

const close = (a: number, b: number, t = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(t * Math.max(1, Math.abs(b)));

describe('limits', () => {
  it('sin(x)/x -> 1 at 0, even though f(0) is undefined', () => {
    const r = traceLimit(compile('sin(x)/x'), 0).result;
    expect(r.values.exists).toBe(1); close(r.values.left, 1, 1e-6);
  });
  it('detects a jump and a blow-up', () => {
    expect(traceLimit(compile('abs(x)/x'), 0).result.values.exists).toBe(0);
    expect(traceLimit(compile('1/x'), 0).result.values.exists).toBe(0);
  });
  it('continuous function: just substitute', () => { close(traceLimit(compile('x^2 + 1'), 3).result.values.left, 10, 1e-4); });
});
describe('derivative', () => {
  it('matches the known slope', () => {
    const r = traceDerivative(compile('sin(x)'), 1).result.values;
    close(r.exact, Math.cos(1), 1e-12); close(r.numeric, Math.cos(1), 1e-8);
    close(traceDerivative(compile('x^3 - 2*x + 1'), 2).result.values.exact, 10, 1e-12);
  });
  it('rejects a point where f is undefined', () => { expect(() => traceDerivative(compile('1/x'), 0)).toThrow(/not defined/); });
});
describe('extrema', () => {
  it('x^3 - 3x on [-3, 3]', () => {
    const r = traceExtrema(compile('x^3 - 3*x'), -3, 3).result.values;
    expect(r.critical).toBe(2); close(r.max, 18, 1e-9); close(r.min, -18, 1e-9);
  });
  it('a parabola has one minimum; a line has none inside', () => {
    expect(traceExtrema(compile('(x-1)^2'), -2, 3).result.values).toMatchObject({ critical: 1, min: 0 });
    expect(traceExtrema(compile('2*x + 1'), 0, 4).result.values.critical).toBe(0);
  });
  it('x^3 has a flat point at 0', () => { expect(traceExtrema(compile('x^3'), -1, 1).result.answer).toContain('1 critical'); });
  it('validates the interval', () => { expect(() => traceExtrema(compile('x'), 2, 1)).toThrow(/less than/); });
});
describe('integral', () => {
  it('x^2 from 0 to 3 is 9; Simpson is exact for cubics', () => {
    const r = traceIntegral(compile('x^2'), 0, 3, 6).result.values;
    close(r.simpson, 9, 1e-12); close(r.reference, 9, 1e-12);
    close(rule(compile('x^3').call, 0, 2, 4, 'simpson'), 4, 1e-12);
  });
  it('sin from 0 to pi is 2, and the rules converge at their known orders', () => {
    const f = compile('sin(x)').call;
    const e = (r: 'left' | 'mid' | 'trap' | 'simpson', n: number) => Math.abs(rule(f, 0, Math.PI, n, r) - 2);
    expect(e('left', 100) / e('left', 200)).toBeGreaterThan(1.9);
    expect(e('mid', 20) / e('mid', 40)).toBeGreaterThan(3.8);
    expect(e('trap', 20) / e('trap', 40)).toBeGreaterThan(3.8);
    expect(e('simpson', 10) / e('simpson', 20)).toBeGreaterThan(15);
  });
  it('left and right sums bracket an increasing function', () => {
    const r = traceIntegral(compile('x^2'), 0, 1, 10).result.values;
    expect(r.left).toBeLessThan(1 / 3); expect(r.right).toBeGreaterThan(1 / 3);
  });
  it('rejects odd n and undefined f', () => {
    expect(() => traceIntegral(compile('x'), 0, 1, 5)).toThrow(/even/);
    expect(() => traceIntegral(compile('log(x)'), -1, 1, 4)).toThrow(/defined/);
  });
});
describe('newton and bisection', () => {
  it('square root of 2 both ways', () => {
    close(traceNewton(compile('x^2 - 2'), 1, 1e-10, 20).result.values.root, Math.SQRT2, 1e-9);
    close(traceBisection(compile('x^2 - 2'), 0, 2, 1e-10).result.values.root, Math.SQRT2, 1e-9);
  });
  it('bisection takes about log2((b-a)/tol) steps', () => { const s = traceBisection(compile('x - 0.3'), 0, 1, 1e-6).result.values.steps; expect(s).toBeGreaterThanOrEqual(19); expect(s).toBeLessThanOrEqual(21); });
  it('reports a flat tangent instead of dividing by zero', () => {
    const r = traceNewton(compile('x^2 + 1'), 0, 1e-8, 10).result;
    expect(r.values.converged).toBe(0); expect(r.answer).toContain('No convergence');
  });
  it('requires a sign change', () => { expect(() => traceBisection(compile('x^2 + 1'), -1, 1, 1e-6)).toThrow(/opposite signs/); });
});
describe('taylor', () => {
  it('e^x at 1.5 converges and degree 4 value is the polynomial', () => {
    const r = traceTaylor(compile('exp(x)'), 0, 4, 1.5).result.values;
    close(r.approx, 1 + 1.5 + 1.125 + 0.5625 + 0.2109375, 1e-12);
    expect(traceTaylor(compile('exp(x)'), 0, 8, 1.5).result.values.error).toBeLessThan(r.error);
  });
  it('sin around 0 and a polynomial is reproduced exactly', () => {
    close(traceTaylor(compile('sin(x)'), 0, 7, 1).result.values.approx, Math.sin(1), 1e-4);
    close(traceTaylor(compile('x^3 - x'), 1, 3, 2.5).result.values.approx, 2.5 ** 3 - 2.5, 1e-12);
  });
  it('rejects a centre where a derivative is undefined', () => { expect(() => traceTaylor(compile('log(x)'), 0, 2, 1)).toThrow(); });
});
describe('listings', () => {
  it('lines exist, are short, and every named line is used', () => {
    const f = compile('x^3 - 3*x');
    const runs = {
      limit: traceLimit(compile('sin(x)/x'), 0), derivative: traceDerivative(f, 1), extrema: traceExtrema(f, -3, 3), integral: traceIntegral(f, 0, 2, 4),
      newton: traceNewton(compile('x^2 - 2'), 1, 1e-8, 20), bisection: traceBisection(compile('x^2 - 2'), 0, 2, 1e-4), taylor: traceTaylor(compile('exp(x)'), 0, 3, 1),
    };
    for (const id of IDS) {
      for (const l of ALGORITHMS[id].code) expect(l.length, l).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) { expect(ALGORITHMS[id].code[n - 1].trim(), name).not.toBe(''); if (id === 'newton' && (name === 'flat' || name === 'end')) continue;
        if (id === 'bisection' && name === 'hit') continue; expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('an exact midpoint root uses the hit line', () => {
    const used = new Set(traceBisection(compile('x - 0.5'), 0, 1, 1e-6).steps.map((s) => s.line));
    expect(used.has(LINES.bisection.hit)).toBe(true);
  });
  it('the flat-tangent line of Newton is used when it happens', () => {
    const used = new Set(traceNewton(compile('x^2 + 1'), 0, 1e-8, 10).steps.map((s) => s.line));
    expect(used.has(LINES.newton.flat)).toBe(true); expect(used.has(LINES.newton.end)).toBe(true);
  });
});

import { limitInfCore, limitPoint } from '../solution';
import { CALC_CONFIG } from '../solution';

describe('limits at infinity', () => {
  it('reads inf, infinity and ∞ with a sign, and rejects junk', () => {
    expect(limitPoint('inf')).toBe(Infinity);
    expect(limitPoint(' +Infinity ')).toBe(Infinity);
    expect(limitPoint('-∞')).toBe(-Infinity);
    expect(limitPoint('- inf')).toBe(-Infinity);
    expect(limitPoint('2.5')).toBe(2.5);
    expect(() => limitPoint('infx')).toThrow();
  });
  it('classifies known limits', () => {
    expect(limitInfCore((x) => (2 * x + 1) / (x + 3), 1)).toMatchObject({ kind: 'value' });
    expect(limitInfCore((x) => (2 * x + 1) / (x + 3), 1).value).toBeCloseTo(2, 3);
    expect(limitInfCore((x) => 1 / x, 1).value).toBeCloseTo(0, 5);
    expect(limitInfCore((x) => Math.pow(1 + 1 / x, x), 1).value).toBeCloseTo(Math.E, 4);
    expect(limitInfCore((x) => x * x, -1)).toMatchObject({ kind: 'infinite', sgn: 1 });
    expect(limitInfCore((x) => x ** 3, -1)).toMatchObject({ kind: 'infinite', sgn: -1 });
    expect(limitInfCore(Math.exp, 1)).toMatchObject({ kind: 'infinite', sgn: 1 });
    expect(limitInfCore(Math.exp, -1)).toMatchObject({ kind: 'value' });
    expect(limitInfCore(Math.sin, 1).kind).toBe('none');
    expect(limitInfCore((x) => Math.log(x), 1).kind).toBe('infinite');
    expect(limitInfCore((x) => Math.sqrt(x), -1).kind).toBe('none');
  });
  it('the page solution writes the answer with the infinity sign', () => {
    const a = CALC_CONFIG.solve('limit', { f: '(2*x+1)/(x+3)', c: 'inf' });
    expect(JSON.stringify(a.answer)).toContain('\\infty');
    expect(JSON.stringify(a.answer)).toContain('2');
    const b = CALC_CONFIG.solve('limit', { f: 'x^2', c: '-infinity' });
    expect(JSON.stringify(b.answer)).toContain('=+');
    expect(() => CALC_CONFIG.solve('derivative', { f: 'x^2', c: 'inf' })).toThrow();
  });
});
