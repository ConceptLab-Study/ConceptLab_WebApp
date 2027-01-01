import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Graph algorithms: BFS, DFS, Dijkstra, Bellman-Ford, Prim, Kruskal and topological sort (Kahn).
 * Pure TypeScript. Each trace records the algorithm as it really runs, in the same order as the C++ listing.
 *
 * Conventions (stated on the page too):
 *  - vertices are numbered in order of first appearance in the input; neighbours are visited in the order the edges were written;
 *  - when two choices tie, the lower vertex number wins;
 *  - an undirected edge works in both directions; an edge without a weight has weight 1;
 *  - Dijkstra, Prim and Kruskal use the simple array versions (no priority queue), so the code stays short.
 */
export const MAX_NODES = 12;
export const MAX_EDGES = 30;
export const MAX_WEIGHT = 99;

export type GraphId = 'bfs' | 'dfs' | 'dijkstra' | 'bellman-ford' | 'prim' | 'kruskal' | 'topo';
export const ALGORITHM_IDS: readonly GraphId[] = ['bfs', 'dfs', 'dijkstra', 'bellman-ford', 'prim', 'kruskal', 'topo'];

export interface Edge { from: number; to: number; w: number }
export interface Graph { names: string[]; edges: Edge[]; directed: boolean }

// ---------------------------------------------------------------------------------------------
// C++ listings. Line numbers are found by searching the text, so they cannot drift from the code.

const lineOf = (code: readonly string[], text: string): number => {
  const i = code.findIndex((l) => l.includes(text));
  if (i < 0) throw new Error(`listing has no line containing "${text}"`);
  return i + 1;
};

export const BFS_CODE: readonly string[] = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'VI bfs(const Graph& g, int s) {',
  '    VI order, seen(g.size(), 0);',
  '    queue<int> q;',
  '    seen[s] = 1;',
  '    q.push(s);',
  '    while (!q.empty()) {',
  '        int u = q.front();',
  '        q.pop();',
  '        order.push_back(u);',
  '        for (auto [v, w] : g[u]) {',
  '            if (seen[v]) continue;',
  '            seen[v] = 1;',
  '            q.push(v);',
  '        }',
  '    }',
  '    return order;',
  '}',
];

export const DFS_CODE: readonly string[] = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'void dfsVisit(const Graph& g, int u, VI& seen, VI& order) {',
  '    seen[u] = 1;',
  '    order.push_back(u);',
  '    for (auto [v, w] : g[u])',
  '        if (!seen[v])',
  '            dfsVisit(g, v, seen, order);',
  '}',
  '',
  'VI dfs(const Graph& g, int s) {',
  '    VI seen(g.size(), 0), order;',
  '    dfsVisit(g, s, seen, order);',
  '    return order;',
  '}',
];

export const DIJKSTRA_CODE: readonly string[] = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'VI dijkstra(const Graph& g, int s) {',
  '    int n = g.size();',
  '    const int INF = INT_MAX;',
  '    VI dist(n, INF), done(n, 0);',
  '    dist[s] = 0;',
  '    for (int it = 0; it < n; it++) {',
  '        int u = -1;',
  '        for (int i = 0; i < n; i++)',
  '            if (!done[i] && dist[i] != INF &&',
  '                (u == -1 || dist[i] < dist[u]))',
  '                u = i;',
  '        if (u == -1) break;',
  '        done[u] = 1;',
  '        for (auto [v, w] : g[u])',
  '            if (dist[u] + w < dist[v])',
  '                dist[v] = dist[u] + w;',
  '    }',
  '    return dist;',
  '}',
];

export const BELLMAN_FORD_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'VI bellmanFord(int n, const vector<array<int, 3>>& e, int s) {',
  '    const int INF = INT_MAX;',
  '    VI dist(n, INF);',
  '    dist[s] = 0;',
  '    for (int round = 1; round <= n; round++) {',
  '        bool changed = false;',
  '        for (auto [u, v, w] : e) {',
  '            if (dist[u] == INF) continue;',
  '            if (dist[u] + w < dist[v]) {',
  '                if (round == n) return {};',
  '                dist[v] = dist[u] + w;',
  '                changed = true;',
  '            }',
  '        }',
  '        if (!changed) break;',
  '    }',
  '    return dist;',
  '}',
];

export const PRIM_CODE: readonly string[] = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'int prim(const Graph& g, int s, VI& parent) {',
  '    int n = g.size(), total = 0;',
  '    const int INF = INT_MAX;',
  '    VI key(n, INF), in(n, 0);',
  '    parent.assign(n, -1);',
  '    key[s] = 0;',
  '    for (int it = 0; it < n; it++) {',
  '        int u = -1;',
  '        for (int i = 0; i < n; i++)',
  '            if (!in[i] && key[i] != INF &&',
  '                (u == -1 || key[i] < key[u]))',
  '                u = i;',
  '        if (u == -1) break;',
  '        in[u] = 1;',
  '        total += key[u];',
  '        for (auto [v, w] : g[u])',
  '            if (!in[v] && w < key[v]) {',
  '                key[v] = w;',
  '                parent[v] = u;',
  '            }',
  '    }',
  '    return total;',
  '}',
];

