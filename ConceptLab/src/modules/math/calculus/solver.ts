import { Steps, fmt, lineOf, need, num, row, type VizTrace } from '../../statistics/shared/viz';
import type { AlgoInfo, PageConfig } from '../../statistics/shared/StatsPage';
import { compile, diff, show, type Fn } from '../shared/expr';
import { g, isFin, sample, tangent } from '../shared/helpers';

/**
 * Single-variable calculus: limits, derivatives, extrema, integrals, Newton's method, bisection and Taylor series.
 * Formulas are parsed safely (see shared/expr.ts). Derivatives come from mathjs; everything else is plain numeric code.
 */
export type CalcId = 'limit' | 'derivative' | 'extrema' | 'integral' | 'newton' | 'bisection' | 'taylor';
export const IDS: readonly CalcId[] = ['limit', 'derivative', 'extrema', 'integral', 'newton', 'bisection', 'taylor'];

export const LIMIT_CODE: readonly string[] = [
  'double f(double x);   // the formula you typed',
  '',
  'struct Limit { double left, right; bool exists; };',
  '',
  'Limit limitAt(double c) {',
  '    double h = 1, left = 0, right = 0;',
  '    for (int k = 0; k < 6; k++) {',
  '        h /= 10;',
  '        left = f(c - h);',
  '        right = f(c + h);',
  '    }',
  '    bool ok = isfinite(left) && isfinite(right) &&',
  '              fabs(left - right) <= 1e-3 * (1 + fabs(left));',
  '    return {left, right, ok};',
  '}',
];
export const DERIVATIVE_CODE: readonly string[] = [
  'double f(double x);   // the formula you typed',
  '',
  'double centralDiff(double x, double h) {',
  '    return (f(x + h) - f(x - h)) / (2 * h);',
  '}',
  '',
  'double derivative(double x) {',
  '    double h = 1e-1, best = 0;',
  '    for (int k = 0; k < 6; k++) {',
  '        best = centralDiff(x, h);',
  '        h /= 10;',
  '    }',
  '    return best;',
  '}',
];
export const EXTREMA_CODE: readonly string[] = [
  'double f(double x);',
  'double fprime(double x);    // first derivative',
  'double fsecond(double x);   // second derivative',
  '',
  'double bisectRoot(double lo, double hi) {',
  '    for (int i = 0; i < 60; i++) {',
  '        double mid = (lo + hi) / 2;',
  '        if (fprime(lo) * fprime(mid) <= 0) hi = mid;',
  '        else lo = mid;',
  '    }',
  '    return (lo + hi) / 2;',
  '}',
  '',
  'struct Point { double x, fx; const char* kind; };',
  '',
  'vector<Point> extrema(double a, double b) {',
  '    const int N = 400;',
  '    double step = (b - a) / N;',
  '    vector<double> xs;',
  '    for (int i = 1; i <= N; i++) {',
  '        double lo = a + (i - 1) * step, hi = a + i * step;',
  '        double g0 = fprime(lo), g1 = fprime(hi);',
  '        if (g0 * g1 < 0) xs.push_back(bisectRoot(lo, hi));',
  '        else if (g1 == 0 && i < N) xs.push_back(hi);',
  '    }',
  '    vector<Point> out;',
  '    for (double x : xs) {',
  '        double s = fsecond(x);',
  '        const char* kind = "flat";',
  '        if (s > 1e-9) kind = "min";',
  '        else if (s < -1e-9) kind = "max";',
  '        out.push_back({x, f(x), kind});',
  '    }',
  '    return out;',
  '}',
  '',
  'pair<double, double> globalRange(double a, double b,',
  '                                 const vector<Point>& pts) {',
  '    double lo = min(f(a), f(b)), hi = max(f(a), f(b));',
  '    for (auto& p : pts) {',
  '        lo = min(lo, p.fx);',
  '        hi = max(hi, p.fx);',
  '    }',
  '    return {lo, hi};',
  '}',
];
export const INTEGRAL_CODE: readonly string[] = [
  'double f(double x);   // the formula you typed',
  '',
  'double leftSum(double a, double b, int n) {',
  '    double h = (b - a) / n, s = 0;',
  '    for (int i = 0; i < n; i++) s += f(a + i * h);',
  '    return s * h;',
  '}',
  '',
  'double rightSum(double a, double b, int n) {',
  '    double h = (b - a) / n, s = 0;',
  '    for (int i = 0; i < n; i++) s += f(a + (i + 1) * h);',
  '    return s * h;',
  '}',
  '',
  'double midpoint(double a, double b, int n) {',
  '    double h = (b - a) / n, s = 0;',
  '    for (int i = 0; i < n; i++) s += f(a + (i + 0.5) * h);',
  '    return s * h;',
  '}',
  '',
  'double trapezoid(double a, double b, int n) {',
  '    double h = (b - a) / n, s = (f(a) + f(b)) / 2;',
  '    for (int i = 1; i < n; i++) s += f(a + i * h);',
  '    return s * h;',
  '}',
  '',
  'double simpson(double a, double b, int n) {   // n is even',
  '    double h = (b - a) / n, s = f(a) + f(b);',
  '    for (int i = 1; i < n; i++)',
  '        s += f(a + i * h) * (i % 2 ? 4 : 2);',
  '    return s * h / 3;',
  '}',
];
export const NEWTON_CODE: readonly string[] = [
  'double f(double x);',
  'double fprime(double x);',
  '',
  'double newton(double x, double tol, int maxIter) {',
  '    for (int i = 0; i < maxIter; i++) {',
  '        double d = fprime(x);',
  '        if (fabs(d) < 1e-12) break;',
  '        double next = x - f(x) / d;',
  '        if (fabs(next - x) < tol) return next;',
  '        x = next;',
  '    }',
  '    return x;',
  '}',
];
export const BISECTION_CODE: readonly string[] = [
  'double f(double x);',
  '',
  'double bisect(double a, double b, double tol) {',
  '    // needs f(a) and f(b) to have opposite signs',
  '    while ((b - a) / 2 > tol) {',
  '        double mid = (a + b) / 2;',
  '        if (f(mid) == 0) return mid;',
  '        if (f(a) * f(mid) < 0) b = mid;',
  '        else a = mid;',
  '    }',
  '    return (a + b) / 2;',
  '}',
];
export const TAYLOR_CODE: readonly string[] = [
  '// d[k] holds the k-th derivative of f at the centre c',
  'double taylor(const vector<double>& d, double c, double x) {',
  '    double sum = 0, term = 1;   // term = (x - c)^k / k!',
  '    for (size_t k = 0; k < d.size(); k++) {',
  '        sum += d[k] * term;',
  '        term *= (x - c) / (k + 1);',
  '    }',
  '    return sum;',
  '}',
];

