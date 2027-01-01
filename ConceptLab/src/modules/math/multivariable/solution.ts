import { need, num } from '../../statistics/shared/viz';
import { compile, diff, type Fn } from '../shared/expr';
import { grid, levelSegments } from '../shared/grid';
import { isFin } from '../shared/helpers';
import { eq, emptySolution, n, nt, p, sg, table, texOf, vec, mat, matN, type Solution } from '../shared/solution';
import type { MathConfig } from '../shared/MathPage';
import { CONFIG as OLD, criticalCore, descentCore, doubleCore, lagrangeCore, type LagFns, type MvId } from './solver';

const XY = ['x', 'y'] as const;
type F2 = (x: number, y: number) => number;
const f2 = (f: Fn): F2 => (x, y) => f.call(x, y);
const lim = (v: number, what: string) => need(isFin(v) && Math.abs(v) <= 1e4, `${what} must be a number between −10000 and 10000`);
const fxy = (f: Fn) => `f(x,y)=${texOf(f)}`;
const hess = (a: string, b: string, c: string) => `\\mathbf{H}=\\begin{bmatrix}${a}&${b}\\\\${b}&${c}\\end{bmatrix}`;

function gradient(f: Fn, x0: number, y0: number, ux: number, uy: number): Solution {
  [x0, y0].forEach((v) => lim(v, 'The point'));
  need(isFin(ux) && isFin(uy) && (ux !== 0 || uy !== 0), 'The direction needs a non-zero length');
  const z0 = f.call(x0, y0); need(isFin(z0), `f is not defined at (${nt(x0)}, ${nt(y0)})`);
  const dx = diff(f, 'x'), dy = diff(f, 'y'), gx = dx.call(x0, y0), gy = dy.call(x0, y0);
  need(isFin(gx) && isFin(gy), 'A partial derivative is not defined at this point');
  const norm = Math.hypot(gx, gy), len = Math.hypot(ux, uy), dir = (gx * ux + gy * uy) / len, s = emptySolution();
  s.given = [eq(fxy(f)), p(`at the point $P_0=(${n(x0)},\\,${n(y0)})$ in the direction $\\mathbf{v}=(${n(ux)},\\,${n(uy)})$.`)];
  s.required = [p('The gradient $\\nabla f(P_0)$, the directional derivative $D_{\\mathbf{u}}f(P_0)$ and the tangent plane at $P_0$.')];
  s.steps = [
    p('Step 1, the gradient collects the partial derivatives; each one is an ordinary derivative in one variable with the other held constant:'),
    eq('\\nabla f=\\begin{bmatrix}\\partial f/\\partial x\\\\ \\partial f/\\partial y\\end{bmatrix}'),
    eq(`\\frac{\\partial f}{\\partial x}=${texOf(dx)}, \\qquad \\frac{\\partial f}{\\partial y}=${texOf(dy)}`),
    p(`Step 2, evaluate at $P_0$. First the function value, then both partials:`),
    eq(`f(P_0)=${n(z0)}`),
    eq(`f_x(P_0)=${n(gx)}, \\qquad f_y(P_0)=${n(gy)}`),
    eq(`\\nabla f(P_0)=${vec([gx, gy])}, \\qquad \\|\\nabla f(P_0)\\|=\\sqrt{(${n(gx)})^2+(${n(gy)})^2}=${n(norm)}`),
    p('Step 3, the direction must be a unit vector, so divide $\\mathbf{v}$ by its length:'),
    eq(`\\|\\mathbf{v}\\|=\\sqrt{(${n(ux)})^2+(${n(uy)})^2}=${n(len)}`),
    p(`Hence $\\mathbf{u}=\\mathbf{v}/\\|\\mathbf{v}\\|=${vec([ux / len, uy / len])}$, and the directional derivative is the dot product of the gradient with $\\mathbf{u}$:`),
    eq(`D_{\\mathbf{u}}f(P_0)=\\nabla f(P_0)\\cdot\\mathbf{u}=${n(gx)}(${n(ux / len)})+${n(gy)}(${n(uy / len)})=${n(dir)}`),
    p('Step 4, what the gradient says: $f$ increases fastest in the direction of $\\nabla f$, with rate $\\|\\nabla f\\|$, and decreases fastest opposite to it; along the level curve through $P_0$ the rate is $0$:'),
    eq(`\\max D_{\\mathbf{u}}f=\\|\\nabla f\\|=${n(norm)}, \\quad \\min D_{\\mathbf{u}}f=-${n(norm)}, \\quad \\mathbf{u}_{\\text{level}}=\\pm${vec([-gy / (norm || 1), gx / (norm || 1)])}`),
    p(`Step 5, the tangent plane is $z=f(P_0)+f_x(P_0)(x-x_0)+f_y(P_0)(y-y_0)$:`),
    eq(`z=${n(z0)} ${sg(gx)}(x ${sg(-x0)}) ${sg(gy)}(y ${sg(-y0)})`),
    p('A vector normal to this plane is'),
    eq(`\\mathbf{n}=\\begin{bmatrix}f_x\\\\ f_y\\\\ -1\\end{bmatrix}=${vec([gx, gy, -1])}`),
  ];
  s.answer = [eq(`\\nabla f(P_0)=${vec([gx, gy])}, \\quad D_{\\mathbf{u}}f(P_0)=${n(dir)}`)];
  const R = 2, sc = norm > 0 ? 1.2 / norm : 0;
  s.figures = [{ plot: { kind: 'contour', x0: x0 - R, x1: x0 + R, y0: y0 - R, y1: y0 + R, z: grid(f, x0 - R, x0 + R, y0 - R, y0 + R), points: [{ x: x0, y: y0, label: 'P₀', tone: 'c' }], arrows: [{ x: x0, y: y0, dx: gx * sc, dy: gy * sc, label: '∇f' }, { x: x0, y: y0, dx: (ux / len) * 1.2, dy: (uy / len) * 1.2, label: 'u' }] }, caption: 'Surface seen from above (darker is higher), the gradient and the chosen direction.' }];
  return s;
}

