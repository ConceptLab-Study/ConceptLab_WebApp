import { describe, expect, it } from 'vitest';
import { parseGraph, traceGraph } from '../solver';
import { distanceRows, hasDistanceTable } from '../distanceTable';

// Textbook graph: A-B 4, A-C 2, B-C 1, B-D 5, C-D 8, C-E 10, D-E 2
const G = 'A B 4\nA C 2\nB C 1\nB D 5\nC D 8\nC E 10\nD E 2';
const last = (id: 'dijkstra' | 'bellman-ford' | 'prim') => {
  const t = traceGraph(id, parseGraph(G, false), 0);
  return { t, rows: distanceRows(id, t.steps, t.steps.length - 1) };
};

describe('distance table', () => {
  it('only exists for Dijkstra, Bellman-Ford and Prim', () => {
    expect(['bfs', 'dfs', 'dijkstra', 'bellman-ford', 'prim', 'kruskal', 'topo'].map((i) => hasDistanceTable(i as never))).toEqual([false, false, true, true, true, false, false]);
  });

  it('Dijkstra: starts at ∞ with 0 for the source, then one row per picked vertex', () => {
    const { rows } = last('dijkstra');
    expect(rows[0].label).toBe('start');
    expect(rows[0].values).toEqual([0, null, null, null, null]);
    expect(rows.map((r) => r.label)).toEqual(['start', 'A', 'C', 'B', 'D', 'E']);
    expect(rows[1].values).toEqual([0, 4, 2, null, null]);
    expect(rows[2].values).toEqual([0, 3, 2, 10, 12]);
    expect(rows[3].values).toEqual([0, 3, 2, 8, 12]);
    expect(rows[5].values).toEqual([0, 3, 2, 8, 10]);
    expect(rows[2].changed).toEqual([false, true, false, true, true]);
    expect(rows[2].chosen).toBe(2);
    expect(rows[2].finished).toEqual([true, false, true, false, false]);
  });

  it('shows only the rows reached so far, and the last one is live', () => {
    const t = traceGraph('dijkstra', parseGraph(G, false), 0);
    expect(distanceRows('dijkstra', t.steps, 0)).toHaveLength(1);
    const pickIdx = t.steps.findIndex((s) => s.action.startsWith('Pick'));
    const atPick = distanceRows('dijkstra', t.steps, pickIdx);
    expect(atPick).toHaveLength(2);
    expect(atPick[1].values).toEqual([0, null, null, null, null]); // relaxations not done yet
    let prevLen = 0;
    for (let i = 0; i < t.steps.length; i++) {
      const len = distanceRows('dijkstra', t.steps, i).length;
      expect(len).toBeGreaterThanOrEqual(prevLen);
      prevLen = len;
    }
  });

  it('Bellman-Ford: one row per round, ending at the shortest distances', () => {
    const { rows } = last('bellman-ford');
    expect(rows[0].values).toEqual([0, null, null, null, null]);
    expect(rows[1].label).toBe('round 1');
    expect(rows[rows.length - 1].values).toEqual([0, 3, 2, 8, 10]);
  });

  it('Prim: key values per vertex added', () => {
    const { rows } = last('prim');
    expect(rows[0].values).toEqual([0, null, null, null, null]);
    expect(rows.map((r) => r.label)).toEqual(['start', 'A', 'C', 'B', 'D', 'E']);
    expect(rows[1].values).toEqual([0, 4, 2, null, null]);
    expect(rows[5].chosen).toBe(4);
  });

  it('returns nothing for other algorithms', () => {
    const t = traceGraph('bfs', parseGraph(G, false), 0);
    expect(distanceRows('bfs', t.steps, 3)).toEqual([]);
  });
});