export const LINES = {
  limit: { h: lineOf(LIMIT_CODE, 'h /= 10;'), left: lineOf(LIMIT_CODE, 'left = f(c - h);'), right: lineOf(LIMIT_CODE, 'right = f(c + h);'), ok: lineOf(LIMIT_CODE, 'bool ok = isfinite') },
  derivative: { cd: lineOf(DERIVATIVE_CODE, 'return (f(x + h) - f(x - h)) / (2 * h);'), best: lineOf(DERIVATIVE_CODE, 'best = centralDiff(x, h);'), shrink: lineOf(DERIVATIVE_CODE, 'h /= 10;'), ret: lineOf(DERIVATIVE_CODE, 'return best;') },
  extrema: { mid: lineOf(EXTREMA_CODE, 'double mid = (lo + hi) / 2;'), scan: lineOf(EXTREMA_CODE, 'double g0 = fprime(lo), g1 = fprime(hi);'), kind: lineOf(EXTREMA_CODE, 'const char* kind'), hi: lineOf(EXTREMA_CODE, 'hi = max(hi, p.fx);') },
  integral: { left: lineOf(INTEGRAL_CODE, 's += f(a + i * h);'), right: lineOf(INTEGRAL_CODE, 's += f(a + (i + 1) * h);'), mid: lineOf(INTEGRAL_CODE, 's += f(a + (i + 0.5) * h);'), trap: lineOf(INTEGRAL_CODE, 's = (f(a) + f(b)) / 2;'), simpEnd: lineOf(INTEGRAL_CODE, 'return s * h / 3;') },
  newton: { d: lineOf(NEWTON_CODE, 'double d = fprime(x);'), flat: lineOf(NEWTON_CODE, 'if (fabs(d) < 1e-12) break;'), next: lineOf(NEWTON_CODE, 'double next = x - f(x) / d;'), stop: lineOf(NEWTON_CODE, 'if (fabs(next - x) < tol) return next;'), end: lineOf(NEWTON_CODE, 'return x;') },
  bisection: { hit: lineOf(BISECTION_CODE, 'if (f(mid) == 0) return mid;'), left: lineOf(BISECTION_CODE, 'if (f(a) * f(mid) < 0) b = mid;'), right: lineOf(BISECTION_CODE, 'else a = mid;'), end: lineOf(BISECTION_CODE, 'return (a + b) / 2;') },
  taylor: { add: lineOf(TAYLOR_CODE, 'sum += d[k] * term;'), end: lineOf(TAYLOR_CODE, 'return sum;') },
};
const L = LINES;

// ---- numeric cores (the same arithmetic as the C++ listings) ----
export function limitCore(f: (x: number) => number, c: number) {
  let h = 1, left = 0, right = 0;
  const rows: { h: number; left: number; right: number }[] = [];
  for (let k = 0; k < 6; k++) { h /= 10; left = f(c - h); right = f(c + h); rows.push({ h, left, right }); }
  const ok = isFin(left) && isFin(right) && Math.abs(left - right) <= 1e-3 * (1 + Math.abs(left));
  return { left, right, exists: ok, rows };
}
export const centralDiff = (f: (x: number) => number, x: number, h: number) => (f(x + h) - f(x - h)) / (2 * h);
export function bisectRoot(d1: (x: number) => number, lo: number, hi: number): number {
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (d1(lo) * d1(mid) <= 0) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}
export function extremaCore(f: (x: number) => number, d1: (x: number) => number, d2: (x: number) => number, a: number, b: number) {
  const N = 400, step = (b - a) / N, xs: number[] = [];
  for (let i = 1; i <= N; i++) {
    const lo = a + (i - 1) * step, hi = a + i * step, g0 = d1(lo), g1 = d1(hi);
    if (g0 * g1 < 0) xs.push(bisectRoot(d1, lo, hi));
    else if (g1 === 0 && i < N) xs.push(hi);
  }
  const pts = xs.map((x) => { const s = d2(x); return { x, fx: f(x), kind: s > 1e-9 ? 'min' : s < -1e-9 ? 'max' : 'flat' }; });
  let lo = Math.min(f(a), f(b)), hi = Math.max(f(a), f(b));
  for (const p of pts) { lo = Math.min(lo, p.fx); hi = Math.max(hi, p.fx); }
  return { pts, lo, hi };
}
export type Rule = 'left' | 'right' | 'mid' | 'trap' | 'simpson';
export function rule(f: (x: number) => number, a: number, b: number, n: number, r: Rule): number {
  const h = (b - a) / n;
  let s = 0;
  if (r === 'left') { for (let i = 0; i < n; i++) s += f(a + i * h); return s * h; }
  if (r === 'right') { for (let i = 0; i < n; i++) s += f(a + (i + 1) * h); return s * h; }
  if (r === 'mid') { for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h); return s * h; }
  if (r === 'trap') { s = (f(a) + f(b)) / 2; for (let i = 1; i < n; i++) s += f(a + i * h); return s * h; }
  s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}
