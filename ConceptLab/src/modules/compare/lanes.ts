import type { BarTone } from '../../visualizers/charts/BarChart';
import type { CellTone } from '../../visualizers/arrays/ArrayStrip';

/**
 * Compare mode: two algorithms that solve the same problem on the same input, run by their real solvers,
 * reduced to a common shape so one playback bar can drive both. Each family lives in `families.ts`.
 */
export type Frame =
  | { kind: 'bars'; values: readonly number[]; tones: Record<number, BarTone>; pointers: Record<number, string>; caption?: string }
  | { kind: 'cells'; items: readonly string[]; tones: Record<number, CellTone>; pointers: Record<number, string>; caption?: string }
  | { kind: 'facts'; rows: readonly (readonly [string, string])[]; caption?: string }
  | { kind: 'grid'; headers: readonly string[]; rows: readonly (readonly string[])[]; highlightLast?: boolean; caption?: string };

export interface Counter { label: string; value: number }

export interface LaneStep {
  action: string;
  explanation: string;
  frame: Frame;
  /** Running totals shown as bars under the picture. */
  counters: Counter[];
  /** Running cost used by the "work so far" chart (0 when the family has no running cost). */
  work: number;
}

/** What the verdict compares at the end of each run. */
export interface Measure { label: string; lowerIsBetter: boolean }

export interface Lane {
  /** Set when the algorithm cannot handle this input (for example Dijkstra with a negative edge). */
  failed?: string;
  id: string;
  name: string;
  steps: LaneStep[];
  /** One line about the finished run. */
  answer: string;
  measure: Measure;
  /** The finished run's value of `measure`. */
  score: number;
}

export interface Field {
  key: string;
  label: string;
  kind?: 'text' | 'area' | 'select';
  options?: readonly { value: string; label: string }[];
  short?: boolean;
}

export interface FamilyDef {
  id: string;
  label: string;
  /** One line under the pickers. */
  blurb: string;
  ids: readonly string[];
  names: Readonly<Record<string, string>>;
  defaults: readonly [string, string];
  fields: readonly Field[];
  examples: readonly { label: string; values: Readonly<Record<string, string>> }[];
  /** Title of the work chart, or null when running cost means nothing for this problem. */
  chartTitle: string | null;
  /** Runs the real solver. Throws an Error whose message is shown to the reader when the input is not valid. */
  build(id: string, values: Readonly<Record<string, string>>): Lane;
}

/** The step a lane shows when the shared bar is at `index`: a shorter run simply stays on its last step. */
export const laneStepAt = (lane: Lane, index: number): LaneStep => lane.steps[Math.min(Math.max(index, 0), lane.steps.length - 1)];

/** Running cost at each shared step, for the chart. */
export const workSeries = (lane: Lane, total: number): number[] => Array.from({ length: total }, (_, i) => laneStepAt(lane, i).work);

const show = (x: number): string => String(Math.round(x * 100) / 100);

/** One plain sentence on which run came out ahead. */
export function verdict(a: Lane, b: Lane): string {
  if (a.failed || b.failed) {
    const [bad, good] = a.failed ? [a, b] : [b, a];
    return `${bad.name} could not finish on this input, so ${good.name} is the only one that gives an answer. ${bad.failed}`;
  }
  const m = a.measure;
  if (a.score === b.score) return `${a.name} and ${b.name} came out level. ${m.label}: ${show(a.score)} each.`;
  const aWins = m.lowerIsBetter ? a.score < b.score : a.score > b.score;
  const [win, lose] = aWins ? [a, b] : [b, a];
  const top = Math.max(Math.abs(a.score), Math.abs(b.score));
  const pct = top === 0 ? 0 : Math.round((Math.abs(a.score - b.score) / top) * 100);
  return `${win.name} came out ahead. ${m.label}: ${show(win.score)} against ${show(lose.score)} for ${lose.name} (${pct}% ${m.lowerIsBetter ? 'lower' : 'higher'}).`;
}
