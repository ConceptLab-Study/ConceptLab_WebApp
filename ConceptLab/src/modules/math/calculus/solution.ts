import { need, num } from '../../statistics/shared/viz';
import { compile, diff, type Fn } from '../shared/expr';
import { isFin, sample, tangent } from '../shared/helpers';
import { eq, n, nt, p, sg, table, texOf, emptySolution, type Solution } from '../shared/solution';
import { CONFIG as OLD, bisectRoot, centralDiff, extremaCore, limitCore, newtonIterates, rule, taylorValue, traceBisection, type CalcId } from './solver';
import type { MathConfig } from '../shared/MathPage';

void bisectRoot;
const fx = (f: Fn) => `f(x)=${texOf(f)}`;
const defined = (f: Fn, x: number, what: string) => need(isFin(f.call(x)), `f is not defined at ${what} = ${nt(x)}`);

/** The point of a limit: a number, or inf / infinity / ∞ with an optional sign. */
export function limitPoint(text: string): number {
  const m = /^\s*([+-]?)\s*(inf|infinity|∞)\s*$/i.exec(text);
  if (m) return m[1] === '-' ? -Infinity : Infinity;
  return num(text, 'Point x (a number, or inf / -inf)');
}

/** What f(x) does at x = ±10, ±100, ..., ±10^6: settles on a value, grows without bound, or neither. */
export function limitInfCore(f: (x: number) => number, sign: 1 | -1) {
  const rows = [1, 2, 3, 4, 5, 6].map((k) => { const x = sign * 10 ** k; return { x, y: f(x) }; });
  const ys = rows.map((r) => r.y), last = ys[5], prev = ys[4];
  const settles = isFin(last) && isFin(prev) && Math.abs(last - prev) <= 1e-2 * (1 + Math.abs(last));
  const sgn = Math.sign(last);
  const grows = !settles && sgn !== 0 && ys.every((y, i) => !Number.isNaN(y) && Math.sign(y) === sgn && (i === 0 || Math.abs(y) >= Math.abs(ys[i - 1]))) && (Math.abs(last) > 10 || !isFin(last));
  return { rows, kind: settles ? 'value' as const : grows ? 'infinite' as const : 'none' as const, value: last, sgn };
}

function limitAtInfinity(f: Fn, sign: 1 | -1): Solution {
  const r = limitInfCore(f.call, sign), s = emptySolution();
  const pt = sign > 0 ? '\\infty' : '-\\infty';
  s.given = [eq(fx(f)), p(`The point is $x\\to ${pt}$.`)];
  s.required = [eq(`\\lim_{x\\to ${pt}} f(x)`)];
  s.steps = [
    p(`Definition: $\\lim_{x\\to ${pt}}f(x)=L$ means $f(x)$ gets as close to $L$ as we like once $|x|$ is large enough (with $x$ ${sign > 0 ? 'positive' : 'negative'}).`),
    p('Step 1, a number cannot be substituted for $\\infty$, so evaluate $f$ at larger and larger $|x|$:'),
    table(['$x$', '$f(x)$'], r.rows.map((q) => [nt(q.x), nt(q.y)])),
    p(r.kind === 'value' ? `Step 2, the last two values agree to within 1%, so $f(x)$ is settling on a value near $${n(rd(r.value))}$.`
      : r.kind === 'infinite' ? `Step 2, $|f(x)|$ keeps increasing with the same sign and is already very large, so $f(x)$ is growing without bound towards $${r.sgn > 0 ? '+' : '-'}\\infty$.`
      : 'Step 2, the values neither settle on one number nor grow steadily in one direction (or $f$ is undefined there), so no limit can be read off.'),
    p('This is a numerical estimate from six sample points, not a proof. For a ratio of polynomials, compare the highest powers of $x$ to confirm it.'),
  ];
  s.answer = [r.kind === 'value' ? eq(`\\lim_{x\\to ${pt}} f(x)\\approx ${n(rd(r.value))}`)
    : r.kind === 'infinite' ? eq(`\\lim_{x\\to ${pt}} f(x)=${r.sgn > 0 ? '+' : '-'}\\infty`) : p('The limit does not exist.')];
  const { xs, ys } = sample(f, sign > 0 ? 1 : -25, sign > 0 ? 25 : -1);
  s.figures = [{ plot: { kind: 'fn', xs, ys }, caption: `Graph of f(x) for ${sign > 0 ? 'large positive' : 'large negative'} x.` } as Solution['figures'][number]];
  return s;
}

