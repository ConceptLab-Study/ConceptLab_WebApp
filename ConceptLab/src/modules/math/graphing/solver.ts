import { compile, diff, type Fn } from '../shared/expr';

export interface View { x0: number; x1: number; y0: number; y1: number }
export type Pt = readonly [number, number];

/** Sample f over [x0, x1]. A gap (undefined value, or a jump across the picture) starts a new piece. */
export function sample(f: Fn, view: View, n = 400): Pt[][] {
  const pieces: Pt[][] = [];
  let cur: Pt[] = [];
  const h = view.y1 - view.y0;
  let prev: number | null = null;
  for (let i = 0; i <= n; i++) {
    const x = view.x0 + ((view.x1 - view.x0) * i) / n;
    const y = f.call(x);
    const bad = !Number.isFinite(y) || Math.abs(y - (view.y0 + view.y1) / 2) > 50 * h;
    // a big jump between neighbours means a vertical asymptote such as tan(x) or 1/x
    const jump = prev !== null && !bad && Math.abs(y - prev) > 1.5 * h && Math.sign(y) !== Math.sign(prev);
    if (bad || jump) { if (cur.length > 1) pieces.push(cur); cur = []; prev = null; if (bad) continue; }
    cur.push([x, y]);
    prev = y;
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces;
}

function bisect(g: (x: number) => number, a: number, b: number): number {
  let fa = g(a);
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2, fm = g(m);
    if (fm === 0) return m;
    if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
  }
  return (a + b) / 2;
}

/** Where g crosses zero on [x0, x1] (sign changes found on a fine grid, then refined). Jumps are not counted. */
export function crossings(g: (x: number) => number, x0: number, x1: number, n = 2000): number[] {
  const out: number[] = [];
  let px = x0, py = g(x0);
  for (let i = 1; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = g(x);
    if (py === 0 && Number.isFinite(py)) out.push(px);
    else if (Number.isFinite(py) && Number.isFinite(y) && Math.sign(py) * Math.sign(y) < 0) {
      const r = bisect(g, px, x);
      // a pole (1/x at 0) changes sign too, but the value there is huge, not zero
      if (Math.abs(g(r)) < 1e-6) out.push(r);
    }
    px = x; py = y;
  }
  if (py === 0) out.push(px);
  return out.filter((r, i, a) => i === 0 || Math.abs(r - a[i - 1]) > 1e-9);
}

export interface Plot { text: string; fn: Fn | null; error: string | null; deriv: Fn | null }

export function buildPlot(text: string): Plot {
  if (!text.trim()) return { text, fn: null, error: null, deriv: null };
  try {
    const fn = compile(text);
    let deriv: Fn | null = null;
    try { deriv = diff(fn, 'x'); } catch { deriv = null; }
    return { text, fn, error: null, deriv };
  } catch (e) {
    return { text, fn: null, error: e instanceof Error ? e.message : 'That formula could not be read', deriv: null };
  }
}

export const round = (v: number, d = 4): number => Math.round(v * 10 ** d) / 10 ** d;

export interface Special { label: string; x: number; y: number }

/** Roots, y-intercept and turning points (where the derivative is zero) of one function in the view. */
export function keyPoints(p: Plot, view: View): Special[] {
  if (!p.fn) return [];
  const f = p.fn;
  const out: Special[] = [];
  for (const r of crossings((x) => f.call(x), view.x0, view.x1)) out.push({ label: 'Root', x: round(r), y: 0 });
  if (view.x0 <= 0 && view.x1 >= 0 && Number.isFinite(f.call(0))) out.push({ label: 'y-intercept', x: 0, y: round(f.call(0)) });
  const d = p.deriv;
  if (d) for (const r of crossings((x) => d.call(x), view.x0, view.x1)) {
    const y = f.call(r);
    if (Number.isFinite(y)) {
      const e = (view.x1 - view.x0) / 1e4;
      const left = d.call(r - e), right = d.call(r + e);
      out.push({ label: left > 0 && right < 0 ? 'Peak' : left < 0 && right > 0 ? 'Valley' : 'Flat point', x: round(r), y: round(y) });
    }
  }
  return out.slice(0, 40);
}

/** Where two functions meet. */
export function meets(a: Plot, b: Plot, view: View): Special[] {
  if (!a.fn || !b.fn) return [];
  const f = a.fn, g = b.fn;
  return crossings((x) => f.call(x) - g.call(x), view.x0, view.x1).slice(0, 40).map((x) => ({ label: 'Meet', x: round(x), y: round(f.call(x)) }));
}

/** Fit the y range to the curves over the x range (clipped so asymptotes do not squash the picture). */
export function autoY(plots: Plot[], x0: number, x1: number): [number, number] {
  const ys: number[] = [];
  for (const p of plots) if (p.fn) for (let i = 0; i <= 200; i++) { const y = p.fn.call(x0 + ((x1 - x0) * i) / 200); if (Number.isFinite(y)) ys.push(y); }
  if (!ys.length) return [-5, 5];
  ys.sort((a, b) => a - b);
  const lo = ys[Math.floor(ys.length * 0.03)], hi = ys[Math.ceil(ys.length * 0.97) - 1];
  let a = Math.min(lo, 0), b = Math.max(hi, 0);
  if (b - a < 1e-6) { a -= 1; b += 1; }
  const pad = (b - a) * 0.1;
  return [a - pad, b + pad];
}

export function niceStep(range: number): number {
  const raw = range / 8, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
