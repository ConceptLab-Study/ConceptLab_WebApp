import type { ExecutionStep } from '../../../engine/execution/types';

export type Pt = readonly [number, number];
export interface ClosestPlot {
  pts: readonly Pt[];
  /** x range of the current subproblem. */
  lo: number;
  hi: number;
  /** The dividing line, or null in a base case. */
  midX: number | null;
  /** Half-width of the strip around the dividing line (the best distance d so far), or null. */
  stripHalf: number | null;
  strip: readonly Pt[];
  pair: readonly [Pt, Pt] | null;
}

export interface DcNode {
  label: string;
  parent: number;
  status: 'waiting' | 'active' | 'done';
  result: string | null;
}
export interface DcState {
  nodes: readonly DcNode[];
  /** The array being worked on (maxsub, inversions); empty for power. After a merge the merged part is sorted. */
  arr: readonly number[];
  /** Range of the active call, or null. */
  range: readonly [number, number] | null;
  mid: number | null;
  calls: number;
  depth: number;
  status: 'running' | 'done';
  /** Closest pair only: the picture to draw. */
  plot: ClosestPlot | null;
  /** Karatsuba only: the calculation at this step, as lines of text. */
  calc: string;
}
export interface LevelRow { level: number; calls: number; base: number; digits?: number }
export interface DcResult {
  value: number;
  calls: number;
  depth: number;
  /** Text to show as the answer when a plain number is not enough (closest pair, Karatsuba). */
  shown?: string;
  /** True when a simple, independent method (brute force, ordinary multiplication) gives the same answer. */
  check?: boolean;
  /** Calls, base cases and operand size for each level of the call tree. */
  levels?: readonly LevelRow[];
}

export class Rec {
  steps: ExecutionStep<DcState>[] = [];
  nodes: DcNode[] = [];
  stack: number[] = [];
  calls = 0;
  maxDepth = 0;
  constructor(public arr: number[]) {}
  snap(line: number | undefined, action: string, explanation: string, range: readonly [number, number] | null, mid: number | null = null, status: 'running' | 'done' = 'running', extra: { plot?: ClosestPlot; calc?: string } = {}) {
    const top = this.stack[this.stack.length - 1];
    this.steps.push({
      line, action, explanation,
      state: {
        nodes: this.nodes.map((n, i) => ({ ...n, status: n.status === 'done' ? 'done' : i === top ? 'active' : 'waiting' })),
        arr: [...this.arr], range, mid, calls: this.calls, depth: this.stack.length, status, plot: extra.plot ?? null, calc: extra.calc ?? '',
      },
    });
  }
  enter(label: string) {
    this.nodes.push({ label, parent: this.stack.length ? this.stack[this.stack.length - 1] : -1, status: 'active', result: null });
    this.stack.push(this.nodes.length - 1);
    this.calls++;
    this.maxDepth = Math.max(this.maxDepth, this.stack.length);
  }
  leave(result: string) {
    const id = this.stack.pop()!;
    this.nodes[id].status = 'done';
    this.nodes[id].result = result;
  }
}


/** Calls, base cases (calls that did not split) and depth, per level of a finished call tree. */
export function levelRows(nodes: readonly DcNode[]): LevelRow[] {
  const depth: number[] = [];
  const hasChild = new Set<number>();
  nodes.forEach((n, i) => { depth[i] = n.parent < 0 ? 0 : depth[n.parent] + 1; if (n.parent >= 0) hasChild.add(n.parent); });
  const rows: LevelRow[] = [];
  nodes.forEach((_, i) => {
    const row = (rows[depth[i]] ??= { level: depth[i], calls: 0, base: 0 });
    row.calls++;
    if (!hasChild.has(i)) row.base++;
  });
  return rows;
}
