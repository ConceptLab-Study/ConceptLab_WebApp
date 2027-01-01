import { describe, expect, it } from 'vitest';
import * as Z from '../solvers/complex';
import { solveCubic, solveLinear, solvePolynomial, solveQuadratic, solveSystem } from '../solvers/equations';
import { findRealRoots } from '../solvers/scientific';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const near = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(a), Math.abs(b)));
const nearZ = (a: Z.Complex, b: Z.Complex, tol = 1e-9) => { near(a.re, b.re, tol); near(a.im, b.im, tol); };
const poly = (c: number[], z: Z.Complex) => c.reduce((acc, k) => Z.add(Z.mul(acc, z), Z.C(k)), Z.C(0));

describe('complex numbers', () => {
  it('parses the usual spellings', () => {
    expect(Z.parseComplex('3+4i')).toEqual({ re: 3, im: 4 });
    expect(Z.parseComplex(' 3 - 4i ')).toEqual({ re: 3, im: -4 });
    expect(Z.parseComplex('-i')).toEqual({ re: 0, im: -1 });
    expect(Z.parseComplex('i')).toEqual({ re: 0, im: 1 });
    expect(Z.parseComplex('2.5i')).toEqual({ re: 0, im: 2.5 });
    expect(Z.parseComplex('7')).toEqual({ re: 7, im: 0 });
    expect(Z.parseComplex('(1+j)')).toEqual({ re: 1, im: 1 });
    expect(Z.parseComplex('1e-3+2i')).toEqual({ re: 0.001, im: 2 });
    expect(Z.parseComplex('2i+3')).toEqual({ re: 3, im: 2 });
    expect(Z.parseComplex('3*i')).toEqual({ re: 0, im: 3 });
  });
  it('rejects nonsense with a plain message', () => {
    for (const bad of ['', 'abc', '3 4', '3++4i', '3+', 'i i', '1/2']) expect(() => Z.parseComplex(bad)).toThrow();
    expect(() => Z.parseComplex('3 4')).toThrow(/between the parts|not a complex/);
  });
  it('does arithmetic exactly on whole numbers', () => {
    const a = Z.C(3, 4), b = Z.C(1, -2);
    expect(Z.mul(a, b)).toEqual({ re: 11, im: -2 });
    expect(Z.div(a, b)).toEqual({ re: -1, im: 2 });
    expect(Z.powInt(Z.C(1, 1), 8)).toEqual({ re: 16, im: 0 });
    expect(Z.powInt(Z.C(0, 1), 2)).toEqual({ re: -1, im: 0 });
    expect(Z.formatComplex(Z.mul(a, b))).toBe('11 - 2i');
    expect(Z.formatComplex(Z.C(0, -1))).toBe('-i');
    expect(Z.formatComplex(Z.C(2, 1))).toBe('2 + i');
    expect(() => Z.div(a, Z.C(0))).toThrow(/zero/);
    expect(() => Z.powInt(a, 1.5)).toThrow(/whole/);
    expect(() => Z.roots(a, 0)).toThrow();
  });
  it('field laws, conjugate and modulus hold on random numbers', () => {
    const r = rnd(1);
    const g = () => Z.C(Math.round((r() - 0.5) * 40), Math.round((r() - 0.5) * 40));
    for (let k = 0; k < 300; k++) {
      const a = g(), b = g(), c = g();
      nearZ(Z.mul(a, Z.add(b, c)), Z.add(Z.mul(a, b), Z.mul(a, c)));
      nearZ(Z.mul(a, b), Z.mul(b, a));
      if (b.re || b.im) nearZ(Z.mul(Z.div(a, b), b), a);
      near(Z.abs(Z.mul(a, b)), Z.abs(a) * Z.abs(b));
      near(Z.abs(a) ** 2, Z.mul(a, Z.conj(a)).re);
      nearZ(Z.powInt(a, 3), Z.mul(a, Z.mul(a, a)));
    }
  });
  it('n-th roots raised to n give back the number and are spread evenly', () => {
    const r = rnd(2);
    for (let k = 0; k < 100; k++) {
      const a = Z.C(Math.round((r() - 0.5) * 20), Math.round((r() - 0.5) * 20)), n = 1 + Math.floor(r() * 8);
      if (!a.re && !a.im) continue;
      const rs = Z.roots(a, n);
      expect(rs).toHaveLength(n);
      rs.forEach((z) => nearZ(Z.powInt(z, n), a, 1e-9));
      if (n > 1) near(Z.abs(rs[0]), Z.abs(rs[1]));
    }
    expect(Z.formatComplex(Z.roots(Z.C(-1), 2)[1])).toBe('-i');
  });
  it('exp and ln are inverses (Euler: e^(i pi) = -1)', () => {
    nearZ(Z.exp(Z.C(0, Math.PI)), Z.C(-1), 1e-12);
    nearZ(Z.exp(Z.ln(Z.C(3, -4))), Z.C(3, -4), 1e-12);
    expect(() => Z.ln(Z.C(0))).toThrow();
  });
});