export function newtonIterates(f: (x: number) => number, d1: (x: number) => number, x0: number, tol: number, maxIter: number) {
  const its: { x: number; fx: number; d: number; next: number }[] = [];
  let x = x0, status: 'converged' | 'flat' | 'limit' = 'limit';
  for (let i = 0; i < maxIter; i++) {
    const d = d1(x);
    if (Math.abs(d) < 1e-12 || !isFin(d)) { its.push({ x, fx: f(x), d, next: NaN }); status = 'flat'; break; }
    const next = x - f(x) / d;
    its.push({ x, fx: f(x), d, next });
    if (Math.abs(next - x) < tol) { x = next; status = 'converged'; break; }
    x = next;
    if (!isFin(x)) { status = 'flat'; break; }
  }
  return { x, its, status };
}
export function taylorValue(d: readonly number[], c: number, x: number): number {
  let sum = 0, term = 1;
  for (let k = 0; k < d.length; k++) { sum += d[k] * term; term *= (x - c) / (k + 1); }
  return sum;
}

const finiteAt = (f: Fn, x: number, what: string) => need(isFin(f.call(x)), `f is not defined at ${what} = ${fmt(x)}`);

// ---- traces ----
export function traceLimit(f: Fn, c: number): VizTrace {
  const r = limitCore(f.call, c);
  const s = new Steps();
  const { xs, ys } = sample(f, c - 1.5, c + 1.5);
  const base = { kind: 'fn' as const, xs, ys };
  const tbl = (upto: number) => ({ headers: ['h', `f(${fmt(c)} − h)`, `f(${fmt(c)} + h)`], rows: r.rows.slice(0, upto).map((q) => [g(q.h), g(q.left), g(q.right)]) });
  s.add(L.limit.h, `Look at f near x = ${fmt(c)}`, `A limit asks what f(x) gets close to as x gets close to ${fmt(c)}, without needing f(${fmt(c)}) itself. Here f(x) = ${f.text}. We squeeze in from the left (x = ${fmt(c)} − h) and the right (x = ${fmt(c)} + h) with h shrinking by 10 each time.`, { plot: { ...base, vlines: [{ x: c, label: `x = ${fmt(c)}`, tone: 'b' }] }, table: tbl(0) });
  r.rows.forEach((q, i) => {
    const pts = [{ x: c - q.h, y: q.left, tone: 'a' as const, label: 'left' }, { x: c + q.h, y: q.right, tone: 'c' as const, label: 'right' }].filter((p) => isFin(p.y));
    s.add(i === 0 ? L.limit.left : L.limit.right, `h = ${g(q.h)}: left ${g(q.left)}, right ${g(q.right)}`, `With h = ${g(q.h)} the two sides give f = ${g(q.left)} (from the left) and ${g(q.right)} (from the right). ${Math.abs(q.left - q.right) < 1e-3 * (1 + Math.abs(q.left)) ? 'They are almost the same, so the two sides agree.' : 'They are still different.'}`, { plot: { ...base, vlines: [{ x: c, tone: 'b' }], points: pts }, table: { ...tbl(i + 1), highlight: [i] } });
  });
  const last = r.rows[r.rows.length - 1];
  s.add(L.limit.ok, r.exists ? `The two sides agree: limit ≈ ${fmt((r.left + r.right) / 2)}` : 'The two sides do not agree: no limit', r.exists ? `Both sides settle on about ${g((r.left + r.right) / 2)}, so the limit as x → ${fmt(c)} is ${fmt((r.left + r.right) / 2)}. (This is a numeric estimate from h = ${g(last.h)}, not a proof.)` : !isFin(r.left) || !isFin(r.right) ? 'f is undefined near the point on at least one side, so no limit can be read off numerically.' : `The left side is heading to ${g(r.left)} and the right side to ${g(r.right)}. When the two one-sided limits differ, or grow without bound, the limit does not exist.`, { results: [row('Left value', g(r.left)), row('Right value', g(r.right)), row('Limit exists?', r.exists ? 'yes' : 'no')] });
  return s.finish(r.exists ? `lim x→${fmt(c)} of f(x) ≈ ${fmt((r.left + r.right) / 2)}` : `The limit at ${fmt(c)} does not exist (left ${g(r.left)}, right ${g(r.right)})`, { left: r.left, right: r.right, exists: r.exists ? 1 : 0 });
}