function critical(f: Fn, bx0: number, bx1: number, by0: number, by1: number): Solution {
  [bx0, bx1, by0, by1].forEach((v) => lim(v, 'The box')); need(bx0 < bx1 && by0 < by1, 'The box needs x from < x to and y from < y to');
  const dx = diff(f, 'x'), dy = diff(f, 'y'), dxx = diff(dx, 'x'), dxy = diff(dx, 'y'), dyy = diff(dy, 'y');
  const r = criticalCore(f2(f), f2(dx), f2(dy), f2(dxx), f2(dxy), f2(dyy), bx0, bx1, by0, by1), s = emptySolution();
  s.given = [eq(fxy(f)), p(`on the region $${n(bx0)}\\le x\\le ${n(bx1)},\\ ${n(by0)}\\le y\\le ${n(by1)}$.`)];
  s.required = [p('All critical points of $f$ and their classification (minimum, maximum or saddle point).')];
  s.steps = [
    p('Step 1, at a local maximum, minimum or saddle point the surface is flat, so both partial derivatives vanish simultaneously:'),
    eq(`f_x=${texOf(dx)}=0, \\qquad f_y=${texOf(dy)}=0`),
    p('Step 2, the second derivatives form the Hessian matrix:'),
    eq(`f_{xx}=${texOf(dxx)}, \\quad f_{xy}=${texOf(dxy)}, \\quad f_{yy}=${texOf(dyy)}`),
    eq(`\\mathbf{H}=\\begin{bmatrix}f_{xx}&f_{xy}\\\\ f_{xy}&f_{yy}\\end{bmatrix}, \\qquad D=\\det\\mathbf{H}=f_{xx}f_{yy}-f_{xy}^2`),
    p('Step 3, solve the system. Step 4, apply the second-derivative test at each solution.'),
    p(r.length ? 'Solving the system numerically (Newton\'s method from a grid of starting points) gives the points below. Second-derivative test: $D>0,\\ f_{xx}>0$ minimum; $D>0,\\ f_{xx}<0$ maximum; $D<0$ saddle point.' : 'No solution of $f_x=f_y=0$ was found in the region.'),
    ...r.flatMap((q, i) => [eq(`P_{${i + 1}}=(${n(q.x)},\\,${n(q.y)}):\\ f_x=${n(dx.call(q.x, q.y))},\\ f_y=${n(dy.call(q.x, q.y))}`), eq(`D=(${n(dxx.call(q.x, q.y))})(${n(dyy.call(q.x, q.y))})-(${n(dxy.call(q.x, q.y))})^2=${n(q.D)}`)]),
    ...(r.length ? [table(['$(x_c,\\,y_c)$', '$f$', '$f_{xx}$', '$D$', 'type'], r.map((q) => [`(${nt(q.x)}, ${nt(q.y)})`, nt(q.z), nt(q.fxx), nt(q.D), q.kind === 'min' ? 'minimum' : q.kind === 'max' ? 'maximum' : q.kind === 'saddle' ? 'saddle point' : 'inconclusive'])) ] : []),
  ];
  s.answer = r.length ? r.map((q) => eq(`(${n(q.x)},\\,${n(q.y)}):\\ \\text{${q.kind === 'min' ? 'local minimum' : q.kind === 'max' ? 'local maximum' : q.kind === 'saddle' ? 'saddle point' : 'inconclusive'}},\\ f=${n(q.z)}`)) : [p('No critical point in the region.')];
  s.figures = [{ plot: { kind: 'contour', x0: bx0, x1: bx1, y0: by0, y1: by1, z: grid(f, bx0, bx1, by0, by1), points: r.map((q) => ({ x: q.x, y: q.y, label: q.kind, tone: q.kind === 'min' ? 'a' as const : q.kind === 'max' ? 'c' as const : 'b' as const })) }, caption: 'Critical points on the surface (seen from above).' }];
  void hess;
  return s;
}