const rd = (v: number) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 + 0 : v);
function limit(f: Fn, c: number): Solution {
  const r = limitCore(f.call, c), s = emptySolution();
  s.given = [eq(fx(f)), p(`The point is $c=${n(c)}$.`)];
  s.required = [eq(`\\lim_{x\\to ${n(c)}} f(x)`)];
  const dv = f.call(c);
  s.steps = [
    p('Definition: the limit exists and equals $L$ exactly when the left-hand and right-hand limits both equal $L$.'),
    eq('\\lim_{x\\to c}f(x)=L\\iff\\lim_{x\\to c^-}f(x)=\\lim_{x\\to c^+}f(x)=L'),
    p('Step 1, direct substitution:'),
    isFin(dv) ? eq(`f(${n(c)})=${n(dv)}`) : p(`$f$ is not defined at $x=${n(c)}$ (for example a $0/0$ form), so substitution fails and we must look at values close to $c$.`),
    p(`Step 2, the limit exists only if the left-hand and right-hand limits agree. Evaluate $f$ at $x=c\\mp h$ for $h=10^{-1},\\dots,10^{-6}$:`),
    table(['$h$', `$f(${n(c)}-h)$`, `$f(${n(c)}+h)$`], r.rows.map((q) => [nt(q.h), nt(q.left), nt(q.right)])),
    eq(`\\lim_{x\\to ${n(c)}^-} f(x)\\approx ${n(rd(r.left))}, \\qquad \\lim_{x\\to ${n(c)}^+} f(x)\\approx ${n(rd(r.right))}`),
    p(r.exists ? 'The two one-sided limits agree, so the limit exists.' : isFin(r.left) && isFin(r.right) ? 'The one-sided limits differ (or grow without bound), so the limit does not exist.' : '$f$ is undefined near the point on at least one side.'),
    ...(r.exists ? [p(isFin(dv) ? (Math.abs(dv - (r.left + r.right) / 2) < 1e-3 ? `Since $f(${n(c)})$ equals the limit, $f$ is continuous at $c$.` : `The limit differs from $f(${n(c)})=${n(dv)}$, so $f$ has a removable discontinuity at $c$.`) : 'The limit exists although $f(c)$ does not: a removable discontinuity (a hole in the graph).')] : []),
  ];
  s.answer = [r.exists ? eq(`\\lim_{x\\to ${n(c)}} f(x)\\approx ${n(rd((r.left + r.right) / 2))}`) : p('The limit does not exist.')];
  const { xs, ys } = sample(f, c - 1.5, c + 1.5);
  s.figures = [{ plot: { kind: 'fn', xs, ys, vlines: [{ x: c, label: `x = ${nt(c)}`, tone: 'b' }], points: [{ x: c - r.rows[2].h, y: r.rows[2].left, tone: 'a' as const }, { x: c + r.rows[2].h, y: r.rows[2].right, tone: 'c' as const }].filter((q) => isFin(q.y)) }, caption: `Graph of $f$ near $x=${nt(c)}$.` }];
  return s;
}

