import { Steps, fmt, lineOf, need, num, row, type VizTrace } from '../../statistics/shared/viz';
import type { AlgoInfo, PageConfig } from '../../statistics/shared/StatsPage';
import { compile, diff, show, type Fn } from '../shared/expr';
import { g, isFin } from '../shared/helpers';
import { grid, levelSegments } from '../shared/grid';

/**
 * Multivariable calculus for f(x, y): gradient and directional derivative, critical points with the second-derivative
 * test, gradient descent, double integrals and Lagrange multipliers. Three-dimensional surfaces are drawn as a
 * heat map from above (darker = higher), because the pictures must work without any 3D library.
 */
export type MvId = 'gradient' | 'critical' | 'descent' | 'double' | 'lagrange';
export const IDS: readonly MvId[] = ['gradient', 'critical', 'descent', 'double', 'lagrange'];

export const GRADIENT_CODE: readonly string[] = [
  'double f(double x, double y);',
  'double fx(double x, double y);   // partial derivative in x',
  'double fy(double x, double y);   // partial derivative in y',
  '',
  'struct Grad { double gx, gy, norm, dir; };',
  '',
  'Grad gradientAt(double x, double y, double ux, double uy) {',
  '    double gx = fx(x, y), gy = fy(x, y);',
  '    double len = sqrt(ux * ux + uy * uy);',
  '    double dir = (gx * ux + gy * uy) / len;',
  '    return {gx, gy, sqrt(gx * gx + gy * gy), dir};',
  '}',
  '',
  'double tangentPlane(double x0, double y0, double x, double y) {',
  '    return f(x0, y0) + fx(x0, y0) * (x - x0)',
  '                     + fy(x0, y0) * (y - y0);',
  '}',
];
export const CRITICAL_CODE: readonly string[] = [
  'double fx(double x, double y);    double fy(double x, double y);',
  'double fxx(double x, double y);   double fxy(double x, double y);',
  'double fyy(double x, double y);',
  '',
  'bool newton2(double& x, double& y) {',
  '    for (int i = 0; i < 50; i++) {',
  '        double gx = fx(x, y), gy = fy(x, y);',
  '        double a = fxx(x, y), b = fxy(x, y), d = fyy(x, y);',
  '        double det = a * d - b * b;',
  '        if (fabs(det) < 1e-12) return false;',
  '        double dx = (d * gx - b * gy) / det;',
  '        double dy = (a * gy - b * gx) / det;',
  '        x -= dx;',
  '        y -= dy;',
  '        if (fabs(dx) + fabs(dy) < 1e-10) return true;',
  '    }',
  '    return false;',
  '}',
  '',
  'struct Crit { double x, y; const char* kind; };',
  '',
  'vector<Crit> critical(double x0, double x1,',
  '                      double y0, double y1) {',
  '    vector<Crit> out;',
  '    for (int i = 0; i <= 6; i++)',
  '        for (int j = 0; j <= 6; j++) {',
  '            double x = x0 + (x1 - x0) * i / 6;',
  '            double y = y0 + (y1 - y0) * j / 6;',
  '            if (!newton2(x, y)) continue;',
  '            if (x < x0 - 1e-9 || x > x1 + 1e-9) continue;',
  '            if (y < y0 - 1e-9 || y > y1 + 1e-9) continue;',
  '            bool seen = false;',
  '            for (auto& c : out)',
  '                if (fabs(c.x - x) + fabs(c.y - y) < 1e-6)',
  '                    seen = true;',
  '            if (seen) continue;',
  '            double A = fxx(x, y), B = fxy(x, y), C = fyy(x, y);',
  '            double D = A * C - B * B;',
  '            const char* kind = "unclear";',
  '            if (D > 1e-9)',
  '                kind = A > 0 ? "min" : "max";',
  '            else if (D < -1e-9) kind = "saddle";',
  '            out.push_back({x, y, kind});',
  '        }',
  '    return out;',
  '}',
];
export const DESCENT_CODE: readonly string[] = [
  'double fx(double x, double y);',
  'double fy(double x, double y);',
  '',
  'struct P { double x, y; };',
  '',
  'P descend(double x, double y, double rate, int steps) {',
  '    for (int i = 0; i < steps; i++) {',
  '        double gx = fx(x, y), gy = fy(x, y);',
  '        if (sqrt(gx * gx + gy * gy) < 1e-8) break;',
  '        x -= rate * gx;',
  '        y -= rate * gy;',
  '    }',
  '    return {x, y};',
  '}',
];
export const DOUBLE_CODE: readonly string[] = [
  'double f(double x, double y);',
  'double lo(double x);   // lower limit of y, may depend on x',
  'double hi(double x);   // upper limit of y',
  '',
  'double simpson(function<double(double)> g, double a, double b,',
  '               int n) {',
  '    double h = (b - a) / n, s = g(a) + g(b);',
  '    for (int i = 1; i < n; i++)',
  '        s += g(a + i * h) * (i % 2 ? 4 : 2);',
  '    return s * h / 3;',
  '}',
  '',
  'double doubleIntegral(double a, double b, int n) {',
  '    auto inner = [&](double x) {',
  '        auto slice = [&](double y) { return f(x, y); };',
  '        return simpson(slice, lo(x), hi(x), n);',
  '    };',
  '    return simpson(inner, a, b, n);',
  '}',
];
export const LAGRANGE_CODE: readonly string[] = [
  'double f(double, double);   double g(double, double);',
  'double fx(double, double);  double fy(double, double);',
  'double gx(double, double);  double gy(double, double);',
  'double fxx(double, double); double fxy(double, double);',
  'double fyy(double, double); double gxx(double, double);',
  'double gxy(double, double); double gyy(double, double);',
  '',
  'double det3(const double m[3][3]) {',
  '    return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])',
  '         - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])',
  '         + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);',
  '}',
  '',
  'bool newton3(double& x, double& y, double& l, double c) {',
  '    for (int it = 0; it < 50; it++) {',
  '        double p = gx(x, y), q = gy(x, y);',
  '        double a = fxx(x, y) - l * gxx(x, y);',
  '        double b = fxy(x, y) - l * gxy(x, y);',
  '        double d = fyy(x, y) - l * gyy(x, y);',
  '        double F[3] = {fx(x, y) - l * p, fy(x, y) - l * q,',
  '                       g(x, y) - c};',
  '        double J[3][3] = {{a, b, -p}, {b, d, -q}, {p, q, 0}};',
  '        double D = det3(J);',
  '        if (fabs(D) < 1e-12) return false;',
  '        double s[3];',
  '        for (int k = 0; k < 3; k++) {',
  '            double M[3][3];',
  '            memcpy(M, J, sizeof M);',
  '            for (int r = 0; r < 3; r++) M[r][k] = F[r];',
  '            s[k] = det3(M) / D;',
  '        }',
  '        x -= s[0];',
  '        y -= s[1];',
  '        l -= s[2];',
  '        double step = fabs(s[0]) + fabs(s[1]) + fabs(s[2]);',
  '        if (step < 1e-10) return true;',
  '    }',
  '    return false;',
  '}',
  '',
  'struct Sol { double x, y, l, value; };',
  '',
  'vector<Sol> lagrange(double x0, double x1, double y0, double y1,',
  '                     double c) {',
  '    vector<Sol> out;',
  '    for (int i = 0; i <= 6; i++)',
  '        for (int j = 0; j <= 6; j++) {',
  '            double x = x0 + (x1 - x0) * i / 6;',
  '            double y = y0 + (y1 - y0) * j / 6;',
  '            double n2 = gx(x, y) * gx(x, y) + gy(x, y) * gy(x, y);',
  '            if (n2 < 1e-12) continue;',
  '            double l = (fx(x, y) * gx(x, y)',
  '                      + fy(x, y) * gy(x, y)) / n2;',
  '            if (!newton3(x, y, l, c)) continue;',
  '            if (fabs(g(x, y) - c) > 1e-8) continue;',
  '            if (x < x0 - 1e-9 || x > x1 + 1e-9) continue;',
  '            if (y < y0 - 1e-9 || y > y1 + 1e-9) continue;',
  '            bool seen = false;',
  '            for (auto& s : out)',
  '                if (fabs(s.x - x) + fabs(s.y - y) < 1e-6)',
  '                    seen = true;',
  '            if (!seen) out.push_back({x, y, l, f(x, y)});',
  '        }',
  '    return out;',
  '}',
];