function descent(f: Fn, x0: number, y0: number, rate: number, steps: number): Solution {
  [x0, y0].forEach((v) => lim(v, 'The start'));
  need(isFin(rate) && rate > 0 && rate <= 10, 'Learning rate must be greater than 0 and at most 10');
  need(Number.isInteger(steps) && steps >= 1 && steps <= 200, 'Steps must be a whole number from 1 to 200');
  need(isFin(f.call(x0, y0)), 'f is not defined at the start');
  const dx = diff(f, 'x'), dy = diff(f, 'y'), r = descentCore(f2(dx), f2(dy), x0, y0, rate, steps), s = emptySolution();
  const idx = [...new Set([0, 1, 2, 3, 4, 5, 10, 20, 50, 100, 200, r.path.length - 1].filter((i) => i < r.path.length))];
  s.given = [eq(fxy(f)), p(`start $(x_0,y_0)=(${n(x0)},\\,${n(y0)})$, learning rate $\\alpha=${n(rate)}$, at most ${steps} steps.`)];
  s.required = [p('A (local) minimum of $f$ found by gradient descent.')];
  s.steps = [
    p('Step 1, the gradient points uphill, so move against it. This is the direction of steepest descent:'),
    eq(`\\mathbf{x}_{k+1}=\\mathbf{x}_k-\\alpha\\nabla f(\\mathbf{x}_k), \\qquad \\nabla f=${vec([texOf(dx), texOf(dy)])}`),
    p('Step 2, the first iteration worked out:'),
    eq(`\\nabla f(x_0,y_0)=${vec([dx.call(x0, y0), dy.call(x0, y0)])}, \\quad \\mathbf{x}_1=${vec([x0, y0])}-${n(rate)}${vec([dx.call(x0, y0), dy.call(x0, y0)])}=${vec([x0 - rate * dx.call(x0, y0), y0 - rate * dy.call(x0, y0)])}`),
    p('Step 3, repeat. A few of the iterates (the value of $f$ should keep falling):'),
    table(['$k$', '$x_k$', '$y_k$', '$f(x_k,y_k)$'], idx.map((i) => [String(i), nt(r.path[i].x), nt(r.path[i].y), nt(f.call(r.path[i].x, r.path[i].y))])),
    p(r.stopped === 'flat' ? 'The gradient became zero (within $10^{-8}$): a stationary point was reached.' : r.stopped === 'diverged' ? 'The values blow up: the learning rate $\\alpha$ is too large and every step overshoots. Use a smaller $\\alpha$.' : `The step limit was reached after ${steps} steps; the path may still be descending.`),
  ];
  s.answer = [r.stopped === 'diverged' ? p('The iteration diverges for this learning rate.') : eq(`(x,y)\\approx(${n(r.x)},\\,${n(r.y)}), \\qquad f\\approx ${n(f.call(r.x, r.y))}`)];
  const view = r.stopped === 'diverged' ? r.path.slice(0, 7) : r.path, xs = view.map((q) => q.x), ys = view.map((q) => q.y);
  const half = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + Math.max(1, 0.3 * (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)))), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  s.figures = [{ plot: { kind: 'contour', x0: cx - half, x1: cx + half, y0: cy - half, y1: cy + half, z: grid(f, cx - half, cx + half, cy - half, cy + half), path: r.path, points: [{ x: x0, y: y0, label: 'start', tone: 'c' }] }, caption: 'The descent path on the surface (darker is higher).' }];
  return s;
}

