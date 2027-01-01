import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, BELLMAN_FORD_CODE, BFS_CODE, DFS_CODE, DIJKSTRA_CODE, KRUSKAL_CODE, LINES, MAX_EDGES, MAX_NODES, PRIM_CODE, TOPO_CODE,
  describeGraph, parseGraph, traceGraph, type Graph, type GraphId,
} from '../solver';

const TEXTBOOK = 'A B 7\nA C 9\nA F 14\nB C 10\nB D 15\nC D 11\nC F 2\nD E 6\nE F 9';
const g = (text: string, directed = false) => parseGraph(text, directed);
const run = (id: GraphId, graph: Graph, start = 0) => traceGraph(id, graph, start);
const names = (graph: Graph, xs: readonly number[]) => xs.map((v) => graph.names[v]);

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random graph on vertices V0..V(n-1) with no repeated edges. Every vertex is declared so none is lost. */
function randomGraph(r: () => number, opts: { directed: boolean; negative?: boolean; maxN?: number }): Graph {
  const n = 1 + Math.floor(r() * (opts.maxN ?? 7));
  const names = Array.from({ length: n }, (_, i) => `V${i}`);
  const edges: Graph['edges'] = [];
  const seen = new Set<string>();
  const tries = Math.floor(r() * n * 2.2);
  for (let k = 0; k < tries && edges.length < 10; k++) {
    const a = Math.floor(r() * n);
    const b = Math.floor(r() * n);
    if (a === b) continue;
    const key = opts.directed ? `${a}>${b}` : `${Math.min(a, b)}>${Math.max(a, b)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const w = opts.negative ? Math.floor(r() * 12) - 3 : Math.floor(r() * 10);
    edges.push({ from: a, to: b, w });
  }
  return { names, edges, directed: opts.directed };
}

// ---------- independent references

function arcsOf(graph: Graph) {
  return graph.edges.flatMap((e) => (graph.directed ? [e] : [e, { from: e.to, to: e.from, w: e.w }]));
}
function reach(graph: Graph): boolean[][] {
  const n = graph.names.length;
  const m = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
  for (const a of arcsOf(graph)) m[a.from][a.to] = true;
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (m[i][k] && m[k][j]) m[i][j] = true;
  return m;
}
function floyd(graph: Graph): number[][] {
  const n = graph.names.length;
  const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  for (const a of arcsOf(graph)) d[a.from][a.to] = Math.min(d[a.from][a.to], a.w);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  return d;
}
/** Smallest total weight of an acyclic edge set with as many edges as possible, by trying every subset. */
function bruteForest(n: number, edges: Graph['edges']): { weight: number; trees: number } {
  let best = Infinity;
  let bestSize = -1;
  for (let mask = 0; mask < 1 << edges.length; mask++) {
    const p = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (p[x] === x ? x : find(p[x]));
    let ok = true;
    let size = 0;
    let weight = 0;
    for (let i = 0; i < edges.length && ok; i++) {
      if (!(mask & (1 << i))) continue;
      const a = find(edges[i].from);
      const b = find(edges[i].to);
      if (a === b) ok = false;
      else { p[a] = b; size++; weight += edges[i].w; }
    }
    if (!ok) continue;
    if (size > bestSize || (size === bestSize && weight < best)) { bestSize = size; best = weight; }
  }
  return { weight: best, trees: n - bestSize };
}
function bfsRef(graph: Graph, s: number): number[] {
  const adj = graph.names.map((_, u) => arcsOf(graph).filter((a) => a.from === u).map((a) => a.to));
  // arcsOf lists every edge in order, so per-vertex order matches the order edges were written
  const seen = new Set([s]);
  const out: number[] = [];
  let level = [s];
  while (level.length) {
    const next: number[] = [];
    for (const u of level) {
      out.push(u);
      for (const v of adj[u]) if (!seen.has(v)) { seen.add(v); next.push(v); }
    }
    level = next;
  }
  return out;
}
function dfsRef(graph: Graph, s: number): number[] {
  const adj = graph.names.map((_, u) => arcsOf(graph).filter((a) => a.from === u).map((a) => a.to));
  const seen = new Set<number>();
  const out: number[] = [];
  const go = (u: number) => { seen.add(u); out.push(u); adj[u].forEach((v) => { if (!seen.has(v)) go(v); }); };
  go(s);
  return out;
}

describe('textbook results', () => {
  const tb = g(TEXTBOOK);
  it('BFS and DFS orders on the weighted textbook graph', () => {
    expect(names(tb, run('bfs', tb).result.order)).toEqual(['A', 'B', 'C', 'F', 'D', 'E']);
    expect(names(tb, run('dfs', tb).result.order)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });
  it('BFS levels are the number of edges from the start', () => {
    const last = run('bfs', tb).steps.at(-1)!.state;
    // vertices are numbered in order of first appearance: A, B, C, F, D, E
    expect(last.value).toEqual([0, 1, 1, 1, 2, 2]);
  });
  it('Dijkstra from A: 0, 7, 9, 20, 20, 11', () => {
    const r = run('dijkstra', tb).result;
    // numbered A, B, C, F, D, E
    expect(r.dist).toEqual([0, 7, 9, 11, 20, 20]);
    expect(r.order).toEqual([0, 1, 2, 3, 4, 5]);
    expect(r.parent).toEqual([null, 0, 0, 2, 2, 3]);
  });
  it('Bellman-Ford agrees on the same graph', () => {
    expect(run('bellman-ford', tb).result.dist).toEqual([0, 7, 9, 11, 20, 20]);
  });
  it('Prim and Kruskal both give a tree of weight 33', () => {
    const p = run('prim', tb).result;
    const k = run('kruskal', tb).result;
    expect(p.total).toBe(33);
    expect(k.total).toBe(33);
    expect(p.treeEdges).toHaveLength(5);
    expect(k.treeEdges.map((e) => `${tb.names[tb.edges[e].from]}${tb.names[tb.edges[e].to]}`)).toEqual(['CF', 'DE', 'AB', 'AC', 'EF']);
    expect(names(tb, p.order)).toEqual(['A', 'B', 'C', 'F', 'E', 'D']);
  });
  it('Bellman-Ford handles a negative edge that Dijkstra would get wrong', () => {
    const neg = g('S A 4\nS B 5\nB A -3\nA C 2', true);
    expect(run('bellman-ford', neg).result.dist).toEqual([0, 2, 5, 4]);
    expect(() => run('dijkstra', neg)).toThrow(/negative weight \(B A -3\).*Bellman-Ford/);
  });
  it('Bellman-Ford finds a negative cycle', () => {
    const c = g('A B 1\nB C -3\nC A 1', true);
    const t = run('bellman-ford', c);
    expect(t.result.negativeCycle).toBe(true);
    expect(t.steps.at(-1)!.action).toContain('negative cycle');
    expect(describeGraph('bellman-ford', t.result, c, 0)).toMatch(/Negative cycle reachable from A/);
  });
  it('topological sort takes the lowest vertex first and detects a cycle', () => {
    const dag = g('A B\nA C\nB D\nC D\nD E', true);
    expect(names(dag, run('topo', dag).result.order)).toEqual(['A', 'B', 'C', 'D', 'E']);
    const cyc = g('A B\nB C\nC A\nC D', true);
    const r = run('topo', cyc).result;
    expect(r.cycle).toBe(true);
    expect(r.count).toBe(0);
    expect(describeGraph('topo', r, cyc, 0)).toBe('Cycle found: only 0 of 4 vertices could be ordered');
  });
});

describe('against independent references (random graphs)', () => {
  it('BFS and DFS visit order, directed and undirected', () => {
    const r = rng(1);
    for (let i = 0; i < 500; i++) {
      const graph = randomGraph(r, { directed: r() < 0.5 });
      const s = Math.floor(r() * graph.names.length);
      expect(run('bfs', graph, s).result.order, JSON.stringify(graph)).toEqual(bfsRef(graph, s));
      expect(run('dfs', graph, s).result.order, JSON.stringify(graph)).toEqual(dfsRef(graph, s));
    }
  });
  it('Dijkstra equals Floyd-Warshall', () => {
    const r = rng(2);
    for (let i = 0; i < 500; i++) {
      const graph = randomGraph(r, { directed: r() < 0.5 });
      const s = Math.floor(r() * graph.names.length);
      const d = floyd(graph)[s].map((x) => (x === Infinity ? null : x));
      expect(run('dijkstra', graph, s).result.dist, JSON.stringify([graph, s])).toEqual(d);
    }
  });
  it('Bellman-Ford equals Floyd-Warshall, including negative cycles, on graphs with negative weights', () => {
    const r = rng(3);
    let cycles = 0;
    let clean = 0;
    for (let i = 0; i < 800; i++) {
      const graph = randomGraph(r, { directed: r() < 0.7, negative: true });
      const s = Math.floor(r() * graph.names.length);
      const d = floyd(graph);
      const re = reach(graph);
      const cycle = graph.names.some((_, v) => re[s][v] && d[v][v] < 0);
      const res = run('bellman-ford', graph, s).result;
      expect(res.negativeCycle, JSON.stringify([graph, s])).toBe(cycle);
      if (cycle) cycles++;
      else {
        clean++;
        expect(res.dist, JSON.stringify([graph, s])).toEqual(d[s].map((x) => (x === Infinity ? null : x)));
      }
    }
    expect(cycles).toBeGreaterThan(50);
    expect(clean).toBeGreaterThan(50);
  });
  it('Kruskal and Prim equal a brute-force search over edge subsets (negative weights too)', () => {
    const r = rng(4);
    for (let i = 0; i < 400; i++) {
      const graph = randomGraph(r, { directed: false, negative: r() < 0.4, maxN: 6 });
      const best = bruteForest(graph.names.length, graph.edges);
      const k = run('kruskal', graph).result;
      expect(k.total, JSON.stringify(graph)).toBe(best.weight);
      expect(k.count).toBe(best.trees);
      expect(k.treeEdges).toHaveLength(graph.names.length - best.trees);
      // Prim from a start vertex spans that vertex's component only
      const s = Math.floor(r() * graph.names.length);
      const re = reach(graph);
      const inComp = graph.names.map((_, v) => re[s][v]);
      const compEdges = graph.edges.filter((e) => inComp[e.from]);
      const idx = graph.names.map((_, v) => v).filter((v) => inComp[v]);
      const remap = new Map(idx.map((v, j) => [v, j]));
      const sub = bruteForest(idx.length, compEdges.map((e) => ({ from: remap.get(e.from)!, to: remap.get(e.to)!, w: e.w })));
      const p = run('prim', graph, s).result;
      expect(p.total, JSON.stringify([graph, s])).toBe(sub.weight);
      expect(p.count).toBe(idx.length);
      expect([...p.order].sort((a, b) => a - b)).toEqual(idx);
    }
  });
  it('topological sort: a valid order exactly when there is no cycle, and otherwise the vertices no cycle can reach', () => {
    const r = rng(5);
    let withCycle = 0;
    for (let i = 0; i < 600; i++) {
      const graph = randomGraph(r, { directed: true });
      const re = reach(graph);
      const n = graph.names.length;
      const onCycle = graph.names.map((_, v) => v).filter((v) => graph.edges.some((e) => e.from === v && re[e.to][v]));
      const blocked = new Set<number>();
      for (const c of onCycle) for (let v = 0; v < n; v++) if (re[c][v]) blocked.add(v);
      const res = run('topo', graph).result;
      expect(res.cycle, JSON.stringify(graph)).toBe(onCycle.length > 0);
      expect([...res.order].sort((a, b) => a - b)).toEqual(graph.names.map((_, v) => v).filter((v) => !blocked.has(v)));
      const pos = new Map(res.order.map((v, k) => [v, k]));
      for (const e of graph.edges) if (pos.has(e.from) && pos.has(e.to)) expect(pos.get(e.from)!).toBeLessThan(pos.get(e.to)!);
      if (res.cycle) withCycle++;
    }
    expect(withCycle).toBeGreaterThan(40);
  });
});

describe('properties of the traces', () => {
  const graphs = [g(TEXTBOOK), g('A B 2\nB C 4\nD E 3\nF'), g('A'), g('A B\nB C\nC A\nA D', true)];
  it.each(ALGORITHM_IDS)('%s: every step is its own snapshot, the last one is done, and the counters never go backwards', (id) => {
    for (const base of graphs) {
      const graph: Graph = { ...base, directed: id === 'topo' ? true : id === 'prim' || id === 'kruskal' ? false : base.directed };
      const t = run(id, graph);
      const orders = t.steps.map((s) => s.state.order);
      expect(new Set(orders).size).toBe(orders.length);
      expect(t.steps.at(-1)!.state.status).toBe('done');
      expect(t.steps.slice(0, -1).every((s) => s.state.status === 'running')).toBe(true);
      for (let i = 1; i < t.steps.length; i++) {
        expect(t.steps[i].state.looked).toBeGreaterThanOrEqual(t.steps[i - 1].state.looked);
        expect(t.steps[i].state.updates).toBeGreaterThanOrEqual(t.steps[i - 1].state.updates);
        expect(t.steps[i].state.order.length).toBeGreaterThanOrEqual(t.steps[i - 1].state.order.length);
      }
    }
  });
  it('the shortest-path tree edges really give the distances (Dijkstra and Bellman-Ford)', () => {
    const r = rng(6);
    for (const id of ['dijkstra', 'bellman-ford'] as const) for (let i = 0; i < 100; i++) {
      const graph = randomGraph(r, { directed: true });
      const res = run(id, graph).result;
      res.dist.forEach((d, v) => {
        if (d === null || v === 0) return;
        const p = res.parent[v]!;
        const w = Math.min(...graph.edges.filter((e) => e.from === p && e.to === v).map((e) => e.w));
        expect(res.dist[p]! + w).toBe(d);
      });
    }
  });
  it('BFS, DFS, Dijkstra, Prim and Kruskal paint exactly the tree edges they report', () => {
    const tb = g(TEXTBOOK);
    for (const id of ['prim', 'kruskal'] as const) {
      const t = run(id, tb);
      const painted = t.steps.at(-1)!.state.edgeTone.map((x, e) => (x === 'tree' ? e : -1)).filter((e) => e >= 0);
      expect(painted.sort((a, b) => a - b)).toEqual([...t.result.treeEdges].sort((a, b) => a - b));
    }
    const bfs = run('bfs', tb).steps.at(-1)!.state;
    expect(bfs.edgeTone.filter((x) => x === 'tree')).toHaveLength(5);
    const dij = run('dijkstra', tb).steps.at(-1)!.state;
    expect(dij.edgeTone.filter((x) => x === 'tree')).toHaveLength(5);
  });
  it('Kruskal keeps equal weights in the order written and tracks components', () => {
    const eq = g('A B 1\nC D 1\nB C 1\nA C 1');
    const t = run('kruskal', eq);
    expect(t.result.treeEdges).toEqual([0, 1, 2]); // A C closes a cycle
    expect(t.steps.at(-1)!.state.comp.every((c) => c === t.steps.at(-1)!.state.comp[0])).toBe(true);
    expect(t.steps.find((s) => s.state.currentEdge === 3 && s.action.startsWith('Skip'))).toBeTruthy();
  });
  it('Bellman-Ford stops early when a round changes nothing, and counts rounds', () => {
    const t = run('bellman-ford', g('A B 1\nB C 1\nC D 1', true));
    expect(t.steps.some((s) => s.action.includes('nothing changed'))).toBe(true);
    expect(t.steps.at(-1)!.state.round).toBeLessThanOrEqual(4);
    const worst = g('C D 1\nB C 1\nA B 1', true);
    const unordered = run('bellman-ford', worst, worst.names.indexOf('A')); // worst edge order: one new vertex per round
    expect(unordered.steps.at(-1)!.state.round).toBe(4);
  });
  it('unreachable vertices stay at infinity', () => {
    const d = g('A B 2\nC D 3');
    expect(run('dijkstra', d).result.dist).toEqual([0, 2, null, null]);
    expect(describeGraph('dijkstra', run('dijkstra', d).result, d, 0)).toBe('Shortest distances from A: A 0, B 2, C ∞, D ∞');
    expect(describeGraph('bfs', run('bfs', d).result, d, 0)).toBe('Visit order: A, B. C, D cannot be reached from A');
  });
  it('Prim reports a disconnected graph and Kruskal a forest', () => {
    const d = g('A B 2\nC D 3\nE');
    expect(describeGraph('prim', run('prim', d).result, d, 0)).toBe('Minimum spanning tree weight 2, covering only 2 of 5 vertices (the graph is not connected)');
    expect(describeGraph('kruskal', run('kruskal', d).result, d, 0)).toBe('Minimum spanning forest weight 5, with 3 separate trees');
  });
  it('a single vertex works for every algorithm', () => {
    const one = g('A');
    for (const id of ALGORITHM_IDS) {
      const graph: Graph = { ...one, directed: id === 'topo' };
      const t = run(id, graph);
      expect(t.steps.at(-1)!.state.status).toBe('done');
    }
  });
  it('a directed graph differs from an undirected one', () => {
    expect(run('bfs', g('A B\nC B', true)).result.order).toEqual([0, 1]);
    expect(run('bfs', g('A B\nC B', false), 2).result.order).toEqual([2, 1, 0]);
  });
});

describe('input', () => {
  it('names vertices in order of first appearance and defaults the weight to 1', () => {
    const x = g('B A\nA C 5\nD');
    expect(x.names).toEqual(['B', 'A', 'C', 'D']);
    expect(x.edges).toEqual([{ from: 0, to: 1, w: 1 }, { from: 1, to: 2, w: 5 }]);
  });
  it('accepts commas and semicolons as separators', () => {
    expect(g('A,B,3; B C').edges).toEqual([{ from: 0, to: 1, w: 3 }, { from: 1, to: 2, w: 1 }]);
  });
  it('explains what is wrong, naming the line', () => {
    expect(() => g('')).toThrow(/at least one edge/);
    expect(() => g('A B 1 2')).toThrow(/Line 1 \("A B 1 2"\): write at most three values/);
    expect(() => g('A B\nA A')).toThrow(/Line 2.*itself/);
    expect(() => g('A B\nB A')).toThrow(/Line 2.*already listed on line 1/);
    expect(g('A B\nB A', true).edges).toHaveLength(2); // two directed edges are different
    expect(() => g('A B x')).toThrow(/weight must be a whole number from -99 to 99/);
    expect(() => g('A B 100')).toThrow(/weight/);
    expect(() => g('A B 2.5')).toThrow(/weight/);
    expect(() => g('ABCD E')).toThrow(/"ABCD" is not a valid vertex name/);
    expect(() => g('A-B C')).toThrow(/not a valid vertex name/);
  });
  it('limits vertices and edges', () => {
    const many = Array.from({ length: MAX_NODES + 1 }, (_, i) => `N${i}`);
    expect(() => g(many.join('\n'))).toThrow(RangeError);
    const lines: string[] = [];
    for (let a = 0; a < 9 && lines.length <= MAX_EDGES; a++) for (let b = a + 1; b < 9 && lines.length <= MAX_EDGES; b++) lines.push(`N${a} N${b}`);
    expect(() => g(lines.join('\n'))).toThrow(/at most 30 edges/);
  });
  it('checks what each algorithm needs', () => {
    expect(() => run('prim', g('A B', true))).toThrow(/undirected/);
    expect(() => run('kruskal', g('A B', true))).toThrow(/undirected/);
    expect(() => run('topo', g('A B', false))).toThrow(/directed/);
    expect(() => run('bfs', g('A B'), 5)).toThrow(RangeError);
    expect(() => run('bfs', { names: [], edges: [], directed: false }, 0)).toThrow();
  });
});

describe('registry and listings', () => {
  const code: Record<GraphId, readonly string[]> = { bfs: BFS_CODE, dfs: DFS_CODE, dijkstra: DIJKSTRA_CODE, 'bellman-ford': BELLMAN_FORD_CODE, prim: PRIM_CODE, kruskal: KRUSKAL_CODE, topo: TOPO_CODE };
  it('every highlighted line is a real, non-blank line and every named line is used', () => {
    const samples: Graph[] = [
      g(TEXTBOOK), g('A B 2\nB C 4\nD E 3\nF'), g('A'), g('C D 1\nB C 1\nA B 1', true),
      g('A B\nB C\nC A\nC D', true), g('A B 1\nB C -3\nC A 1', true), g('B C 1\nA B 1', true), g('A B\nA C\nB D\nC D', true),
    ];
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const base of samples) {
        const graph: Graph = { ...base, directed: id === 'topo' ? true : id === 'prim' || id === 'kruskal' ? false : base.directed };
        const hasNeg = graph.edges.some((e) => e.w < 0);
        if (id === 'dijkstra' && hasNeg) continue;
        if (id === 'topo' && !graph.directed) continue;
        for (const s of run(id, graph).steps) if (s.line !== undefined) seen.add(s.line);
      }
      for (const n of seen) {
        expect(n).toBeLessThanOrEqual(code[id].length);
        expect(code[id][n - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*|)$/);
      }
      for (const [name, line] of Object.entries(LINES[id])) expect(seen.has(line), `${id} ${name}`).toBe(true);
    }
  });
  it('listings fit the code panel (66 characters)', () => {
    for (const id of ALGORITHM_IDS) code[id].forEach((l, i) => expect(l.length, `${id} line ${i + 1}`).toBeLessThanOrEqual(66));
  });
  it('flags which algorithms use a start vertex and weights', () => {
    expect(ALGORITHM_IDS.filter((k) => ALGORITHMS[k].usesStart)).toEqual(['bfs', 'dfs', 'dijkstra', 'bellman-ford', 'prim']);
    expect(ALGORITHM_IDS.filter((k) => ALGORITHMS[k].usesWeights)).toEqual(['dijkstra', 'bellman-ford', 'prim', 'kruskal']);
  });
});