describe('polynomial equations', () => {
  it('quadratic: real, repeated and complex roots', () => {
    expect(solveQuadratic(1, -3, 2).roots.map((z) => z.re)).toEqual([1, 2]);
    expect(solveQuadratic(1, 2, 1).note).toBe('repeated root');
    const c = solveQuadratic(1, 2, 5).roots;
    expect(c).toEqual([{ re: -1, im: -2 }, { re: -1, im: 2 }]);
    expect(solveQuadratic(0, 2, -4).roots).toEqual([{ re: 2, im: 0 }]);
  });
  it('cubic with known roots', () => {
    expect(solveCubic(1, -6, 11, -6).roots.map((z) => Math.round(z.re * 1e9) / 1e9)).toEqual([1, 2, 3]);
    const t = solveCubic(1, -3, 3, -1); expect(t.note).toBe('triple root'); near(t.roots[0].re, 1, 1e-4);
    const m = solveCubic(1, -5, 8, -4); expect(m.note).toBe('repeated root');
    const x = solveCubic(1, 0, 0, -1).roots; expect(x).toHaveLength(3); expect(x[0]).toEqual({ re: 1, im: 0 });
  });
  it('every root substituted back gives about zero (random polynomials)', () => {
    const r = rnd(3);
    for (let k = 0; k < 400; k++) {
      const deg = 1 + Math.floor(r() * 3);
      const c = Array.from({ length: deg + 1 }, () => Math.round((r() - 0.5) * 20 * 100) / 100);
      if (Math.abs(c[0]) < 0.5) c[0] = 1;
      const s = solvePolynomial(c);
      const big = Math.max(...c.map(Math.abs));
      s.roots.forEach((z) => expect(Z.abs(poly(c, z))).toBeLessThan(1e-6 * big * (1 + Z.abs(z) ** deg)));
      if (!s.note) expect(s.roots).toHaveLength(deg);
      if (deg === 2 || deg === 3) { // conjugate pairs stay together
        s.roots.filter((z) => z.im > 0).forEach((z) => expect(s.roots.some((w) => Math.abs(w.re - z.re) < 1e-8 && Math.abs(w.im + z.im) < 1e-8)).toBe(true));
      }
    }
  });
  it('sum and product of the roots match Vieta on random cubics with three real roots', () => {
    const r = rnd(4);
    for (let k = 0; k < 200; k++) {
      const p = [1, 2, 3].map(() => Math.round((r() - 0.5) * 20));
      if (new Set(p).size < 3) continue;
      const c = [1, -(p[0] + p[1] + p[2]), p[0] * p[1] + p[0] * p[2] + p[1] * p[2], -p[0] * p[1] * p[2]];
      expect(solveCubic(c[0], c[1], c[2], c[3]).roots.map((z) => Math.round(z.re * 1e6) / 1e6 + 0)).toEqual([...p].sort((a, b) => a - b).map((x) => x + 0));
    }
  });
  it('messages for degenerate input', () => {
    expect(() => solveLinear(0, 3)).toThrow(/No solution/);
    expect(() => solveLinear(0, 0)).toThrow(/Every x/);
    expect(() => solvePolynomial([0, 0, 0])).toThrow(/Every x/);
    expect(() => solvePolynomial([1, 2, 3, 4, 5])).toThrow(/degree 3/);
    expect(() => solvePolynomial([0, 0, 5])).toThrow(/No solution/);
  });
});

