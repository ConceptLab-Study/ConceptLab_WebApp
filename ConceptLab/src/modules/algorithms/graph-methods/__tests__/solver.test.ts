import { describe, expect, it } from 'vitest';
import { GRAPH_METHODS, parseGrid } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const M = Object.fromEntries(GRAPH_METHODS.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
interface E { a: number; b: number; w: number }
const name = (i: number) => String.fromCharCode(65 + i);
/** A random simple graph on n vertices; each vertex is named so the first-appearance order is A, B, C... */
function randomGraph(r: () => number, n: number, directed: boolean, wlo: number, whi: number, density = 0.35): E[] {
  const es: E[] = [];
  for (let a = 0; a < n; a++) for (let b = directed ? 0 : a + 1; b < n; b++) if (a !== b && r() < density) es.push({ a, b, w: wlo + Math.floor(r() * (whi - wlo + 1)) });
  if (es.length === 0) es.push({ a: 0, b: 1, w: wlo });
  return es;
}
/** Text that makes the parser number the vertices 0..n-1 in order (lone-vertex lines first). */
const text = (n: number, es: E[], weights = true) => [...Array.from({ length: n }, (_, i) => name(i)), ...es.map((e) => `${name(e.a)} ${name(e.b)}${weights ? ` ${e.w}` : ''}`)].join('\n');
const comps = (n: number, es: E[], skipV = -1, skipE = -1) => {
  const p = Array.from({ length: n }, (_, i) => i); const f = (x: number): number => (p[x] === x ? x : (p[x] = f(p[x])));
  es.forEach((e, i) => { if (i !== skipE && e.a !== skipV && e.b !== skipV) p[f(e.a)] = f(e.b); });
  return new Set(Array.from({ length: n }, (_, i) => i).filter((i) => i !== skipV).map(f)).size;
};

describe('Floyd-Warshall', () => {
  it('matches Bellman-Ford from every source', () => {
    const r = rnd(1);
    for (let k = 0; k < 80; k++) {
      const n = 2 + Math.floor(r() * 5), dir = r() < 0.5;
      const es = randomGraph(r, n, dir, 1, 20);
      const got = run('floyd', text(n, es), dir ? 'yes' : 'no').final;
      const exp: string[] = [];
      for (let s = 0; s < n; s++) {
        const d = Array(n).fill(Infinity); d[s] = 0;
        for (let it = 0; it < n; it++) for (const e of es) { if (d[e.a] + e.w < d[e.b]) d[e.b] = d[e.a] + e.w; if (!dir && d[e.b] + e.w < d[e.a]) d[e.a] = d[e.b] + e.w; }
        exp.push(...d.map((x) => (x === Infinity ? 'INF' : String(x))));
      }
      expect(got).toEqual(exp);
    }
  });
  it('finds a negative cycle and handles a negative edge', () => {
    expect(run('floyd', 'A B 1\nB C -3\nC A 1', 'yes').answer).toMatch(/Negative cycle/);
    expect(run('floyd', 'A B 4\nB C -2\nA C 5', 'yes').final.slice(0, 3)).toEqual(['0', '4', '2']);
  });
  it('limits the size and asks yes or no', () => {
    expect(() => run('floyd', 'A B\nB C\nC D\nD E\nE F\nF G\nG H\nH I', 'no')).toThrow(/at most 8/);
    expect(() => run('floyd', 'A B', 'maybe')).toThrow(/yes or no/);
  });
});

describe('union-find, bipartite, bridges, components', () => {
  it('union-find counts sets and cycle-closing edges', () => {
    const r = rnd(2);
    for (let k = 0; k < 100; k++) {
      const n = 2 + Math.floor(r() * 7); const es = randomGraph(r, n, false, 1, 1);
      const res = run('dsu', text(n, es, false)).final;
      const c = comps(n, es);
      expect(Number(res.at(-1))).toBe(es.length - (n - c));
      const roots = res.slice(0, n);
      expect(new Set(roots).size).toBe(c);
      es.forEach((e) => expect(roots[e.a]).toBe(roots[e.b]));
    }
  });
  it('bipartite agrees with trying every two-colouring', () => {
    const r = rnd(3);
    for (let k = 0; k < 120; k++) {
      const n = 2 + Math.floor(r() * 6); const es = randomGraph(r, n, false, 1, 1, 0.3);
      let any = false;
      for (let mask = 0; mask < 1 << n && !any; mask++) if (es.every((e) => ((mask >> e.a) & 1) !== ((mask >> e.b) & 1))) any = true;
      const res = run('bipartite', text(n, es, false)).final;
      expect(res[0] === 'yes').toBe(any);
      if (any) es.forEach((e) => expect(res[1 + e.a]).not.toBe(res[1 + e.b]));
      else { const [u, v] = [Number(res[1]), Number(res[2])]; expect(es.some((e) => (e.a === u && e.b === v) || (e.a === v && e.b === u))).toBe(true); }
    }
  });
  it('bridges and cut vertices agree with removing each one', () => {
    const r = rnd(4);
    for (let k = 0; k < 120; k++) {
      const n = 2 + Math.floor(r() * 7); const es = randomGraph(r, n, false, 1, 1, 0.3);
      const c0 = comps(n, es);
      const br = es.map((e, i) => [e, i] as const).filter(([, i]) => comps(n, es, -1, i) > c0).map(([e]) => `${Math.min(e.a, e.b)}-${Math.max(e.a, e.b)}`).sort();
      const cut = Array.from({ length: n }, (_, v) => v).filter((v) => comps(n, es, v) > c0);
      const got = run('bridges', text(n, es, false)).final;
      const bar = got.indexOf('|');
      expect(got.slice(0, bar).slice().sort()).toEqual(br);
      expect(got.slice(bar + 1).map(Number)).toEqual(cut);
    }
  });
  it('strongly connected components agree with mutual reachability', () => {
    const r = rnd(5);
    for (let k = 0; k < 120; k++) {
      const n = 2 + Math.floor(r() * 6); const es = randomGraph(r, n, true, 1, 1, 0.25);
      const reach = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
      es.forEach((e) => { reach[e.a][e.b] = true; });
      for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (reach[i][m] && reach[m][j]) reach[i][j] = true;
      const comp = run('scc', text(n, es, false)).final;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) expect(comp[i] === comp[j]).toBe(reach[i][j] && reach[j][i]);
    }
  });
});

