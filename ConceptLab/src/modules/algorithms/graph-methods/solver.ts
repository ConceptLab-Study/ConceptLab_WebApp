import { GRec, adjacency, at, dash, edgeName, parseGraph, plural, strip, vertexOf, yesNo, type GMethod, type GTrace, type Graph, type Table } from './core';

/**
 * Ten more graph topics: Floyd-Warshall, union-find, bipartite check, bridges and cut vertices,
 * strongly connected components, maximum flow, A* on a grid, Dijkstra and Prim with a priority queue,
 * and DFS edge types. Pure TypeScript; each trace follows its C++ listing.
 */
const GRAPH_HINT = 'one edge per line: from to weight (weight is optional)';
const edgesField = (hint = GRAPH_HINT) => ({ label: 'Edges', hint, maxLength: 500, multiline: true, rows: 6 });
const INF = 1e15;
const cellText = (v: number) => (v >= INF / 2 ? '∞' : String(v));

/* ---------------------------------------------------------- Floyd-Warshall */

export const FLOYD_CODE = [
  'using Mat = vector<vector<long long>>;',
  'const long long INF = 1e15;',
  '',
  'Mat floyd(Mat d) {',
  '    int n = d.size();',
  '    for (int k = 0; k < n; k++)',
  '        for (int i = 0; i < n; i++)',
  '            for (int j = 0; j < n; j++)',
  '                if (d[i][k] < INF && d[k][j] < INF &&',
  '                    d[i][k] + d[k][j] < d[i][j])',
  '                    d[i][j] = d[i][k] + d[k][j];',
  '    return d;',
  '}',
];
export function floydMatrix(g: Graph): number[][] {
  const n = g.names.length;
  const d: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : INF)));
  for (const e of g.edges) { d[e.from][e.to] = Math.min(d[e.from][e.to], e.w); if (!g.directed) d[e.to][e.from] = Math.min(d[e.to][e.from], e.w); }
  return d;
}
function traceFloyd(g: Graph): GTrace {
  const n = g.names.length;
  if (n > 8) throw new RangeError('Floyd-Warshall: please use at most 8 vertices so the table fits');
  const C = FLOYD_CODE;
  const L = { fn: at(C, 'Mat floyd(Mat d)'), upd: at(C, 'd[i][j] = d[i][k] + d[k][j];'), ret: at(C, 'return d;') };
  const rec = new GRec(g, true);
  const d = floydMatrix(g);
  const table = (title: string, changed: boolean[][], hot: number[]): Table => ({ title, head: ['', ...g.names], rows: d.map((row, i) => [g.names[i], ...row.map((v, j) => cellText(v) + (changed[i]?.[j] ? '*' : ''))]), hot });
  const none = d.map((r) => r.map(() => false));
  rec.snap(L.fn, 'Start: direct edges only', `d[i][j] begins as the weight of the edge i→j, 0 on the diagonal and ∞ where there is no edge. Each round k then asks, for every pair (i, j): is it shorter to go i → k → j than the best known way? After round k, every path that stops only at vertices ${g.names[0]}..${g.names[n - 1]} up to k is accounted for.`, { table: table('Distances at the start', none, []) });
  for (let k = 0; k < n; k++) {
    rec.nodeTone = g.names.map((_, v) => (v === k ? 'current' : v < k ? 'done' : 'unseen'));
    const changed = d.map((r) => r.map(() => false));
    const notes: string[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (d[i][k] < INF && d[k][j] < INF && d[i][k] + d[k][j] < d[i][j]) {
        notes.push(`${g.names[i]}→${g.names[j]}: ${cellText(d[i][j])} becomes ${d[i][k]} + ${d[k][j]} = ${d[i][k] + d[k][j]}`);
        d[i][j] = d[i][k] + d[k][j]; changed[i][j] = true;
      }
    }
    rec.snap(L.upd, `Round ${k + 1}: allow ${g.names[k]} as a stop`, notes.length === 0 ? `Going through ${g.names[k]} does not shorten any pair, so nothing changes. Cells that change are marked *.` : `Going through ${g.names[k]} shortens ${plural(notes.length, 'pair')} (marked *): ${notes.slice(0, 4).join('; ')}${notes.length > 4 ? `; and ${notes.length - 4} more` : ''}.`, { table: table(`After round ${k + 1} (${g.names[k]} allowed as a stop, * = changed)`, changed, [k]) });
  }
  rec.nodeTone = g.names.map(() => 'done');
  const neg = d.map((_, i) => i).filter((i) => d[i][i] < 0);
  const final = d.flatMap((r) => r.map((v) => (v >= INF / 2 ? 'INF' : String(v))));
  rec.snap(L.ret, neg.length ? 'Negative cycle found' : 'All shortest distances found', neg.length ? `A vertex whose distance to itself is below 0 lies on a cycle whose total weight is negative (${neg.map((i) => g.names[i]).join(', ')}). Going round it again and again keeps lowering distances, so shortest paths through it do not exist and the table is not meaningful.` : `Row i, column j is the shortest distance from ${g.names[0]}-style vertex i to j (∞ means no path). One table gives all ${n * n} answers, in O(n³).`, { table: table('Shortest distances between every pair', none, []), end: true });
  return rec.done({ answer: neg.length ? `Negative cycle through ${neg.map((i) => g.names[i]).join(', ')}` : `All-pairs distances done for ${plural(n, 'vertex')}${d.flat().some((v) => v >= INF / 2) ? ' (∞ = no path)' : ''}`, final });
}

/* -------------------------------------------------------------- union-find */

export const DSU_CODE = [
  'struct DSU {',
  '    vector<int> p, sz;',
  '    DSU(int n) : p(n), sz(n, 1) {',
  '        iota(p.begin(), p.end(), 0);',
  '    }',
  '    int find(int x) {',
  '        if (p[x] != x) p[x] = find(p[x]);',
  '        return p[x];',
  '    }',
  '    bool unite(int a, int b) {',
  '        a = find(a);',
  '        b = find(b);',
  '        if (a == b) return false;',
  '        if (sz[a] < sz[b]) swap(a, b);',
  '        p[b] = a;',
  '        sz[a] += sz[b];',
  '        return true;',
  '    }',
  '};',
];
function traceDsu(g: Graph): GTrace {
  const n = g.names.length;
  const C = DSU_CODE;
  const L = { init: at(C, 'iota('), find: at(C, 'a = find(a);'), same: at(C, 'if (a == b) return false;'), link: at(C, 'p[b] = a;') };
  const rec = new GRec({ ...g, directed: false }, false);
  const p = g.names.map((_, i) => i), sz = g.names.map(() => 1);
  const find = (x: number): number => { if (p[x] !== x) p[x] = find(p[x]); return p[x]; };
  const chain = (x: number) => { const c = [x]; while (p[c[c.length - 1]] !== c[c.length - 1]) c.push(p[c[c.length - 1]]); return c; };
  const setsOf = () => { const m = new Map<number, string[]>(); g.names.forEach((nm, v) => { const r = chain(v).at(-1) as number; m.set(r, [...(m.get(r) ?? []), nm]); }); return m; };
  const tbl = (title: string, hot: number[]): Table => ({ title, head: ['Vertex', 'Parent', 'Size (roots)', 'Set'], rows: g.names.map((nm, v) => [nm, g.names[p[v]], p[v] === v ? String(sz[v]) : '–', `{${(setsOf().get(chain(v).at(-1) as number) ?? []).join(',')}}`]), hot });
  const facts = (cyc: number) => [{ label: 'Sets', value: String(setsOf().size) }, { label: 'Edges that closed a cycle', value: String(cyc) }];
  rec.snap(L.init, `${plural(n, 'vertex')}, each alone`, `Every vertex starts as the parent of itself, in a set of size 1. Each edge now says "these two belong together": find the leader (root) of each side; if the leaders differ, join the two sets; if they are the same, the edge would close a cycle.`, { table: tbl('Parent of every vertex', []), facts: facts(0) });
  let cycles = 0;
  g.edges.forEach((e, i) => {
    const ca = chain(e.from), cb = chain(e.to);
    const ra = ca.at(-1) as number, rb = cb.at(-1) as number;
    const before = p.slice();
    find(e.from); find(e.to);
    const compressed = g.names.map((_, v) => v).filter((v) => p[v] !== before[v]);
    const path = (c: number[]) => c.map((v) => g.names[v]).join(' → ');
    const note = compressed.length ? ` Path compression: ${compressed.map((v) => `${g.names[v]} now points straight at ${g.names[p[v]]}`).join(', ')}.` : '';
    if (ra === rb) {
      cycles++; rec.edgeTone[i] = 'skipped';
      rec.snap(L.same, `${edgeName(g, i)}: already together`, `find(${g.names[e.from]}) = ${g.names[ra]} (${path(ca)}) and find(${g.names[e.to]}) = ${g.names[rb]} (${path(cb)}). Same leader, so ${g.names[e.from]} and ${g.names[e.to]} are already connected: this edge closes a cycle and nothing is joined.${note}`, { edge: i, table: tbl('Parent of every vertex', compressed), facts: facts(cycles) });
    } else {
      let a = ra, b = rb;
      if (sz[a] < sz[b]) [a, b] = [b, a];
      p[b] = a; sz[a] += sz[b]; rec.edgeTone[i] = 'tree';
      rec.snap(L.link, `${edgeName(g, i)}: join the sets`, `find(${g.names[e.from]}) = ${g.names[ra]} (${path(ca)}) and find(${g.names[e.to]}) = ${g.names[rb]} (${path(cb)}). Different leaders, so the sets are joined: the smaller set (leader ${g.names[b]}, size ${sz[a] - sz[b]}) hangs under the larger one (leader ${g.names[a]}). New size ${sz[a]}.${note}`, { edge: i, table: tbl('Parent of every vertex', [b, ...compressed]), facts: facts(cycles) });
    }
  });
  const roots = g.names.map((_, v) => find(v));
  const sets = setsOf();
  rec.snap(L.link, `${plural(sets.size, 'set')} at the end`, `The groups are ${[...sets.values()].map((s) => `{${s.join(', ')}}`).join(', ')}. ${cycles === 0 ? 'No edge closed a cycle, so the graph is a forest.' : `${plural(cycles, 'edge')} closed a cycle.`} With path compression and joining small under large, each find costs almost O(1) (the inverse Ackermann function).`, { table: tbl('Parent of every vertex', []), facts: facts(cycles), end: true });
  return rec.done({ answer: `${plural(sets.size, 'connected set')}: ${[...sets.values()].map((s) => `{${s.join(', ')}}`).join(' ')}; ${plural(cycles, 'edge')} closed a cycle`, final: [...roots.map(String), String(cycles)] });
}

