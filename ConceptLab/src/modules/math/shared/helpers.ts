import { linspace } from '../../statistics/shared/viz';
import type { Fn } from './expr';

export const sample = (f: Fn, a: number, b: number, n = 241) => {
  const xs = linspace(a, b, n);
  return { xs, ys: xs.map((x) => f.call(x)) };
};
/** The tangent line at x0 as a curve over [a, b]. */
export const tangent = (f: Fn, df: Fn, x0: number, a: number, b: number) => {
  const y0 = f.call(x0), m = df.call(x0), xs = [a, b];
  return { xs, ys: xs.map((x) => y0 + m * (x - x0)) };
};
export const isFin = (v: number) => Number.isFinite(v);
/** 8 significant digits, for tables where tiny differences matter. */
export const g = (x: number): string => (Number.isFinite(x) ? String(Number(x.toPrecision(8))) : String(x));