export const LINES = {
  gradient: { partial: lineOf(GRADIENT_CODE, 'double gx = fx(x, y), gy = fy(x, y);'), dir: lineOf(GRADIENT_CODE, 'double dir = (gx * ux'), norm: lineOf(GRADIENT_CODE, 'return {gx, gy, sqrt'), plane: lineOf(GRADIENT_CODE, 'return f(x0, y0) + fx(x0, y0)') },
  critical: { grad: lineOf(CRITICAL_CODE, 'double gx = fx(x, y), gy = fy(x, y);'), hess: lineOf(CRITICAL_CODE, 'double a = fxx(x, y)'), seed: lineOf(CRITICAL_CODE, 'double x = x0 + (x1 - x0) * i / 6;'), test: lineOf(CRITICAL_CODE, 'double D = A * C - B * B;'), push: lineOf(CRITICAL_CODE, 'out.push_back({x, y, kind});') },
  descent: { grad: lineOf(DESCENT_CODE, 'double gx = fx(x, y), gy = fy(x, y);'), move: lineOf(DESCENT_CODE, 'x -= rate * gx;'), end: lineOf(DESCENT_CODE, 'return {x, y};') },
  double: { inner: lineOf(DOUBLE_CODE, 'return simpson(slice, lo(x), hi(x), n);'), outer: lineOf(DOUBLE_CODE, 'return simpson(inner, a, b, n);'), weights: lineOf(DOUBLE_CODE, 's += g(a + i * h) * (i % 2 ? 4 : 2);') },
  lagrange: { seed: lineOf(LAGRANGE_CODE, 'double x = x0 + (x1 - x0) * i / 6;'), system: lineOf(LAGRANGE_CODE, 'double F[3] = {fx(x, y) - l * p'), onG: lineOf(LAGRANGE_CODE, 'if (fabs(g(x, y) - c) > 1e-8) continue;'), push: lineOf(LAGRANGE_CODE, 'if (!seen) out.push_back') },
};
const L = LINES;

type F2 = (x: number, y: number) => number;

