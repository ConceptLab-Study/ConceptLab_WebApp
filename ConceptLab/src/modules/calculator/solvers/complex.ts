import { formatNumber } from '../format';

/** A complex number a + bi. Parsing is done by hand (no eval, no math.js). */
export interface Complex { re: number; im: number }
export const C = (re: number, im = 0): Complex => ({ re, im });

export const add = (a: Complex, b: Complex): Complex => C(a.re + b.re, a.im + b.im);
export const sub = (a: Complex, b: Complex): Complex => C(a.re - b.re, a.im - b.im);
export const mul = (a: Complex, b: Complex): Complex => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const conj = (a: Complex): Complex => C(a.re, -a.im);
export const abs = (a: Complex): number => Math.hypot(a.re, a.im);
export const arg = (a: Complex): number => Math.atan2(a.im, a.re);
export const fromPolar = (r: number, theta: number): Complex => C(r * Math.cos(theta), r * Math.sin(theta));

export function div(a: Complex, b: Complex): Complex {
  const d = b.re * b.re + b.im * b.im;
  if (d === 0) throw new Error('Division by zero');
  return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
}

/** Whole-number power by repeated squaring, so (1+i)^8 is exactly 16. */
export function powInt(a: Complex, n: number): Complex {
  if (!Number.isInteger(n)) throw new Error('The power must be a whole number');
  if (Math.abs(n) > 100) throw new Error('The power must be between -100 and 100');
  if (n < 0) return div(C(1), powInt(a, -n));
  let result = C(1), base = a, k = n;
  while (k > 0) { if (k & 1) result = mul(result, base); base = mul(base, base); k = Math.floor(k / 2); }
  return result;
}

/** All n complex n-th roots, starting with the principal one. */
export function roots(a: Complex, n: number): Complex[] {
  if (!Number.isInteger(n) || n < 1 || n > 12) throw new Error('The root number must be a whole number from 1 to 12');
  const r = abs(a);
  if (r === 0) return [C(0)];
  const t = arg(a);
  const rr = Math.pow(r, 1 / n);
  return Array.from({ length: n }, (_, k) => fromPolar(rr, (t + 2 * Math.PI * k) / n));
}

export function exp(a: Complex): Complex { return fromPolar(Math.exp(a.re), a.im); }
export function ln(a: Complex): Complex {
  if (a.re === 0 && a.im === 0) throw new Error('ln of 0 is undefined');
  return C(Math.log(abs(a)), arg(a));
}

/** Parses 3+4i, 3 - 4i, -i, 2.5i, 1e-3+2i, (1+i); "j" also works as the imaginary unit. */
export function parseComplex(text: string, name = 'The number'): Complex {
  if (/[\d.ij]\s+[\d.ij]/i.test(text ?? '')) throw new Error(`${name}: put + or - between the parts (like 3+4i)`);
  let s = (text ?? '').replace(/\s+/g, '').replace(/−/g, '-').replace(/\*/g, '');
  if (s === '') throw new Error(`${name}: enter a number such as 3+4i`);
  if (s.length > 60) throw new Error(`${name} is too long`);
  if (/^\(.*\)$/.test(s) && !s.slice(1, -1).includes('(')) s = s.slice(1, -1);
  const term = /^([+-]?)(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)?([ij])?/i;
  let re = 0, im = 0, first = true;
  while (s.length) {
    const m = term.exec(s);
    if (!m || m[0] === '' || (m[2] === undefined && m[3] === undefined)) throw new Error(`${name}: "${text.trim()}" is not a complex number (try 3+4i)`);
    if (!first && m[1] === '') throw new Error(`${name}: put + or - between the parts (like 3+4i)`);
    const value = (m[1] === '-' ? -1 : 1) * (m[2] === undefined ? 1 : Number(m[2]));
    if (!Number.isFinite(value)) throw new Error(`${name} is too large`);
    if (m[3]) im += value; else re += value;
    s = s.slice(m[0].length); first = false;
  }
  return C(re, im);
}

/** Parts that are only rounding noise next to the size of the number are shown as 0. */
export function tidy(z: Complex): Complex {
  const m = Math.max(Math.abs(z.re), Math.abs(z.im));
  return C(Math.abs(z.re) < 1e-12 * m ? 0 : z.re, Math.abs(z.im) < 1e-12 * m ? 0 : z.im);
}
export function formatComplex(z0: Complex): string {
  const z = tidy(z0);
  const re = formatNumber(z.re), im = formatNumber(Math.abs(z.im));
  const imText = im === '1' ? 'i' : `${im}i`;
  if (z.im === 0) return re;
  if (z.re === 0) return `${z.im < 0 ? '-' : ''}${imText}`;
  return `${re} ${z.im < 0 ? '-' : '+'} ${imText}`;
}
export function formatPolar(z0: Complex): string {
  const z = tidy(z0);
  if (z.re === 0 && z.im === 0) return 'r = 0 (the angle is undefined)';
  const t = arg(z);
  return `r = ${formatNumber(abs(z))}, θ = ${formatNumber(t)} rad = ${formatNumber((t * 180) / Math.PI)}°`;
}