function double(f: Fn, a: number, b: number, loF: Fn, hiF: Fn, nn: number): Solution {
  [a, b].forEach((v) => lim(v, 'The x limits')); need(a < b, 'x from must be less than x to');
  need(Number.isInteger(nn) && nn >= 2 && nn <= 200 && nn % 2 === 0, 'n must be an even whole number from 2 to 200');
  const lo = (x: number) => loF.call(x), hi = (x: number) => hiF.call(x), xs = Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40);
  need(xs.every((x) => isFin(lo(x)) && isFin(hi(x))), 'The y limits must be defined for every x in [x from, x to]');
  need(xs.every((x) => lo(x) <= hi(x)), 'The lower y limit must not be above the upper one anywhere in [x from, x to]');
  const val = doubleCore(f2(f), lo, hi, a, b, nn); need(isFin(val), 'f is not defined everywhere on the region');
  const fine = doubleCore(f2(f), lo, hi, a, b, Math.min(400, nn * 2)), s = emptySolution();
  const h = (b - a) / nn, picks = [0, Math.floor(nn / 4), Math.floor(nn / 2), Math.floor((3 * nn) / 4), nn];
  s.given = [eq(`V=\\int_{${n(a)}}^{${n(b)}}\\int_{${texOf(loF)}}^{${texOf(hiF)}} ${texOf(f)}\\,dy\\,dx`)];
  s.required = [p('The value of the double integral $V$ (the volume under the surface over the region).')];
  s.steps = [
    p('Step 1, describe the region: $x$ runs from $a$ to $b$ and, for each $x$, $y$ runs between two curves.'),
    eq(`${n(a)}\\le x\\le ${n(b)}, \\qquad ${texOf(loF)}\\le y\\le ${texOf(hiF)}`),
    p('Step 2, write it as an iterated integral (Fubini\'s theorem): integrate over $y$ first with $x$ held fixed, then over $x$.'),
    eq('V=\\int_{a}^{b} A(x)\\,dx, \\qquad A(x)=\\int_{g_1(x)}^{g_2(x)} f(x,y)\\,dy'),
    p('Step 3, inside, hold $x$ fixed and integrate over $y$ (inner integral); this gives the area $A(x)$ of the cross-section at that $x$. Step 4, integrate $A(x)$ over $x$ (outer integral).'),
    p(`Each integral is evaluated with Simpson's rule using $n=${nn}$ sub-intervals. The cross-section areas $A(x)$ at some values of $x$:`),
    table(['$x$', '$y$ from', '$y$ to', '$A(x)$'], picks.map((k) => { const x = a + k * h; return [nt(x), nt(lo(x)), nt(hi(x)), nt(doubleCore(() => 0, lo, hi, 0, 0, 2) + 0 || (() => { let t = 0; const w = (hi(x) - lo(x)) / nn; t = f.call(x, lo(x)) + f.call(x, hi(x)); for (let i = 1; i < nn; i++) t += f.call(x, lo(x) + i * w) * (i % 2 ? 4 : 2); return (t * w) / 3; })())]; })),
    p(`Integrating $A(x)$ over $x$ gives $V\\approx ${n(val)}$. Doubling the number of sub-intervals gives ${n(fine)}, so the result has settled to about ${n(Math.abs(fine - val))}.`),
  ];
  s.answer = [eq(`V\\approx ${n(val)}`)];
  const ymin = Math.min(...xs.map(lo)), ymax = Math.max(...xs.map(hi)), py = (ymax - ymin) * 0.1 || 1, px = (b - a) * 0.1;
  s.figures = [{ plot: { kind: 'contour', x0: a - px, x1: b + px, y0: ymin - py, y1: ymax + py, z: grid(f, a - px, b + px, ymin - py, ymax + py), path: [...xs.map((x) => ({ x, y: lo(x) })), ...[...xs].reverse().map((x) => ({ x, y: hi(x) })), { x: xs[0], y: lo(xs[0]) }] }, caption: 'The region of integration (outlined) over the surface.' }];
  return s;
}