// ---- numeric cores (same arithmetic as the C++) ----
export function newton2(fx: F2, fy: F2, fxx: F2, fxy: F2, fyy: F2, x: number, y: number) {
  const path = [{ x, y }];
  for (let i = 0; i < 50; i++) {
    const gx = fx(x, y), gy = fy(x, y), a = fxx(x, y), b = fxy(x, y), d = fyy(x, y);
    const det = a * d - b * b;
    if (Math.abs(det) < 1e-12 || !isFin(det)) return { ok: false, x, y, path };
    const dx = (d * gx - b * gy) / det, dy = (a * gy - b * gx) / det;
    x -= dx; y -= dy; path.push({ x, y });
    if (Math.abs(dx) + Math.abs(dy) < 1e-10) return { ok: true, x, y, path };
    if (!isFin(x) || !isFin(y)) break;
  }
  return { ok: false, x, y, path };
}
export interface Crit { x: number; y: number; kind: 'min' | 'max' | 'saddle' | 'unclear'; D: number; fxx: number; z: number }
export function criticalCore(f: F2, fx: F2, fy: F2, fxx: F2, fxy: F2, fyy: F2, x0: number, x1: number, y0: number, y1: number): Crit[] {
  const out: Crit[] = [];
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
    const r = newton2(fx, fy, fxx, fxy, fyy, x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * j) / 6);
    if (!r.ok) continue;
    const { x, y } = r;
    if (x < x0 - 1e-9 || x > x1 + 1e-9 || y < y0 - 1e-9 || y > y1 + 1e-9) continue;
    if (out.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) < 1e-6)) continue;
    const A = fxx(x, y), B = fxy(x, y), C = fyy(x, y), D = A * C - B * B;
    out.push({ x, y, kind: D > 1e-9 ? (A > 0 ? 'min' : 'max') : D < -1e-9 ? 'saddle' : 'unclear', D, fxx: A, z: f(x, y) });
  }
  return out;
}
export function descentCore(fx: F2, fy: F2, x: number, y: number, rate: number, steps: number) {
  const path = [{ x, y }];
  let stopped: 'flat' | 'steps' | 'diverged' = 'steps';
  for (let i = 0; i < steps; i++) {
    const gx = fx(x, y), gy = fy(x, y);
    if (Math.sqrt(gx * gx + gy * gy) < 1e-8) { stopped = 'flat'; break; }
    x -= rate * gx; y -= rate * gy; path.push({ x, y });
    if (!isFin(x) || !isFin(y) || Math.abs(x) > 1e8 || Math.abs(y) > 1e8) { stopped = 'diverged'; break; }
  }
  return { x, y, path, stopped };
}
export function simpson1(h: (t: number) => number, a: number, b: number, n: number): number {
  const w = (b - a) / n;
  let s = h(a) + h(b);
  for (let i = 1; i < n; i++) s += h(a + i * w) * (i % 2 ? 4 : 2);
  return (s * w) / 3;
}
export function doubleCore(f: F2, lo: (x: number) => number, hi: (x: number) => number, a: number, b: number, n: number): number {
  const inner = (x: number) => simpson1((y) => f(x, y), lo(x), hi(x), n);
  return simpson1(inner, a, b, n);
}
const det3 = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
export interface LagFns { f: F2; g: F2; fx: F2; fy: F2; gx: F2; gy: F2; fxx: F2; fxy: F2; fyy: F2; gxx: F2; gxy: F2; gyy: F2 }
export function newton3(q: LagFns, x: number, y: number, l: number, c: number) {
  for (let it = 0; it < 50; it++) {
    const p = q.gx(x, y), r = q.gy(x, y);
    const a = q.fxx(x, y) - l * q.gxx(x, y), b = q.fxy(x, y) - l * q.gxy(x, y), d = q.fyy(x, y) - l * q.gyy(x, y);
    const F = [q.fx(x, y) - l * p, q.fy(x, y) - l * r, q.g(x, y) - c];
    const J = [[a, b, -p], [b, d, -r], [p, r, 0]];
    const D = det3(J);
    if (Math.abs(D) < 1e-12 || !isFin(D)) return { ok: false, x, y, l };
    const s = [0, 1, 2].map((k) => det3(J.map((rw, ri) => rw.map((v, ci) => (ci === k ? F[ri] : v)))) / D);
    x -= s[0]; y -= s[1]; l -= s[2];
    if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2]) < 1e-10) return { ok: true, x, y, l };
    if (!isFin(x) || !isFin(y) || !isFin(l)) break;
  }
  return { ok: false, x, y, l };
}
export function lagrangeCore(q: LagFns, x0: number, x1: number, y0: number, y1: number, c: number) {
  const out: { x: number; y: number; l: number; value: number }[] = [];
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
    const sx = x0 + ((x1 - x0) * i) / 6, sy = y0 + ((y1 - y0) * j) / 6;
    const n2 = q.gx(sx, sy) * q.gx(sx, sy) + q.gy(sx, sy) * q.gy(sx, sy);
    if (n2 < 1e-12 || !isFin(n2)) continue;
    const l0 = (q.fx(sx, sy) * q.gx(sx, sy) + q.fy(sx, sy) * q.gy(sx, sy)) / n2;
    const r = newton3(q, sx, sy, l0, c);
    if (!r.ok || Math.abs(q.g(r.x, r.y) - c) > 1e-8) continue;
    if (r.x < x0 - 1e-9 || r.x > x1 + 1e-9 || r.y < y0 - 1e-9 || r.y > y1 + 1e-9) continue;
    if (out.some((s) => Math.abs(s.x - r.x) + Math.abs(s.y - r.y) < 1e-6)) continue;
    out.push({ x: r.x, y: r.y, l: r.l, value: q.f(r.x, r.y) });
  }
  return out;
}

const XY = ['x', 'y'] as const;
const f2 = (f: Fn): F2 => (x, y) => f.call(x, y);
const partials = (f: Fn) => { const fx = diff(f, 'x'), fy = diff(f, 'y'); return { fx, fy }; };
const second = (f: Fn) => { const { fx, fy } = partials(f); return { fxx: diff(fx, 'x'), fxy: diff(fx, 'y'), fyy: diff(fy, 'y') }; };
const lim = (v: number, what: string) => need(isFin(v) && Math.abs(v) <= 1e4, `${what} must be a number between −10000 and 10000`);