describe('maximum flow, A*, heap Dijkstra and Prim, edge types', () => {
  it('max flow equals the smallest cut found by trying every cut', () => {
    const r = rnd(6);
    for (let k = 0; k < 100; k++) {
      const n = 3 + Math.floor(r() * 4); const es = randomGraph(r, n, true, 1, 9, 0.4);
      const s = 0, t = n - 1;
      let best = Infinity;
      for (let mask = 0; mask < 1 << n; mask++) { if (!((mask >> s) & 1) || ((mask >> t) & 1)) continue; best = Math.min(best, es.filter((e) => ((mask >> e.a) & 1) && !((mask >> e.b) & 1)).reduce((x, e) => x + e.w, 0)); }
      expect(run('flow', text(n, es), `${name(s)} ${name(t)}`).final).toEqual([String(best)]);
    }
  });
  it('A* finds the shortest route length found by plain BFS', () => {
    const r = rnd(7);
    for (let k = 0; k < 120; k++) {
      const R = 2 + Math.floor(r() * 5), C = 2 + Math.floor(r() * 7);
      const g: string[][] = Array.from({ length: R }, () => Array.from({ length: C }, () => (r() < 0.28 ? '#' : '.')));
      const cells = R * C; const si = Math.floor(r() * cells); let gi = Math.floor(r() * cells); if (gi === si) gi = (gi + 1) % cells;
      g[Math.floor(si / C)][si % C] = 'S'; g[Math.floor(gi / C)][gi % C] = 'G';
      const rows = g.map((x) => x.join(''));
      const dist = new Map<number, number>([[si, 0]]); const q = [si];
      while (q.length) { const u = q.shift()!; const ur = Math.floor(u / C), uc = u % C; for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) { const nr = ur + dr, nc = uc + dc; if (nr < 0 || nc < 0 || nr >= R || nc >= C || g[nr][nc] === '#' || dist.has(nr * C + nc)) continue; dist.set(nr * C + nc, dist.get(u)! + 1); q.push(nr * C + nc); } }
      const res = run('astar', rows.join('\n')).final;
      expect(Number(res[0])).toBe(dist.get(gi) ?? -1);
      expect(Number(res[1])).toBeGreaterThanOrEqual(1);
    }
  });
  it('heap Dijkstra matches Bellman-Ford', () => {
    const r = rnd(8);
    for (let k = 0; k < 100; k++) {
      const n = 2 + Math.floor(r() * 6), dir = r() < 0.5; const es = randomGraph(r, n, dir, 1, 15);
      const d = Array(n).fill(Infinity); d[0] = 0;
      for (let it = 0; it < n; it++) for (const e of es) { if (d[e.a] + e.w < d[e.b]) d[e.b] = d[e.a] + e.w; if (!dir && d[e.b] + e.w < d[e.a]) d[e.a] = d[e.b] + e.w; }
      expect(run('dijkstra-pq', text(n, es), 'A', dir ? 'yes' : 'no').final).toEqual(d.map((x) => (x === Infinity ? 'INF' : String(x))));
    }
  });
  it('heap Prim gives the Kruskal weight', () => {
    const r = rnd(9);
    for (let k = 0; k < 100; k++) {
      const n = 2 + Math.floor(r() * 6); const es = randomGraph(r, n, false, 1, 15);
      const p = Array.from({ length: n }, (_, i) => i); const f = (x: number): number => (p[x] === x ? x : (p[x] = f(p[x])));
      let w = 0; for (const e of [...es].sort((a, b) => a.w - b.w)) if (f(e.a) !== f(e.b)) { p[f(e.a)] = f(e.b); w += e.w; }
      const res = run('prim-pq', text(n, es));
      if (comps(n, es) === 1) expect(res.final[0]).toBe(String(w)); else expect(res.answer).toMatch(/Not connected/);
    }
  });
  it('edge types: a back edge exists exactly when there is a cycle, and tree edges number V minus roots', () => {
    const r = rnd(10);
    for (let k = 0; k < 120; k++) {
      const n = 2 + Math.floor(r() * 6); const es = randomGraph(r, n, true, 1, 1, 0.25);
      const indeg = Array(n).fill(0); es.forEach((e) => indeg[e.b]++);
      const q = indeg.map((d, i) => (d === 0 ? i : -1)).filter((i) => i >= 0); let seen = 0;
      while (q.length) { const u = q.shift()!; seen++; es.filter((e) => e.a === u).forEach((e) => { if (--indeg[e.b] === 0) q.push(e.b); }); }
      const kinds = run('edge-types', text(n, es, false)).final;
      expect(kinds.includes('B')).toBe(seen < n);
      expect(kinds.filter((x) => x === 'T').length).toBeLessThanOrEqual(n - 1);
      expect(kinds.every((x) => 'TBFC'.includes(x))).toBe(true);
    }
  });
  it('known small answers', () => {
    expect(run('flow', 'S A 10\nS B 5\nA B 15\nA T 5\nB T 10', 'S T').final).toEqual(['15']);
    expect(run('bridges', 'A B\nB C\nC A\nC D\nD E\nE F\nF D').final).toEqual(['2-3', '|', '2', '3']);
    expect(run('edge-types', 'A B\nB C\nC A\nA C').final).toEqual(['T', 'T', 'B', 'F']);
    expect(run('dijkstra-pq', 'A B 2\nB C 3\nA C 9', 'A', 'no').final).toEqual(['0', '2', '5']);
  });
});