export function traceDerivative(f: Fn, x0: number): VizTrace {
  finiteAt(f, x0, 'x');
  const df = diff(f, 'x'), exact = df.call(x0);
  const s = new Steps();
  const a = x0 - 2, b = x0 + 2, { xs, ys } = sample(f, a, b);
  const rows: { h: number; est: number }[] = [];
  let h = 1e-1;
  for (let k = 0; k < 6; k++) { rows.push({ h, est: centralDiff(f.call, x0, h) }); h /= 10; }
  const tbl = (n: number) => ({ headers: ['h', 'estimate (f(x+h) − f(x−h)) / 2h', 'error vs exact'], rows: rows.slice(0, n).map((q) => [g(q.h), g(q.est), isFin(exact) ? g(Math.abs(q.est - exact)) : '-']), highlight: n ? [n - 1] : [] });
  const pt = { x: x0, y: f.call(x0), label: `(${fmt(x0)}, ${fmt(f.call(x0))})`, tone: 'c' as const };
  s.add(L.derivative.cd, `Slope near x = ${fmt(x0)}`, `The derivative is the slope of the tangent line. Numerically we take the slope of the line through two points either side of x: (f(x+h) − f(x−h)) ÷ 2h. As h shrinks it approaches the true slope.`, { plot: { kind: 'fn', xs, ys, points: [pt] }, table: tbl(0) });
  rows.forEach((q, i) => {
    const l = { xs: [x0 - q.h * 40, x0 + q.h * 40].map((v) => Math.max(a, Math.min(b, v))), ys: [] as number[], label: 'secant', tone: 'b' as const };
    l.ys = l.xs.map((x) => f.call(x0) + q.est * (x - x0));
    s.add(i === 0 ? L.derivative.best : L.derivative.shrink, `h = ${g(q.h)}: slope ≈ ${g(q.est)}`, `With h = ${g(q.h)} the estimate is ${g(q.est)}${isFin(exact) ? `, off by ${g(Math.abs(q.est - exact))}` : ''}. ${i < 4 ? 'Shrinking h by 10 usually gains two correct digits for the central difference.' : 'Very small h starts to lose accuracy to rounding, which is why we stop at 1e-6.'}`, { plot: { kind: 'fn', xs, ys, points: [pt], curves: [l] }, table: tbl(i + 1) });
  });
  const tl = tangent(f, df, x0, a, b);
  s.add(L.derivative.ret, `f′(${fmt(x0)}) = ${g(exact)}`, `The symbolic derivative is f′(x) = ${show(df)}, and at x = ${fmt(x0)} it is ${g(exact)}. The tangent line (dashed) has that slope. The numeric estimate ${g(rows[5].est)} agrees.`, { plot: { kind: 'fn', xs, ys, points: [pt], curves: [{ ...tl, label: 'tangent', tone: 'b' }] }, results: [row("f′(x)", show(df)), row(`f′(${fmt(x0)}) exact`, g(exact)), row('Numeric, h = 1e-6', g(rows[5].est))] });
  return s.finish(`f′(${fmt(x0)}) = ${g(exact)}`, { exact, numeric: rows[5].est });
}

export function traceExtrema(f: Fn, a: number, b: number): VizTrace {
  need(a < b, 'a must be less than b');
  need(b - a <= 1e4, 'Use an interval no wider than 10000');
  finiteAt(f, a, 'a'); finiteAt(f, b, 'b');
  const d1 = diff(f, 'x'), d2 = diff(d1, 'x');
  const r = extremaCore(f.call, d1.call, d2.call, a, b);
  const s = new Steps();
  const { xs, ys } = sample(f, a, b), dys = xs.map((x) => d1.call(x));
  const base = { kind: 'fn' as const, xs, ys };
  s.add(L.extrema.scan, 'Look for where f′ = 0', `Peaks and valleys happen where the slope is zero. The derivative is f′(x) = ${show(d1)}. We scan 400 small pieces of [${fmt(a)}, ${fmt(b)}] and watch for f′ changing sign (the dashed curve is f′).`, { plot: { ...base, curves: [{ xs, ys: dys, label: "f′", tone: 'b' }] }, results: [row("f′(x)", show(d1)), row("f″(x)", show(d2))] });
  if (r.pts.length === 0) s.add(L.extrema.scan, 'No sign change of f′', 'f′ never changes sign here, so f is always rising or always falling: it has no peak or valley inside the interval. The largest and smallest values sit at the ends.', {});
  r.pts.forEach((p, i) => {
    s.add(L.extrema.mid, `f′ changes sign near x = ${g(p.x)}`, `Between two neighbouring points f′ goes from one sign to the other, so a critical point lies between. Halving the gap 60 times pins it down: x ≈ ${g(p.x)}.`, { plot: { ...base, curves: [{ xs, ys: dys, label: "f′", tone: 'b' }], vlines: [{ x: p.x, tone: 'b' }] } });
    const word = p.kind === 'min' ? 'local minimum (f″ > 0, curves up like a cup)' : p.kind === 'max' ? 'local maximum (f″ < 0, curves down like a cap)' : 'flat: f″ = 0, the second-derivative test cannot tell';
    s.add(L.extrema.kind, `x = ${g(p.x)}: ${p.kind}`, `f″(${g(p.x)}) = ${g(d2.call(p.x))}, so this is a ${word}. The value there is f = ${g(p.fx)}.`, { plot: { ...base, points: r.pts.slice(0, i + 1).map((q) => ({ x: q.x, y: q.fx, label: q.kind, tone: q.kind === 'min' ? 'a' as const : q.kind === 'max' ? 'c' as const : 'b' as const })) }, table: { headers: ['x', 'f(x)', 'f″(x)', 'type'], rows: r.pts.slice(0, i + 1).map((q) => [g(q.x), g(q.fx), g(d2.call(q.x)), q.kind]) } });
  });
  const ends = [{ x: a, y: f.call(a), label: 'end', tone: 'b' as const }, { x: b, y: f.call(b), label: 'end', tone: 'b' as const }];
  s.add(L.extrema.hi, `On [${fmt(a)}, ${fmt(b)}]: min ${g(r.lo)}, max ${g(r.hi)}`, `The global (absolute) maximum and minimum on a closed interval are found among the critical points and the two end points: f(${fmt(a)}) = ${g(f.call(a))}, f(${fmt(b)}) = ${g(f.call(b))}. The largest of these is ${g(r.hi)} and the smallest is ${g(r.lo)}.`, { plot: { ...base, points: [...ends, ...r.pts.map((q) => ({ x: q.x, y: q.fx, label: q.kind, tone: q.kind === 'min' ? 'a' as const : 'c' as const }))] }, results: [row('Critical points', String(r.pts.length)), row('Global max', g(r.hi)), row('Global min', g(r.lo))] });
  return s.finish(`${r.pts.length} critical point(s); max ${g(r.hi)}, min ${g(r.lo)} on [${fmt(a)}, ${fmt(b)}]`, { critical: r.pts.length, max: r.hi, min: r.lo });
}