// ---- traces ----
export function traceGradient(f: Fn, x0: number, y0: number, ux: number, uy: number): VizTrace {
  [x0, y0].forEach((v) => lim(v, 'The point'));
  need(isFin(ux) && isFin(uy) && (ux !== 0 || uy !== 0), 'The direction needs a non-zero length');
  const z0 = f.call(x0, y0);
  need(isFin(z0), `f is not defined at (${fmt(x0)}, ${fmt(y0)})`);
  const { fx, fy } = partials(f);
  const gx = fx.call(x0, y0), gy = fy.call(x0, y0);
  need(isFin(gx) && isFin(gy), 'A partial derivative is not defined at this point');
  const norm = Math.sqrt(gx * gx + gy * gy), len = Math.sqrt(ux * ux + uy * uy), dir = (gx * ux + gy * uy) / len;
  const R = 2;
  const z = grid(f, x0 - R, x0 + R, y0 - R, y0 + R);
  const base = { kind: 'contour' as const, x0: x0 - R, x1: x0 + R, y0: y0 - R, y1: y0 + R, z };
  const here = [{ x: x0, y: y0, label: `(${fmt(x0)}, ${fmt(y0)})`, tone: 'c' as const }];
  const sc = norm > 0 ? 1.2 / norm : 0;
  const s = new Steps();
  s.add(undefined, `The surface z = f(x, y) from above`, `f(x, y) = ${f.text} is a surface. The picture shows it from above: darker means higher. At the point (${fmt(x0)}, ${fmt(y0)}) the height is f = ${g(z0)}. The gradient tells us which way is uphill.`, { plot: { ...base, points: here }, results: [row('f at the point', g(z0))] });
  s.add(L.gradient.partial, `∂f/∂x = ${g(gx)}, ∂f/∂y = ${g(gy)}`, `A partial derivative changes one variable and freezes the other. ∂f/∂x = ${show(fx)} gives ${g(gx)}: the slope walking in the x direction. ∂f/∂y = ${show(fy)} gives ${g(gy)}: the slope in the y direction.`, { plot: { ...base, points: here }, results: [row('∂f/∂x', `${show(fx)} = ${g(gx)}`), row('∂f/∂y', `${show(fy)} = ${g(gy)}`)] });
  s.add(L.gradient.norm, `∇f = (${g(gx)}, ${g(gy)}), length ${g(norm)}`, `The gradient ∇f stacks the partials into a vector. It points in the direction where f rises fastest, and its length ${g(norm)} is how steep that climb is. The red arrow shows it${norm === 0 ? ' (here it is zero: a flat spot)' : ''}. It always points across the level curves at a right angle.`, { plot: { ...base, points: here, arrows: [{ x: x0, y: y0, dx: gx * sc, dy: gy * sc, label: '∇f' }] }, results: [row('Gradient ∇f', `(${g(gx)}, ${g(gy)})`), row('Steepest slope |∇f|', g(norm))] });
  s.add(L.gradient.dir, `Slope along (${fmt(ux)}, ${fmt(uy)}) = ${g(dir)}`, `The directional derivative is the slope when walking in direction u = (${g(ux / len)}, ${g(uy / len)}) (the direction scaled to length 1): D_u f = ∇f · u = ${g(dir)}. ${dir > 0 ? 'Positive: you go uphill.' : dir < 0 ? 'Negative: you go downhill.' : 'Zero: you walk along a level curve.'} It can never exceed |∇f| = ${g(norm)}.`, { plot: { ...base, points: here, arrows: [{ x: x0, y: y0, dx: gx * sc, dy: gy * sc, label: '∇f' }, { x: x0, y: y0, dx: (ux / len) * 1.2, dy: (uy / len) * 1.2, label: 'u' }] }, results: [row('D_u f', g(dir))] });
  const plane = (x: number, y: number) => z0 + gx * (x - x0) + gy * (y - y0);
  s.add(L.gradient.plane, `Tangent plane: z = ${g(z0)} + ${g(gx)}(x − ${fmt(x0)}) + ${g(gy)}(y − ${fmt(y0)})`, `Near the point the surface looks like a flat plane with those two slopes. For example at (${fmt(x0 + 0.1)}, ${fmt(y0 + 0.1)}) the plane gives ${g(plane(x0 + 0.1, y0 + 0.1))} while f is ${g(f.call(x0 + 0.1, y0 + 0.1))}.`, { results: [row('Plane at +0.1, +0.1', g(plane(x0 + 0.1, y0 + 0.1))), row('f at +0.1, +0.1', g(f.call(x0 + 0.1, y0 + 0.1)))] });
  return s.finish(`∇f = (${g(gx)}, ${g(gy)}), |∇f| = ${g(norm)}, D_u f = ${g(dir)}`, { gx, gy, norm, dir, z0 });
}