/* ---------------------------------------------------------------- bipartite */

export const BIP_CODE = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'bool bipartite(const Graph& g, VI& colour, int& bu, int& bv) {',
  '    int n = g.size();',
  '    colour.assign(n, -1);',
  '    for (int s = 0; s < n; s++) {',
  '        if (colour[s] != -1) continue;',
  '        colour[s] = 0;',
  '        queue<int> q;',
  '        q.push(s);',
  '        while (!q.empty()) {',
  '            int u = q.front();',
  '            q.pop();',
  '            for (auto [v, w] : g[u]) {',
  '                if (colour[v] == -1) {',
  '                    colour[v] = 1 - colour[u];',
  '                    q.push(v);',
  '                } else if (colour[v] == colour[u]) {',
  '                    bu = u;',
  '                    bv = v;',
  '                    return false;',
  '                }',
  '            }',
  '        }',
  '    }',
  '    return true;',
  '}',
];
function traceBipartite(g: Graph): GTrace {
  const n = g.names.length;
  const C = BIP_CODE;
  const L = { start: at(C, 'colour[s] = 0;'), paint: at(C, 'colour[v] = 1 - colour[u];'), bad: at(C, 'bu = u;'), ok: at(C, 'return true;') };
  const rec = new GRec(g, false);
  const adj = adjacency(g);
  const colour = g.names.map(() => -1);
  const side = (c: number) => (c === 0 ? 'A' : 'B');
  const show = () => { rec.nodeTone = colour.map((c) => (c === -1 ? 'unseen' : c === 0 ? 'current' : 'done')); rec.labels = colour.map((c) => (c === -1 ? '' : `side ${side(c)}`)); };
  const q: number[] = [];
  const qs = () => [strip('Queue (front first)', q.map((v) => g.names[v]))];
  let bad: [number, number, number] | null = null;
  rec.snap(L.start, 'Two-colour the graph', `A graph is bipartite when its vertices can be split into two sides A and B so every edge joins A to B. Walk the graph; each newly found neighbour gets the opposite side of the vertex it was found from. If an edge ever joins two vertices of the same side, the graph is not bipartite (it contains an odd cycle).`, { strips: qs() });
  outer: for (let s = 0; s < n; s++) {
    if (colour[s] !== -1) continue;
    colour[s] = 0; q.push(s); show();
    rec.snap(L.start, `Start at ${g.names[s]}, side A`, `${g.names[s]} has not been reached yet, so it starts a new part of the graph (the graph may be in several pieces). Give it side A.`, { strips: qs() });
    while (q.length) {
      const u = q.shift() as number;
      for (const { v, e } of adj[u]) {
        if (colour[v] === -1) {
          colour[v] = 1 - colour[u]; q.push(v); rec.edgeTone[e] = 'tree'; show();
          rec.snap(L.paint, `${g.names[v]} gets side ${side(colour[v])}`, `${g.names[v]} is a new neighbour of ${g.names[u]} (side ${side(colour[u])}), so it takes the opposite side ${side(colour[v])}.`, { edge: e, strips: qs() });
        } else if (colour[v] === colour[u]) {
          bad = [u, v, e]; rec.edgeTone[e] = 'skipped'; show();
          rec.snap(L.bad, `${edgeName(g, e)} joins two vertices on side ${side(colour[u])}`, `${g.names[u]} and ${g.names[v]} already have the same side ${side(colour[u])}, but they are joined by an edge. No way to split the vertices into two sides exists: the graph has an odd cycle.`, { edge: e, strips: qs() });
          break outer;
        }
      }
    }
  }
  if (!bad) rec.snap(L.ok, 'Bipartite', `Every edge joins side A to side B. A = {${g.names.filter((_, v) => colour[v] === 0).join(', ')}}, B = {${g.names.filter((_, v) => colour[v] === 1).join(', ')}}.`, { strips: qs(), end: true });
  else rec.steps[rec.steps.length - 1].state.status = 'done';
  const b = bad as [number, number, number] | null;
  return rec.done(b ? { answer: `Not bipartite: ${g.names[b[0]]} and ${g.names[b[1]]} are joined but have the same side`, final: ['no', String(b[0]), String(b[1])] } : { answer: `Bipartite: A = {${g.names.filter((_, v) => colour[v] === 0).join(', ')}}, B = {${g.names.filter((_, v) => colour[v] === 1).join(', ')}}`, final: ['yes', ...colour.map(String)] });
}

/* ------------------------------------------------- bridges and cut vertices */