const RULES: { r: Rule; name: string; line: number; text: string }[] = [
  { r: 'left', name: 'Left sum', line: L.integral.left, text: 'Each slice is a rectangle as tall as f at its left edge.' },
  { r: 'right', name: 'Right sum', line: L.integral.right, text: 'Each rectangle is as tall as f at its right edge.' },
  { r: 'mid', name: 'Midpoint', line: L.integral.mid, text: 'Each rectangle is as tall as f at the middle of its slice, which cancels much of the error.' },
  { r: 'trap', name: 'Trapezoid', line: L.integral.trap, text: 'Join the function values at the slice edges with straight lines and add up the trapezoids: the average of left and right.' },
  { r: 'simpson', name: 'Simpson', line: L.integral.simpEnd, text: "Fit a parabola through every three points. Weights 1, 4, 2, 4, …, 4, 1 give an exact answer for cubics." },
];
export function traceIntegral(f: Fn, a: number, b: number, n: number): VizTrace {
  need(a < b, 'a must be less than b');
  need(Number.isInteger(n) && n >= 2 && n <= 1000 && n % 2 === 0, 'n must be an even whole number from 2 to 1000');
  const probe = [a, b, (a + b) / 2];
  need(probe.every((x) => isFin(f.call(x))), 'f must be defined on [a, b]');
  const s = new Steps();
  const { xs, ys } = sample(f, a, b);
  const h = (b - a) / n;
  const ref = rule(f.call, a, b, 2000, 'simpson');
  need(isFin(ref), 'f is not defined everywhere on [a, b]');
  const out: Record<string, number> = {};
  const rows: string[][] = [];
  s.add(undefined, 'Area under the curve', `The integral of f(x) = ${f.text} from ${fmt(a)} to ${fmt(b)} is the signed area between the curve and the x-axis (below the axis counts negative). We cut [a, b] into n = ${n} slices of width h = (b − a) ÷ n = ${g(h)} and add up simple shapes.`, { plot: { kind: 'fn', xs, ys, fill: [{ from: a, to: b }] } });
  for (const q of RULES) {
    const v = rule(f.call, a, b, n, q.r);
    out[q.r] = v;
    rows.push([q.name, g(v), g(Math.abs(v - ref))]);
    const showN = Math.min(n, 40);
    const rects = q.r === 'left' || q.r === 'right' || q.r === 'mid' ? Array.from({ length: showN }, (_, i) => { const x0 = a + (i * (b - a)) / showN, x1 = a + ((i + 1) * (b - a)) / showN; return { x0, x1, y: f.call(q.r === 'left' ? x0 : q.r === 'right' ? x1 : (x0 + x1) / 2) }; }) : undefined;
    const poly = q.r === 'trap' ? (() => { const px = Array.from({ length: showN + 1 }, (_, i) => a + (i * (b - a)) / showN); return { xs: px, ys: px.map((x) => f.call(x)), label: 'trapezoids', tone: 'b' as const }; })() : undefined;
    s.add(q.line, `${q.name}: ${g(v)}`, `${q.text} With n = ${n} the estimate is ${g(v)}, off from the reference by ${g(Math.abs(v - ref))}.${n > 40 ? ' (Only 40 pieces are drawn so the picture stays readable.)' : ''}`, { plot: { kind: 'fn', xs, ys, rects, curves: poly ? [poly] : undefined, fill: q.r === 'simpson' ? [{ from: a, to: b }] : undefined }, table: { headers: ['rule', 'estimate', 'error vs reference'], rows: rows.map((r) => [...r]), highlight: [rows.length - 1] }, results: [row(q.name, g(v))] });
  }
  s.add(undefined, `Reference value ≈ ${g(ref)}`, `For comparison, Simpson with 2000 slices gives ${g(ref)} (treated as the true value here). Left and right sums have error proportional to h, midpoint and trapezoid to h², Simpson to h⁴, so Simpson usually wins by a lot.`, { results: [row('Reference (Simpson n = 2000)', g(ref))] });
  return s.finish(`∫ f from ${fmt(a)} to ${fmt(b)} ≈ ${g(out.simpson)} (Simpson, n = ${n}); reference ${g(ref)}`, { ...out, reference: ref });
}

