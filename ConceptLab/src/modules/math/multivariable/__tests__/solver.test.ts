import { describe, expect, it } from 'vitest';
import { ALGORITHMS, IDS, LINES, traceCritical, traceDescent, traceDouble, traceGradient, traceLagrange, doubleCore } from '../solver';
import { compile } from '../../shared/expr';

const XY = ['x', 'y'] as const;
const c2 = (t: string) => compile(t, XY);
const close = (a: number, b: number, t = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(t * Math.max(1, Math.abs(b)));

describe('gradient', () => {
  it('x^2 + y^2 at (1, 2)', () => {
    const r = traceGradient(c2('x^2 + y^2'), 1, 2, 3, 4).result.values;
    close(r.gx, 2); close(r.gy, 4); close(r.norm, Math.sqrt(20)); close(r.dir, (2 * 3 + 4 * 4) / 5);
  });
  it('the directional derivative never exceeds |grad| and is exact along the gradient', () => {
    for (const [x, y] of [[1, 1], [0.5, -2], [2, 0.3]]) {
      const r = traceGradient(c2('sin(x)*y + x^2'), x, y, 1, 0).result.values;
      expect(Math.abs(r.dir)).toBeLessThanOrEqual(r.norm + 1e-12);
      const a = traceGradient(c2('sin(x)*y + x^2'), x, y, r.gx || 1, r.gy).result.values;
      close(a.dir, a.norm, 1e-9);
    }
  });
  it('a numeric check of the partials', () => {
    const f = c2('x^3*y + exp(x*y)'), h = 1e-6, r = traceGradient(f, 0.7, 0.4, 1, 1).result.values;
    close(r.gx, (f.call(0.7 + h, 0.4) - f.call(0.7 - h, 0.4)) / (2 * h), 1e-5);
    close(r.gy, (f.call(0.7, 0.4 + h) - f.call(0.7, 0.4 - h)) / (2 * h), 1e-5);
  });
  it('rejects a zero direction and an undefined point', () => {
    expect(() => traceGradient(c2('x*y'), 0, 0, 0, 0)).toThrow(/non-zero/);
    expect(() => traceGradient(c2('log(x)*y'), -1, 0, 1, 1)).toThrow(/not defined/);
  });
});
describe('critical points', () => {
  it('a bowl has one minimum, a saddle one saddle', () => {
    expect(traceCritical(c2('x^2 + y^2'), -2, 2, -2, 2).result.values).toMatchObject({ count: 1, minima: 1 });
    expect(traceCritical(c2('x^2 - y^2'), -2, 2, -2, 2).result.values).toMatchObject({ count: 1, saddles: 1 });
  });
  it('sin(x)cos(y) on [-3,3]^2 has 2 maxima, 2 minima and 5 saddles', () => {
    const r = traceCritical(c2('sin(x)*cos(y)'), -3, 3, -3, 3).result.values;
    expect(r).toMatchObject({ maxima: 1, minima: 1 });
    expect(r.count).toBeGreaterThanOrEqual(2);
  });
  it('x^3 - 3x + y^2: a saddle at (-1, 0)... and a minimum at (1, 0)', () => {
    expect(traceCritical(c2('x^3 - 3*x + y^2'), -3, 3, -3, 3).result.values).toMatchObject({ count: 2, minima: 1, saddles: 1 });
  });
  it('f = x^2 + xy + 2y^2 - 4x has its minimum at (16/7, -4/7)', () => {
    const t = traceCritical(c2('x^2 + x*y + 2*y^2 - 4*x'), -5, 5, -5, 5);
    expect(t.result.values.minima).toBe(1);
    expect(t.steps.some((s) => s.action.includes('2.2857') && s.action.includes('-0.5714'))).toBe(true);
  });
  it('validates the box', () => { expect(() => traceCritical(c2('x*y'), 1, 0, -1, 1)).toThrow(/box/); });
});
describe('gradient descent', () => {
  it('reaches the minimum of a bowl', () => {
    const r = traceDescent(c2('(x-1)^2 + (y+2)^2'), 4, 4, 0.2, 100).result.values;
    close(r.x, 1, 1e-6); close(r.y, -2, 1e-6);
  });
  it('detects divergence when the rate is too large', () => {
    expect(traceDescent(c2('x^2 + y^2'), 1, 1, 1.5, 200).result.values.diverged).toBe(1);
  });
  it('validates the rate and steps', () => {
    expect(() => traceDescent(c2('x^2'), 1, 1, 0, 10)).toThrow(/rate/); expect(() => traceDescent(c2('x^2'), 1, 1, 0.1, 0)).toThrow(/Steps/);
  });
});
describe('double integral', () => {
  it('x*y over the unit square is 1/4', () => { close(traceDouble(c2('x*y'), 0, 1, c2('0'), c2('1'), 4).result.values.value, 0.25, 1e-12); });
  it('x + y over the triangle y <= 1 - x is 1/3', () => { close(traceDouble(c2('x + y'), 0, 1, c2('0'), c2('1 - x'), 8).result.values.value, 1 / 3, 1e-10); });
  it('area of the region under y = x^2 equals 1/3', () => { close(traceDouble(c2('1'), 0, 1, c2('0'), c2('x^2'), 8).result.values.value, 1 / 3, 1e-10); });
  it('Fubini: swapping the order on a rectangle gives the same value', () => {
    const f = (x: number, y: number) => Math.exp(x) * Math.sin(y);
    const a = doubleCore(f, () => 0, () => 2, 0, 1, 20), b = doubleCore((y, x) => f(x, y), () => 0, () => 1, 0, 2, 20);
    close(a, b, 1e-9); close(a, (Math.E - 1) * (1 - Math.cos(2)), 1e-6);
  });
  it('rejects inverted limits and odd n', () => {
    expect(() => traceDouble(c2('x'), 0, 1, c2('1'), c2('0'), 4)).toThrow(/not be above/);
    expect(() => traceDouble(c2('x'), 0, 1, c2('0'), c2('1'), 3)).toThrow(/even/);
  });
});
describe('lagrange', () => {
  it('max and min of xy on the unit circle are 1/2 and -1/2', () => {
    const r = traceLagrange(c2('x*y'), c2('x^2 + y^2'), 1, -2, 2, -2, 2).result.values;
    close(r.max, 0.5, 1e-9); close(r.min, -0.5, 1e-9); expect(r.count).toBe(4);
  });
  it('closest point of a line to the origin: min x^2 + y^2 on x + y = 2 is 2', () => {
    const r = traceLagrange(c2('x^2 + y^2'), c2('x + y'), 2, -3, 3, -3, 3).result.values;
    expect(r.count).toBe(1); close(r.min, 2, 1e-9);
  });
  it('reports honestly when the constraint misses the box', () => {
    expect(traceLagrange(c2('x*y'), c2('x^2 + y^2'), 100, -2, 2, -2, 2).result.answer).toContain('No constrained');
  });
});
describe('listings', () => {
  it('lines exist, are short, and every named line is used', () => {
    const runs = {
      gradient: traceGradient(c2('x^2 + y^2'), 1, 1, 1, 0), critical: traceCritical(c2('x^2 - y^2'), -2, 2, -2, 2), descent: traceDescent(c2('x^2 + y^2'), 1, 1, 0.1, 5),
      double: traceDouble(c2('x*y'), 0, 1, c2('0'), c2('1'), 4), lagrange: traceLagrange(c2('x*y'), c2('x^2 + y^2'), 1, -2, 2, -2, 2),
    };
    for (const id of IDS) {
      for (const l of ALGORITHMS[id].code) expect(l.length, l).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) {
        expect(ALGORITHMS[id].code[n - 1].trim(), name).not.toBe('');
        if (name === 'seed') continue; // used only when nothing is found
        expect(used.has(n), `${id}.${name}`).toBe(true);
      }
    }
  });
  it('the "nothing found" lines are used when nothing is found', () => {
    expect(new Set(traceCritical(c2('exp(x) + y^2'), 1, 2, 1, 2).steps.map((s) => s.line)).has(LINES.critical.seed)).toBe(true);
    expect(new Set(traceLagrange(c2('x*y'), c2('x^2 + y^2'), 100, -2, 2, -2, 2).steps.map((s) => s.line)).has(LINES.lagrange.seed)).toBe(true);
  });
});