export const BRIDGE_CODE = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'int timer = 0;',
  'VI disc, low, cut;',
  'vector<pair<int, int>> bridges;',
  '',
  'void dfs(const Graph& g, int u, int parent) {',
  '    disc[u] = low[u] = ++timer;',
  '    int children = 0;',
  '    for (auto [v, w] : g[u]) {',
  '        if (v == parent) continue;',
  '        if (disc[v]) {',
  '            low[u] = min(low[u], disc[v]);',
  '        } else {',
  '            children++;',
  '            dfs(g, v, u);',
  '            low[u] = min(low[u], low[v]);',
  '            if (low[v] > disc[u])',
  '                bridges.push_back({u, v});',
  '            if (parent != -1 && low[v] >= disc[u])',
  '                cut[u] = 1;',
  '        }',
  '    }',
  '    if (parent == -1 && children > 1) cut[u] = 1;',
  '}',
  '',
  'void findBridges(const Graph& g) {',
  '    int n = g.size();',
  '    timer = 0;',
  '    disc.assign(n, 0);',
  '    low.assign(n, 0);',
  '    cut.assign(n, 0);',
  '    bridges.clear();',
  '    for (int s = 0; s < n; s++)',
  '        if (!disc[s]) dfs(g, s, -1);',
  '}',
];
function traceBridges(g: Graph): GTrace {
  const n = g.names.length;
  if (n > 10) throw new RangeError('Bridges: please use at most 10 vertices');
  const C = BRIDGE_CODE;
  const L = { enter: at(C, 'disc[u] = low[u] = ++timer;'), back: at(C, 'low[u] = min(low[u], disc[v]);'), ret: at(C, 'low[u] = min(low[u], low[v]);'), bridge: at(C, 'bridges.push_back({u, v});'), cut: at(C, 'cut[u] = 1;'), root: at(C, 'if (parent == -1 && children > 1)'), end: at(C, 'if (!disc[s]) dfs(g, s, -1);') };
  const rec = new GRec(g, false);
  const adj = adjacency(g);
  const disc = g.names.map(() => 0), low = g.names.map(() => 0), cut = g.names.map(() => false);
  const bridges: [number, number, number][] = [];
  let timer = 0;
  const lab = () => g.names.map((_, v) => (disc[v] ? `${disc[v]}/${low[v]}${cut[v] ? ' cut' : ''}` : ''));
  const tbl = (hot: number[]): Table => ({ title: 'Discovery time and low value (the earliest time reachable going down then back up one edge)', head: ['Vertex', 'disc', 'low', 'Cut vertex'], rows: g.names.map((nm, v) => [nm, disc[v] ? String(disc[v]) : '–', disc[v] ? String(low[v]) : '–', cut[v] ? 'yes' : 'no']), hot });
  const snap = (line: number, a: string, e: string, hot: number[], edge: number | null = null) => { rec.labels = lab(); rec.snap(line, a, e, { edge, table: tbl(hot) }); };
  snap(L.end, 'Find the edges that hold the graph together', `A bridge is an edge whose removal splits the graph; a cut vertex is a vertex whose removal does. A depth-first walk numbers vertices in the order found (disc) and tracks low: the smallest disc reachable from a vertex's subtree using tree edges downwards and at most one edge back up. The label under each vertex is disc/low.`, []);
  const dfs = (u: number, parent: number) => {
    disc[u] = low[u] = ++timer; rec.nodeTone[u] = 'current';
    let children = 0;
    snap(L.enter, `Enter ${g.names[u]}: disc = low = ${disc[u]}`, `${g.names[u]} is reached ${timer === 1 ? 'first' : `as vertex number ${timer}`}. Its disc is ${disc[u]}, and low starts equal to disc.`, [u]);
    for (const { v, e } of adj[u]) {
      if (v === parent) continue;
      if (disc[v]) {
        const old = low[u]; low[u] = Math.min(low[u], disc[v]); rec.edgeTone[e] = 'candidate';
        snap(L.back, `Back edge ${edgeName(g, e)}: low[${g.names[u]}] = ${low[u]}`, `${g.names[v]} was already visited (disc ${disc[v]}), so this edge goes back up the tree and gives a second way around. low[${g.names[u]}] ${low[u] < old ? `drops from ${old} to ${low[u]}` : `stays ${old}`}.`, [u], e);
      } else {
        children++; rec.edgeTone[e] = 'tree';
        dfs(v, u);
        rec.nodeTone[u] = 'current';
        const old = low[u]; low[u] = Math.min(low[u], low[v]);
        const isBridge = low[v] > disc[u];
        const isCut = parent !== -1 && low[v] >= disc[u];
        if (isBridge) { bridges.push([u, v, e]); rec.edgeTone[e] = 'skipped'; }
        if (isCut) cut[u] = true;
        snap(isBridge ? L.bridge : isCut ? L.cut : L.ret, `Back at ${g.names[u]} from ${g.names[v]}: low[${g.names[v]}] = ${low[v]}`, `The subtree of ${g.names[v]} reaches no higher than time ${low[v]}. ${isBridge ? `That is above ${g.names[u]}'s own time ${disc[u]}, so nothing under ${g.names[v]} connects back past ${g.names[u]}: the edge ${edgeName(g, e)} is a bridge (shown dashed red).` : `That is not above ${g.names[u]} (disc ${disc[u]}), so the edge ${edgeName(g, e)} lies on a cycle and is not a bridge.`} ${isCut ? `Since low[${g.names[v]}] ≥ disc[${g.names[u]}], removing ${g.names[u]} would cut off ${g.names[v]}'s subtree: ${g.names[u]} is a cut vertex.` : ''} low[${g.names[u]}] ${low[u] < old ? `becomes ${low[u]}` : `stays ${old}`}.`, [u, v], e);
      }
    }
    if (parent === -1 && children > 1) { cut[u] = true; snap(L.root, `${g.names[u]} is a cut vertex (root with ${children} children)`, `${g.names[u]} started this walk and has ${children} separate subtrees below it, with no edge between them. Removing it would split them apart, so the root is a cut vertex when it has more than one child.`, [u]); }
    rec.nodeTone[u] = 'done';
  };
  for (let s = 0; s < n; s++) if (!disc[s]) dfs(s, -1);
  const brs = bridges.map(([u, v]) => [Math.min(u, v), Math.max(u, v)] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cuts = cut.map((c, v) => (c ? v : -1)).filter((v) => v >= 0);
  snap(L.end, `${plural(brs.length, 'bridge')}, ${plural(cuts.length, 'cut vertex')}`, `Bridges: ${brs.map(([a, b]) => `${g.names[a]}–${g.names[b]}`).join(', ') || 'none'}. Cut vertices: ${cuts.map((v) => g.names[v]).join(', ') || 'none'}. One walk, O(V + E).`, []);
  rec.steps[rec.steps.length - 1].state.status = 'done';
  return rec.done({ answer: `Bridges: ${brs.map(([a, b]) => `${g.names[a]}–${g.names[b]}`).join(', ') || 'none'}. Cut vertices: ${cuts.map((v) => g.names[v]).join(', ') || 'none'}`, final: [...brs.map(([a, b]) => `${a}-${b}`), '|', ...cuts.map(String)] });
}

/* --------------------------------------------- strongly connected components */

export const SCC_CODE = [
  'using VI = vector<int>;',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'VI order, comp;',
  '',
  'void dfs1(const Graph& g, int u, VI& seen) {',
  '    seen[u] = 1;',
  '    for (auto [v, w] : g[u])',
  '        if (!seen[v]) dfs1(g, v, seen);',
  '    order.push_back(u);',
  '}',
  '',
  'void dfs2(const Graph& r, int u, int c) {',
  '    comp[u] = c;',
  '    for (auto [v, w] : r[u])',
  '        if (comp[v] == -1) dfs2(r, v, c);',
  '}',
  '',
  'int scc(const Graph& g) {',
  '    int n = g.size();',
  '    Graph r(n);',
  '    for (int u = 0; u < n; u++)',
  '        for (auto [v, w] : g[u]) r[v].push_back({u, w});',
  '    VI seen(n, 0);',
  '    order.clear();',
  '    for (int u = 0; u < n; u++)',
  '        if (!seen[u]) dfs1(g, u, seen);',
  '    comp.assign(n, -1);',
  '    int c = 0;',
  '    for (int i = n - 1; i >= 0; i--)',
  '        if (comp[order[i]] == -1) dfs2(r, order[i], c++);',
  '    return c;',
  '}',
];
function traceScc(g: Graph): GTrace {
  const n = g.names.length;
  const C = SCC_CODE;
  const L = { fin: at(C, 'order.push_back(u);'), rev: at(C, 'r[v].push_back({u, w});'), first: at(C, 'if (!seen[u]) dfs1(g, u, seen);'), assign: at(C, 'comp[u] = c;'), second: at(C, 'dfs2(r, order[i], c++);'), ret: at(C, 'return c;') };
  const rec = new GRec(g, false);
  const adj = adjacency(g);
  const radj: number[][] = g.names.map(() => []);
  for (let u = 0; u < n; u++) for (const { v } of adj[u]) radj[v].push(u);
  const order: number[] = [];
  const comp = g.names.map(() => -1);
  const seen = g.names.map(() => false);
  const tbl = (hot: number[]): Table => ({ title: 'Finish order and component of each vertex', head: ['Vertex', 'Finish position', 'Component'], rows: g.names.map((nm, v) => [nm, order.includes(v) ? String(order.indexOf(v) + 1) : '–', comp[v] >= 0 ? String(comp[v] + 1) : '–']), hot });
  const ostrip = () => [strip('Finish order (first finished on the left)', order.map((v) => g.names[v]))];
  rec.snap(L.rev, 'Kosaraju: two passes', `A strongly connected component is a group of vertices that can all reach each other. Pass 1: walk the graph depth-first and note the order in which vertices finish. Pass 2: walk the reversed graph (every edge turned around), starting from the vertex that finished last; each walk finds exactly one component, because reversed edges cannot leave a component.`, { strips: ostrip(), table: tbl([]) });
  const dfs1 = (u: number) => {
    seen[u] = true; rec.nodeTone[u] = 'current';
    for (const { v, e } of adj[u]) if (!seen[v]) { rec.edgeTone[e] = 'tree'; dfs1(v); rec.nodeTone[u] = 'current'; }
    order.push(u); rec.nodeTone[u] = 'done';
    rec.snap(L.fin, `${g.names[u]} finishes (number ${order.length})`, `Everything reachable from ${g.names[u]} that was not seen before has been explored, so ${g.names[u]} is finished. It is number ${order.length} in the finish order.`, { strips: ostrip(), table: tbl([u]) });
  };
  for (let u = 0; u < n; u++) if (!seen[u]) dfs1(u);
  rec.nodeTone = g.names.map(() => 'unseen'); rec.edgeTone = g.edges.map(() => 'idle');
  rec.snap(L.second, 'Pass 2: reverse every edge', `Pass 1 is done. The vertices are taken from the end of the finish order, ${[...order].reverse().map((v) => g.names[v]).join(', ')}. For each one that has no component yet, a walk on the reversed graph collects its whole component.`, { strips: ostrip(), table: tbl([]) });
  let c = 0;
  const dfs2 = (u: number) => {
    comp[u] = c; rec.nodeTone[u] = 'done';
    rec.labels = comp.map((x) => (x >= 0 ? `#${x + 1}` : ''));
    rec.snap(L.assign, `${g.names[u]} joins component ${c + 1}`, `${g.names[u]} was reached by the reversed-graph walk that started a new component, so it belongs to component ${c + 1}.`, { strips: ostrip(), table: tbl([u]) });
    for (const v of radj[u]) if (comp[v] === -1) dfs2(v);
  };
  for (let i = n - 1; i >= 0; i--) if (comp[order[i]] === -1) { rec.nodeTone[order[i]] = 'current'; dfs2(order[i]); c++; }
  const groups = Array.from({ length: c }, (_, k) => g.names.filter((_, v) => comp[v] === k));
  rec.snap(L.ret, `${plural(c, 'component')}`, `The components are ${groups.map((s) => `{${s.join(', ')}}`).join(', ')}. ${c === 1 ? 'Every vertex can reach every other: the graph is strongly connected.' : 'Shrinking each group to one point leaves a graph with no cycles.'} Two passes, O(V + E).`, { strips: ostrip(), table: tbl([]), end: true });
  return rec.done({ answer: `${plural(c, 'strongly connected component')}: ${groups.map((s) => `{${s.join(', ')}}`).join(' ')}`, final: comp.map(String) });
}

/* ---------------------------------------------------------------- max flow */

export const FLOW_CODE = [
  'using VI = vector<int>;',
  '',
  'struct E { int to, cap; };',
  'vector<E> es;',
  'vector<VI> adj;',
  '',
  'void addEdge(int u, int v, int c) {',
  '    adj[u].push_back(es.size());',
  '    es.push_back({v, c});',
  '    adj[v].push_back(es.size());',
  '    es.push_back({u, 0});',
  '}',
  '',
  'int maxflow(int s, int t) {',
  '    int flow = 0;',
  '    for (;;) {',
  '        VI from(adj.size(), -1);',
  '        queue<int> q;',
  '        q.push(s);',
  '        while (!q.empty() && from[t] == -1) {',
  '            int u = q.front();',
  '            q.pop();',
  '            for (int id : adj[u]) {',
  '                int v = es[id].to;',
  '                if (es[id].cap > 0 && from[v] == -1 && v != s) {',
  '                    from[v] = id;',
  '                    q.push(v);',
  '                }',
  '            }',
  '        }',
  '        if (from[t] == -1) break;',
  '        int b = INT_MAX;',
  '        for (int v = t; v != s; v = es[from[v] ^ 1].to)',
  '            b = min(b, es[from[v]].cap);',
  '        for (int v = t; v != s; v = es[from[v] ^ 1].to) {',
  '            es[from[v]].cap -= b;',
  '            es[from[v] ^ 1].cap += b;',
  '        }',
  '        flow += b;',
  '    }',
  '    return flow;',
  '}',
];
function traceFlow(g: Graph, s: number, t: number): GTrace {
  if (s === t) throw new Error('Source and sink: choose two different vertices');
  for (const e of g.edges) if (e.w < 0) throw new Error(`Capacity of ${g.names[e.from]}→${g.names[e.to]} is negative. Capacities must be 0 or more`);
  const n = g.names.length;
  const C = FLOW_CODE;
  const L = { bfs: at(C, 'from[v] = id;'), stop: at(C, 'if (from[t] == -1) break;'), bott: at(C, 'int b = INT_MAX;'), push: at(C, 'es[from[v]].cap -= b;'), flow: at(C, 'flow += b;') };
  const rec = new GRec(g, true);
  const es: { to: number; cap: number }[] = [];
  const adj: number[][] = g.names.map(() => []);
  g.edges.forEach((e) => { adj[e.from].push(es.length); es.push({ to: e.to, cap: e.w }); adj[e.to].push(es.length); es.push({ to: e.from, cap: 0 }); });
  const nm = (v: number) => g.names[v];
  let flow = 0;
  const flowOn = (i: number) => g.edges[i].w - es[2 * i].cap;
  const tbl = (title: string, hot: number[]): Table => ({ title, head: ['Edge', 'Flow', 'Capacity', 'Room left'], rows: g.edges.map((e, i) => [`${nm(e.from)}→${nm(e.to)}`, String(flowOn(i)), String(e.w), String(es[2 * i].cap)]), hot });
  const sync = () => g.edges.forEach((_, i) => { rec.edgeTone[i] = flowOn(i) > 0 ? 'tree' : 'idle'; });
  rec.nodeTone[s] = 'current'; rec.nodeTone[t] = 'done';
  rec.snap(L.bfs, `Flow from ${nm(s)} to ${nm(t)}`, `Each edge has a capacity (the number on it): the most that can flow along it. The goal is the largest total flow from the source ${nm(s)} to the sink ${nm(t)}. Repeat: find a path with room left (shortest first, found by BFS), push as much as the tightest edge allows, and note that the flow can later be undone by pushing back along an edge (the reverse edge).`, { table: tbl('Flow on each edge', []), facts: [{ label: 'Flow so far', value: '0' }] });
  let rounds = 0;
  for (;;) {
    const from = g.names.map(() => -1);
    const q = [s];
    while (q.length && from[t] === -1) {
      const u = q.shift() as number;
      for (const id of adj[u]) { const v = es[id].to; if (es[id].cap > 0 && from[v] === -1 && v !== s) { from[v] = id; q.push(v); } }
    }
    if (from[t] === -1) {
      const reach = g.names.map((_, v) => v === s || from[v] !== -1);
      const cutEdges = g.edges.map((e, i) => [e, i] as const).filter(([e]) => reach[e.from] && !reach[e.to]);
      rec.nodeTone = reach.map((r) => (r ? 'frontier' : 'unseen')); rec.nodeTone[s] = 'current'; rec.nodeTone[t] = 'done';
      sync();
      rec.snap(L.stop, 'No path with room left: done', `The search from ${nm(s)} cannot reach ${nm(t)} any more. The vertices it can still reach are {${g.names.filter((_, v) => reach[v]).join(', ')}}. Every edge from that group to the rest is full: ${cutEdges.map(([e]) => `${nm(e.from)}→${nm(e.to)} (${e.w})`).join(' + ') || 'none'} = ${cutEdges.reduce((a, [e]) => a + e.w, 0)}. That equals the flow, ${flow}: the max-flow min-cut theorem says no flow can be larger than the smallest such cut.`, { table: tbl('Final flow on each edge', []), facts: [{ label: 'Max flow', value: String(flow) }], end: true });
      break;
    }
    rounds++;
    const path: number[] = [];
    for (let v = t; v !== s; v = es[from[v] ^ 1].to) path.unshift(from[v]);
    const b = Math.min(...path.map((id) => es[id].cap));
    sync();
    path.forEach((id) => { rec.edgeTone[id >> 1] = 'candidate'; });
    const desc = path.map((id) => (id & 1 ? `${nm(es[id].to)}←${nm(es[id ^ 1].to)} (undo)` : `${nm(es[id ^ 1].to)}→${nm(es[id].to)}`)).join(', ');
    rec.snap(L.bott, `Path ${rounds}: bottleneck ${b}`, `BFS found a path with room left: ${desc}. Room left on each step: ${path.map((id) => es[id].cap).join(', ')}. The smallest, ${b}, limits the whole path, so ${b} units can be pushed.`, { table: tbl('Flow on each edge', path.map((id) => id >> 1)), facts: [{ label: 'Flow so far', value: String(flow) }, { label: 'Pushing', value: String(b) }] });
    for (const id of path) { es[id].cap -= b; es[id ^ 1].cap += b; }
    flow += b;
    sync();
    rec.snap(L.flow, `Flow is now ${flow}`, `${b} units were pushed along the path: every forward edge on it lost ${b} of room, and its reverse edge gained ${b} (so the push can be undone later). Total flow ${flow}.`, { table: tbl('Flow on each edge', path.map((id) => id >> 1)), facts: [{ label: 'Flow so far', value: String(flow) }] });
  }
  void n;
  return rec.done({ answer: `Maximum flow from ${nm(s)} to ${nm(t)} is ${flow}`, final: [String(flow)] });
}

/* ------------------------------------------------------------------- A* */

export const ASTAR_CODE = [
  'struct P { int r, c; };',
  '',
  'int astar(vector<string> grid, int& expanded) {',
  '    int R = grid.size(), C = grid[0].size();',
  '    P s{0, 0}, t{0, 0};',
  '    for (int r = 0; r < R; r++)',
  '        for (int c = 0; c < C; c++) {',
  '            if (grid[r][c] == \'S\') s = {r, c};',
  '            if (grid[r][c] == \'G\') t = {r, c};',
  '        }',
  '    const int INF = 1e9;',
  '    vector<vector<int>> g(R, vector<int>(C, INF));',
  '    vector<vector<int>> st(R, vector<int>(C, 0));',
  '    auto h = [&](int r, int c) {',
  '        return abs(r - t.r) + abs(c - t.c);',
  '    };',
  '    auto f = [&](int r, int c) { return g[r][c] + h(r, c); };',
  '    auto better = [&](int a, int b, int c, int d) {',
  '        return f(a, b) < f(c, d) ||',
  '               (f(a, b) == f(c, d) && h(a, b) < h(c, d));',
  '    };',
  '    g[s.r][s.c] = 0;',
  '    st[s.r][s.c] = 1;   // 0 new, 1 open, 2 closed',
  '    expanded = 0;',
  '    for (;;) {',
  '        int br = -1, bc = -1;',
  '        for (int r = 0; r < R; r++)',
  '            for (int c = 0; c < C; c++)',
  '                if (st[r][c] == 1 &&',
  '                    (br == -1 || better(r, c, br, bc)))',
  '                    br = r, bc = c;',
  '        if (br == -1) return -1;',
  '        st[br][bc] = 2;',
  '        expanded++;',
  '        if (br == t.r && bc == t.c) return g[br][bc];',
  '        int dr[4] = {-1, 0, 1, 0}, dc[4] = {0, 1, 0, -1};',
  '        for (int d = 0; d < 4; d++) {',
  '            int nr = br + dr[d], nc = bc + dc[d];',
  '            if (nr < 0 || nc < 0 || nr >= R || nc >= C) continue;',
  '            if (grid[nr][nc] == \'#\' || st[nr][nc] == 2) continue;',
  '            if (g[br][bc] + 1 < g[nr][nc]) {',
  '                g[nr][nc] = g[br][bc] + 1;',
  '                st[nr][nc] = 1;',
  '            }',
  '        }',
  '    }',
  '}',
];
export const MAX_GRID_ROWS = 7, MAX_GRID_COLS = 9;
export function parseGrid(text: string): { rows: string[]; s: [number, number]; t: [number, number] } {
  const rows = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (rows.length === 0) throw new Error('Grid: draw at least one row, for example "S..#" and "..#G"');
  if (rows.length > MAX_GRID_ROWS) throw new RangeError(`Grid: please use at most ${MAX_GRID_ROWS} rows`);
  const w = rows[0].length;
  if (w > MAX_GRID_COLS) throw new RangeError(`Grid: please use at most ${MAX_GRID_COLS} columns`);
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`Grid: row ${i + 1} has ${r.length} cells but row 1 has ${w}`);
    const bad = [...r].find((ch) => !'.#SG'.includes(ch));
    if (bad) throw new Error(`Grid: row ${i + 1} contains "${bad}". Use . for open, # for wall, S for start and G for goal`);
  });
  const find = (ch: string) => { const hits: [number, number][] = []; rows.forEach((r, i) => [...r].forEach((c, j) => { if (c === ch) hits.push([i, j]); })); if (hits.length !== 1) throw new Error(`Grid: it needs exactly one ${ch === 'S' ? 'S (start)' : 'G (goal)'}, found ${hits.length}`); return hits[0]; };
  return { rows, s: find('S'), t: find('G') };
}
function traceAstar(text: string): GTrace {
  const { rows, s, t } = parseGrid(text);
  const R = rows.length, Cn = rows[0].length;
  const C = ASTAR_CODE;
  const L = { init: at(C, 'g[s.r][s.c] = 0;'), pick: at(C, 'br = r, bc = c;'), none: at(C, 'if (br == -1) return -1;'), close: at(C, 'st[br][bc] = 2;'), goal: at(C, 'if (br == t.r && bc == t.c) return'), relax: at(C, 'g[nr][nc] = g[br][bc] + 1;') };
  const rec = new GRec(null);
  const INFG = 1e9;
  const g = rows.map((r) => [...r].map(() => INFG));
  const st = rows.map((r) => [...r].map(() => 0));
  const h = (r: number, c: number) => Math.abs(r - t[0]) + Math.abs(c - t[1]);
  const f = (r: number, c: number) => g[r][c] + h(r, c);
  const better = (a: number, b: number, c: number, d: number) => f(a, b) < f(c, d) || (f(a, b) === f(c, d) && h(a, b) < h(c, d));
  const nameOf = (r: number, c: number) => `(${r + 1},${c + 1})`;
  const draw = (cur: [number, number] | null, path: Set<string>): Table => ({
    title: 'Grid (S start, G goal, # wall; open cells show g+h; closed cells show [g])',
    head: ['', ...Array.from({ length: Cn }, (_, j) => String(j + 1))],
    rows: rows.map((row, i) => [String(i + 1), ...[...row].map((ch, j) => {
      if (cur && cur[0] === i && cur[1] === j) return `▶${g[i][j]}+${h(i, j)}`;
      if (path.has(`${i},${j}`)) return ch === '.' ? '*' : ch;
      if (ch === '#') return '#';
      if (st[i][j] === 1) return `${g[i][j]}+${h(i, j)}`;
      if (st[i][j] === 2) return `[${g[i][j]}]${ch === 'S' || ch === 'G' ? ch : ''}`;
      return ch === 'S' || ch === 'G' ? ch : '·';
    })]), hot: cur ? [cur[0]] : [],
  });
  const expandedN = { n: 0 };
  const facts = (open: number) => [{ label: 'Expanded', value: String(expandedN.n) }, { label: 'Waiting (open)', value: String(open) }];
  const openCount = () => st.flat().filter((x) => x === 1).length;
  g[s[0]][s[1]] = 0; st[s[0]][s[1]] = 1;
  rec.snap(L.init, 'A*: Dijkstra with a guess', `Each open cell shows g+h. g is the number of steps from the start S so far; h is a guess of the steps left to the goal G: the straight-line count along rows and columns ignoring walls (Manhattan distance). A* always expands the open cell with the smallest f = g + h. Because h never over-estimates, the first time G is reached the route is a shortest one, usually after looking at far fewer cells than plain Dijkstra.`, { table: draw(null, new Set()), facts: facts(1) });
  const parent = new Map<string, string>();
  let result = -1;
  for (;;) {
    let br = -1, bc = -1;
    for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) if (st[r][c] === 1 && (br === -1 || better(r, c, br, bc))) { br = r; bc = c; }
    if (br === -1) {
      rec.snap(L.none, 'No open cells left: no route', `Every cell that can be reached has been expanded, and the goal was never among them. The walls block every route from S to G.`, { table: draw(null, new Set()), facts: facts(0), end: true });
      break;
    }
    st[br][bc] = 2; expandedN.n++;
    if (br === t[0] && bc === t[1]) {
      const path = new Set<string>(); let k = `${br},${bc}`; while (k) { path.add(k); k = parent.get(k) ?? ''; }
      result = g[br][bc];
      rec.snap(L.goal, `Goal reached: ${result} steps`, `The goal G was picked as the best open cell, so no shorter route exists. The route has ${result} steps (cells marked *, found by following each cell back to the cell it was reached from). ${expandedN.n} cells were expanded in all.`, { table: draw(null, path), facts: facts(openCount()), end: true });
      break;
    }
    const picked = `${nameOf(br, bc)} (g = ${g[br][bc]}, h = ${h(br, bc)}, f = ${f(br, bc)})`;
    const changed: string[] = [];
    for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      const nr = br + dr, nc = bc + dc;
      if (nr < 0 || nc < 0 || nr >= R || nc >= Cn || rows[nr][nc] === '#' || st[nr][nc] === 2) continue;
      if (g[br][bc] + 1 < g[nr][nc]) { g[nr][nc] = g[br][bc] + 1; st[nr][nc] = 1; parent.set(`${nr},${nc}`, `${br},${bc}`); changed.push(`${nameOf(nr, nc)} g = ${g[nr][nc]}`); }
    }
    rec.snap(L.relax, `Expand ${nameOf(br, bc)}`, `Smallest f among the open cells is ${picked}. It is closed, and its open neighbours get g = ${g[br][bc]} + 1: ${changed.join(', ') || 'none are new (walls, closed cells or already as good)'}.`, { table: draw([br, bc], new Set()), facts: facts(openCount()) });
  }
  return rec.done({ answer: result >= 0 ? `Shortest route: ${result} steps, ${expandedN.n} cells expanded` : `No route; ${expandedN.n} cells expanded`, final: [String(result), String(expandedN.n)] });
}