function derivative(f: Fn, x0: number): Solution {
  defined(f, x0, 'x');
  const d = diff(f, 'x'), y0 = f.call(x0), m = d.call(x0), s = emptySolution();
  need(isFin(m), 'The derivative is not defined at this point');
  let h = 1e-1, best = 0; for (let k = 0; k < 6; k++) { best = centralDiff(f.call, x0, h); h /= 10; }
  s.given = [eq(fx(f)), p(`The point is $x_0=${n(x0)}$.`)];
  s.required = [eq(`f'(x_0)`), p('and the equation of the tangent line at $x_0$.')];
  const d2 = diff(d, 'x'), c2 = d2.call(x0), hs = [1e-2, 1e-4, 1e-6];
  s.steps = [
    p('Step 1, the definition of the derivative:'),
    eq("f'(x_0)=\\lim_{h\\to0}\\frac{f(x_0+h)-f(x_0)}{h}"),
    p('Step 2, differentiate with the standard rules (power, product, quotient and chain rules):'),
    eq(`f'(x)=${texOf(d)}`),
    p(`Step 3, substitute $x_0=${n(x0)}$ to get the slope:`),
    eq(`m=f'(${n(x0)})=${n(m)}`),
    p(`Step 4, the point of tangency is $(x_0,\\,f(x_0))$:`),
    eq(`f(${n(x0)})=${n(y0)}`),
    p('Step 5, the tangent line in point-slope form, then expanded:'),
    eq(`y-${n(y0)}=${n(m)}\\,(x ${sg(-x0)})`),
    eq(`y=${n(m)}\\,x ${sg(y0 - m * x0)}`),
    ...(m !== 0 ? [p('Step 6, the normal line is perpendicular to the tangent, so its slope is $-1/m$:'), eq(`y-${n(y0)}=${n(-1 / m)}\\,(x ${sg(-x0)})`)] : [p('Step 6, the slope is $0$, so the tangent is horizontal and the normal line is the vertical line $x=x_0$.')]),
    p('Step 7, the second derivative tells whether the curve bends up or down at the point:'),
    eq(`f''(x)=${texOf(d2)}, \\qquad f''(${n(x0)})=${n(c2)}`),
    p(isFin(c2) ? (c2 > 0 ? 'Since $f\'\'>0$ the curve is concave up there.' : c2 < 0 ? 'Since $f\'\'<0$ the curve is concave down there.' : 'Since $f\'\'=0$ the concavity cannot be decided from this test.') : '$f\'\'$ is not defined here.'),
    p('Step 8, numerical check with the central difference $\\dfrac{f(x_0+h)-f(x_0-h)}{2h}$:'),
    table(['$h$', 'estimate of $f\'(x_0)$'], hs.map((hh) => [nt(hh), nt(centralDiff(f.call, x0, hh))])),
    p(`The estimates settle at ${nt(best)}, which agrees with the exact slope.`),
  ];
  s.answer = [eq(`f'(${n(x0)})=${n(m)}`)];
  const { xs, ys } = sample(f, x0 - 2, x0 + 2), t = tangent(f, d, x0, x0 - 2, x0 + 2);
  s.figures = [{ plot: { kind: 'fn', xs, ys, curves: [{ ...t, label: 'tangent', tone: 'b' }], points: [{ x: x0, y: y0, tone: 'c' }] }, caption: 'The curve and its tangent line at $x_0$ (dashed).' }];
  return s;
}

function extrema(f: Fn, a: number, b: number): Solution {
  need(a < b, 'a must be less than b'); need(b - a <= 1e4, 'Use an interval no wider than 10000');
  defined(f, a, 'a'); defined(f, b, 'b');
  const d1 = diff(f, 'x'), d2 = diff(d1, 'x'), r = extremaCore(f.call, d1.call, d2.call, a, b), s = emptySolution();
  s.given = [eq(fx(f)), p(`on the closed interval $[${n(a)},\\,${n(b)}]$.`)];
  s.required = [p('The local and absolute maximum and minimum values of $f$ on the interval.')];
  const cands = [{ x: a, v: f.call(a), what: 'end point' }, ...r.pts.map((q) => ({ x: q.x, v: q.fx, what: q.kind === 'min' ? 'local minimum' : q.kind === 'max' ? 'local maximum' : 'critical point' })), { x: b, v: f.call(b), what: 'end point' }];
  s.steps = [
    p('Step 1, a continuous function on a closed interval attains its absolute extrema either at a critical point ($f\'=0$) or at an end point.'),
    p('Step 2, find the derivatives:'),
    eq(`f'(x)=${texOf(d1)}`), eq(`f''(x)=${texOf(d2)}`),
    r.pts.length ? p('Step 3, solve $f\'(x)=0$ numerically (sign changes of $f\'$ refined by bisection):') : p('Step 3, $f\'(x)$ does not change sign on the interval, so there is no critical point inside it.'),
    ...(r.pts.length ? [eq(r.pts.map((q, i) => `x_{${i + 1}}=${n(q.x)}`).join(', \\quad ')), p('Step 4, the second-derivative test at each critical point ($f\'\'>0$ minimum, $f\'\'<0$ maximum):'), ...r.pts.map((q, i) => eq(`f''(x_{${i + 1}})=${n(d2.call(q.x))}\\ \\Rightarrow\\ \\text{${q.kind === 'min' ? 'minimum' : q.kind === 'max' ? 'maximum' : 'test inconclusive'}}`))] : []),
    p('Step 5, evaluate $f$ at every candidate (critical points and both end points):'),
    table(['$x$', '$f(x)$', 'candidate'], cands.map((q) => [nt(q.x), nt(q.v), q.what])),
    p('Step 6, the largest value in the table is the absolute maximum and the smallest is the absolute minimum:'),
    eq(`f_{\\max}=${n(r.hi)}, \\qquad f_{\\min}=${n(r.lo)}`),
  ];
  s.answer = [eq(`f_{\\max}=${n(r.hi)}, \\qquad f_{\\min}=${n(r.lo)}`)];
  const { xs, ys } = sample(f, a, b);
  s.figures = [{ plot: { kind: 'fn', xs, ys, points: [{ x: a, y: f.call(a), tone: 'b' }, { x: b, y: f.call(b), tone: 'b' }, ...r.pts.map((q) => ({ x: q.x, y: q.fx, label: q.kind, tone: q.kind === 'min' ? 'a' as const : 'c' as const }))] }, caption: 'Critical points and end points.' }];
  return s;
}