export function traceCritical(f: Fn, bx0: number, bx1: number, by0: number, by1: number): VizTrace {
  [bx0, bx1, by0, by1].forEach((v) => lim(v, 'The box'));
  need(bx0 < bx1 && by0 < by1, 'The box needs x from < x to and y from < y to');
  const { fx, fy } = partials(f), { fxx, fxy, fyy } = second(f);
  const r = criticalCore(f2(f), f2(fx), f2(fy), f2(fxx), f2(fxy), f2(fyy), bx0, bx1, by0, by1);
  const z = grid(f, bx0, bx1, by0, by1);
  const base = { kind: 'contour' as const, x0: bx0, x1: bx1, y0: by0, y1: by1, z };
  const tone = (k: Crit['kind']) => (k === 'min' ? 'a' as const : k === 'max' ? 'c' as const : 'b' as const);
  const s = new Steps();
  s.add(L.critical.grad, 'Critical points: where the gradient is zero', `A peak, valley or saddle has no uphill direction, so ∇f = (0, 0): ∂f/∂x = ${show(fx)} = 0 and ∂f/∂y = ${show(fy)} = 0. We solve these two equations with Newton's method from a 7 × 7 grid of starting points inside the box.`, { plot: base, results: [row('f_x', show(fx)), row('f_y', show(fy))] });
  s.add(L.critical.hess, 'Second derivatives', `To classify a critical point we need the second derivatives: f_xx = ${show(fxx)}, f_xy = ${show(fxy)}, f_yy = ${show(fyy)}. Together they form the Hessian matrix. Newton's method also uses it to take each step.`, { results: [row('f_xx', show(fxx)), row('f_xy', show(fxy)), row('f_yy', show(fyy))] });
  if (r.length === 0) s.add(L.critical.seed, 'No critical point found in the box', 'None of the 49 starting points converged to a point inside the box. There may be none, or they may lie outside, or the method may have missed one (seeds cannot guarantee finding all).', {});
  r.forEach((c, i) => {
    const pts = r.slice(0, i + 1).map((q) => ({ x: q.x, y: q.y, label: q.kind, tone: tone(q.kind) }));
    s.add(L.critical.test, `(${g(c.x)}, ${g(c.y)}): ${c.kind}`, `At (${g(c.x)}, ${g(c.y)}) the Hessian determinant is D = f_xx·f_yy − f_xy² = ${g(c.D)} and f_xx = ${g(c.fxx)}. ${c.kind === 'min' ? 'D > 0 and f_xx > 0: a local minimum (a bowl).' : c.kind === 'max' ? 'D > 0 and f_xx < 0: a local maximum (a dome).' : c.kind === 'saddle' ? 'D < 0: a saddle point, uphill in one direction and downhill in another.' : 'D is about 0: the test is inconclusive.'} Height f = ${g(c.z)}.`, { plot: { ...base, points: pts }, table: { headers: ['x', 'y', 'f', 'D', 'type'], rows: r.slice(0, i + 1).map((q) => [g(q.x), g(q.y), g(q.z), g(q.D), q.kind]), highlight: [i] }, results: [row(`Point ${i + 1}`, `(${g(c.x)}, ${g(c.y)}) ${c.kind}`)] });
  });
  const n = (k: Crit['kind']) => r.filter((c) => c.kind === k).length;
  s.add(L.critical.push, `${r.length} critical point(s) found`, `${n('min')} minimum, ${n('max')} maximum, ${n('saddle')} saddle, ${n('unclear')} unclear. Seeds are a 7 × 7 grid, so a critical point in a very small region could be missed.`, { results: [row('Minima', String(n('min'))), row('Maxima', String(n('max'))), row('Saddles', String(n('saddle')))] });
  return s.finish(`${r.length} critical point(s): ${n('min')} min, ${n('max')} max, ${n('saddle')} saddle`, { count: r.length, minima: n('min'), maxima: n('max'), saddles: n('saddle') });
}

export function traceDescent(f: Fn, x0: number, y0: number, rate: number, steps: number): VizTrace {
  [x0, y0].forEach((v) => lim(v, 'The start'));
  need(isFin(rate) && rate > 0 && rate <= 10, 'Learning rate must be greater than 0 and at most 10');
  need(Number.isInteger(steps) && steps >= 1 && steps <= 200, 'Steps must be a whole number from 1 to 200');
  need(isFin(f.call(x0, y0)), 'f is not defined at the start');
  const { fx, fy } = partials(f);
  const r = descentCore(f2(fx), f2(fy), x0, y0, rate, steps);
  const view = r.stopped === 'diverged' ? r.path.slice(0, 7) : r.path; // a runaway path would flatten the picture
  const xsP = view.map((p) => p.x), ysP = view.map((p) => p.y);
  const pad = Math.max(1, 0.3 * Math.max(Math.max(...xsP) - Math.min(...xsP), Math.max(...ysP) - Math.min(...ysP)));
  const cx = (Math.max(...xsP) + Math.min(...xsP)) / 2, cy = (Math.max(...ysP) + Math.min(...ysP)) / 2;
  const half = Math.max(Math.max(...xsP) - Math.min(...xsP), Math.max(...ysP) - Math.min(...ysP)) / 2 + pad;
  const z = grid(f, cx - half, cx + half, cy - half, cy + half);
  const base = { kind: 'contour' as const, x0: cx - half, x1: cx + half, y0: cy - half, y1: cy + half, z };
  const s = new Steps();
  s.add(L.descent.grad, `Start at (${fmt(x0)}, ${fmt(y0)}), f = ${g(f.call(x0, y0))}`, `Gradient descent finds a low point by walking downhill: from (x, y) step to (x − rate·f_x, y − rate·f_y), where rate = ${fmt(rate)}. The gradient points uphill, so we subtract it. Darker = higher; the red path will head for a light (low) area.`, { plot: { ...base, path: r.path.slice(0, 1), points: [{ x: x0, y: y0, label: 'start', tone: 'c' }] }, results: [row('f_x', show(fx)), row('f_y', show(fy))] });
  const shown = r.path.length - 1 <= 12 ? r.path.map((_, i) => i).slice(1) : [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50, 80, 120, 200].filter((i) => i < r.path.length);
  const last = r.path.length - 1;
  const idx = [...new Set([...shown, last])].filter((i) => i >= 1);
  const rows: string[][] = [];
  idx.forEach((i) => {
    const p = r.path[i], q = r.path[i - 1];
    const gx = fx.call(q.x, q.y), gy = fy.call(q.x, q.y);
    rows.push([String(i), g(p.x), g(p.y), g(f.call(p.x, p.y)), g(Math.sqrt(gx * gx + gy * gy))]);
    s.add(L.descent.move, `Step ${i}: (${g(p.x)}, ${g(p.y)}), f = ${g(f.call(p.x, p.y))}`, `Gradient at the old point is (${g(gx)}, ${g(gy)}). Moving against it by rate ${fmt(rate)} lands at (${g(p.x)}, ${g(p.y)}) where f = ${g(f.call(p.x, p.y))}${f.call(p.x, p.y) < f.call(q.x, q.y) ? ', lower than before.' : ', which is higher than before: the rate may be too big.'}`, { plot: { ...base, path: r.path.slice(0, i + 1), points: [{ x: p.x, y: p.y, tone: 'c' }] }, table: { headers: ['step', 'x', 'y', 'f', '|gradient| before'], rows: rows.map((w) => [...w]), highlight: [rows.length - 1] } });
  });
  const fin = f.call(r.x, r.y);
  const msg = r.stopped === 'flat' ? 'The gradient became (almost) zero, so we reached a flat spot (a minimum, maximum or saddle).' : r.stopped === 'diverged' ? 'The values blew up: the learning rate is too large, so every step overshoots further. Try a smaller rate.' : `We stopped after ${steps} steps. The path may still be heading downhill; use more steps or a larger rate.`;
  s.add(L.descent.end, r.stopped === 'diverged' ? 'Diverged: rate too large' : `Ended at (${g(r.x)}, ${g(r.y)}), f = ${g(fin)}`, msg, { results: [row('End point', `(${g(r.x)}, ${g(r.y)})`), row('f at end', g(fin)), row('Why it stopped', r.stopped)] });
  return s.finish(r.stopped === 'diverged' ? `Diverged (rate ${fmt(rate)} is too large)` : `Ended at (${g(r.x)}, ${g(r.y)}) with f = ${g(fin)} (${r.stopped})`, { x: r.x, y: r.y, value: fin, steps: r.path.length - 1, diverged: r.stopped === 'diverged' ? 1 : 0 });
}