export function traceNewton(f: Fn, x0: number, tol: number, maxIter: number): VizTrace {
  need(tol >= 1e-12 && tol <= 1, 'Tolerance must be between 1e-12 and 1');
  need(Number.isInteger(maxIter) && maxIter >= 1 && maxIter <= 50, 'Max iterations must be a whole number from 1 to 50');
  finiteAt(f, x0, 'x0');
  const d1 = diff(f, 'x');
  const r = newtonIterates(f.call, d1.call, x0, tol, maxIter);
  const all = [x0, ...r.its.map((q) => q.next).filter(isFin), r.x].filter(isFin);
  const lo = Math.min(...all), hi = Math.max(...all), pad = Math.max(1.5, (hi - lo) * 0.3);
  const a = lo - pad, b = hi + pad, { xs, ys } = sample(f, a, b);
  const s = new Steps();
  const base = { kind: 'fn' as const, xs, ys };
  s.add(L.newton.d, `Start at x₀ = ${fmt(x0)}`, `Newton's method finds a root (where f(x) = 0). Stand on the curve at x, follow the tangent line down to the x-axis, and use where it lands as the next guess: xₙ₊₁ = x − f(x) ÷ f′(x). Here f′(x) = ${show(d1)}.`, { plot: { ...base, points: [{ x: x0, y: f.call(x0), label: 'x₀', tone: 'c' }] }, results: [row("f′(x)", show(d1))] });
  r.its.forEach((q, i) => {
    const t = { xs: [a, b], ys: [a, b].map((x) => q.fx + q.d * (x - q.x)), label: 'tangent', tone: 'b' as const };
    const trail = r.its.slice(0, i + 1).map((w, j) => ({ x: w.x, y: w.fx, label: `x${j}`, tone: 'c' as const }));
    const rowsT = r.its.slice(0, i + 1).map((w, j) => [String(j), g(w.x), g(w.fx), g(w.d), g(w.next)]);
    const th = { headers: ['i', 'x', 'f(x)', "f′(x)", 'next x'], rows: rowsT, highlight: [i] };
    if (!isFin(q.next)) { s.add(L.newton.flat, `f′(${g(q.x)}) = ${g(q.d)}: the tangent is flat`, 'A flat tangent never reaches the x-axis, so the method cannot take a step. Try a different starting point.', { plot: { ...base, points: trail }, table: th }); return; }
    s.add(L.newton.next, `x${i + 1} = ${g(q.x)} − ${g(q.fx)} ÷ ${g(q.d)} = ${g(q.next)}`, `f(${g(q.x)}) = ${g(q.fx)} and the slope there is ${g(q.d)}. The tangent hits the x-axis at ${g(q.next)}. The step size is ${g(Math.abs(q.next - q.x))}.`, { plot: { ...base, curves: [t], points: trail }, table: th });
  });
  const ok = r.status === 'converged';
  s.add(ok ? L.newton.stop : L.newton.end, ok ? `Converged: x ≈ ${g(r.x)}` : r.status === 'flat' ? 'Stopped: flat or invalid tangent' : `Stopped after ${maxIter} steps without converging`, ok ? `The last step was smaller than ${g(tol)}, so we stop. The root is about ${g(r.x)} with f(root) = ${g(f.call(r.x))}. Near a simple root the number of correct digits roughly doubles each step.` : 'Newton\'s method can fail when the start is poor, the tangent is nearly flat, or the iterates bounce around. A different x₀ or the bisection method is safer.', { plot: { ...base, points: [{ x: r.x, y: f.call(r.x), label: 'root', tone: 'a' }] }, results: [row('Approximate root', g(r.x)), row('f(root)', g(f.call(r.x))), row('Steps', String(r.its.length))] });
  return s.finish(ok ? `Root ≈ ${g(r.x)} after ${r.its.length} step(s)` : `No convergence from x₀ = ${fmt(x0)} (${r.status})`, { root: r.x, steps: r.its.length, converged: ok ? 1 : 0 });
}

export function traceBisection(f: Fn, a0: number, b0: number, tol: number): VizTrace {
  need(a0 < b0, 'a must be less than b');
  need(tol >= 1e-12 && tol <= 1, 'Tolerance must be between 1e-12 and 1');
  need(isFin(f.call(a0)) && isFin(f.call(b0)), 'f must be defined at a and b');
  need(f.call(a0) * f.call(b0) < 0, `f(a) = ${g(f.call(a0))} and f(b) = ${g(f.call(b0))} must have opposite signs so a root is trapped between them`);
  const s = new Steps();
  const { xs, ys } = sample(f, a0, b0);
  const base = { kind: 'fn' as const, xs, ys };
  let a = a0, b = b0;
  const rows: string[][] = [];
  s.add(undefined, `Bracket [${fmt(a0)}, ${fmt(b0)}]`, `f changes sign between a and b (f(a) = ${g(f.call(a0))}, f(b) = ${g(f.call(b0))}), so by the intermediate value theorem there is a root inside. Each step looks at the midpoint and keeps the half where the sign still changes.`, { plot: { ...base, vlines: [{ x: a, label: 'a', tone: 'a' }, { x: b, label: 'b', tone: 'c' }] } });
  let result = (a + b) / 2, it = 0;
  while ((b - a) / 2 > tol) {
    const mid = (a + b) / 2, fm = f.call(mid);
    it++;
    if (fm === 0) { result = mid; rows.push([String(it), g(a), g(b), g(mid), g(fm)]); s.add(L.bisection.hit, `f(${g(mid)}) = 0 exactly`, 'The midpoint is exactly a root.', { plot: { ...base, points: [{ x: mid, y: 0, label: 'root', tone: 'a' }] }, table: { headers: ['i', 'a', 'b', 'mid', 'f(mid)'], rows: rows.map((r) => [...r]), highlight: [rows.length - 1] } }); return s.finish(`Root = ${g(mid)}`, { root: mid, steps: it }); }
    const left = f.call(a) * fm < 0;
    rows.push([String(it), g(a), g(b), g(mid), g(fm)]);
    s.add(left ? L.bisection.left : L.bisection.right, `mid = ${g(mid)}, f = ${g(fm)}: keep the ${left ? 'left' : 'right'} half`, `f(mid) = ${g(fm)}. ${left ? 'f(a) and f(mid) have opposite signs, so the root is in [a, mid]: set b = mid.' : 'f(a) and f(mid) have the same sign, so the root is in [mid, b]: set a = mid.'} The interval is now ${g((b - a) / 2)} wide.`, { plot: { ...base, vlines: [{ x: a, label: 'a', tone: 'a' }, { x: b, label: 'b', tone: 'c' }], points: [{ x: mid, y: fm, label: 'mid', tone: 'b' }] }, table: { headers: ['i', 'a', 'b', 'mid', 'f(mid)'], rows: rows.map((r) => [...r]), highlight: [rows.length - 1] } });
    if (left) b = mid; else a = mid;
    result = (a + b) / 2;
  }
  s.add(L.bisection.end, `Root ≈ ${g(result)}`, `The interval has shrunk to width ${g(b - a)}, below twice the tolerance, so its midpoint ${g(result)} is within ${g(tol)} of a root. Bisection halves the error every step: ${it} steps took [${fmt(a0)}, ${fmt(b0)}] down to this.`, { plot: { ...base, points: [{ x: result, y: f.call(result), label: 'root', tone: 'a' }] }, results: [row('Approximate root', g(result)), row('f(root)', g(f.call(result))), row('Steps', String(it))] });
  return s.finish(`Root ≈ ${g(result)} after ${it} halvings`, { root: result, steps: it });
}