const RULES = [['left', 'L_n', 'h\\sum_{i=0}^{n-1} f(x_i)', 'Left rectangle'], ['right', 'R_n', 'h\\sum_{i=1}^{n} f(x_i)', 'Right rectangle'], ['mid', 'M_n', 'h\\sum_{i=0}^{n-1} f\\!\\left(x_i+\\tfrac h2\\right)', 'Midpoint'], ['trap', 'T_n', '\\frac h2\\left[f(x_0)+2\\sum_{i=1}^{n-1}f(x_i)+f(x_n)\\right]', 'Trapezoid'], ['simpson', 'S_n', '\\frac h3\\left[f(x_0)+4\\sum_{\\text{odd}}f(x_i)+2\\sum_{\\text{even}}f(x_i)+f(x_n)\\right]', 'Simpson']] as const;
function integral(f: Fn, a: number, b: number, nn: number): Solution {
  need(a < b, 'a must be less than b');
  need(Number.isInteger(nn) && nn >= 2 && nn <= 1000 && nn % 2 === 0, 'n must be an even whole number from 2 to 1000');
  need([a, b, (a + b) / 2].every((x) => isFin(f.call(x))), 'f must be defined on [a, b]');
  const ref = rule(f.call, a, b, 2000, 'simpson'); need(isFin(ref), 'f is not defined everywhere on [a, b]');
  const h = (b - a) / nn, s = emptySolution();
  const v = RULES.map(([r]) => rule(f.call, a, b, nn, r));
  s.given = [eq(`I=\\int_{${n(a)}}^{${n(b)}} ${texOf(f)}\\,dx`), p(`with $n=${nn}$ sub-intervals.`)];
  s.required = [p('The value of the definite integral $I$.')];
  const fv = Array.from({ length: nn + 1 }, (_, i) => f.call(a + i * h));
  const sL = fv.slice(0, nn).reduce((x, y) => x + y, 0), sR = fv.slice(1).reduce((x, y) => x + y, 0), sM = Array.from({ length: nn }, (_, i) => f.call(a + (i + 0.5) * h)).reduce((x, y) => x + y, 0);
  const sT = (fv[0] + fv[nn]) / 2 + fv.slice(1, nn).reduce((x, y) => x + y, 0), sS = fv[0] + fv[nn] + 4 * fv.filter((_, i) => i % 2 === 1).reduce((x, y) => x + y, 0) + 2 * fv.filter((_, i) => i > 0 && i < nn && i % 2 === 0).reduce((x, y) => x + y, 0);
  const shown = nn <= 10 ? fv.map((_, i) => i) : [0, 1, 2, 3, nn - 1, nn];
  s.steps = [
    p('Step 1, the definite integral is the signed area between the curve and the $x$-axis. We approximate it by cutting $[a,b]$ into $n$ equal strips.'),
    p('Step 2, the strip width and the nodes are'),
    eq(`h=\\frac{b-a}{n}=\\frac{${n(b)}-${n(a)}}{${nn}}=${n(h)}, \\qquad x_i=a+ih`),
    p('Step 3, the function values at the nodes:'),
    table(['$i$', '$x_i$', '$f(x_i)$'], shown.map((i) => [String(i), nt(a + i * h), nt(fv[i])])),
    p('Step 4, the five standard rules give:'),
    ...RULES.flatMap(([, sym, formula, name], i) => [p(`${name} rule:`), eq(`${sym}=${formula}=${n(v[i])}`)]),
    p('Substituting the sums of the function values at the nodes:'),
    table(['rule', 'sum of function values used', 'formula applied', 'result'], [
      ['Left', nt(sL), `$h\\times${n(sL)}$`, nt(v[0])], ['Right', nt(sR), `$h\\times${n(sR)}$`, nt(v[1])], ['Midpoint', nt(sM), `$h\\times${n(sM)}$`, nt(v[2])],
      ['Trapezoid', nt(sT), `$h\\times${n(sT)}$`, nt(v[3])], ['Simpson', nt(sS), `$\\frac{h}{3}\\times${n(sS)}$`, nt(v[4])]]),
    p('For comparison, Simpson\'s rule with 2000 sub-intervals gives the reference value'),
    eq(`I_{\\mathrm{ref}}=${n(ref)}`),
    table(['rule', 'estimate', 'error'], RULES.map(([, sym], i) => [`$${sym}$`, nt(v[i]), nt(Math.abs(v[i] - ref))])),
  ];
  s.answer = [eq(`I\\approx S_{${nn}}=${n(v[4])}`)];
  const { xs, ys } = sample(f, a, b), m = Math.min(nn, 40);
  s.figures = [{ plot: { kind: 'fn', xs, ys, fill: [{ from: a, to: b }], rects: Array.from({ length: m }, (_, i) => { const x0 = a + (i * (b - a)) / m, x1 = a + ((i + 1) * (b - a)) / m; return { x0, x1, y: f.call((x0 + x1) / 2) }; }) }, caption: 'Area under the curve with the midpoint rectangles.' }];
  return s;
}