export function traceDouble(f: Fn, a: number, b: number, loF: Fn, hiF: Fn, n: number): VizTrace {
  [a, b].forEach((v) => lim(v, 'The x limits'));
  need(a < b, 'x from must be less than x to');
  need(Number.isInteger(n) && n >= 2 && n <= 200 && n % 2 === 0, 'n must be an even whole number from 2 to 200');
  const lo = (x: number) => loF.call(x), hi = (x: number) => hiF.call(x);
  const xs = Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40);
  need(xs.every((x) => isFin(lo(x)) && isFin(hi(x))), 'The y limits must be defined for every x in [x from, x to]');
  need(xs.every((x) => lo(x) <= hi(x)), 'The lower y limit must not be above the upper one anywhere in [x from, x to]');
  const f2v = f2(f);
  const val = doubleCore(f2v, lo, hi, a, b, n);
  need(isFin(val), 'f is not defined everywhere on the region');
  const fine = doubleCore(f2v, lo, hi, a, b, Math.min(400, n * 2));
  const ymin = Math.min(...xs.map(lo)), ymax = Math.max(...xs.map(hi));
  const py = (ymax - ymin) * 0.1 || 1, px = (b - a) * 0.1;
  const X0 = a - px, X1 = b + px, Y0 = ymin - py, Y1 = ymax + py;
  const z = grid(f, X0, X1, Y0, Y1);
  const outline = [...xs.map((x) => ({ x, y: lo(x) })), ...[...xs].reverse().map((x) => ({ x, y: hi(x) })), { x: xs[0], y: lo(xs[0]) }];
  const base = { kind: 'contour' as const, x0: X0, x1: X1, y0: Y0, y1: Y1, z, path: outline };
  const s = new Steps();
  const h = (b - a) / n;
  s.add(undefined, 'The region and the surface', `The double integral of f(x, y) = ${f.text} over the region (x from ${fmt(a)} to ${fmt(b)}, y from ${loF.text} to ${hiF.text}) is the volume under the surface above that region. The outlined shape is the region seen from above.`, { plot: base });
  const picks = [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4), n];
  const rows: string[][] = [];
  picks.forEach((k, ix) => {
    const x = a + k * h;
    const iv = simpson1((y) => f.call(x, y), lo(x), hi(x), n);
    rows.push([fmt(x), `${g(lo(x))} to ${g(hi(x))}`, g(iv)]);
    s.add(L.double.inner, `Inner integral at x = ${fmt(x)}: ${g(iv)}`, `Freeze x = ${fmt(x)} and integrate over y from ${g(lo(x))} to ${g(hi(x))} with Simpson's rule: the area of that cross-section is A(x) = ${g(iv)}. ${ix === 0 ? 'We need A(x) for every x in the outer sum.' : ''}`, { plot: { ...base, points: [{ x, y: lo(x), tone: 'a' }, { x, y: hi(x), tone: 'a' }] }, table: { headers: ['x', 'y range', 'A(x)'], rows: rows.map((r) => [...r]), highlight: [rows.length - 1] } });
  });
  s.add(L.double.outer, `Outer integral: ${g(val)}`, `Now integrate the cross-section areas A(x) over x from ${fmt(a)} to ${fmt(b)}, again with Simpson's rule (weights 1, 4, 2, 4, …, 1). With n = ${n} that gives ${g(val)}. This is Fubini's theorem: the volume equals the integral of cross-section areas.`, { plot: base, results: [row(`Volume (n = ${n})`, g(val))] });
  s.add(L.double.weights, `Check with n = ${Math.min(400, n * 2)}: ${g(fine)}`, `Doubling the number of slices gives ${g(fine)}, a difference of ${g(Math.abs(fine - val))}. A small difference means the answer has settled; a large one means use bigger n.`, { results: [row('Finer estimate', g(fine)), row('Difference', g(Math.abs(fine - val)))] });
  return s.finish(`∬ f dA ≈ ${g(val)} (n = ${n}; n = ${Math.min(400, n * 2)} gives ${g(fine)})`, { value: val, fine });
}

