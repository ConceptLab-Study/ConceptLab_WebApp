import { C, abs, add, div, mul, sub, tidy, type Complex } from './complex';
import { formatNumber } from '../format';

/** Roots of linear, quadratic and cubic equations (real or complex), and linear systems. */
const clean = (z: Complex): Complex => {
  const t = tidy(z);
  return Math.abs(t.im) < 1e-9 * Math.max(1, Math.abs(t.re)) ? C(t.re, 0) : t;
};
const order = (rs: Complex[]): Complex[] => [...rs].sort((p, q) => (p.im === 0 ? 0 : 1) - (q.im === 0 ? 0 : 1) || p.re - q.re || p.im - q.im);

export interface Solution { roots: Complex[]; steps: string[]; note?: string }

export function solveLinear(a: number, b: number): Solution {
  if (a === 0) throw new Error(b === 0 ? 'Every x is a solution (0 = 0)' : 'No solution (the equation says 0 = a nonzero number)');
  const x = -b / a;
  return { roots: [C(x)], steps: [`x = -b / a = ${formatNumber(-b)} / ${formatNumber(a)} = ${formatNumber(x)}`] };
}

export function solveQuadratic(a: number, b: number, c: number): Solution {
  if (a === 0) return solveLinear(b, c);
  const D = b * b - 4 * a * c;
  const steps = [`D = b² - 4ac = ${formatNumber(b)}² - 4·${formatNumber(a)}·${formatNumber(c)} = ${formatNumber(D)}`];
  if (D > 0) {
    const q = -(b + Math.sign(b || 1) * Math.sqrt(D)) / 2; // avoids cancellation
    steps.push('D > 0, so there are two different real roots: x = (-b ± √D) / 2a');
    return { roots: order([C(q / a), C(c / q)]), steps };
  }
  if (D === 0) {
    steps.push('D = 0, so there is one repeated real root: x = -b / 2a');
    return { roots: [C(-b / (2 * a))], steps, note: 'repeated root' };
  }
  const re = -b / (2 * a), im = Math.sqrt(-D) / (2 * Math.abs(a));
  steps.push('D < 0, so the roots are a complex pair: x = (-b ± i√(-D)) / 2a');
  return { roots: [C(re, -im), C(re, im)], steps };
}

export function solveCubic(a: number, b: number, c: number, d: number): Solution {
  if (a === 0) return solveQuadratic(b, c, d);
  const B = b / a, Cc = c / a, D0 = d / a;
  const p = Cc - (B * B) / 3, q = (2 * B * B * B) / 27 - (B * Cc) / 3 + D0, shift = -B / 3;
  const disc = (q / 2) ** 2 + (p / 3) ** 3;
  const scale = Math.max((q / 2) ** 2, Math.abs((p / 3) ** 3), 1e-300);
  const steps = [`Depressed form t³ + pt + q = 0 with x = t ${shift < 0 ? '-' : '+'} ${formatNumber(Math.abs(shift))}, p = ${formatNumber(p)}, q = ${formatNumber(q)}`];
  let ts: Complex[];
  let note: string | undefined;
  if (Math.abs(disc) <= 1e-12 * scale) {
    if (Math.abs(p) < 1e-12 && Math.abs(q) < 1e-12) { ts = [C(0)]; note = 'triple root'; steps.push('p = q = 0: one triple root'); }
    else { ts = [C((3 * q) / p), C((-3 * q) / (2 * p))]; note = 'repeated root'; steps.push('The discriminant is 0: a repeated root'); }
  } else if (disc > 0) {
    const s = Math.sqrt(disc), u = Math.cbrt(-q / 2 + s), v = Math.cbrt(-q / 2 - s);
    ts = [C(u + v), C(-(u + v) / 2, (Math.sqrt(3) / 2) * (u - v)), C(-(u + v) / 2, (-Math.sqrt(3) / 2) * (u - v))];
    steps.push('Discriminant > 0: one real root and a complex pair (Cardano)');
  } else {
    const r = 2 * Math.sqrt(-p / 3), phi = Math.acos(Math.max(-1, Math.min(1, ((3 * q) / (2 * p)) * Math.sqrt(-3 / p))));
    ts = [0, 1, 2].map((k) => C(r * Math.cos((phi - 2 * Math.PI * k) / 3)));
    steps.push('Discriminant < 0: three different real roots (trigonometric method)');
  }
  let roots = ts.map((t) => C(t.re + shift, t.im));
  if (!note) roots = roots.map((z) => { // two Newton steps remove the last rounding error
    let w = z;
    for (let i = 0; i < 2; i++) {
      const f = add(mul(add(mul(add(mul(C(1), w), C(B)), w), C(Cc)), w), C(D0));
      const fp = add(mul(add(mul(C(3), w), C(2 * B)), w), C(Cc));
      if (abs(fp) > 1e-12) w = sub(w, div(f, fp));
    }
    return w;
  });
  return { roots: order(roots.map(clean)), steps, note };
}

export interface SystemResult { kind: 'unique' | 'none' | 'infinite'; x: number[]; rank: number }
/** Solves A x = b for an n by n system; each row of `rows` is the n coefficients followed by the constant. */
export function solveSystem(rows: number[][]): SystemResult {
  const n = rows.length;
  if (n < 2 || n > 4) throw new Error('Enter 2 to 4 equations');
  if (rows.some((r) => r.length !== n + 1)) throw new Error(`Each line needs ${n} coefficients and then the constant (${n + 1} numbers)`);
  const m = rows.map((r) => [...r]);
  const big = Math.max(1, ...m.flat().map(Math.abs)), eps = 1e-10 * big;
  let rank = 0; const pivotCol: number[] = [];
  for (let col = 0; col < n && rank < n; col++) {
    let best = rank; for (let r = rank + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[best][col])) best = r;
    if (Math.abs(m[best][col]) <= eps) continue;
    [m[rank], m[best]] = [m[best], m[rank]];
    for (let r = 0; r < n; r++) if (r !== rank) { const f = m[r][col] / m[rank][col]; for (let k = col; k <= n; k++) m[r][k] -= f * m[rank][k]; }
    pivotCol.push(col); rank++;
  }
  for (let r = rank; r < n; r++) if (Math.abs(m[r][n]) > eps) return { kind: 'none', x: [], rank };
  if (rank < n) return { kind: 'infinite', x: [], rank };
  const x = Array(n).fill(0); pivotCol.forEach((col, r) => { x[col] = m[r][n] / m[r][col]; });
  return { kind: 'unique', x: x.map((v) => (Math.abs(v) < 1e-12 * big ? 0 : v)), rank };
}

/** Coefficient list "a b c d" (highest power first) to roots; degree 1 to 3. */
export function solvePolynomial(coeffs: number[]): Solution {
  const k = coeffs.findIndex((x) => x !== 0);
  if (k < 0) throw new Error('Every x is a solution (all coefficients are 0)');
  const c = coeffs.slice(k);
  if (c.length === 1) throw new Error('No solution (a nonzero constant is never 0)');
  if (c.length > 4) throw new Error('Equations up to degree 3 are supported');
  if (c.length === 2) return solveLinear(c[0], c[1]);
  if (c.length === 3) return solveQuadratic(c[0], c[1], c[2]);
  return solveCubic(c[0], c[1], c[2], c[3]);
}