/* ------------------------------------------- Dijkstra and Prim with a heap */

export const DIJPQ_CODE = [
  'using VI = vector<int>;',
  'using PII = pair<int, int>;   // (distance, vertex)',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'VI dijkstraPQ(const Graph& g, int s) {',
  '    const int INF = INT_MAX;',
  '    VI dist(g.size(), INF);',
  '    priority_queue<PII, vector<PII>, greater<PII>> pq;',
  '    dist[s] = 0;',
  '    pq.push({0, s});',
  '    while (!pq.empty()) {',
  '        auto [d, u] = pq.top();',
  '        pq.pop();',
  '        if (d > dist[u]) continue;',
  '        for (auto [v, w] : g[u])',
  '            if (dist[u] + w < dist[v]) {',
  '                dist[v] = dist[u] + w;',
  '                pq.push({dist[v], v});',
  '            }',
  '    }',
  '    return dist;',
  '}',
];
export const PRIMPQ_CODE = [
  'using VI = vector<int>;',
  'using PII = pair<int, int>;   // (edge weight, vertex)',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'int primPQ(const Graph& g, VI& parent) {',
  '    int n = g.size(), total = 0;',
  '    VI in(n, 0), best(n, INT_MAX);',
  '    parent.assign(n, -1);',
  '    priority_queue<PII, vector<PII>, greater<PII>> pq;',
  '    best[0] = 0;',
  '    pq.push({0, 0});',
  '    while (!pq.empty()) {',
  '        auto [d, u] = pq.top();',
  '        pq.pop();',
  '        if (in[u]) continue;',
  '        in[u] = 1;',
  '        total += d;',
  '        for (auto [v, w] : g[u])',
  '            if (!in[v] && w < best[v]) {',
  '                best[v] = w;',
  '                parent[v] = u;',
  '                pq.push({w, v});',
  '            }',
  '    }',
  '    return total;',
  '}',
];
type PQ = [number, number][];
const pqPush = (q: PQ, d: number, v: number) => { q.push([d, v]); q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); };
function traceDijkstraPq(g: Graph, s: number): GTrace {
  for (const e of g.edges) if (e.w < 0) throw new Error(`The weight of ${g.names[e.from]}${dash(g)}${g.names[e.to]} is negative. Dijkstra needs weights of 0 or more (use Bellman-Ford for negative weights)`);
  const n = g.names.length;
  const C = DIJPQ_CODE;
  const L = { init: at(C, 'pq.push({0, s});'), top: at(C, 'auto [d, u] = pq.top();'), stale: at(C, 'if (d > dist[u]) continue;'), relax: at(C, 'dist[v] = dist[u] + w;'), ret: at(C, 'return dist;') };
  const rec = new GRec(g, true);
  const adj = adjacency(g);
  const dist: number[] = g.names.map(() => Infinity);
  const prevE: (number | null)[] = g.names.map(() => null);
  const done = g.names.map(() => false);
  const pq: PQ = [];
  let pops = 0, stale = 0;
  const nm = (v: number) => g.names[v];
  const lab = () => g.names.map((_, v) => (dist[v] === Infinity ? '∞' : String(dist[v])));
  const qs = () => [strip('Priority queue (smallest first; inside it is a heap)', pq.map(([d, v]) => `${d}:${nm(v)}`))];
  const tbl = (hot: number[]): Table => ({ title: 'Best distance found so far', head: ['Vertex', 'Distance', 'Via', 'Final?'], rows: g.names.map((x, v) => [x, dist[v] === Infinity ? '∞' : String(dist[v]), prevE[v] === null ? '–' : (() => { const e = g.edges[prevE[v] as number]; return nm(e.from === v ? e.to : e.from); })(), done[v] ? 'yes' : 'no']), hot });
  const facts = () => [{ label: 'Pops', value: String(pops) }, { label: 'Stale skipped', value: String(stale) }];
  const sync = () => { rec.labels = lab(); };
  dist[s] = 0; pqPush(pq, 0, s); rec.nodeTone[s] = 'frontier'; sync();
  rec.snap(L.init, `Start: ${nm(s)} at distance 0`, `The queue holds pairs (distance, vertex) and always gives the smallest distance first, in O(log n) instead of scanning all vertices. When a shorter way to a vertex is found, a new pair is added; the old, longer pair stays in the queue and is skipped when it comes out ("stale").`, { strips: qs(), table: tbl([s]), facts: facts() });
  while (pq.length) {
    const [d, u] = pq.shift() as [number, number]; pops++;
    if (d > dist[u]) {
      stale++;
      rec.snap(L.stale, `Pop ${d}:${nm(u)} is stale: skip`, `The queue gave (${d}, ${nm(u)}), but a shorter distance ${dist[u]} to ${nm(u)} was found after this pair was added. The pair is out of date and is skipped.`, { strips: qs(), table: tbl([u]), facts: facts() });
      continue;
    }
    done[u] = true; rec.nodeTone[u] = 'current';
    rec.snap(L.top, `Pop ${d}:${nm(u)}: ${nm(u)} is final`, `(${d}, ${nm(u)}) is the smallest pair in the queue, and it is not stale, so ${d} is the true shortest distance to ${nm(u)} (all weights are 0 or more, so nothing found later can beat it). Now look at its edges.`, { strips: qs(), table: tbl([u]), facts: facts() });
    for (const { v, w, e } of adj[u]) {
      if (dist[u] + w < dist[v]) {
        const old = dist[v];
        dist[v] = dist[u] + w;
        if (prevE[v] !== null) rec.edgeTone[prevE[v] as number] = 'idle';
        prevE[v] = e; rec.edgeTone[e] = 'tree';
        if (!done[v]) rec.nodeTone[v] = 'frontier';
        pqPush(pq, dist[v], v); sync();
        rec.snap(L.relax, `${nm(v)}: ${old === Infinity ? '∞' : old} → ${dist[v]}`, `${dist[u]} + ${w} = ${dist[v]} is shorter than ${old === Infinity ? 'no known way (∞)' : `the old ${old}`}, so ${nm(v)} gets distance ${dist[v]} through ${nm(u)} and the pair (${dist[v]}, ${nm(v)}) is added to the queue.`, { edge: e, strips: qs(), table: tbl([v]), facts: facts() });
      }
    }
    rec.nodeTone[u] = 'done';
  }
  sync();
  rec.snap(L.ret, 'Queue empty: all distances final', `Every reachable vertex has its final distance${dist.some((x) => x === Infinity) ? '; vertices still at ∞ cannot be reached' : ''}. ${plural(pops, 'pair')} came out of the queue, ${stale} of them stale. With a heap the total is O((V + E) log V).`, { strips: qs(), table: tbl([]), facts: facts(), end: true });
  void n;
  return rec.done({ answer: `Distances from ${nm(s)}: ${g.names.map((x, v) => `${x} = ${dist[v] === Infinity ? '∞' : dist[v]}`).join(', ')}`, final: dist.map((x) => (x === Infinity ? 'INF' : String(x))) });
}
function tracePrimPq(g: Graph): GTrace {
  const n = g.names.length;
  const C = PRIMPQ_CODE;
  const L = { init: at(C, 'pq.push({0, 0});'), top: at(C, 'auto [d, u] = pq.top();'), skip: at(C, 'if (in[u]) continue;'), take: at(C, 'total += d;'), push: at(C, 'pq.push({w, v});'), ret: at(C, 'return total;') };
  const rec = new GRec(g, true);
  const adj = adjacency(g);
  const inT = g.names.map(() => false), best: number[] = g.names.map(() => Infinity), parent: number[] = g.names.map(() => -1), bestE: (number | null)[] = g.names.map(() => null);
  const pq: PQ = [];
  let total = 0, count = 0, stale = 0;
  const nm = (v: number) => g.names[v];
  const qs = () => [strip('Priority queue (smallest edge first)', pq.map(([d, v]) => `${d}:${nm(v)}`))];
  const tbl = (hot: number[]): Table => ({ title: 'Cheapest edge into each vertex', head: ['Vertex', 'Cheapest edge', 'From', 'In the tree?'], rows: g.names.map((x, v) => [x, best[v] === Infinity ? '∞' : String(best[v]), parent[v] < 0 ? '–' : nm(parent[v]), inT[v] ? 'yes' : 'no']), hot });
  const facts = () => [{ label: 'In the tree', value: `${count} of ${n}` }, { label: 'Tree weight', value: String(total) }, { label: 'Stale skipped', value: String(stale) }];
  best[0] = 0; pqPush(pq, 0, 0); rec.nodeTone[0] = 'frontier';
  rec.snap(L.init, `Start the tree at ${nm(0)}`, `Prim grows one tree from ${nm(0)}. The queue holds pairs (edge weight, vertex): the cheapest known edge that would bring a vertex into the tree. The smallest comes out first; if its vertex is already in the tree the pair is stale and skipped.`, { strips: qs(), table: tbl([0]), facts: facts() });
  while (pq.length) {
    const [d, u] = pq.shift() as [number, number];
    if (inT[u]) { stale++; rec.snap(L.skip, `Pop ${d}:${nm(u)}: already in the tree`, `${nm(u)} joined the tree through a cheaper edge earlier, so this pair is stale and is skipped.`, { strips: qs(), table: tbl([u]), facts: facts() }); continue; }
    inT[u] = true; total += d; count++; rec.nodeTone[u] = 'done';
    if (bestE[u] !== null) rec.edgeTone[bestE[u] as number] = 'tree';
    rec.snap(L.take, `Add ${nm(u)}${parent[u] >= 0 ? ` through ${nm(parent[u])}` : ''} (edge weight ${d})`, `${d}:${nm(u)} is the cheapest edge leaving the tree, so ${nm(u)} joins it${parent[u] >= 0 ? ` along the edge from ${nm(parent[u])}` : ''}. Tree weight is now ${total}.`, { edge: bestE[u], strips: qs(), table: tbl([u]), facts: facts() });
    for (const { v, w, e } of adj[u]) {
      if (!inT[v] && w < best[v]) {
        best[v] = w; parent[v] = u; bestE[v] = e; pqPush(pq, w, v); rec.nodeTone[v] = 'frontier';
        rec.snap(L.push, `${nm(v)}: cheapest edge is now ${w}`, `The edge ${nm(u)}${dash(g)}${nm(v)} (weight ${w}) is cheaper than any edge into ${nm(v)} so far, so (${w}, ${nm(v)}) is added to the queue.`, { edge: e, strips: qs(), table: tbl([v]), facts: facts() });
      }
    }
  }
  rec.snap(L.ret, `Tree weight ${total}`, count === n ? `All ${n} vertices are in the tree. Its total weight ${total} is the smallest possible for connecting them.` : `The walk stopped with ${count} of ${n} vertices: the graph is not connected, so only the part containing ${nm(0)} has a tree (weight ${total}).`, { strips: qs(), table: tbl([]), facts: facts(), end: true });
  return rec.done({ answer: count === n ? `Minimum spanning tree weight ${total}` : `Not connected: tree of ${count} of ${n} vertices, weight ${total}`, final: [String(total), ...parent.map(String)] });
}