function lagrange(f: Fn, gc: Fn, cv: number, bx0: number, bx1: number, by0: number, by1: number): Solution {
  [bx0, bx1, by0, by1, cv].forEach((v) => lim(v, 'Each number')); need(bx0 < bx1 && by0 < by1, 'The box needs x from < x to and y from < y to');
  const fx = diff(f, 'x'), fy = diff(f, 'y'), gx = diff(gc, 'x'), gy = diff(gc, 'y');
  const q: LagFns = { f: f2(f), g: f2(gc), fx: f2(fx), fy: f2(fy), gx: f2(gx), gy: f2(gy), fxx: f2(diff(fx, 'x')), fxy: f2(diff(fx, 'y')), fyy: f2(diff(fy, 'y')), gxx: f2(diff(gx, 'x')), gxy: f2(diff(gx, 'y')), gyy: f2(diff(gy, 'y')) };
  const r = lagrangeCore(q, bx0, bx1, by0, by1, cv), s = emptySolution(), vals = r.map((t) => t.value);
  s.given = [eq(`f(x,y)=${texOf(f)}`), eq(`g(x,y)=${texOf(gc)}=${n(cv)}`)];
  s.required = [p('The maximum and minimum of $f$ subject to the constraint $g(x,y)=c$.')];
  s.steps = [
    p('Step 1, on the curve $g=c$ we cannot move freely, so $f$ can only have an extremum where its level curve touches the constraint, i.e. where the gradients are parallel.'),
    p('Step 2, at a constrained extremum the gradients are parallel, $\\nabla f=\\lambda\\nabla g$. The Lagrangian is'),
    eq(`\\mathcal{L}(x,y,\\lambda)=f(x,y)-\\lambda\\,[\\,g(x,y)-c\\,]`),
    p('Step 3, setting the partial derivatives of $\\mathcal{L}$ to zero gives three equations in $x$, $y$, $\\lambda$:'),
    eq(`\\begin{aligned}${texOf(fx)}&=\\lambda\\,(${texOf(gx)})\\\\ ${texOf(fy)}&=\\lambda\\,(${texOf(gy)})\\\\ ${texOf(gc)}&=${n(cv)}\\end{aligned}`),
    p(r.length ? 'Solving this system numerically (Newton\'s method from a grid of starting points) gives the candidates:' : 'No solution of the system was found in the box (the constraint may miss it).'),
    ...r.map((t, i) => eq(`P_{${i + 1}}:\\ g=${n(q.g(t.x, t.y))}\\ (\\text{constraint holds}), \\quad f=${n(t.value)}`)),
    ...(r.length ? [table(['point', '$x$', '$y$', '$\\lambda$', '$f$'], r.map((t, i) => [`$P_{${i + 1}}$`, nt(t.x), nt(t.y), nt(t.l), nt(t.value)])), p('The largest value of $f$ among the candidates is the maximum and the smallest is the minimum:')] : []),
  ];
  s.answer = r.length ? [eq(`f_{\\max}=${n(Math.max(...vals))}, \\qquad f_{\\min}=${n(Math.min(...vals))}`)] : [p('No constrained critical point was found in the box.')];
  s.figures = [{ plot: { kind: 'contour', x0: bx0, x1: bx1, y0: by0, y1: by1, z: grid(f, bx0, bx1, by0, by1), lines: levelSegments(gc, cv, bx0, bx1, by0, by1), points: r.map((t, i) => ({ x: t.x, y: t.y, label: `P${i + 1}`, tone: 'c' as const })) }, caption: 'The constraint curve (orange) on the surface of $f$, with the candidate points.' }];
  void mat; void matN;
  return s;
}

export const MV_CONFIG: MathConfig<MvId> = {
  title: 'Multivariable calculus',
  intro: 'Functions of x and y, solved the textbook way. Surfaces are drawn from above (darker is higher).',
  ids: OLD.ids,
  names: { gradient: 'Gradient and tangent plane', critical: 'Critical points', descent: 'Gradient descent', double: 'Double integral', lagrange: 'Lagrange multipliers' },
  summaries: { gradient: 'Partial derivatives, steepest direction, directional derivative and tangent plane.', critical: 'Peaks, valleys and saddle points by the second-derivative test.', descent: 'Walk downhill along the negative gradient.', double: 'Volume under a surface, limits may depend on x.', lagrange: 'Maximum and minimum of f on the curve g(x, y) = c.' },
  fields: OLD.fields, examples: OLD.examples,
  solve(id, v) {
    if (id === 'double') return double(compile(v.fd, XY), num(v.ia, 'x from'), num(v.ib, 'x to'), compile(v.ilo, XY), compile(v.ihi, XY), num(v.n, 'n'));
    const f = compile(v.f, XY);
    switch (id) {
      case 'gradient': return gradient(f, num(v.px, 'Point x'), num(v.py, 'Point y'), num(v.ux, 'Direction x'), num(v.uy, 'Direction y'));
      case 'critical': return critical(f, num(v.bx0, 'x from'), num(v.bx1, 'x to'), num(v.by0, 'y from'), num(v.by1, 'y to'));
      case 'descent': return descent(f, num(v.sx, 'Start x'), num(v.sy, 'Start y'), num(v.rate, 'Learning rate'), num(v.steps, 'Steps'));
      case 'lagrange': return lagrange(f, compile(v.gc, XY), num(v.cv, 'g equals'), num(v.bx0, 'x from'), num(v.bx1, 'x to'), num(v.by0, 'y from'), num(v.by1, 'y to'));
    }
  },
};