export function traceLagrange(f: Fn, gc: Fn, cval: number, bx0: number, bx1: number, by0: number, by1: number): VizTrace {
  [bx0, bx1, by0, by1, cval].forEach((v) => lim(v, 'Each number'));
  need(bx0 < bx1 && by0 < by1, 'The box needs x from < x to and y from < y to');
  const { fx, fy } = partials(f), fs = second(f), gp = partials(gc);
  const gxx = diff(gp.fx, 'x'), gxy = diff(gp.fx, 'y'), gyy = diff(gp.fy, 'y');
  const q: LagFns = { f: f2(f), g: f2(gc), fx: f2(fx), fy: f2(fy), gx: f2(gp.fx), gy: f2(gp.fy), fxx: f2(fs.fxx), fxy: f2(fs.fxy), fyy: f2(fs.fyy), gxx: f2(gxx), gxy: f2(gxy), gyy: f2(gyy) };
  const r = lagrangeCore(q, bx0, bx1, by0, by1, cval);
  const z = grid(f, bx0, bx1, by0, by1);
  const lines = levelSegments(gc, cval, bx0, bx1, by0, by1);
  const base = { kind: 'contour' as const, x0: bx0, x1: bx1, y0: by0, y1: by1, z, lines };
  const s = new Steps();
  s.add(undefined, 'Maximise or minimise f while staying on g = c', `We want the highest and lowest f(x, y) = ${f.text} among points that satisfy the constraint g(x, y) = ${gc.text} = ${fmt(cval)} (the orange curve). On the curve, a best point is where the gradient of f is parallel to the gradient of g: ∇f = λ∇g.`, { plot: base });
  s.add(L.lagrange.system, 'Three equations, three unknowns', `Write ∇f = λ∇g as f_x = λ·g_x and f_y = λ·g_y, and add the constraint g = c. The unknowns are x, y and the multiplier λ. We solve this system with Newton's method from a 7 × 7 grid of starting points (λ starts as the best fit of ∇f ≈ λ∇g).`, { results: [row('f_x', show(fx)), row('f_y', show(fy)), row('g_x', show(gp.fx)), row('g_y', show(gp.fy))] });
  if (r.length === 0) s.add(L.lagrange.seed, 'No solution found in the box', 'No starting point converged to a point on the constraint inside the box. The constraint may not pass through the box, or the method missed it.', {});
  r.forEach((p, i) => {
    const gx = fx.call(p.x, p.y), gy = fy.call(p.x, p.y);
    const sc = Math.hypot(gx, gy) > 0 ? ((bx1 - bx0) / 6) / Math.hypot(gx, gy) : 0;
    s.add(L.lagrange.push, `(${g(p.x)}, ${g(p.y)}): f = ${g(p.value)}, λ = ${g(p.l)}`, `This point lies on the constraint (g = ${g(gc.call(p.x, p.y))}) and ∇f = (${g(gx)}, ${g(gy)}) is λ = ${g(p.l)} times ∇g = (${g(gp.fx.call(p.x, p.y))}, ${g(gp.fy.call(p.x, p.y))}): the two gradients line up. The value of f here is ${g(p.value)}. λ also says how much the best value changes if c goes up by 1.`, { plot: { ...base, points: r.slice(0, i + 1).map((w, k) => ({ x: w.x, y: w.y, label: `P${k + 1}`, tone: 'c' as const })), arrows: [{ x: p.x, y: p.y, dx: gx * sc, dy: gy * sc, label: '∇f' }] }, table: { headers: ['point', 'x', 'y', 'f', 'λ'], rows: r.slice(0, i + 1).map((w, k) => [`P${k + 1}`, g(w.x), g(w.y), g(w.value), g(w.l)]), highlight: [i] } });
  });
  const vals = r.map((p) => p.value);
  const best = vals.length ? Math.max(...vals) : NaN, worst = vals.length ? Math.min(...vals) : NaN;
  s.add(L.lagrange.onG, vals.length ? `Largest f = ${g(best)}, smallest f = ${g(worst)}` : 'No candidates', vals.length ? `Compare f at all candidates: the largest is ${g(best)} and the smallest is ${g(worst)}. If the constraint curve is closed and bounded, these are the true maximum and minimum. Candidates are limited to the box and found from a 7 × 7 grid of seeds, so a solution could be missed.` : 'Nothing to compare.', { results: [row('Candidates', String(r.length)), ...(vals.length ? [row('Largest f', g(best)), row('Smallest f', g(worst))] : [])] });
  return s.finish(vals.length ? `${r.length} candidate(s): max f = ${g(best)}, min f = ${g(worst)} on g = ${fmt(cval)}` : 'No constrained critical point found in the box', { count: r.length, max: best, min: worst });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<MvId, AlgoInfo>> = {
  gradient: info('Gradient and tangent plane', 'Partial derivatives, the steepest direction and the slope along any direction.', '∇f = (f_x, f_y). D_u f = ∇f · u for a unit vector u. Tangent plane: z = f(a, b) + f_x(x − a) + f_y(y − b).', 'The gradient is perpendicular to the level curves and |∇f| is the maximum slope.', 'Using a direction that is not scaled to length 1 for the directional derivative.', 'O(1)', 'O(1)', GRADIENT_CODE),
  critical: info('Critical points and the second-derivative test', 'Find peaks, valleys and saddle points of f(x, y).', 'Solve f_x = f_y = 0. With D = f_xx f_yy − f_xy²: D > 0 and f_xx > 0 is a minimum, D > 0 and f_xx < 0 a maximum, D < 0 a saddle.', 'D = 0 means the test says nothing: look at f directly.', 'Calling every critical point a maximum or minimum, forgetting saddles.', 'O(49 × iterations)', 'O(k)', CRITICAL_CODE),
  descent: info('Gradient descent', 'Walk downhill along −∇f to find a minimum.', '(x, y) ← (x, y) − rate · ∇f(x, y).', 'If f jumps up instead of down, the rate is too big.', 'Choosing a rate that is too large (diverges) or too small (very slow).', 'O(steps)', 'O(steps)', DESCENT_CODE),
  double: info('Double integral', 'The volume under a surface over a region, with limits that can depend on x.', '∬ f dA = ∫ₐᵇ ( ∫ from lo(x) to hi(x) of f(x, y) dy ) dx (Fubini).', 'For a constant f = 1 the double integral is the area of the region.', 'Mixing up which variable the inner limits may depend on: inner limits may use only the outer variable.', 'O(n²)', 'O(1)', DOUBLE_CODE),
  lagrange: info('Lagrange multipliers', 'Best value of f on the curve g(x, y) = c.', '∇f = λ∇g and g = c.', 'λ is how fast the best value changes as c changes.', 'Forgetting to compare all candidate points (and the end points of an open curve).', 'O(49 × iterations)', 'O(k)', LAGRANGE_CODE),
};

export const CONFIG: PageConfig<MvId> = {
  title: 'Multivariable calculus',
  intro: 'Functions of x and y: gradients, critical points, gradient descent, double integrals and Lagrange multipliers. Surfaces are drawn from above as a heat map (darker = higher).',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'f', label: 'f(x, y)', hint: 'for example x^2 + y^2, x*y, sin(x)*cos(y)', initial: 'x^2 + x*y + 2*y^2 - 4*x', for: ['gradient', 'critical', 'descent', 'lagrange'] },
    { key: 'fd', label: 'f(x, y) to integrate', hint: 'for example x*y or exp(-x^2-y^2)', initial: 'x*y', for: ['double'] },
    { key: 'px', label: 'Point x', initial: '1', for: ['gradient'] },
    { key: 'py', label: 'Point y', initial: '0.5', for: ['gradient'] },
    { key: 'ux', label: 'Direction x', hint: 'any length except 0', initial: '1', for: ['gradient'] },
    { key: 'uy', label: 'Direction y', initial: '1', for: ['gradient'] },
    { key: 'bx0', label: 'x from', initial: '-3', for: ['critical', 'lagrange'] },
    { key: 'bx1', label: 'x to', initial: '3', for: ['critical', 'lagrange'] },
    { key: 'by0', label: 'y from', initial: '-3', for: ['critical', 'lagrange'] },
    { key: 'by1', label: 'y to', initial: '3', for: ['critical', 'lagrange'] },
    { key: 'sx', label: 'Start x', initial: '3', for: ['descent'] },
    { key: 'sy', label: 'Start y', initial: '3', for: ['descent'] },
    { key: 'rate', label: 'Learning rate', hint: '0 to 10', initial: '0.1', for: ['descent'] },
    { key: 'steps', label: 'Steps', hint: '1 to 200', initial: '30', for: ['descent'] },
    { key: 'ia', label: 'x from', initial: '0', for: ['double'] },
    { key: 'ib', label: 'x to', initial: '1', for: ['double'] },
    { key: 'ilo', label: 'y from (may use x)', hint: 'for example 0 or x^2', initial: '0', for: ['double'] },
    { key: 'ihi', label: 'y to (may use x)', hint: 'for example 2 or 1 - x', initial: '2', for: ['double'] },
    { key: 'n', label: 'n (even)', hint: '2 to 200', initial: '8', for: ['double'] },
    { key: 'gc', label: 'Constraint g(x, y)', hint: 'for example x^2 + y^2', initial: 'x^2 + y^2', for: ['lagrange'] },
    { key: 'cv', label: 'g equals', initial: '1', for: ['lagrange'] },
  ],
  examples: [
    { label: 'Bowl', id: 'gradient', patch: { f: 'x^2 + y^2', px: '1', py: '1', ux: '1', uy: '0' } },
    { label: 'Saddle', id: 'critical', patch: { f: 'x^2 - y^2', bx0: '-2', bx1: '2', by0: '-2', by1: '2' } },
    { label: 'Hills', id: 'critical', patch: { f: 'sin(x)*cos(y)', bx0: '-3', bx1: '3', by0: '-3', by1: '3' } },
    { label: 'Too big a rate', id: 'descent', patch: { f: 'x^2 + 10*y^2', sx: '3', sy: '1', rate: '0.25', steps: '20' } },
    { label: 'Triangle volume', id: 'double', patch: { fd: 'x + y', ia: '0', ib: '1', ilo: '0', ihi: '1 - x', n: '8' } },
    { label: 'Circle: max xy', id: 'lagrange', patch: { f: 'x*y', gc: 'x^2 + y^2', cv: '1', bx0: '-2', bx1: '2', by0: '-2', by1: '2' } },
  ],
  run(id, v) {
    if (id === 'double') {
      const f = compile(v.fd, XY);
      return traceDouble(f, num(v.ia, 'x from'), num(v.ib, 'x to'), compile(v.ilo, XY), compile(v.ihi, XY), num(v.n, 'n'));
    }
    const f = compile(v.f, XY);
    switch (id) {
      case 'gradient': return traceGradient(f, num(v.px, 'Point x'), num(v.py, 'Point y'), num(v.ux, 'Direction x'), num(v.uy, 'Direction y'));
      case 'critical': return traceCritical(f, num(v.bx0, 'x from'), num(v.bx1, 'x to'), num(v.by0, 'y from'), num(v.by1, 'y to'));
      case 'descent': return traceDescent(f, num(v.sx, 'Start x'), num(v.sy, 'Start y'), num(v.rate, 'Learning rate'), num(v.steps, 'Steps'));
      case 'lagrange': return traceLagrange(f, compile(v.gc, XY), num(v.cv, 'g equals'), num(v.bx0, 'x from'), num(v.bx1, 'x to'), num(v.by0, 'y from'), num(v.by1, 'y to'));
    }
  },
};