describe('linear systems', () => {
  it('solves known systems', () => {
    expect(solveSystem([[2, 1, 5], [1, -1, 1]]).x).toEqual([2, 1]);
    const s = solveSystem([[1, 1, 1, 6], [0, 2, 5, -4], [2, 5, -1, 27]]);
    expect(s.kind).toBe('unique'); s.x.forEach((v, i) => near(v, [5, 3, -2][i]));
  });
  it('detects no solution and infinitely many', () => {
    expect(solveSystem([[1, 1, 2], [2, 2, 5]]).kind).toBe('none');
    expect(solveSystem([[1, 1, 2], [2, 2, 4]]).kind).toBe('infinite');
    expect(() => solveSystem([[1, 2], [3, 4]])).toThrow(/needs 2 coefficients/);
    expect(() => solveSystem([[1, 2, 3]])).toThrow(/2 to 4/);
  });
  it('random systems: A x equals b', () => {
    const r = rnd(5);
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(r() * 3);
      const rows = Array.from({ length: n }, () => [...Array.from({ length: n }, () => Math.round((r() - 0.5) * 20)), Math.round((r() - 0.5) * 40)]);
      const s = solveSystem(rows);
      if (s.kind === 'unique') rows.forEach((row) => near(row.slice(0, n).reduce((a, c, i) => a + c * s.x[i], 0), row[n], 1e-7));
    }
  });
});

describe('numerical equation solver', () => {
  it('finds all real roots in the range', () => {
    near(findRealRoots('x^2', '2', -10, 10)[1], Math.SQRT2, 1e-9);
    expect(findRealRoots('x^3 - 6x^2 + 11x - 6', '0', -10, 10).map((x) => Math.round(x * 1e6) / 1e6)).toEqual([1, 2, 3]);
    near(findRealRoots('x^3 - 2x - 5', '0', -10, 10)[0], 2.0945514815423265, 1e-9);
    near(findRealRoots('cos(x)', 'x', -10, 10)[0], 0.7390851332151607, 1e-9);
    expect(findRealRoots('sin(x)', '0', 0, 360, 'DEG').map(Math.round)).toEqual([0, 180, 360]);
  });
  it('catches a double root and ignores a jump in 1/x', () => {
    expect(findRealRoots('(x-2)^2', '0', -10, 10)).toHaveLength(1);
    expect(findRealRoots('1/x', '0', -10, 10)).toEqual([]);
    expect(findRealRoots('x^2 + 1', '0', -10, 10)).toEqual([]);
  });
  it('every root found really solves the equation (random polynomials)', () => {
    const r = rnd(6);
    for (let k = 0; k < 100; k++) {
      const a = Math.round((r() - 0.5) * 10) || 1, b = Math.round((r() - 0.5) * 10), c = Math.round((r() - 0.5) * 10), d = Math.round((r() - 0.5) * 10);
      const text = `(${a})*x^3 + (${b})*x^2 + (${c})*x + (${d})`;
      const found = findRealRoots(text, '0', -50, 50);
      found.forEach((x) => expect(Math.abs(a * x ** 3 + b * x ** 2 + c * x + d)).toBeLessThan(1e-6 * (1 + Math.abs(a * x ** 3))));
      const exact = solvePolynomial([a, b, c, d]).roots.filter((z) => z.im === 0 && Math.abs(z.re) < 50);
      expect(found.length).toBe(new Set(exact.map((z) => Math.round(z.re * 1e5))).size);
    }
  });
  it('rejects bad input with plain messages', () => {
    expect(() => findRealRoots('', '0', -1, 1)).toThrow(/both sides/);
    expect(() => findRealRoots('x', '0', 5, 1)).toThrow(/smaller number/);
    expect(() => findRealRoots('y + 1', '0', -1, 1)).toThrow();
    expect(() => findRealRoots('x +', '0', -1, 1)).toThrow();
    expect(() => findRealRoots('import(1)', '0', -1, 1)).toThrow();
  });
});