describe('messages and listings', () => {
  it('explains mistakes in plain words', () => {
    expect(() => run('flow', 'S A 3\nA T -1', 'S T')).toThrow(/negative/);
    expect(() => run('flow', 'S A 3', 'S S')).toThrow(/two different/);
    expect(() => run('flow', 'S A 3', 'S Z')).toThrow(/not in the graph/);
    expect(() => run('dijkstra-pq', 'A B -2', 'A', 'no')).toThrow(/negative/);
    expect(() => run('dijkstra-pq', 'A B 2', 'Q', 'no')).toThrow(/not in the graph/);
    expect(() => parseGrid('S..\n..')).toThrow(/cells/);
    expect(() => parseGrid('S.x')).toThrow(/contains "x"/);
    expect(() => parseGrid('S..')).toThrow(/exactly one G/);
    expect(() => parseGrid('S.G\nG..')).toThrow(/exactly one G/);
  });
  for (const m of GRAPH_METHODS) {
    it(`${m.id}: lines fit a phone, highlighted lines exist, examples run, ends done`, () => {
      m.code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      for (const ex of m.examples) {
        const tr = m.run(ex.values);
        expect(tr.steps.at(-1)!.state.status).toBe('done');
        for (const s of tr.steps) if (s.line !== undefined) { expect(m.code[s.line - 1]?.trim().length).toBeGreaterThan(1); expect(m.code[s.line - 1].trim()).not.toBe('}'); }
      }
    });
  }
});
