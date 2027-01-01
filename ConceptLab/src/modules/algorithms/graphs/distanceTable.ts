import type { ExecutionStep } from '../../../engine/execution/types';
import { LINES, type GraphId, type GraphState } from './solver';

/** One row of the textbook table: the values of every vertex after one iteration. */
export interface DistanceRow {
  label: string;
  /** Vertex chosen in this iteration (Dijkstra, Prim), or null. */
  chosen: number | null;
  /** null means ∞. */
  values: readonly (number | null)[];
  /** Vertices already final/in the tree when the row ended. */
  finished: readonly boolean[];
  /** Which values changed compared with the row above. */
  changed: readonly boolean[];
}

export const hasDistanceTable = (id: GraphId): boolean => id === 'dijkstra' || id === 'bellman-ford' || id === 'prim';

const markerLine = (id: GraphId): number | undefined =>
  id === 'dijkstra' ? LINES.dijkstra.pick : id === 'bellman-ford' ? LINES['bellman-ford'].round : id === 'prim' ? LINES.prim.add : undefined;

/**
 * Builds the rows of the iteration table that exist at step `index` of a trace (row 0 is the starting values).
 * The last row shows the live values of the current step; earlier rows are frozen at the end of their iteration.
 */
export function distanceRows(id: GraphId, steps: readonly ExecutionStep<GraphState>[], index: number): DistanceRow[] {
  const marker = markerLine(id);
  if (marker === undefined || steps.length === 0) return [];
  const idx = Math.min(Math.max(index, 0), steps.length - 1);
  const marks: number[] = [];
  steps.forEach((s, i) => { if (s.line === marker) marks.push(i); });
  const rows: DistanceRow[] = [];
  let prev: readonly (number | null)[] | null = null;
  const push = (label: string, chosen: number | null, st: GraphState) => {
    rows.push({
      label, chosen, values: st.value,
      finished: st.nodeTone.map((t) => t === 'done' || t === 'current'),
      changed: st.value.map((v, i) => prev !== null && v !== prev[i]),
    });
    prev = st.value;
  };
  push('start', null, steps[0].state);
  for (let j = 0; j < marks.length; j++) {
    if (marks[j] > idx) break;
    const end = j + 1 < marks.length ? marks[j + 1] - 1 : steps.length - 1;
    const st = steps[Math.min(end, idx)].state;
    const chosen = steps[marks[j]].state.current;
    push(id === 'bellman-ford' ? `round ${j + 1}` : steps[marks[j]].state.names[chosen ?? 0], id === 'bellman-ford' ? null : chosen, st);
  }
  return rows;
}