export const KRUSKAL_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'struct Edge { int u, v, w; };',
  '',
  'int find(VI& p, int x) {',
  '    return p[x] == x ? x : p[x] = find(p, p[x]);',
  '}',
  '',
  'int kruskal(int n, vector<Edge> e, vector<Edge>& tree) {',
  '    stable_sort(e.begin(), e.end(),',
  '                [](Edge a, Edge b) { return a.w < b.w; });',
  '    VI p(n);',
  '    iota(p.begin(), p.end(), 0);',
  '    int total = 0;',
  '    for (Edge x : e) {',
  '        int a = find(p, x.u), b = find(p, x.v);',
  '        if (a == b) continue;',
  '        p[a] = b;',
  '        tree.push_back(x);',
  '        total += x.w;',
  '    }',
  '    return total;',
  '}',
];

export const TOPO_CODE: readonly string[] = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'VI topoSort(const Graph& g) {',
  '    int n = g.size();',
  '    VI indeg(n, 0), order;',
  '    for (int u = 0; u < n; u++)',
  '        for (auto [v, w] : g[u])',
  '            indeg[v]++;',
  '    queue<int> q;',
  '    for (int u = 0; u < n; u++)',
  '        if (indeg[u] == 0) q.push(u);',
  '    while (!q.empty()) {',
  '        int u = q.front();',
  '        q.pop();',
  '        order.push_back(u);',
  '        for (auto [v, w] : g[u])',
  '            if (--indeg[v] == 0) q.push(v);',
  '    }',
  '    if ((int)order.size() < n) return {};',
  '    return order;',
  '}',
];

export const LINES = {
  bfs: {
    start: lineOf(BFS_CODE, 'seen[s] = 1;'),
    take: lineOf(BFS_CODE, 'int u = q.front();'),
    visit: lineOf(BFS_CODE, 'order.push_back(u);'),
    skip: lineOf(BFS_CODE, 'if (seen[v]) continue;'),
    discover: lineOf(BFS_CODE, 'q.push(v);'),
    done: lineOf(BFS_CODE, 'return order;'),
  },
  dfs: {
    start: lineOf(DFS_CODE, 'dfsVisit(g, s, seen, order);'),
    visit: lineOf(DFS_CODE, 'order.push_back(u);'),
    skip: lineOf(DFS_CODE, 'if (!seen[v])'),
    deeper: lineOf(DFS_CODE, 'dfsVisit(g, v, seen, order);'),
    back: lineOf(DFS_CODE, 'for (auto [v, w] : g[u])'),
    done: lineOf(DFS_CODE, 'return order;'),
  },
  dijkstra: {
    start: lineOf(DIJKSTRA_CODE, 'dist[s] = 0;'),
    stop: lineOf(DIJKSTRA_CODE, 'if (u == -1) break;'),
    pick: lineOf(DIJKSTRA_CODE, 'done[u] = 1;'),
    check: lineOf(DIJKSTRA_CODE, 'if (dist[u] + w < dist[v])'),
    update: lineOf(DIJKSTRA_CODE, 'dist[v] = dist[u] + w;'),
    done: lineOf(DIJKSTRA_CODE, 'return dist;'),
  },
  'bellman-ford': {
    start: lineOf(BELLMAN_FORD_CODE, 'dist[s] = 0;'),
    round: lineOf(BELLMAN_FORD_CODE, 'bool changed = false;'),
    unreached: lineOf(BELLMAN_FORD_CODE, 'if (dist[u] == INF) continue;'),
    check: lineOf(BELLMAN_FORD_CODE, 'if (dist[u] + w < dist[v]) {'),
    cycle: lineOf(BELLMAN_FORD_CODE, 'if (round == n) return {};'),
    update: lineOf(BELLMAN_FORD_CODE, 'dist[v] = dist[u] + w;'),
    early: lineOf(BELLMAN_FORD_CODE, 'if (!changed) break;'),
    done: lineOf(BELLMAN_FORD_CODE, 'return dist;'),
  },
  prim: {
    start: lineOf(PRIM_CODE, 'key[s] = 0;'),
    stop: lineOf(PRIM_CODE, 'if (u == -1) break;'),
    add: lineOf(PRIM_CODE, 'total += key[u];'),
    check: lineOf(PRIM_CODE, 'if (!in[v] && w < key[v]) {'),
    update: lineOf(PRIM_CODE, 'key[v] = w;'),
    done: lineOf(PRIM_CODE, 'return total;'),
  },
  kruskal: {
    sort: lineOf(KRUSKAL_CODE, 'stable_sort(e.begin(), e.end(),'),
    find: lineOf(KRUSKAL_CODE, 'int a = find(p, x.u)'),
    skip: lineOf(KRUSKAL_CODE, 'if (a == b) continue;'),
    take: lineOf(KRUSKAL_CODE, 'tree.push_back(x);'),
    done: lineOf(KRUSKAL_CODE, 'return total;'),
  },
  topo: {
    count: lineOf(TOPO_CODE, 'indeg[v]++;'),
    seed: lineOf(TOPO_CODE, 'if (indeg[u] == 0) q.push(u);'),
    take: lineOf(TOPO_CODE, 'int u = q.front();'),
    out: lineOf(TOPO_CODE, 'order.push_back(u);'),
    remove: lineOf(TOPO_CODE, 'if (--indeg[v] == 0) q.push(v);'),
    cycle: lineOf(TOPO_CODE, 'if ((int)order.size() < n) return {};'),
    done: lineOf(TOPO_CODE, 'return order;'),
  },
} as const satisfies Record<GraphId, Record<string, number>>;

// ---------------------------------------------------------------------------------------------
// Input

const NAME = /^[A-Za-z0-9_]{1,3}$/;