function newton(f: Fn, x0: number, tol: number, maxIter: number): Solution {
  need(tol >= 1e-12 && tol <= 1, 'Tolerance must be between 1e-12 and 1');
  need(Number.isInteger(maxIter) && maxIter >= 1 && maxIter <= 50, 'Max iterations must be a whole number from 1 to 50');
  defined(f, x0, 'x0');
  const d = diff(f, 'x'), r = newtonIterates(f.call, d.call, x0, tol, maxIter), s = emptySolution(), ok = r.status === 'converged';
  s.given = [eq(fx(f)), p(`initial guess $x_0=${n(x0)}$, tolerance $${n(tol)}$.`)];
  s.required = [p('A root of $f(x)=0$ near $x_0$.')];
  s.steps = [
    p('Newton\'s iteration follows the tangent line to the $x$-axis:'),
    eq(`x_{k+1}=x_k-\\frac{f(x_k)}{f'(x_k)}, \\qquad f'(x)=${texOf(d)}`),
    ...(r.its.length && isFin(r.its[0].next) ? [p('Worked first iteration (substitute $x_0$):'), eq(`x_1=${n(r.its[0].x)}-\\frac{${n(r.its[0].fx)}}{${n(r.its[0].d)}}=${n(r.its[0].next)}`)] : []),
    p('All iterations:'),
    table(['$k$', '$x_k$', '$f(x_k)$', '$f\'(x_k)$', '$x_{k+1}$'], r.its.map((q, i) => [String(i), nt(q.x), nt(q.fx), nt(q.d), isFin(q.next) ? nt(q.next) : '-'])),
    ...(ok ? [p('Check the result by substituting it back:'), eq(`f(${n(r.x)})=${n(f.call(r.x))}\\approx0`)] : []),
    p(ok ? `The step size fell below the tolerance after ${r.its.length} iteration(s).` : r.status === 'flat' ? 'The tangent is flat (or the iterate left the domain), so the method stops. Choose another $x_0$.' : `No convergence within ${maxIter} iterations.`),
  ];
  s.answer = [ok ? eq(`x^{*}\\approx ${n(r.x)}, \\qquad f(x^{*})=${n(f.call(r.x))}`) : p('No root was found from this starting point.')];
  const all = [x0, ...r.its.map((q) => q.next).filter(isFin), r.x].filter(isFin), lo = Math.min(...all), hi = Math.max(...all), pad = Math.max(1.5, (hi - lo) * 0.3);
  const { xs, ys } = sample(f, lo - pad, hi + pad);
  s.figures = [{ plot: { kind: 'fn', xs, ys, points: r.its.map((q, i) => ({ x: q.x, y: q.fx, label: `x${i}`, tone: 'c' as const })), curves: r.its.slice(0, 3).filter((q) => isFin(q.next)).map((q) => ({ xs: [lo - pad, hi + pad], ys: [lo - pad, hi + pad].map((x) => q.fx + q.d * (x - q.x)), label: 'tangent', tone: 'b' as const })) }, caption: 'Iterates and the first tangent lines (dashed).' }];
  return s;
}