export function traceTaylor(f: Fn, c: number, deg: number, xt: number): VizTrace {
  need(Number.isInteger(deg) && deg >= 0 && deg <= 8, 'Degree must be a whole number from 0 to 8');
  finiteAt(f, c, 'the centre');
  const ders: Fn[] = [f];
  for (let k = 1; k <= deg; k++) ders.push(diff(ders[k - 1], 'x'));
  const d = ders.map((q) => q.call(c));
  need(d.every(isFin), 'A derivative is not defined at the centre');
  const half = Math.max(2, 1.4 * Math.abs(xt - c));
  const a = c - half, b = c + half, { xs, ys } = sample(f, a, b);
  const poly = (k: number) => xs.map((x) => taylorValue(d.slice(0, k + 1), c, x));
  const s = new Steps();
  let fact = 1;
  const rows: string[][] = [];
  s.add(undefined, `Approximate f near x = ${fmt(c)} with a polynomial`, `A Taylor polynomial copies the value and the first n derivatives of f at the centre c = ${fmt(c)}: Pₙ(x) = Σ f⁽ᵏ⁾(c) ÷ k! · (x − c)ᵏ. Each extra term makes it hug the curve over a wider range.`, { plot: { kind: 'fn', xs, ys, vlines: [{ x: c, label: 'c', tone: 'b' }] } });
  for (let k = 0; k <= deg; k++) {
    if (k > 0) fact *= k;
    rows.push([String(k), g(d[k]), String(fact), g(d[k] / fact)]);
    const pk = taylorValue(d.slice(0, k + 1), c, xt);
    s.add(L.taylor.add, `Degree ${k}: P${k}(${fmt(xt)}) = ${g(pk)}`, `The ${k}-th derivative at c is ${g(d[k])}, and ${k}! = ${fact}, so the coefficient is ${g(d[k] / fact)}. The polynomial of degree ${k} gives ${g(pk)} at x = ${fmt(xt)}, versus the true f = ${g(f.call(xt))} (error ${g(Math.abs(pk - f.call(xt)))}).`, { plot: { kind: 'fn', xs, ys, curves: [{ xs, ys: poly(k), label: `degree ${k}`, tone: 'b' }], points: [{ x: xt, y: f.call(xt), label: 'f', tone: 'a' }, { x: xt, y: pk, label: `P${k}`, tone: 'c' }], vlines: [{ x: c, tone: 'b' }] }, table: { headers: ['k', 'f⁽ᵏ⁾(c)', 'k!', 'coefficient'], rows: rows.map((r) => [...r]), highlight: [k] } });
  }
  const pv = taylorValue(d, c, xt), fv = f.call(xt);
  s.add(L.taylor.end, `P${deg}(${fmt(xt)}) = ${g(pv)}, f = ${g(fv)}`, `With degree ${deg} the approximation at x = ${fmt(xt)} is ${g(pv)}; the exact value is ${g(fv)}. The error is ${g(Math.abs(pv - fv))}. The further x is from the centre, the more terms you need.`, { results: [row(`P${deg}(x)`, g(pv)), row('f(x)', g(fv)), row('Error', g(Math.abs(pv - fv)))] });
  return s.finish(`P${deg}(${fmt(xt)}) = ${g(pv)}, true value ${g(fv)}`, { approx: pv, exact: fv, error: Math.abs(pv - fv) });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<CalcId, AlgoInfo>> = {
  limit: info('Limits', 'What does f(x) approach as x gets close to a point?', 'lim f(x) = L when f(x) gets as close to L as you like for x close enough to c, from both sides.', 'If f is continuous at c, just substitute. If you get 0/0, simplify or look numerically.', 'Thinking the limit equals f(c): the limit ignores what happens exactly at c.', 'O(1)', 'O(1)', LIMIT_CODE),
  derivative: info('Derivative as slope', 'The slope of the tangent line, estimated numerically and found symbolically.', "f′(x) = lim (f(x+h) − f(x)) ÷ h. The central difference (f(x+h) − f(x−h)) ÷ 2h is more accurate.", 'Power rule: (xⁿ)′ = n·xⁿ⁻¹. Product, quotient and chain rules cover the rest.', 'Making h extremely small: rounding error then beats the formula error.', 'O(1)', 'O(1)', DERIVATIVE_CODE),
  extrema: info('Maxima and minima', 'Find the peaks and valleys of f on an interval.', "Critical points solve f′(x) = 0. f″ > 0 means a minimum, f″ < 0 a maximum. On [a, b] also check both end points.", 'No sign change of f′ means no peak or valley inside the interval.', 'Forgetting the end points when asked for the absolute maximum or minimum.', 'O(N)', 'O(k)', EXTREMA_CODE),
  integral: info('Definite integral', 'The area under a curve, approximated with five rules.', 'The integral from a to b is the limit of sums f(xᵢ)·h as the slices get thinner. Trapezoid and Simpson use straight lines and parabolas.', 'Doubling n cuts the error by about 4 for midpoint and trapezoid and by 16 for Simpson.', 'Using Simpson with an odd number of slices, or forgetting area below the axis counts negative.', 'O(n)', 'O(1)', INTEGRAL_CODE),
  newton: info("Newton's method", 'Find a root of f quickly using tangent lines.', 'xₙ₊₁ = xₙ − f(xₙ) ÷ f′(xₙ).', 'Very fast near a simple root (digits roughly double each step).', 'Starting where f′ is near 0, or at a point that sends the iteration away.', 'O(iterations)', 'O(1)', NEWTON_CODE),
  bisection: info('Bisection', 'Find a root by repeatedly halving an interval where f changes sign.', 'If f(a) and f(b) have opposite signs and f is continuous, a root lies between them. Check the midpoint and keep the half that still has the sign change.', 'The error halves every step: about log₂((b − a) ÷ tol) steps are needed.', 'Picking an interval where f(a) and f(b) have the same sign.', 'O(log((b − a) / tol))', 'O(1)', BISECTION_CODE),
  taylor: info('Taylor series', 'Approximate a function near a point with a polynomial.', 'Pₙ(x) = Σ f⁽ᵏ⁾(c) ÷ k! · (x − c)ᵏ for k = 0 to n.', 'At c = 0 it is called a Maclaurin series: eˣ = 1 + x + x²/2! + x³/3! + …', 'Using the polynomial far from the centre, where it can be badly wrong.', 'O(n)', 'O(n)', TAYLOR_CODE),
};

export const CONFIG: PageConfig<CalcId> = {
  title: 'Calculus',
  intro: 'Limits, derivatives, maxima and minima, integrals, root finding and Taylor series for any formula you type, shown on a graph step by step.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'f', label: 'f(x)', hint: 'for example x^3 - 2*x + 1, sin(x), exp(-x^2), 1/(1+x^2)', initial: 'x^3 - 2*x + 1' },
    { key: 'c', label: 'Point x', hint: 'where to look (for a limit you can also type inf or -inf)', initial: '1', for: ['limit', 'derivative'] },
    { key: 'a', label: 'a', hint: 'left end', initial: '-2', for: ['extrema', 'integral', 'bisection'] },
    { key: 'b', label: 'b', hint: 'right end', initial: '2', for: ['extrema', 'integral', 'bisection'] },
    { key: 'n', label: 'n (even)', hint: 'number of slices, 2 to 1000', initial: '8', for: ['integral'] },
    { key: 'x0', label: 'Start x₀', hint: 'first guess', initial: '2', for: ['newton'] },
    { key: 'tol', label: 'Tolerance', hint: '1e-12 to 1', initial: '1e-8', for: ['newton', 'bisection'] },
    { key: 'iters', label: 'Max steps', hint: '1 to 50', initial: '20', for: ['newton'] },
    { key: 'centre', label: 'Centre c', hint: 'expand around this point', initial: '0', for: ['taylor'] },
    { key: 'deg', label: 'Degree', hint: '0 to 8', initial: '5', for: ['taylor'] },
    { key: 'xt', label: 'Evaluate at x', hint: 'where to compare', initial: '1', for: ['taylor'] },
  ],
  examples: [
    { label: 'sin(x)/x at 0', id: 'limit', patch: { f: 'sin(x)/x', c: '0' } },
    { label: 'Limit at ∞', id: 'limit', patch: { f: '(2*x+1)/(x+3)', c: 'inf' } },
    { label: 'Jump: |x|/x', id: 'limit', patch: { f: 'abs(x)/x', c: '0' } },
    { label: 'Slope of sin', id: 'derivative', patch: { f: 'sin(x)', c: '1' } },
    { label: 'Cubic', id: 'extrema', patch: { f: 'x^3 - 3*x', a: '-3', b: '3' } },
    { label: 'Bell curve', id: 'integral', patch: { f: 'exp(-x^2)', a: '-2', b: '2', n: '10' } },
    { label: '√2', id: 'newton', patch: { f: 'x^2 - 2', x0: '1' } },
    { label: 'Flat start', id: 'newton', patch: { f: 'x^3 - 2*x + 2', x0: '0' } },
    { label: 'cos(x) = x', id: 'bisection', patch: { f: 'cos(x) - x', a: '0', b: '1' } },
    { label: 'e^x series', id: 'taylor', patch: { f: 'exp(x)', centre: '0', deg: '4', xt: '1.5' } },
  ],
  run(id, v) {
    const f = compile(v.f);
    switch (id) {
      case 'limit': return traceLimit(f, num(v.c, 'Point x'));
      case 'derivative': return traceDerivative(f, num(v.c, 'Point x'));
      case 'extrema': return traceExtrema(f, num(v.a, 'a'), num(v.b, 'b'));
      case 'integral': return traceIntegral(f, num(v.a, 'a'), num(v.b, 'b'), num(v.n, 'n'));
      case 'newton': return traceNewton(f, num(v.x0, 'Start x₀'), num(v.tol, 'Tolerance'), num(v.iters, 'Max steps'));
      case 'bisection': return traceBisection(f, num(v.a, 'a'), num(v.b, 'b'), num(v.tol, 'Tolerance'));
      case 'taylor': return traceTaylor(f, num(v.centre, 'Centre c'), num(v.deg, 'Degree'), num(v.xt, 'Evaluate at x'));
    }
  },
};