/**
 * Reads the edge list. One edge per line (or separated by semicolons): `A B` or `A B 4`.
 * A line with a single word declares a vertex that may have no edges.
 */
export function parseGraph(text: string, directed: boolean): Graph {
  const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter((l) => l !== '');
  if (lines.length === 0) throw new Error('Enter at least one edge, for example "A B 4"');
  const names: string[] = [];
  const index = new Map<string, number>();
  const edges: Edge[] = [];
  const seenEdge = new Map<string, number>();
  const vertex = (name: string, where: string): number => {
    if (!NAME.test(name)) throw new Error(`${where}: "${name}" is not a valid vertex name. Use 1 to 3 letters or digits`);
    let i = index.get(name);
    if (i === undefined) {
      i = names.length;
      if (i >= MAX_NODES) throw new RangeError(`Please use at most ${MAX_NODES} vertices`);
      index.set(name, i);
      names.push(name);
    }
    return i;
  };
  lines.forEach((line, k) => {
    const where = `Line ${k + 1} ("${line}")`;
    const parts = line.split(/[\s,]+/).filter((p) => p !== '');
    if (parts.length > 3) throw new Error(`${where}: write at most three values: from, to and weight`);
    if (parts.length === 1) { vertex(parts[0], where); return; }
    const a = vertex(parts[0], where);
    const b = vertex(parts[1], where);
    if (a === b) throw new Error(`${where}: an edge from a vertex to itself is not supported`);
    let w = 1;
    if (parts.length === 3) {
      w = Number(parts[2]);
      if (!Number.isInteger(w) || Math.abs(w) > MAX_WEIGHT) throw new Error(`${where}: the weight must be a whole number from -${MAX_WEIGHT} to ${MAX_WEIGHT}`);
    }
    const key = directed || a < b ? `${a}>${b}` : `${b}>${a}`;
    const earlier = seenEdge.get(key);
    if (earlier !== undefined) throw new Error(`${where}: this edge is already listed on line ${earlier}`);
    seenEdge.set(key, k + 1);
    if (edges.length >= MAX_EDGES) throw new RangeError(`Please use at most ${MAX_EDGES} edges`);
    edges.push({ from: a, to: b, w });
  });
  return { names, edges, directed };
}

// ---------------------------------------------------------------------------------------------
// Trace

export type NodeTone = 'unseen' | 'frontier' | 'current' | 'done';
export type EdgeTone = 'idle' | 'tree' | 'skipped' | 'candidate';

export interface GraphState {
  names: readonly string[];
  edges: readonly Edge[];
  directed: boolean;
  nodeTone: readonly NodeTone[];
  edgeTone: readonly EdgeTone[];
  /** Queue (BFS, topological sort), current path (DFS). Empty for the others. */
  frontier: readonly number[];
  /** Vertices in the order they were visited, added or output. */
  order: readonly number[];
  /** BFS level, DFS visit number, distance, key or in-degree, depending on the algorithm. null means "not known yet" (shown as ∞ or a dash). */
  value: readonly (number | null)[];
  parent: readonly (number | null)[];
  /** Kruskal: the representative vertex of each vertex's component. */
  comp: readonly number[];
  /** Kruskal: edge numbers sorted by weight. */
  sorted: readonly number[];
  current: number | null;
  currentEdge: number | null;
  round: number;
  total: number;
  looked: number;
  updates: number;
  status: 'running' | 'done';
}

export interface GraphResult {
  order: number[];
  /** Dijkstra and Bellman-Ford: distance from the start (null = unreachable). */
  dist: (number | null)[];
  parent: (number | null)[];
  /** Prim and Kruskal: the chosen edge numbers. */
  treeEdges: number[];
  total: number;
  negativeCycle: boolean;
  cycle: boolean;
  /** Vertices reached (BFS, DFS, Dijkstra, Bellman-Ford), in the tree (Prim), ordered (topological sort); Kruskal: number of trees. */
  count: number;
}

interface Arc { v: number; w: number; e: number }
const buildAdj = (g: Graph): Arc[][] => {
  const adj: Arc[][] = g.names.map(() => []);
  g.edges.forEach((ed, e) => {
    adj[ed.from].push({ v: ed.to, w: ed.w, e });
    if (!g.directed) adj[ed.to].push({ v: ed.from, w: ed.w, e });
  });
  return adj;
};

export const needsDirected = (id: GraphId): 'directed' | 'undirected' | null => (id === 'topo' ? 'directed' : id === 'prim' || id === 'kruskal' ? 'undirected' : null);