/* --------------------------------------------------------- DFS edge types */

export const EDGETYPE_CODE = [
  'using VI = vector<int>;',
  '// g[u] holds pairs (to, edge number)',
  'using Graph = vector<vector<pair<int, int>>>;',
  '',
  'int timer = 0;',
  'VI disc, fin;',
  'string kind;   // one letter per edge: T, B, F or C',
  '',
  'void dfs(const Graph& g, int u) {',
  '    disc[u] = ++timer;',
  '    for (auto [v, id] : g[u]) {',
  '        if (!disc[v]) {',
  '            kind[id] = \'T\';',
  '            dfs(g, v);',
  '        } else if (!fin[v]) {',
  '            kind[id] = \'B\';',
  '        } else if (disc[u] < disc[v]) {',
  '            kind[id] = \'F\';',
  '        } else {',
  '            kind[id] = \'C\';',
  '        }',
  '    }',
  '    fin[u] = ++timer;',
  '}',
  '',
  'void classify(const Graph& g, int m) {',
  '    int n = g.size();',
  '    disc.assign(n, 0);',
  '    fin.assign(n, 0);',
  '    kind.assign(m, \'?\');',
  '    timer = 0;',
  '    for (int s = 0; s < n; s++)',
  '        if (!disc[s]) dfs(g, s);',
  '}',
];
function traceEdgeTypes(g: Graph): GTrace {
  const n = g.names.length;
  const C = EDGETYPE_CODE;
  const L = { enter: at(C, 'disc[u] = ++timer;'), T: at(C, "kind[id] = 'T';"), B: at(C, "kind[id] = 'B';"), F: at(C, "kind[id] = 'F';"), Cc: at(C, "kind[id] = 'C';"), fin: at(C, 'fin[u] = ++timer;'), root: at(C, 'if (!disc[s]) dfs(g, s);') };
  const rec = new GRec(g, false);
  const adj = adjacency(g);
  const disc = g.names.map(() => 0), fin = g.names.map(() => 0);
  const kind: string[] = g.edges.map(() => '?');
  let timer = 0;
  const NAME: Record<string, string> = { T: 'tree edge', B: 'back edge', F: 'forward edge', C: 'cross edge' };
  const nm = (v: number) => g.names[v];
  const strips = () => [strip('Discovery time (0 = not found yet)', disc, {}, {}), strip('Finish time (0 = not finished)', fin)].map((s, k) => ({ ...s, items: s.items.map((x) => x), label: k === 0 ? 'Discovery time (0 = not found yet)' : 'Finish time (0 = not finished)' }));
  const tbl = (hot: number[]): Table => ({ title: 'Edge types', head: ['Edge', 'Type'], rows: g.edges.map((_, i) => [edgeName(g, i), kind[i] === '?' ? '–' : NAME[kind[i]]]), hot });
  const col = (c: string) => (c === 'T' ? 'tree' : c === 'B' ? 'skipped' : 'candidate');
  rec.snap(L.root, 'Sort every edge into one of four types', `A depth-first walk numbers each vertex twice: when it is discovered and when it is finished. Every edge then falls in exactly one kind. Tree edge: leads to a vertex not seen yet. Back edge: leads to an ancestor still being explored (this means a cycle). Forward edge: leads to a descendant already finished. Cross edge: leads to a finished vertex in another branch.`, { strips: strips(), table: tbl([]) });
  const dfs = (u: number) => {
    disc[u] = ++timer; rec.nodeTone[u] = 'current';
    rec.snap(L.enter, `Discover ${nm(u)}: time ${disc[u]}`, `${nm(u)} is reached for the first time. Discovery time ${disc[u]}.`, { strips: strips(), table: tbl([]) });
    for (const { v, e } of adj[u]) {
      let k: string;
      if (!disc[v]) k = 'T'; else if (!fin[v]) k = 'B'; else if (disc[u] < disc[v]) k = 'F'; else k = 'C';
      kind[e] = k; rec.edgeTone[e] = col(k) as 'tree';
      const why = k === 'T' ? `${nm(v)} has not been discovered, so this edge leads into new ground.` : k === 'B' ? `${nm(v)} has been discovered but not finished, so it is an ancestor of ${nm(u)} (or ${nm(u)} itself): the edge points back up, which closes a cycle.` : k === 'F' ? `${nm(v)} is finished and was discovered after ${nm(u)} (${disc[v]} > ${disc[u]}), so it is a descendant of ${nm(u)} reached some other way.` : `${nm(v)} is finished and was discovered before ${nm(u)} (${disc[v]} < ${disc[u]}), so it lies in a different, earlier branch.`;
      rec.snap(({ T: L.T, B: L.B, F: L.F, C: L.Cc } as Record<string, number>)[k], `${edgeName(g, e)} is a ${NAME[k]}`, why, { edge: e, strips: strips(), table: tbl([e]) });
      if (k === 'T') { dfs(v); rec.nodeTone[u] = 'current'; }
    }
    fin[u] = ++timer; rec.nodeTone[u] = 'done';
    rec.snap(L.fin, `Finish ${nm(u)}: time ${fin[u]}`, `Every edge out of ${nm(u)} has been handled, so ${nm(u)} finishes at time ${fin[u]}.`, { strips: strips(), table: tbl([]) });
  };
  for (let s = 0; s < n; s++) if (!disc[s]) dfs(s);
  const counts = ['T', 'B', 'F', 'C'].map((c) => `${kind.filter((x) => x === c).length} ${NAME[c]}${kind.filter((x) => x === c).length === 1 ? '' : 's'}`);
  const cyc = kind.includes('B');
  rec.snap(L.root, cyc ? 'There is a cycle' : 'No cycle', `${counts.join(', ')}. ${cyc ? 'A directed graph has a cycle exactly when the walk finds a back edge, and it found one.' : 'There is no back edge, so the graph has no directed cycle (it can be put in topological order).'}`, { strips: strips(), table: tbl([]), end: true });
  return rec.done({ answer: `${counts.join(', ')}. ${cyc ? 'Has a cycle' : 'No cycle'}`, final: kind });
}

