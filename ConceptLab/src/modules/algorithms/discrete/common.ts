import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Shared pieces of the discrete maths pages: a small recorder for traces, number parsing with plain
 * messages, and the description of one method (code, input fields, examples, quick reference).
 */
export type CellTone = 'default' | 'done' | 'active' | 'bad' | 'dim';
export interface Strip { label: string; items: readonly string[]; tones: Readonly<Record<number, CellTone>>; pointers: Readonly<Record<number, string>> }
export interface Table { title: string; head: readonly string[]; rows: readonly (readonly string[])[]; hot: readonly number[] }
export interface Fact { label: string; value: string }
export interface PlotPoint { x: number; y: number; label?: string; tone?: CellTone }
export interface PlotShape { kind: 'poly' | 'seg' | 'line' | 'circle'; pts: readonly (readonly [number, number])[]; tone?: CellTone }
/** A small picture on a grid: labelled points and shapes (polygon outline, segment, or endless line through two points). */
export interface Plot { title: string; points: PlotPoint[]; shapes: PlotShape[] }
export interface DState { strips: Strip[]; table: Table | null; facts: Fact[]; output: string[]; status: 'running' | 'done'; plot?: Plot | null }
export interface DResult { answer: string; final: string[]; output: string[] }
export type DTrace = ExecutionTrace<DState, DResult>;

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const at = (code: readonly string[], frag: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(frag) && ++seen === nth) return i + 1;
  throw new Error(`listing line not found: ${frag}`);
};
export const strip = (label: string, items: readonly (string | number)[], tones: Record<number, CellTone> = {}, pointers: Record<number, string> = {}): Strip => ({ label, items: items.map(String), tones, pointers });
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sup = (n: number) => String(n).split('').map((d) => SUP[Number(d)]).join('');

interface Patch { strips?: Strip[]; plot?: Plot | null; table?: Table | null; facts?: Fact[]; output?: string[]; end?: boolean }
export class Rec {
  steps: ExecutionStep<DState>[] = [];
  private cur: DState = { strips: [], table: null, facts: [], output: [], status: 'running' };
  snap(line: number | undefined, action: string, explanation: string, p: Patch = {}): void {
    if (p.strips) this.cur.strips = p.strips;
    if ('plot' in p) this.cur.plot = p.plot ?? null;
    if ('table' in p) this.cur.table = p.table ?? null;
    if (p.facts) this.cur.facts = p.facts;
    if (p.output) this.cur.output = [...p.output];
    if (p.end) this.cur.status = 'done';
    this.steps.push({ line, action, explanation, state: structuredClone(this.cur) });
  }
  done(result: DResult): DTrace { return { steps: this.steps, result }; }
}

export function num(text: string, label: string, lo: number, hi: number): number {
  const t = (text ?? '').trim();
  if (!/^-?\d+$/.test(t)) throw new Error(`${label}: enter one whole number`);
  const v = Number(t);
  if (v < lo || v > hi) throw new RangeError(`${label}: use a number from ${lo} to ${hi}`);
  return v;
}
export function list(text: string, label: string, min: number, max: number, lo: number, hi: number, distinct = false): number[] {
  const parts = (text ?? '').split(/[\s,;]+/).filter(Boolean);
  if (parts.length < min) throw new Error(`${label}: enter at least ${plural(min, 'number')}`);
  if (parts.length > max) throw new RangeError(`${label}: enter at most ${max} numbers`);
  const out = parts.map((p) => {
    if (!/^-?\d+$/.test(p)) throw new Error(`${label}: "${p}" is not a whole number`);
    const v = Number(p);
    if (v < lo || v > hi) throw new RangeError(`${label}: use numbers from ${lo} to ${hi}`);
    return v;
  });
  if (distinct) out.forEach((v, i) => { if (out.indexOf(v) !== i) throw new Error(`${label}: ${v} appears twice, use different numbers`); });
  return out;
}

export interface FieldSpec { label: string; hint: string; maxLength?: number }
export interface Example { label: string; values: readonly string[] }
export interface MethodInfo {
  id: string; name: string; code: readonly string[]; fields: readonly FieldSpec[]; examples: readonly Example[];
  time: string; summary: string; rule: string; shortcut: string; mistake: string;
  run: (values: readonly string[]) => DTrace;
}

/** Reads a string of 0 and 1 (spaces and commas allowed) with a length range. */
export function bitString(text: string, label: string, min: number, max: number): string {
  const t = (text ?? '').replace(/[\s,]+/g, '');
  if (!/^[01]*$/.test(t)) throw new Error(`${label}: use only 0 and 1`);
  if (t.length < min || t.length > max) throw new RangeError(`${label}: enter ${min === max ? min : `${min} to ${max}`} bits (you entered ${t.length})`);
  return t;
}

/** The whole trace as plain text (inputs, every step with its explanation, the answer) so it can be saved or pasted into notes. */
export function traceToText(m: Pick<MethodInfo, 'name' | 'fields' | 'time'>, values: readonly string[], t: DTrace): string {
  const n = t.steps.length;
  const lines = [m.name, `Time: ${m.time}`, '', 'Input', ...m.fields.map((f, i) => `  ${f.label}: ${(values[i] ?? '').trim()}`), '', 'Steps'];
  t.steps.forEach((s, i) => {
    lines.push(`${i + 1}. ${s.action}`, `   ${s.explanation}`);
    if (s.state.output.length) lines.push(`   So far: ${s.state.output.join(', ')}`);
  });
  lines.push('', `Answer: ${t.result.answer}`, `(${n} steps; made with ConceptLab)`);
  return lines.join('\n') + '\n';
}