export function traceGraph(id: GraphId, g: Graph, start: number): ExecutionTrace<GraphState, GraphResult> {
  const n = g.names.length;
  if (n === 0) throw new Error('The graph has no vertices');
  if (n > MAX_NODES) throw new RangeError(`Please use at most ${MAX_NODES} vertices`);
  if (g.edges.length > MAX_EDGES) throw new RangeError(`Please use at most ${MAX_EDGES} edges`);
  if (!Number.isInteger(start) || start < 0 || start >= n) throw new RangeError('The start vertex is not in the graph');
  const need = needsDirected(id);
  if (need === 'undirected' && g.directed) throw new Error(`${id === 'prim' ? 'Prim' : 'Kruskal'} works on an undirected graph. Untick "Directed graph"`);
  if (need === 'directed' && !g.directed) throw new Error('Topological sort needs a directed graph. Tick "Directed graph"');
  if (id === 'dijkstra') {
    const bad = g.edges.find((e) => e.w < 0);
    if (bad) throw new Error(`Dijkstra cannot use a negative weight (${g.names[bad.from]} ${g.names[bad.to]} ${bad.w}). Try Bellman-Ford`);
  }

  const adj = buildAdj(g);
  const nm = (v: number) => g.names[v];
  const dash = g.directed ? '→' : '–';
  const arcText = (u: number, v: number) => `${nm(u)}${dash}${nm(v)}`;
  const inf = (x: number | null) => (x === null ? '∞' : String(x));

  const nodeTone: NodeTone[] = Array(n).fill('unseen');
  const edgeTone: EdgeTone[] = Array(g.edges.length).fill('idle');
  let frontier: number[] = [];
  const order: number[] = [];
  const value: (number | null)[] = Array(n).fill(null);
  const parent: (number | null)[] = Array(n).fill(null);
  let comp: number[] = Array.from({ length: n }, (_, i) => i);
  let sorted: number[] = [];
  let current: number | null = null;
  let currentEdge: number | null = null;
  let round = 0;
  let total = 0;
  let looked = 0;
  let updates = 0;
  const treeEdges: number[] = [];
  let negativeCycle = false;
  let cycle = false;
  const steps: ExecutionStep<GraphState>[] = [];

  const snap = (line: number | undefined, action: string, explanation: string, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: {
        names: g.names, edges: g.edges, directed: g.directed,
        nodeTone: [...nodeTone], edgeTone: [...edgeTone], frontier: [...frontier], order: [...order],
        value: [...value], parent: [...parent], comp: [...comp], sorted: [...sorted],
        current, currentEdge, round, total, looked, updates, status,
      },
    });

  const finish = (count: number, dist: (number | null)[] = []): ExecutionTrace<GraphState, GraphResult> => ({
    steps,
    result: { order: [...order], dist, parent: [...parent], treeEdges: [...treeEdges], total, negativeCycle, cycle, count },
  });

  // ------------------------------------------------------------------ BFS
  if (id === 'bfs') {
    const L = LINES.bfs;
    const seen: boolean[] = Array(n).fill(false);
    const queue: number[] = [start];
    seen[start] = true;
    value[start] = 0;
    nodeTone[start] = 'frontier';
    frontier = [...queue];
    snap(L.start, `Start at ${nm(start)}`, `Mark ${nm(start)} as seen and put it in the queue. The queue gives the "closest first" order: everything one edge away is visited before anything two edges away.`);
    while (queue.length > 0) {
      const u = queue.shift()!;
      current = u;
      nodeTone[u] = 'current';
      frontier = [...queue];
      snap(L.take, `Take ${nm(u)} from the front of the queue`, `${nm(u)} has waited longest, so it goes next.`);
      order.push(u);
      snap(L.visit, `Visit ${nm(u)}`, `${nm(u)} is visit number ${order.length}, at distance ${value[u]} edges from ${nm(start)}.`);
      for (const { v, e } of adj[u]) {
        currentEdge = e;
        if (seen[v]) {
          if (edgeTone[e] === 'idle') edgeTone[e] = 'skipped';
          snap(L.skip, `${nm(v)} was already seen`, `Edge ${arcText(u, v)} leads to ${nm(v)}, which is already in the queue or finished, so it is skipped.`);
        } else {
          seen[v] = true;
          value[v] = value[u]! + 1;
          parent[v] = u;
          edgeTone[e] = 'tree';
          nodeTone[v] = 'frontier';
          queue.push(v);
          frontier = [...queue];
          snap(L.discover, `Discover ${nm(v)} from ${nm(u)}`, `${nm(v)} is new. Mark it seen and add it to the back of the queue. It is ${value[v]} ${value[v] === 1 ? 'edge' : 'edges'} from ${nm(start)}.`);
        }
      }
      currentEdge = null;
      nodeTone[u] = 'done';
    }
    current = null;
    snap(L.done, `Done: ${order.length} of ${n} vertices visited`, order.length === n ? 'Every vertex was reachable from the start.' : `${n - order.length} ${n - order.length === 1 ? 'vertex cannot' : 'vertices cannot'} be reached from ${nm(start)}.`, 'done');
    return finish(order.length);
  }

  // ------------------------------------------------------------------ DFS
  if (id === 'dfs') {
    const L = LINES.dfs;
    const seen: boolean[] = Array(n).fill(false);
    const path: number[] = [];
    snap(L.start, `Start the search at ${nm(start)}`, 'Depth-first search follows one path as far as it can, then backs up. The recursion remembers the way back.');
    const visit = (u: number): void => {
      seen[u] = true;
      order.push(u);
      value[u] = order.length;
      path.push(u);
      for (const p of path) nodeTone[p] = 'frontier';
      nodeTone[u] = 'current';
      current = u;
      frontier = [...path];
      snap(L.visit, `Visit ${nm(u)}`, `${nm(u)} is visit number ${order.length}. The current path is ${path.map(nm).join(' → ')}.`);
      for (const { v, e } of adj[u]) {
        currentEdge = e;
        if (seen[v]) {
          if (edgeTone[e] === 'idle') edgeTone[e] = 'skipped';
          snap(L.skip, `${nm(v)} was already visited`, `Edge ${arcText(u, v)} leads to ${nm(v)}, which has been visited, so do not go there again.`);
        } else {
          edgeTone[e] = 'tree';
          parent[v] = u;
          snap(L.deeper, `Go deeper: ${nm(u)} to ${nm(v)}`, `${nm(v)} is new, so call dfsVisit on it. ${nm(u)} waits until ${nm(v)} is completely finished.`);
          visit(v);
        }
      }
      currentEdge = null;
      nodeTone[u] = 'done';
      path.pop();
      current = path.length > 0 ? path[path.length - 1] : null;
      if (current !== null) nodeTone[current] = 'current';
      frontier = [...path];
      snap(L.back, `${nm(u)} is finished${current === null ? '' : `: back to ${nm(current)}`}`, current === null ? `${nm(u)} has no unvisited neighbours left and nothing is waiting, so the search ends.` : `${nm(u)} has no unvisited neighbours left, so return to ${nm(current)} and look at its next edge.`);
    };
    visit(start);
    current = null;
    snap(L.done, `Done: ${order.length} of ${n} vertices visited`, order.length === n ? 'Every vertex was reachable from the start.' : `${n - order.length} ${n - order.length === 1 ? 'vertex cannot' : 'vertices cannot'} be reached from ${nm(start)}.`, 'done');
    return finish(order.length);
  }

  // ------------------------------------------------------------------ Dijkstra
  if (id === 'dijkstra') {
    const L = LINES.dijkstra;
    const done: boolean[] = Array(n).fill(false);
    const best: (number | null)[] = Array(n).fill(null);
    const tones = () => {
      for (let i = 0; i < n; i++) nodeTone[i] = done[i] ? 'done' : value[i] !== null ? 'frontier' : 'unseen';
    };
    value[start] = 0;
    tones();
    snap(L.start, `Distance to ${nm(start)} is 0, all others ∞`, 'Every distance starts as "unknown" (∞) except the start. Each round, the unfinished vertex with the smallest distance is final, because all weights are non-negative.');
    for (let it = 0; it < n; it++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && value[i] !== null && (u === -1 || value[i]! < value[u]!)) u = i;
      if (u === -1) {
        current = null;
        tones();
        snap(L.stop, 'No reachable vertex is left', `The unfinished vertices (${g.names.filter((_, i) => !done[i]).join(', ')}) still have distance ∞: there is no path to them from ${nm(start)}.`);
        break;
      }
      done[u] = true;
      order.push(u);
      tones();
      nodeTone[u] = 'current';
      current = u;
      snap(L.pick, `Pick ${nm(u)} (distance ${value[u]})`, `${nm(u)} has the smallest distance among unfinished vertices, so ${value[u]} is its final shortest distance.`);
      for (const { v, w, e } of adj[u]) {
        currentEdge = e;
        looked++;
        const cand = value[u]! + w;
        if (value[v] === null || cand < value[v]!) {
          const before = value[v];
          value[v] = cand;
          parent[v] = u;
          if (best[v] !== null) edgeTone[best[v]!] = 'idle';
          best[v] = e;
          edgeTone[e] = 'tree';
          updates++;
          tones();
          nodeTone[u] = 'current';
          snap(L.update, `Shorter route to ${nm(v)}: ${cand}`, `${value[u]} + ${w} = ${cand} is less than ${inf(before)}, so set the distance of ${nm(v)} to ${cand}, coming from ${nm(u)}.`);
        } else {
          snap(L.check, `No shorter route to ${nm(v)}`, `${value[u]} + ${w} = ${cand} is not less than the current ${value[v]}, so keep it.`);
        }
      }
      currentEdge = null;
    }
    current = null;
    tones();
    snap(L.done, 'All distances are final', `${value.filter((x) => x !== null).length} of ${n} vertices are reachable from ${nm(start)}.`, 'done');
    return finish(value.filter((x) => x !== null).length, [...value]);
  }

  // ------------------------------------------------------------------ Bellman-Ford
  if (id === 'bellman-ford') {
    const L = LINES['bellman-ford'];
    const arcs: { u: number; v: number; w: number; e: number }[] = [];
    g.edges.forEach((ed, e) => {
      arcs.push({ u: ed.from, v: ed.to, w: ed.w, e });
      if (!g.directed) arcs.push({ u: ed.to, v: ed.from, w: ed.w, e });
    });
    const best: (number | null)[] = Array(n).fill(null);
    const tones = () => { for (let i = 0; i < n; i++) nodeTone[i] = value[i] !== null ? 'done' : 'unseen'; };
    value[start] = 0;
    tones();
    snap(L.start, `Distance to ${nm(start)} is 0, all others ∞`, `Bellman-Ford goes through every edge again and again. A shortest path has at most ${n - 1} edges, so ${n - 1} rounds are enough. A change in round ${n} proves a negative cycle.`);
    let stopped = false;
    for (round = 1; round <= n && !stopped; round++) {
      let changed = false;
      snap(L.round, `Round ${round} of ${n}`, `Go through all ${arcs.length} ${g.directed ? 'edges' : 'edge directions'} in the order written and try to shorten distances.`);
      for (const { u, v, w, e } of arcs) {
        currentEdge = e;
        looked++;
        if (value[u] === null) {
          snap(L.unreached, `${nm(u)} is not reached yet`, `${arcText(u, v)}: the distance of ${nm(u)} is still ∞, so this edge cannot help yet.`);
          continue;
        }
        const cand = value[u]! + w;
        if (value[v] === null || cand < value[v]!) {
          if (round === n) {
            negativeCycle = true;
            stopped = true;
            snap(L.cycle, `Round ${n} still improves ${nm(v)}: negative cycle`, `${value[u]} + ${w} = ${cand} is still shorter than ${inf(value[v])} in round ${n}. Without a negative cycle nothing can improve after ${n - 1} rounds, so shortest distances do not exist.`, 'done');
            break;
          }
          const before = value[v];
          value[v] = cand;
          parent[v] = u;
          if (best[v] !== null) edgeTone[best[v]!] = 'idle';
          best[v] = e;
          edgeTone[e] = 'tree';
          changed = true;
          updates++;
          tones();
          snap(L.update, `Shorter route to ${nm(v)}: ${cand}`, `${arcText(u, v)}: ${value[u]} + ${w} = ${cand} is less than ${inf(before)}, so update the distance of ${nm(v)}.`);
        } else {
          snap(L.check, `No shorter route to ${nm(v)}`, `${arcText(u, v)}: ${value[u]} + ${w} = ${cand} is not less than ${value[v]}.`);
        }
      }
      if (stopped) break;
      if (!changed) {
        currentEdge = null;
        snap(L.early, `Round ${round}: nothing changed`, `No distance changed in this round, so none ever will. Stop early.`);
        break;
      }
    }
    currentEdge = null;
    if (!negativeCycle) {
      snap(L.done, 'All distances are final', `${value.filter((x) => x !== null).length} of ${n} vertices are reachable from ${nm(start)}. Rounds used: ${Math.min(round, n)}.`, 'done');
    }
    return finish(value.filter((x) => x !== null).length, [...value]);
  }

  // ------------------------------------------------------------------ Prim
  if (id === 'prim') {
    const L = LINES.prim;
    const inTree: boolean[] = Array(n).fill(false);
    const cand: (number | null)[] = Array(n).fill(null);
    const tones = () => {
      for (let i = 0; i < n; i++) nodeTone[i] = inTree[i] ? 'done' : value[i] !== null ? 'frontier' : 'unseen';
    };
    value[start] = 0;
    tones();
    snap(L.start, `Start the tree at ${nm(start)}`, 'Prim grows one tree. Each vertex outside it remembers the cheapest edge that connects it to the tree (its key). The cheapest key joins next.');
    for (let it = 0; it < n; it++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!inTree[i] && value[i] !== null && (u === -1 || value[i]! < value[u]!)) u = i;
      if (u === -1) {
        current = null;
        snap(L.stop, 'No connected vertex is left', `The vertices outside the tree (${g.names.filter((_, i) => !inTree[i]).join(', ')}) have no edge to it, so the graph is not connected.`);
        break;
      }
      inTree[u] = true;
      order.push(u);
      total += value[u]!;
      if (cand[u] !== null) { edgeTone[cand[u]!] = 'tree'; treeEdges.push(cand[u]!); }
      tones();
      nodeTone[u] = 'current';
      current = u;
      currentEdge = null;
      snap(L.add, it === 0 ? `Add ${nm(u)} to the tree` : `Add ${nm(u)} to the tree (edge ${nm(parent[u]!)}${dash}${nm(u)}, weight ${value[u]})`, it === 0 ? `${nm(u)} is the first vertex. The tree weight is 0.` : `${nm(u)} has the smallest key, ${value[u]}, among vertices outside the tree. The tree weight is now ${total}.`);
      for (const { v, w, e } of adj[u]) {
        currentEdge = e;
        looked++;
        if (!inTree[v] && (value[v] === null || w < value[v]!)) {
          const before = value[v];
          if (cand[v] !== null) edgeTone[cand[v]!] = 'skipped';
          cand[v] = e;
          edgeTone[e] = 'candidate';
          value[v] = w;
          parent[v] = u;
          updates++;
          tones();
          nodeTone[u] = 'current';
          snap(L.update, `Cheaper edge to ${nm(v)}: ${w}`, `${arcText(u, v)} has weight ${w}, which is less than ${inf(before)}, so ${nm(v)} now connects to the tree through ${nm(u)}.`);
        } else {
          snap(L.check, inTree[v] ? `${nm(v)} is already in the tree` : `No cheaper edge to ${nm(v)}`, inTree[v] ? `${nm(v)} is in the tree already, and joining it again would make a cycle.` : `${arcText(u, v)} has weight ${w}, which is not less than the current key ${value[v]}.`);
        }
      }
      currentEdge = null;
    }
    current = null;
    tones();
    snap(L.done, `Tree weight ${total}`, order.length === n ? `The tree connects all ${n} vertices with ${treeEdges.length} edges.` : `The tree covers only ${order.length} of ${n} vertices, because the graph is not connected.`, 'done');
    return finish(order.length);
  }

  // ------------------------------------------------------------------ Kruskal
  if (id === 'kruskal') {
    const L = LINES.kruskal;
    const p: number[] = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (p[x] === x ? x : (p[x] = find(p[x])));
    const root = (x: number): number => { while (p[x] !== x) x = p[x]; return x; };
    const refresh = () => { comp = p.map((_, i) => root(i)); };
    sorted = g.edges.map((_, i) => i).sort((a, b) => g.edges[a].w - g.edges[b].w || a - b);
    snap(L.sort, 'Sort the edges by weight', `Cheapest first. Edges of equal weight keep the order they were written in. Order: ${sorted.map((e) => `${nm(g.edges[e].from)}${dash}${nm(g.edges[e].to)} (${g.edges[e].w})`).join(', ')}.`);
    for (const e of sorted) {
      const { from, to, w } = g.edges[e];
      currentEdge = e;
      looked++;
      const a = find(from);
      const b = find(to);
      snap(L.find, `Edge ${nm(from)}${dash}${nm(to)} (weight ${w}): which components?`, `${nm(from)} is in the component of ${nm(a)} and ${nm(to)} is in the component of ${nm(b)}.`);
      if (a === b) {
        edgeTone[e] = 'skipped';
        snap(L.skip, `Skip ${nm(from)}${dash}${nm(to)}: it would make a cycle`, `Both ends are already connected through other edges, so adding this one only creates a cycle.`);
      } else {
        p[a] = b;
        refresh();
        edgeTone[e] = 'tree';
        treeEdges.push(e);
        total += w;
        nodeTone[from] = 'done';
        nodeTone[to] = 'done';
        snap(L.take, `Take ${nm(from)}${dash}${nm(to)} (weight ${w})`, `The ends are in different components, so this edge joins two trees. The two components merge. Total weight so far: ${total}.`);
      }
    }
    currentEdge = null;
    refresh();
    const trees = new Set(comp).size;
    snap(L.done, `Total weight ${total}`, trees === 1 ? `The chosen ${treeEdges.length} edges connect all ${n} vertices.` : `The graph is not connected, so the result is a forest of ${trees} trees.`, 'done');
    return finish(trees);
  }

  // ------------------------------------------------------------------ Topological sort (Kahn)
  const L = LINES.topo;
  const indeg: number[] = Array(n).fill(0);
  for (let u = 0; u < n; u++) for (const { v } of adj[u]) indeg[v]++;
  for (let i = 0; i < n; i++) value[i] = indeg[i];
  snap(L.count, 'Count the in-degree of every vertex', 'The in-degree is the number of edges pointing into a vertex. A vertex with in-degree 0 has nothing that must come before it.');
  const queue: number[] = [];
  for (let u = 0; u < n; u++) if (indeg[u] === 0) { queue.push(u); nodeTone[u] = 'frontier'; }
  frontier = [...queue];
  snap(L.seed, queue.length === 0 ? 'No vertex has in-degree 0' : `Queue the vertices with in-degree 0: ${queue.map(nm).join(', ')}`, queue.length === 0 ? 'Every vertex has something that must come before it, so there is a cycle.' : 'These can go first, in vertex order.');
  while (queue.length > 0) {
    const u = queue.shift()!;
    current = u;
    nodeTone[u] = 'current';
    frontier = [...queue];
    snap(L.take, `Take ${nm(u)} from the queue`, `${nm(u)} has no unfinished prerequisites left.`);
    order.push(u);
    snap(L.out, `Output ${nm(u)}`, `${nm(u)} is number ${order.length} in the order.`);
    for (const { v, e } of adj[u]) {
      currentEdge = e;
      edgeTone[e] = 'tree';
      value[v] = value[v]! - 1;
      if (value[v] === 0) {
        queue.push(v);
        nodeTone[v] = 'frontier';
        frontier = [...queue];
        snap(L.remove, `Remove ${arcText(u, v)}: ${nm(v)} reaches 0`, `${nm(v)} now has in-degree 0, so add it to the queue.`);
      } else {
        snap(L.remove, `Remove ${arcText(u, v)}: ${nm(v)} is down to ${value[v]}`, `${nm(v)} still waits for ${value[v]} more ${value[v] === 1 ? 'vertex' : 'vertices'}.`);
      }
    }
    currentEdge = null;
    nodeTone[u] = 'done';
  }
  current = null;
  if (order.length < n) {
    cycle = true;
    snap(L.cycle, `Cycle found: only ${order.length} of ${n} vertices ordered`, `${g.names.filter((_, i) => !order.includes(i)).join(', ')} can never reach in-degree 0 because they wait on each other (or on a cycle). A cycle means no valid order exists.`, 'done');
  } else {
    snap(L.done, 'A valid order was found', 'Every edge points from an earlier vertex to a later one in this order.', 'done');
  }
  return finish(order.length);
}

