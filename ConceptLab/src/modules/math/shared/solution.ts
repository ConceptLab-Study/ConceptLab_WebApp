import type { Plot } from '../../statistics/shared/viz';
import { Fr } from '../linear-algebra/frac';
import type { Fn } from './expr';

/** A textbook-style solution: Given, Required, step-by-step Solution, Answer, and figures. */
export type Block =
  | { t: 'p'; text: string }                        // a sentence; $...$ is typeset as maths
  | { t: 'eq'; tex: string }                        // a numbered display equation
  | { t: 'table'; headers: readonly string[]; rows: readonly (readonly string[])[] };
export interface Solution { given: Block[]; required: Block[]; steps: Block[]; answer: Block[]; figures: { plot: Plot; caption: string }[] }

export const p = (text: string): Block => ({ t: 'p', text });
export const eq = (tex: string): Block => ({ t: 'eq', tex });
export const table = (headers: readonly string[], rows: readonly (readonly string[])[]): Block => ({ t: 'table', headers, rows });

/** A number as LaTeX: 6 significant digits, powers of ten written as ×10^k. */
export const n = (x: number): string => {
  if (!Number.isFinite(x)) return x > 0 ? '\\infty' : x < 0 ? '-\\infty' : '\\text{undefined}';
  const s = String(Number(x.toPrecision(6)));
  const m = /^(-?[\d.]+)e([+-]?\d+)$/.exec(s);
  return m ? `${m[1]}\\times10^{${Number(m[2])}}` : s === '-0' ? '0' : s;
};
/** The same number as plain text for table cells. */
export const nt = (x: number): string => (Number.isFinite(x) ? String(Number(x.toPrecision(6))) : String(x));
/** A signed term: "+ 3" or "- 3" for building sums. */
export const sg = (x: number): string => (x < 0 ? `- ${n(-x)}` : `+ ${n(x)}`);
/** A formula as LaTeX, from the parse tree (never from user text directly). */
export const texOf = (f: Fn): string => f.node.toTex({ parenthesis: 'keep' }).replace(/~/g, '\\,');
export const frTex = (x: Fr): string => (x.d === 1n ? x.n.toString() : `${x.n < 0n ? '-' : ''}\\frac{${x.n < 0n ? -x.n : x.n}}{${x.d}}`);
export const frStr = (s: string): string => { const m = /^(-?\d+)\/(\d+)$/.exec(s); return m ? `${m[1].startsWith('-') ? '-' : ''}\\frac{${m[1].replace('-', '')}}{${m[2]}}` : s; };
const env = (name: string, rows: string[][]) => `\\begin{${name}}${rows.map((r) => r.join(' & ')).join(' \\\\ ')}\\end{${name}}`;
export const vec = (v: readonly (number | string)[]): string => `\\begin{bmatrix}${v.map((x) => (typeof x === 'number' ? n(x) : x)).join('\\\\')}\\end{bmatrix}`;
export const mat = (rows: readonly (readonly string[])[], bar?: number): string => (bar === undefined
  ? env('bmatrix', rows.map((r) => [...r]))
  : `\\left[\\begin{array}{${'c'.repeat(bar)}|${'c'.repeat((rows[0]?.length ?? 0) - bar)}}${rows.map((r) => r.join(' & ')).join(' \\\\ ')}\\end{array}\\right]`);
export const matN = (m: readonly (readonly number[])[]): string => mat(m.map((r) => r.map(n)));
export const emptySolution = (): Solution => ({ given: [], required: [], steps: [], answer: [], figures: [] });
