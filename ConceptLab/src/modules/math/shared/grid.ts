import { linspace } from '../../statistics/shared/viz';
import type { Fn } from './expr';

/** f(x, y) on an n×n grid; row i is the i-th y value from the bottom. */
export const grid = (f: Fn, x0: number, x1: number, y0: number, y1: number, n = 41): number[][] => {
  const xs = linspace(x0, x1, n), ys = linspace(y0, y1, n);
  return ys.map((y) => xs.map((x) => f.call(x, y)));
};

/** Line segments where g(x, y) = c, found by linear interpolation inside each cell of an n×n grid (marching squares). */
export function levelSegments(g: Fn, c: number, x0: number, x1: number, y0: number, y1: number, n = 60): [number, number, number, number][] {
  const xs = linspace(x0, x1, n + 1), ys = linspace(y0, y1, n + 1);
  const v = ys.map((y) => xs.map((x) => g.call(x, y) - c));
  const out: [number, number, number, number][] = [];
  const cross = (xa: number, ya: number, va: number, xb: number, yb: number, vb: number): [number, number] | null => {
    if (!Number.isFinite(va) || !Number.isFinite(vb) || va * vb > 0 || va === vb) return null;
    const t = va / (va - vb);
    return [xa + t * (xb - xa), ya + t * (yb - ya)];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = v[i][j], b = v[i][j + 1], cc = v[i + 1][j + 1], d = v[i + 1][j];
    const pts = [cross(xs[j], ys[i], a, xs[j + 1], ys[i], b), cross(xs[j + 1], ys[i], b, xs[j + 1], ys[i + 1], cc), cross(xs[j + 1], ys[i + 1], cc, xs[j], ys[i + 1], d), cross(xs[j], ys[i + 1], d, xs[j], ys[i], a)].filter((p): p is [number, number] => p !== null);
    if (pts.length >= 2) out.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
  }
  return out;
}