// ---------------------------------------------------------------------------------------------
// Answer text and registry

export const describeGraph = (id: GraphId, r: GraphResult, g: Graph, start: number): string => {
  const names = g.names;
  const list = (xs: readonly number[]) => xs.map((v) => names[v]).join(', ');
  const unreached = names.map((_, i) => i).filter((i) => !r.order.includes(i));
  switch (id) {
    case 'bfs':
    case 'dfs':
      return `Visit order: ${list(r.order)}${unreached.length ? `. ${list(unreached)} cannot be reached from ${names[start]}` : ''}`;
    case 'dijkstra':
    case 'bellman-ford':
      return r.negativeCycle
        ? `Negative cycle reachable from ${names[start]}: shortest distances do not exist`
        : `Shortest distances from ${names[start]}: ${names.map((nme, i) => `${nme} ${r.dist[i] === null ? '∞' : r.dist[i]}`).join(', ')}`;
    case 'prim':
      return `Minimum spanning tree weight ${r.total}${r.count < names.length ? `, covering only ${r.count} of ${names.length} vertices (the graph is not connected)` : ''}`;
    case 'kruskal':
      return r.count === 1 ? `Minimum spanning tree weight ${r.total}` : `Minimum spanning forest weight ${r.total}, with ${r.count} separate trees`;
    case 'topo':
      return r.cycle ? `Cycle found: only ${r.count} of ${names.length} vertices could be ordered` : `Order: ${list(r.order)}`;
  }
};

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  code: readonly string[];
  usesStart: boolean;
  usesWeights: boolean;
  /** Heading of the per-vertex number column, and of the frontier list if there is one. */
  valueLabel: string;
  frontierLabel: string | null;
}