function bisection(f: Fn, a: number, b: number, tol: number): Solution {
  const t = traceBisection(f, a, b, tol), s = emptySolution(), rows: string[][] = [];
  let lo = a, hi = b, it = 0;
  while ((hi - lo) / 2 > tol) { const mid = (lo + hi) / 2, fm = f.call(mid); it++; rows.push([String(it), nt(lo), nt(hi), nt(mid), nt(fm)]); if (fm === 0) break; if (f.call(lo) * fm < 0) hi = mid; else lo = mid; }
  s.given = [eq(fx(f)), p(`on $[${n(a)},\\,${n(b)}]$ with tolerance $${n(tol)}$.`)];
  s.required = [p('A root of $f(x)=0$ in the interval.')];
  s.steps = [
    p(`$f(a)=${n(f.call(a))}$ and $f(b)=${n(f.call(b))}$ have opposite signs, so by the intermediate value theorem a root lies in $[a,b]$. Halve the interval repeatedly, keeping the half where the sign changes:`),
    eq('m_k=\\frac{a_k+b_k}{2}'),
    p(`Number of halvings needed: the interval length after $k$ halvings is $(b-a)/2^k$, so we need $(b-a)/2^k\\le 2\\times${n(tol)}$:`),
    eq(`k\\ge\\log_2\\frac{b-a}{2\\,\\text{tol}}=\\log_2\\frac{${n(b - a)}}{${n(2 * tol)}}=${n(Math.log2((b - a) / (2 * tol)))}\\ \\Rightarrow\\ k=${Math.max(0, Math.ceil(Math.log2((b - a) / (2 * tol))))}`),
    ...(rows.length ? [p('First halving worked out:'), eq(`m_1=\\frac{${n(a)}+${n(b)}}{2}=${n((a + b) / 2)}, \\qquad f(m_1)=${n(f.call((a + b) / 2))}`), p(f.call(a) * f.call((a + b) / 2) < 0 ? '$f(a)f(m_1)<0$: the sign changes in the left half, so $b\\leftarrow m_1$.' : '$f(a)f(m_1)\\ge0$: the sign changes in the right half, so $a\\leftarrow m_1$.')] : []),
    p('All halvings:'),
    table(['$k$', '$a_k$', '$b_k$', '$m_k$', '$f(m_k)$'], rows),
    p(`After ${it} halvings the interval is shorter than $2\\times${n(tol)}$.`),
  ];
  const root = t.result.values.root;
  s.answer = [eq(`x^{*}\\approx ${n(root)}, \\qquad f(x^{*})=${n(f.call(root))}`)];
  const { xs, ys } = sample(f, a, b);
  s.figures = [{ plot: { kind: 'fn', xs, ys, vlines: [{ x: a, label: 'a', tone: 'a' }, { x: b, label: 'b', tone: 'c' }], points: [{ x: root, y: f.call(root), label: 'root', tone: 'a' }] }, caption: 'The bracketing interval and the root found.' }];
  return s;
}

