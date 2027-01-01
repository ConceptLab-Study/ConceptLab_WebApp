import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/** What a statistics step draws: a plot, a working table and the numbers found so far. */
export type Plot =
  | { kind: 'curve'; xs: readonly number[]; ys: readonly number[]; shade?: readonly { from: number; to: number }[]; markers?: readonly { x: number; label: string; tone?: 'a' | 'b' | 'c' }[]; extra?: { xs: readonly number[]; ys: readonly number[]; label: string } }
  | { kind: 'bars'; labels: readonly string[]; values: readonly number[]; highlight?: readonly number[]; extra?: readonly number[]; unit?: string }
  | { kind: 'scatter'; x: readonly number[]; y: readonly number[]; line?: { a: number; b: number }; residuals?: boolean; highlight?: readonly number[] }
  | { kind: 'fn'; xs: readonly number[]; ys: readonly number[]; curves?: readonly { xs: readonly number[]; ys: readonly number[]; label: string; tone?: 'a' | 'b' | 'c' }[]; rects?: readonly { x0: number; x1: number; y: number }[]; fill?: readonly { from: number; to: number }[]; points?: readonly { x: number; y: number; label?: string; tone?: 'a' | 'b' | 'c' }[]; vlines?: readonly { x: number; label?: string; tone?: 'a' | 'b' | 'c' }[] }
  | { kind: 'contour'; x0: number; x1: number; y0: number; y1: number; z: readonly (readonly number[])[]; path?: readonly { x: number; y: number }[]; lines?: readonly (readonly [number, number, number, number])[]; arrows?: readonly { x: number; y: number; dx: number; dy: number; label?: string }[]; points?: readonly { x: number; y: number; label?: string; tone?: 'a' | 'b' | 'c' }[]; box?: { x0: number; x1: number; y0: number; y1: number } }
  | { kind: 'vectors'; range: number; vectors: readonly { x: number; y: number; label?: string; tone?: 'a' | 'b' | 'c'; from?: readonly [number, number] }[]; polygons?: readonly { pts: readonly (readonly [number, number])[]; tone?: 'a' | 'b' | 'c'; dashed?: boolean }[] }
  | { kind: 'graph'; nodes: readonly { label: string; x: number; y: number; note?: string }[]; edges: readonly { from: number; to: number; label?: string; undirected?: boolean; dashed?: boolean }[]; active?: readonly number[] };
export interface VizState {
  plot: Plot | null;
  table: { headers: readonly string[]; rows: readonly (readonly string[])[]; highlight?: readonly number[] } | null;
  results: readonly { label: string; value: string }[];
  status: 'running' | 'done';
}
export interface StatResultBase { answer: string; values: Readonly<Record<string, number>> }
export type VizTrace = ExecutionTrace<VizState, StatResultBase>;

/** Collects steps. `results` rows accumulate; `plot` and `table` stay until replaced (pass null to clear). */
export class Steps {
  readonly steps: ExecutionStep<VizState>[] = [];
  private results: { label: string; value: string }[] = [];
  private plot: Plot | null = null;
  private table: VizState['table'] = null;
  add(line: number | undefined, action: string, explanation: string, patch: { plot?: Plot | null; table?: VizState['table']; results?: readonly { label: string; value: string }[] } = {}) {
    if (patch.plot !== undefined) this.plot = patch.plot;
    if (patch.table !== undefined) this.table = patch.table;
    if (patch.results) this.results.push(...patch.results);
    this.steps.push({ line, action, explanation, state: { plot: this.plot, table: this.table, results: this.results.map((r) => ({ ...r })), status: 'running' } });
  }
  finish(answer: string, values: Record<string, number>): VizTrace {
    const last = this.steps[this.steps.length - 1];
    last.state = { ...last.state, status: 'done' };
    return { steps: this.steps, result: { answer, values } };
  }
}

export const fmt = (x: number): string => {
  if (!Number.isFinite(x)) return String(x);
  const s = (Math.round(x * 1e4) / 1e4).toString();
  return s === '-0' ? '0' : s;
};
/** Probabilities: 4 decimals, scientific notation when tiny. */
export const fmtP = (p: number): string => (p !== 0 && Math.abs(p) < 1e-4 ? p.toExponential(2) : fmt(p));
export const row = (label: string, value: string) => ({ label, value });

export function nums(text: string, what: string): number[] {
  return text.split(/[\s,;]+/).filter(Boolean).map((p) => {
    const v = Number(p);
    if (!Number.isFinite(v)) throw new Error(`"${p}" in ${what} is not a number`);
    return v;
  });
}
export function num(text: string, what: string): number {
  const t = text.trim();
  if (t === '' || !Number.isFinite(Number(t))) throw new Error(`${what} must be a number`);
  return Number(t);
}
export const lineOf = (code: readonly string[], text: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(text) && ++seen === nth) return i + 1;
  throw new Error(`line "${text}" not found`);
};
export function need(cond: boolean, msg: string): void { if (!cond) throw new RangeError(msg); }
export const linspace = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
export const sumOf = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