export const ALGORITHMS: Readonly<Record<GraphId, AlgorithmInfo>> = {
  bfs: {
    name: 'BFS',
    summary: 'Breadth-first search visits the start, then everything one edge away, then two edges away, and so on, using a queue.',
    rule: 'Take the vertex at the front of the queue, visit it, and put every unseen neighbour at the back.',
    shortcut: 'Vertices come out in order of their distance in edges, so BFS finds shortest paths when every edge counts the same.',
    mistake: 'Marking a vertex as seen only when it leaves the queue. Mark it when it goes in, or it can be queued twice.',
    time: 'O(V + E)',
    code: BFS_CODE,
    usesStart: true,
    usesWeights: false,
    valueLabel: 'Level',
    frontierLabel: 'Queue (front first)',
  },
  dfs: {
    name: 'DFS',
    summary: 'Depth-first search follows one path as deep as it goes, then backs up and tries the next edge, using recursion.',
    rule: 'Visit the vertex, then for each neighbour in order, if it is unseen, search from it before moving on.',
    shortcut: 'The recursion is a stack: the path from the start to the current vertex is what is waiting.',
    mistake: 'Forgetting that DFS order depends on the order of the edges. Different edge order gives a different, equally valid result.',
    time: 'O(V + E)',
    code: DFS_CODE,
    usesStart: true,
    usesWeights: false,
    valueLabel: 'Visit number',
    frontierLabel: 'Current path',
  },
  dijkstra: {
    name: 'Dijkstra',
    summary: 'Finds the shortest distance from the start to every vertex when no weight is negative, by always finishing the closest unfinished vertex.',
    rule: 'Pick the unfinished vertex with the smallest distance. Its distance is final. Try to shorten each neighbour through it.',
    shortcut: 'A distance that was just finalised never changes, so the check dist[u] + w < dist[v] only ever helps unfinished vertices.',
    mistake: 'Using Dijkstra with a negative weight. The "final" distance can then be wrong. Use Bellman-Ford.',
    time: 'O(V²) with arrays (O((V + E) log V) with a priority queue)',
    code: DIJKSTRA_CODE,
    usesStart: true,
    usesWeights: true,
    valueLabel: 'Distance',
    frontierLabel: null,
  },
  'bellman-ford': {
    name: 'Bellman-Ford',
    summary: 'Shortest distances from the start even with negative weights, by relaxing every edge again and again, and it detects negative cycles.',
    rule: 'Repeat V rounds: for every edge u to v, if dist[u] + w is smaller than dist[v], update it. An update in round V means a negative cycle.',
    shortcut: 'If a whole round changes nothing, stop. A shortest path has at most V − 1 edges, so V − 1 rounds always suffice.',
    mistake: 'Forgetting that an undirected edge with a negative weight is already a negative cycle (go there and back).',
    time: 'O(V · E)',
    code: BELLMAN_FORD_CODE,
    usesStart: true,
    usesWeights: true,
    valueLabel: 'Distance',
    frontierLabel: null,
  },
  prim: {
    name: 'Prim',
    summary: 'Builds a minimum spanning tree by growing one tree from the start and always adding the cheapest edge that reaches a new vertex.',
    rule: 'Each outside vertex keeps the cheapest edge into the tree (its key). Add the vertex with the smallest key, then update its neighbours.',
    shortcut: 'A spanning tree of V vertices always has exactly V − 1 edges.',
    mistake: 'Confusing the key (one edge weight) with the distance in Dijkstra (a sum of weights).',
    time: 'O(V²) with arrays (O(E log V) with a priority queue)',
    code: PRIM_CODE,
    usesStart: true,
    usesWeights: true,
    valueLabel: 'Key',
    frontierLabel: null,
  },
  kruskal: {
    name: 'Kruskal',
    summary: 'Builds a minimum spanning tree by taking edges from cheapest to dearest, skipping any edge that would close a cycle.',
    rule: 'Sort the edges. Take an edge if its two ends are in different components, and merge the components.',
    shortcut: 'Two vertices are in the same component exactly when they have the same representative in the union-find structure.',
    mistake: 'Checking only whether the two vertices are already in the tree. Two vertices in different small trees are fine to join.',
    time: 'O(E log E) for the sort, plus almost O(E) for union-find',
    code: KRUSKAL_CODE,
    usesStart: false,
    usesWeights: true,
    valueLabel: 'Component',
    frontierLabel: 'Edges by weight',
  },
  topo: {
    name: 'Topological sort',
    summary: 'Puts the vertices of a directed graph in a line so every edge points forward, by repeatedly removing vertices with no incoming edges.',
    rule: 'Queue every vertex with in-degree 0. Output one, remove its edges (lower its neighbours\' in-degree), and queue any that reach 0.',
    shortcut: 'If not every vertex gets output, the leftover vertices lie on or after a cycle.',
    mistake: 'Expecting a unique answer. Usually several orders are valid. This page takes the lowest vertex number first.',
    time: 'O(V + E)',
    code: TOPO_CODE,
    usesStart: false,
    usesWeights: false,
    valueLabel: 'In-degree',
    frontierLabel: 'Queue (front first)',
  },
};