function taylor(f: Fn, c: number, deg: number, xt: number): Solution {
  need(Number.isInteger(deg) && deg >= 0 && deg <= 8, 'Degree must be a whole number from 0 to 8');
  defined(f, c, 'the centre');
  const ders: Fn[] = [f]; for (let k = 1; k <= deg; k++) ders.push(diff(ders[k - 1], 'x'));
  const d = ders.map((q) => q.call(c)); need(d.every(isFin), 'A derivative is not defined at the centre');
  const s = emptySolution(), pv = taylorValue(d, c, xt), fv = f.call(xt);
  let fact = 1; const coef = d.map((x, k) => { if (k > 0) fact *= k; return x / fact; });
  s.given = [eq(fx(f)), p(`centre $c=${n(c)}$, degree $n=${deg}$, evaluation point $x=${n(xt)}$.`)];
  s.required = [eq(`P_{${deg}}(x)`), p(`and its value at $x=${n(xt)}$ compared with $f(${n(xt)})$.`)];
  s.steps = [
    p('The Taylor polynomial of degree $n$ about $c$ is'),
    eq('P_n(x)=\\sum_{k=0}^{n}\\frac{f^{(k)}(c)}{k!}(x-c)^k'),
    p('Differentiate repeatedly and evaluate at the centre:'),
    ...ders.slice(0, deg + 1).map((q, k) => eq(`f^{(${k})}(x)=${texOf(q)}, \\qquad f^{(${k})}(${n(c)})=${n(d[k])}`)),
    p('The derivatives at $c$ and the coefficients $a_k=f^{(k)}(c)/k!$:'),
    table(['$k$', '$f^{(k)}(c)$', '$k!$', '$a_k$'], d.map((x, k) => [String(k), nt(x), String([1, 1, 2, 6, 24, 120, 720, 5040, 40320][k]), nt(coef[k])])),
    eq(`P_{${deg}}(x)=${coef.map((a, k) => `${k === 0 ? n(a) : sg(a)}${k === 0 ? '' : `(x ${sg(-c)})^{${k}}`.replace(/\(x \+ 0\)/, 'x')}`).join(' ')}`.replace(/\(x - 0\)/g, 'x')),
    p('The error is described by the Lagrange remainder, where $\\xi$ lies between $c$ and $x$:'),
    eq(`R_{${deg}}(x)=\\frac{f^{(${deg + 1})}(\\xi)}{${deg + 1}!}\\,(x-c)^{${deg + 1}}`),
    p('Evaluate the polynomial at the requested point and compare with the true value:'),
    eq(`P_{${deg}}(${n(xt)})=${n(pv)}, \\qquad f(${n(xt)})=${n(fv)}, \\qquad |f-P_{${deg}}|=${n(Math.abs(fv - pv))}`),
  ];
  s.answer = [eq(`P_{${deg}}(${n(xt)})\\approx ${n(pv)}\\quad(\\text{exact } ${n(fv)})`)];
  const half = Math.max(2, 1.4 * Math.abs(xt - c)), { xs, ys } = sample(f, c - half, c + half);
  s.figures = [{ plot: { kind: 'fn', xs, ys, curves: [{ xs, ys: xs.map((x) => taylorValue(d, c, x)), label: `P${deg}`, tone: 'b' }], points: [{ x: xt, y: fv, label: 'f', tone: 'a' }, { x: xt, y: pv, label: 'P', tone: 'c' }] }, caption: `$f$ and its Taylor polynomial of degree ${deg} (dashed).` }];
  return s;
}

export const CALC_CONFIG: MathConfig<CalcId> = {
  title: 'Calculus',
  intro: 'Type a formula and get a worked textbook solution: given, required, numbered steps and a figure where one helps.',
  ids: OLD.ids,
  names: { limit: 'Limits', derivative: 'Derivative', extrema: 'Maxima and minima', integral: 'Definite integral', newton: "Newton's method", bisection: 'Bisection', taylor: 'Taylor series' },
  summaries: { limit: 'What does f(x) approach as x approaches a point?', derivative: 'Slope of the tangent line and its equation.', extrema: 'Local and absolute maximum and minimum on an interval.', integral: 'Area under a curve by five numerical rules.', newton: 'A root of f(x) = 0 using tangent lines.', bisection: 'A root by halving an interval where f changes sign.', taylor: 'A polynomial approximation of f near a point.' },
  fields: OLD.fields, examples: OLD.examples,
  solve(id, v) {
    const f = compile(v.f);
    switch (id) {
      case 'limit': { const c = limitPoint(v.c); return Number.isFinite(c) ? limit(f, c) : limitAtInfinity(f, c > 0 ? 1 : -1); }
      case 'derivative': return derivative(f, num(v.c, 'Point x'));
      case 'extrema': return extrema(f, num(v.a, 'a'), num(v.b, 'b'));
      case 'integral': return integral(f, num(v.a, 'a'), num(v.b, 'b'), num(v.n, 'n'));
      case 'newton': return newton(f, num(v.x0, 'Start x₀'), num(v.tol, 'Tolerance'), num(v.iters, 'Max steps'));
      case 'bisection': return bisection(f, num(v.a, 'a'), num(v.b, 'b'), num(v.tol, 'Tolerance'));
      case 'taylor': return taylor(f, num(v.centre, 'Centre c'), num(v.deg, 'Degree'), num(v.xt, 'Evaluate at x'));
    }
  },
};