/* -------------------------------------------------------------- registry */

const WEIGHTED = 'A B 7\nA C 9\nA F 14\nB C 10\nB D 15\nC D 11\nC F 2\nD E 6\nE F 9';
const pg = (t: string, d: boolean) => parseGraph(t, d);
export const GRAPH_METHODS: GMethod[] = [
  { id: 'floyd', name: 'Floyd-Warshall (all pairs)', code: FLOYD_CODE, fields: [edgesField(), { label: 'Directed', hint: 'yes or no', maxLength: 3 }],
    examples: [{ label: 'Directed with a shortcut', values: ['A B 3\nB C 4\nA C 9\nC D 1\nD A 2', 'yes'] }, { label: 'Undirected', values: ['A B 7\nA C 9\nB C 10\nC D 2\nB D 15', 'no'] }, { label: 'Negative edge', values: ['A B 4\nB C -2\nA C 5\nC D 3', 'yes'] }, { label: 'Negative cycle', values: ['A B 1\nB C -3\nC A 1', 'yes'] }],
    time: 'O(n³) time, O(n²) space', summary: 'Shortest distances between every pair of vertices, by allowing one more vertex as a stop in each round.',
    rule: 'd[i][j] = min(d[i][j], d[i][k] + d[k][j]) for every pair, with k as the outer loop. After round k, d holds shortest paths that stop only at the first k vertices.',
    shortcut: 'Put k in the outer loop. A negative number on the diagonal at the end means a negative cycle.', mistake: 'Making k the innermost loop gives wrong answers. Also never add INF to a number: check both parts are finite first.',
    run: (v) => traceFloyd(pg(v[0], yesNo(v[1], 'Directed'))) },
  { id: 'dsu', name: 'Union-find (disjoint sets)', code: DSU_CODE, fields: [edgesField('each edge joins two vertices (undirected); a line with one name adds a lone vertex')],
    examples: [{ label: 'Two groups', values: ['A B\nC D\nB C\nE F'] }, { label: 'An edge closes a cycle', values: ['A B\nB C\nC D\nD A\nD E'] }, { label: 'Long chain', values: ['A B\nB C\nC D\nD E\nE F'] }, { label: 'Lone vertex', values: ['A B\nC'] }],
    time: 'about O(1) per operation (inverse Ackermann)', summary: 'Keep groups of vertices that are connected. Find tells the leader of a group; union merges two groups. Used by Kruskal and for cycle detection.',
    rule: 'find(x) follows parents to the root and makes every vertex on the way point at the root (path compression). unite(a, b) hangs the root of the smaller group under the root of the larger.',
    shortcut: 'An edge between two vertices that already have the same leader closes a cycle.', mistake: 'Joining the vertices themselves instead of their leaders. Always find the roots first.',
    run: (v) => traceDsu(pg(v[0], false)) },
  { id: 'bipartite', name: 'Bipartite check (2-colouring)', code: BIP_CODE, fields: [edgesField()],
    examples: [{ label: 'Even cycle (yes)', values: ['A B\nB C\nC D\nD A'] }, { label: 'Triangle (no)', values: ['A B\nB C\nC A'] }, { label: 'Two pieces', values: ['A B\nB C\nD E\nE F\nF D'] }, { label: 'Tree', values: ['A B\nA C\nB D\nB E\nC F'] }],
    time: 'O(V + E)', summary: 'Decide whether the vertices can be split into two sides with every edge going between the sides, by colouring a BFS.',
    rule: 'Colour the start 0. Every new neighbour gets the opposite colour. An edge between two vertices of the same colour means the graph is not bipartite.',
    shortcut: 'A graph is bipartite exactly when it has no cycle of odd length.', mistake: 'Starting from only one vertex. A graph in several pieces needs a new start in every piece.',
    run: (v) => traceBipartite(pg(v[0], false)) },
  { id: 'bridges', name: 'Bridges and cut vertices', code: BRIDGE_CODE, fields: [edgesField()],
    examples: [{ label: 'Two triangles joined', values: ['A B\nB C\nC A\nC D\nD E\nE F\nF D'] }, { label: 'A path', values: ['A B\nB C\nC D'] }, { label: 'One cycle (none)', values: ['A B\nB C\nC D\nD A'] }, { label: 'Star', values: ['A B\nA C\nA D\nA E'] }],
    time: 'O(V + E)', summary: 'Find the edges and the vertices whose removal would split the graph, in one depth-first walk with discovery times and low values.',
    rule: 'low[u] is the smallest discovery time reachable from u\'s subtree using one back edge. Tree edge u–v is a bridge if low[v] > disc[u]. u is a cut vertex if low[v] ≥ disc[u] for some child v (the root needs two or more children).',
    shortcut: 'Every edge on a cycle is not a bridge. A path or a tree is all bridges.', mistake: 'Treating the edge back to the parent as a back edge. It must be skipped, or no edge would ever be a bridge.',
    run: (v) => traceBridges(pg(v[0], false)) },
  { id: 'scc', name: 'Strongly connected components', code: SCC_CODE, fields: [edgesField()],
    examples: [{ label: 'Two groups', values: ['A B\nB C\nC A\nC D\nD E\nE D'] }, { label: 'One big cycle', values: ['A B\nB C\nC D\nD A'] }, { label: 'No cycle', values: ['A B\nB C\nA C'] }, { label: 'Two cycles and a bridge', values: ['A B\nB A\nB C\nC D\nD C'] }],
    time: 'O(V + E)', summary: 'Split a directed graph into groups where every vertex can reach every other, with two passes of depth-first search (Kosaraju).',
    rule: 'Pass 1: DFS on the graph, record the finish order. Pass 2: DFS on the reversed graph, starting from the vertices in reverse finish order. Each walk in pass 2 is one component.',
    shortcut: 'Vertices on a common cycle are always in the same component.', mistake: 'Running pass 2 on the original graph instead of the reversed one gives one big wrong group.',
    run: (v) => traceScc(pg(v[0], true)) },
  { id: 'flow', name: 'Maximum flow (Edmonds-Karp)', code: FLOW_CODE, fields: [edgesField('from to capacity, directed'), { label: 'Source and sink', hint: 'two vertex names, for example S T', maxLength: 8 }],
    examples: [{ label: 'Small network', values: ['S A 10\nS B 5\nA B 15\nA T 5\nB T 10', 'S T'] }, { label: 'Needs an undo', values: ['S A 1\nS B 1\nA B 1\nA T 1\nB T 1', 'S T'] }, { label: 'Bottleneck', values: ['S A 99\nA B 3\nB T 99', 'S T'] }, { label: 'Two routes', values: ['S A 4\nS B 3\nA T 3\nB T 4\nA B 2', 'S T'] }],
    time: 'O(V · E²)', summary: 'The largest amount that can be sent from a source to a sink through edges with limited capacity, by repeatedly pushing along shortest paths with room left.',
    rule: 'While BFS finds a path with spare capacity, push the smallest spare capacity along it and add the same amount to each reverse edge. When no path remains the flow is maximum, and equals the smallest cut.',
    shortcut: 'The reverse edges let a later path take back some of an earlier push.', mistake: 'Forgetting the reverse edges. Without them a bad early path can block the best answer.',
    run: (v) => { const g = pg(v[0], true); const st = v[1].trim().split(/[\s,]+/); if (st.length !== 2) throw new Error('Source and sink: write two vertex names'); return traceFlow(g, vertexOf(g, st[0], 'Source'), vertexOf(g, st[1], 'Sink')); } },
  { id: 'astar', name: 'A* search on a grid', code: ASTAR_CODE, fields: [{ label: 'Grid', hint: `one row per line, up to ${MAX_GRID_ROWS} by ${MAX_GRID_COLS}: S start, G goal, # wall, . open`, maxLength: 120, multiline: true, rows: 6 }],
    examples: [{ label: 'Around a wall', values: ['S...#...\n.##.#.#.\n.#..#.#.\n.#.##.#.\n.#....#G'] }, { label: 'Open field', values: ['S......\n.......\n.......\n......G'] }, { label: 'Walled off', values: ['S.#..\n..#..\n###..\n...#G'] }, { label: 'Next to each other', values: ['SG'] }],
    time: 'O(cells · open list scan) here', summary: 'Shortest route on a grid that uses a guess of the distance left to look at far fewer cells than Dijkstra.',
    rule: 'Keep an open list. Repeatedly take the open cell with the smallest f = g + h, where g is steps so far and h is the guess (Manhattan distance). Stop when the goal is taken.',
    shortcut: 'If h never over-estimates, the first route found is the shortest. With h = 0 it becomes Dijkstra.', mistake: 'An over-estimating guess (for example straight-line distance times 2) can make A* return a route that is not the shortest.',
    run: (v) => traceAstar(v[0]) },
  { id: 'dijkstra-pq', name: 'Dijkstra with a priority queue', code: DIJPQ_CODE, fields: [edgesField(), { label: 'Start vertex', hint: 'a vertex name', maxLength: 3 }, { label: 'Directed', hint: 'yes or no', maxLength: 3 }],
    examples: [{ label: 'Weighted textbook', values: [WEIGHTED, 'A', 'no'] }, { label: 'Directed', values: ['S A 4\nS B 1\nB A 2\nA C 1\nB C 5', 'S', 'yes'] }, { label: 'Stale pairs', values: ['A B 1\nA C 4\nB C 2\nC D 1\nB D 7', 'A', 'no'] }, { label: 'Unreachable vertex', values: ['A B 2\nC D 1', 'A', 'no'] }],
    time: 'O((V + E) log V)', summary: 'Dijkstra\'s shortest paths using a priority queue instead of scanning every vertex each time.',
    rule: 'Pop the smallest (distance, vertex). If the distance is out of date skip it. Otherwise relax every edge out of that vertex and push each improved distance.',
    shortcut: 'Instead of changing a value inside the queue, push a new pair and skip the old one when it comes out.', mistake: 'Negative weights break it: a vertex marked final could later get a shorter distance.',
    run: (v) => { const g = pg(v[0], yesNo(v[2], 'Directed')); return traceDijkstraPq(g, vertexOf(g, v[1], 'Start vertex')); } },
  { id: 'prim-pq', name: 'Prim with a priority queue', code: PRIMPQ_CODE, fields: [edgesField()],
    examples: [{ label: 'Weighted textbook', values: [WEIGHTED] }, { label: 'Square with a diagonal', values: ['A B 1\nB C 2\nC D 1\nD A 4\nA C 3'] }, { label: 'Equal weights', values: ['A B 1\nB C 1\nA C 1\nC D 1'] }, { label: 'Not connected', values: ['A B 2\nB C 3\nD E 1'] }],
    time: 'O(E log V)', summary: 'Minimum spanning tree grown from one vertex, always adding the cheapest edge that leaves the tree, found with a priority queue.',
    rule: 'Push (0, start). Pop the smallest (weight, vertex); skip it if the vertex is already in the tree. Otherwise add it and push the edges to its outside neighbours that beat their current cheapest edge.',
    shortcut: 'Same result as Kruskal, but grows from a vertex instead of sorting all the edges.', mistake: 'Adding a vertex when its pair is stale. Always check "already in the tree" first.',
    run: (v) => tracePrimPq(pg(v[0], false)) },
  { id: 'edge-types', name: 'DFS edge types', code: EDGETYPE_CODE, fields: [edgesField('directed edges, one per line')],
    examples: [{ label: 'All four kinds', values: ['A B\nB C\nC A\nA C\nA D\nD C\nB D'] }, { label: 'No cycle', values: ['A B\nA C\nB D\nC D'] }, { label: 'Simple cycle', values: ['A B\nB C\nC A'] }, { label: 'Two pieces', values: ['A B\nC D\nD C'] }],
    time: 'O(V + E)', summary: 'Sort every edge of a directed graph into tree, back, forward or cross, using the discovery and finish times of a depth-first walk.',
    rule: 'Tree: leads to an unseen vertex. Back: leads to a vertex still open (an ancestor). Forward: leads to a finished vertex found later than this one. Cross: leads to a finished vertex found earlier.',
    shortcut: 'A directed graph has a cycle exactly when there is a back edge.', mistake: 'Calling an edge to a finished vertex a back edge. Back edges go to vertices that are still open.',
    run: (v) => traceEdgeTypes(pg(v[0], true)) },
];
export const GRAPH_METHOD_IDS = GRAPH_METHODS.map((m) => m.id);
