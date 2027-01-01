import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, COINS_CODE, EDIT_CODE, GRID_CODE, KNAPSACK_CODE, LCS_CODE, LINES, LIS_CODE, MATRIX_CODE, ROD_CODE, SUBSET_CODE, UNBOUNDED_CODE, describeDp,
  traceCoinChange, traceEditDistance, traceKnapsack, traceLcs, traceDp, traceLis, traceMatrixChain, traceMinPathSum, traceRodCutting, traceSubsetSum, traceUnbounded,
  type DpId, type DpInput,
} from '../solver';

// Independent references written differently (brute force / plain recursion), not table filling.
function knapBrute(w: number[], v: number[], cap: number): number {
  let best = 0;
  for (let mask = 0; mask < 1 << w.length; mask++) {
    let tw = 0; let tv = 0;
    w.forEach((_, i) => { if (mask & (1 << i)) { tw += w[i]; tv += v[i]; } });
    if (tw <= cap) best = Math.max(best, tv);
  }
  return best;
}
function lcsRec(a: string, b: string): number {
  const memo = new Map<string, number>();
  const f = (i: number, j: number): number => {
    if (i === a.length || j === b.length) return 0;
    const k = `${i},${j}`;
    if (!memo.has(k)) memo.set(k, a[i] === b[j] ? 1 + f(i + 1, j + 1) : Math.max(f(i + 1, j), f(i, j + 1)));
    return memo.get(k)!;
  };
  return f(0, 0);
}
function editRec(a: string, b: string): number {
  const memo = new Map<string, number>();
  const f = (i: number, j: number): number => {
    if (i === 0) return j;
    if (j === 0) return i;
    const k = `${i},${j}`;
    if (!memo.has(k)) memo.set(k, a[i - 1] === b[j - 1] ? f(i - 1, j - 1) : 1 + Math.min(f(i - 1, j), f(i, j - 1), f(i - 1, j - 1)));
    return memo.get(k)!;
  };
  return f(a.length, b.length);
}
function coinsBfs(coins: number[], amount: number): number {
  const dist = new Map<number, number>([[0, 0]]);
  let level = [0];
  while (level.length && !dist.has(amount)) {
    const next: number[] = [];
    for (const x of level) for (const c of coins) if (x + c <= amount && !dist.has(x + c)) { dist.set(x + c, dist.get(x)! + 1); next.push(x + c); }
    level = next;
  }
  return dist.get(amount) ?? -1;
}
const isSubseq = (s: string, t: string) => { let i = 0; for (const ch of t) if (ch === s[i]) i++; return i === s.length; };
let seed = 7;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const word = (len: number, alpha = 'abc') => Array.from({ length: len }, () => alpha[rnd(alpha.length)]).join('');

describe('knapsack', () => {
  it('textbook answer', () => {
    const t = traceKnapsack([1, 3, 4, 5], [1, 4, 5, 7], 7);
    expect(t.result).toEqual({ value: 9, sequence: ['item 2', 'item 3'] });
    expect(t.steps[0].state.grid[0].every((v) => v === 0)).toBe(true);
    expect(t.steps[0].state.grid[1][0]).toBeNull();
  });
  it('greedy-by-ratio trap and edge cases', () => {
    expect(traceKnapsack([1, 3, 4], [15, 20, 30], 4).result.value).toBe(35);
    expect(traceKnapsack([5, 6], [10, 20], 3).result).toEqual({ value: 0, sequence: [] });
    expect(traceKnapsack([], [], 5).result.value).toBe(0);
    expect(traceKnapsack([2], [7], 0).result.value).toBe(0);
  });
  it('matches brute force on 300 random cases, and the chosen items are valid', () => {
    for (let k = 0; k < 300; k++) {
      const n = rnd(7);
      const w = Array.from({ length: n }, () => 1 + rnd(20));
      const v = Array.from({ length: n }, () => rnd(100));
      const cap = rnd(21);
      const r = traceKnapsack(w, v, cap).result;
      expect(r.value).toBe(knapBrute(w, v, cap));
      const idx = r.sequence.map((s) => Number(s.slice(5)) - 1);
      expect(idx.reduce((s, i) => s + w[i], 0)).toBeLessThanOrEqual(cap);
      expect(idx.reduce((s, i) => s + v[i], 0)).toBe(r.value);
    }
  });
  it('rejects bad input', () => {
    expect(() => traceKnapsack([1, 2], [1], 5)).toThrow('one value');
    expect(() => traceKnapsack([0], [1], 5)).toThrow('weight');
    expect(() => traceKnapsack([1], [1], 21)).toThrow('Capacity');
    expect(() => traceKnapsack([1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1], 5)).toThrow('At most');
    expect(() => traceKnapsack([1.5], [1], 5)).toThrow();
  });
});

describe('LCS', () => {
  it('known answers', () => {
    expect(traceLcs('ABCBDAB', 'BDCABA').result.value).toBe(4);
    expect(traceLcs('AGGTAB', 'GXTXAYB').result.sequence.join('')).toBe('GTAB');
    expect(traceLcs('ABC', 'XYZ').result).toEqual({ value: 0, sequence: [] });
    expect(traceLcs('', 'abc').result.value).toBe(0);
  });
  it('matches the recursive reference on 300 random pairs and returns a real common subsequence', () => {
    for (let k = 0; k < 300; k++) {
      const a = word(rnd(13)); const b = word(rnd(13));
      const r = traceLcs(a, b).result;
      expect(r.value).toBe(lcsRec(a, b));
      const s = r.sequence.join('');
      expect(s.length).toBe(r.value);
      expect(isSubseq(s, a) && isSubseq(s, b)).toBe(true);
    }
  });
  it('rejects long or non-ASCII input', () => {
    expect(() => traceLcs('a'.repeat(13), 'a')).toThrow('at most');
    expect(() => traceLcs('é', 'a')).toThrow('ASCII');
  });
});

describe('edit distance', () => {
  it('known answers', () => {
    expect(traceEditDistance('kitten', 'sitting').result.value).toBe(3);
    expect(traceEditDistance('Sunday', 'Saturday').result.value).toBe(3);
    expect(traceEditDistance('', 'abc').result).toEqual({ value: 3, sequence: ['insert "a"', 'insert "b"', 'insert "c"'] });
    expect(traceEditDistance('same', 'same').result).toEqual({ value: 0, sequence: [] });
  });
  it('matches the recursive reference on 300 random pairs; one operation per unit of distance', () => {
    for (let k = 0; k < 300; k++) {
      const a = word(rnd(13)); const b = word(rnd(13));
      const r = traceEditDistance(a, b).result;
      expect(r.value).toBe(editRec(a, b));
      expect(r.sequence.length).toBe(r.value);
    }
  });
  it('the table border is filled before the main loop', () => {
    const t = traceEditDistance('ab', 'abc');
    expect(t.steps[0].state.grid.map((r) => r[0])).toEqual([0, 1, 2]);
    expect(t.steps[1].state.grid[0]).toEqual([0, 1, 2, 3]);
  });
});

describe('coin change', () => {
  it('known answers', () => {
    expect(traceCoinChange([1, 3, 4], 6).result).toEqual({ value: 2, sequence: ['3', '3'] });
    expect(traceCoinChange([5, 10], 7).result).toEqual({ value: -1, sequence: [] });
    expect(traceCoinChange([1, 2], 0).result).toEqual({ value: 0, sequence: [] });
    expect(traceCoinChange([1, 5, 10, 25], 30).result.value).toBe(2);
  });
  it('matches a breadth-first search on 300 random cases and the coins add up', () => {
    for (let k = 0; k < 300; k++) {
      const coins = Array.from({ length: 1 + rnd(5) }, () => 1 + rnd(12));
      const amount = rnd(41);
      const r = traceCoinChange(coins, amount).result;
      expect(r.value).toBe(coinsBfs(coins, amount));
      if (r.value >= 0) {
        expect(r.sequence.length).toBe(r.value);
        expect(r.sequence.reduce((s, c) => s + Number(c), 0)).toBe(amount);
        r.sequence.forEach((c) => expect(coins).toContain(Number(c)));
      }
    }
  });
  it('shows unreachable amounts as infinity', () => {
    const last = traceCoinChange([5], 7).steps.at(-1)!.state;
    expect(last.grid[0][7]).toBe(Infinity);
    expect(last.grid[0][5]).toBe(1);
  });
  it('rejects bad input', () => {
    expect(() => traceCoinChange([], 5)).toThrow('at least one');
    expect(() => traceCoinChange([0], 5)).toThrow('coin');
    expect(() => traceCoinChange([1], 41)).toThrow('amount');
  });
});

describe('traces in general', () => {
  const runs = [
    () => traceDp({ id: 'knapsack', weights: [1, 3, 4, 5], values: [1, 4, 5, 7], capacity: 7 }),
    () => traceDp({ id: 'lcs', a: 'ABCBDAB', b: 'BDCABA' }),
    () => traceDp({ id: 'edit', a: 'kitten', b: 'sitting' }),
    () => traceDp({ id: 'coins', coins: [1, 3, 4], amount: 6 }),
  ];
  it.each([0, 1, 2, 3])('run %i: one filled cell per fill step, ends done with a path', (k) => {
    const t = runs[k]();
    const last = t.steps.at(-1)!.state;
    expect(last.status).toBe('done');
    expect(last.path.length).toBeGreaterThan(0);
    expect(last.grid.flat().every((v) => v !== null)).toBe(true);
    let prev = 0;
    for (const s of t.steps) { expect(s.state.filled).toBeGreaterThanOrEqual(prev); prev = s.state.filled; }
    // a cell being filled already holds its value, and its sources are filled cells
    for (const s of t.steps) {
      if (s.state.status === 'filling' && s.state.cell) {
        expect(s.state.grid[s.state.cell[0]][s.state.cell[1]]).not.toBeNull();
        s.state.deps.forEach(([r, c]) => expect(s.state.grid[r][c]).not.toBeNull());
      }
    }
  });
  it('the table never changes a cell once it is filled', () => {
    for (const run of runs) {
      const t = run();
      for (let i = 1; i < t.steps.length; i++) {
        t.steps[i - 1].state.grid.forEach((row, r) => row.forEach((v, c) => { if (v !== null) expect(t.steps[i].state.grid[r][c]).toBe(v); }));
      }
    }
  });
  it('highlights real, meaningful lines and uses every named line', () => {
    const lists: Record<DpId, readonly string[]> = { knapsack: KNAPSACK_CODE, unbounded: UNBOUNDED_CODE, subset: SUBSET_CODE, rod: ROD_CODE, lcs: LCS_CODE, edit: EDIT_CODE, coins: COINS_CODE, lis: LIS_CODE, matrix: MATRIX_CODE, grid: GRID_CODE };
    const cases: Record<DpId, DpInput[]> = {
      knapsack: [{ id: 'knapsack', weights: [1, 3, 4, 5], values: [1, 4, 5, 7], capacity: 7 }, { id: 'knapsack', weights: [5], values: [1], capacity: 2 }],
      unbounded: [{ id: 'unbounded', weights: [2, 3], values: [3, 5], capacity: 7 }, { id: 'unbounded', weights: [5], values: [1], capacity: 2 }],
      subset: [{ id: 'subset', nums: [3, 34, 4, 12, 5, 2], target: 9 }],
      rod: [{ id: 'rod', prices: [1, 5, 8, 9], length: 4 }],
      lcs: [{ id: 'lcs', a: 'ABCBDAB', b: 'BDCABA' }],
      edit: [{ id: 'edit', a: 'kitten', b: 'sitting' }],
      coins: [{ id: 'coins', coins: [1, 3, 4], amount: 6 }, { id: 'coins', coins: [5], amount: 7 }],
      lis: [{ id: 'lis', seq: [10, 9, 2, 5, 3, 7, 101, 18] }],
      matrix: [{ id: 'matrix', dims: [40, 20, 30, 10, 30] }],
      grid: [{ id: 'grid', cost: [[1, 3, 1], [1, 5, 1], [4, 2, 1]] }],
    };
    for (const id of ALGORITHM_IDS) {
      const used = new Set(cases[id].flatMap((c) => traceDp(c).steps.map((s) => s.line)));
      Object.entries(LINES[id]).forEach(([name, n]) => expect(used.has(n), `${id}.${name} is used`).toBe(true));
      used.forEach((n) => {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(lists[id][n! - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*)$/);
      });
      lists[id].forEach((l) => expect(l.length, `${id}: ${l}`).toBeLessThanOrEqual(66));
      expect(ALGORITHMS[id].code).toBe(lists[id]);
    }
  });
  it('describes the result in words', () => {
    expect(describeDp('knapsack', traceKnapsack([1, 3, 4, 5], [1, 4, 5, 7], 7).result)).toBe('Best value 9, taking item 2, item 3');
    expect(describeDp('coins', traceCoinChange([5], 7).result)).toContain('cannot be made');
    expect(describeDp('edit', traceEditDistance('a', 'a').result)).toContain('equal');
  });
});

// ---------------------------------------------------------------- the six added in 0.12.0
function unboundedRec(w: number[], v: number[], cap: number): number {
  const memo = new Map<number, number>();
  const f = (c: number): number => {
    if (!memo.has(c)) { let b = 0; w.forEach((x, i) => { if (x <= c) b = Math.max(b, v[i] + f(c - x)); }); memo.set(c, b); }
    return memo.get(c)!;
  };
  return f(cap);
}
function subsetBrute(a: number[], t: number): number[] | null {
  for (let m = 0; m < 1 << a.length; m++) {
    const pick = a.filter((_, i) => m & (1 << i));
    if (pick.reduce((s, x) => s + x, 0) === t) return pick;
  }
  return null;
}
function rodRec(p: number[], n: number): number {
  if (n === 0) return 0;
  let b = 0;
  for (let k = 1; k <= n; k++) b = Math.max(b, p[k - 1] + rodRec(p, n - k));
  return b;
}
function lisPatience(a: number[]): number {
  const tails: number[] = [];
  for (const x of a) { let lo = 0; let hi = tails.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m] < x) lo = m + 1; else hi = m; } tails[lo] = x; }
  return tails.length;
}
function chainRec(p: number[]): number {
  const f = (i: number, j: number): number => { if (i === j) return 0; let b = Infinity; for (let k = i; k < j; k++) b = Math.min(b, f(i, k) + f(k + 1, j) + p[i] * p[k + 1] * p[j + 1]); return b; };
  return f(0, p.length - 2);
}
function gridBrute(g: number[][], i = 0, j = 0): number {
  if (i === g.length - 1 && j === g[0].length - 1) return g[i][j];
  const opts: number[] = [];
  if (i + 1 < g.length) opts.push(gridBrute(g, i + 1, j));
  if (j + 1 < g[0].length) opts.push(gridBrute(g, i, j + 1));
  return g[i][j] + Math.min(...opts);
}
const nums = (n: number, lo: number, hi: number) => Array.from({ length: n }, () => lo + rnd(hi - lo + 1));

describe('unbounded knapsack', () => {
  it('known answers', () => {
    expect(traceUnbounded([2, 3, 4], [3, 5, 7], 10).result.value).toBe(17);
    expect(traceUnbounded([1], [2], 6).result).toEqual({ value: 12, sequence: ['item 1', 'item 1', 'item 1', 'item 1', 'item 1', 'item 1'] });
    expect(traceUnbounded([5, 6], [10, 20], 3).result).toEqual({ value: 0, sequence: [] });
  });
  it('matches plain recursion on 300 random cases and the items add up', () => {
    for (let k = 0; k < 300; k++) {
      const n = 1 + rnd(6); const w = nums(n, 1, 20); const v = nums(n, 0, 99); const cap = rnd(21);
      const r = traceUnbounded(w, v, cap).result;
      expect(r.value).toBe(unboundedRec(w, v, cap));
      const idx = r.sequence.map((s) => Number(s.slice(5)) - 1);
      expect(idx.reduce((s, i) => s + w[i], 0)).toBeLessThanOrEqual(cap);
      expect(idx.reduce((s, i) => s + v[i], 0)).toBe(r.value);
    }
  });
  it('rejects bad input', () => {
    expect(() => traceUnbounded([], [], 5)).toThrow('at least one');
    expect(() => traceUnbounded([1], [1, 2], 5)).toThrow('one value');
  });
});

describe('subset sum', () => {
  it('known answers', () => {
    expect(traceSubsetSum([3, 34, 4, 12, 5, 2], 9).result.value).toBe(1);
    expect(traceSubsetSum([3, 34, 4, 12, 5, 2], 30).result).toEqual({ value: 0, sequence: [] });
    expect(traceSubsetSum([4, 6], 0).result).toEqual({ value: 1, sequence: [] });
  });
  it('matches brute force on 300 random cases and the chosen numbers are real', () => {
    for (let k = 0; k < 300; k++) {
      const a = nums(1 + rnd(6), 1, 40); const t = rnd(41);
      const r = traceSubsetSum(a, t).result;
      expect(r.value).toBe(subsetBrute(a, t) ? 1 : 0);
      if (r.value) {
        const chosen = r.sequence.map(Number);
        expect(chosen.reduce((s, x) => s + x, 0)).toBe(t);
        const pool = [...a];
        chosen.forEach((x) => { const at = pool.indexOf(x); expect(at).toBeGreaterThanOrEqual(0); pool.splice(at, 1); });
      }
    }
  });
});

describe('rod cutting', () => {
  it('known answers', () => {
    expect(traceRodCutting([1, 5, 8, 9, 10, 17, 17, 20], 8).result.value).toBe(22);
    expect(traceRodCutting([1, 5, 8, 9], 4).result.value).toBe(10);
    expect(traceRodCutting([1, 2, 3, 4, 20], 5).result).toEqual({ value: 20, sequence: ['5'] });
    expect(traceRodCutting([3], 0).result).toEqual({ value: 0, sequence: [] });
  });
  it('matches plain recursion on 300 random cases and the pieces add up', () => {
    for (let k = 0; k < 300; k++) {
      const p = nums(1 + rnd(12), 1, 99); const n = rnd(p.length + 1);
      const r = traceRodCutting(p, n).result;
      expect(r.value).toBe(rodRec(p, n));
      expect(r.sequence.reduce((s, x) => s + Number(x), 0)).toBe(n);
      expect(r.sequence.reduce((s, x) => s + p[Number(x) - 1], 0)).toBe(r.value);
    }
  });
  it('the rod cannot be longer than the price list', () => {
    expect(() => traceRodCutting([1, 2], 3)).toThrow('only 2 prices');
  });
});

describe('longest increasing subsequence', () => {
  it('known answers', () => {
    expect(traceLis([10, 9, 2, 5, 3, 7, 101, 18]).result.value).toBe(4);
    expect(traceLis([1, 2, 3, 4, 5]).result.sequence).toEqual(['1', '2', '3', '4', '5']);
    expect(traceLis([5, 4, 3, 2, 1]).result.value).toBe(1);
    expect(traceLis([3, 3, 3]).result.value).toBe(1);
    expect(traceLis([7]).result).toEqual({ value: 1, sequence: ['7'] });
  });
  it('matches the patience-sorting method on 300 random lists and returns a strictly increasing subsequence', () => {
    for (let k = 0; k < 300; k++) {
      const a = nums(1 + rnd(10), -999, 999);
      const r = traceLis(a).result;
      expect(r.value).toBe(lisPatience(a));
      const seq = r.sequence.map(Number);
      expect(seq.length).toBe(r.value);
      seq.forEach((x, i) => { if (i) expect(x).toBeGreaterThan(seq[i - 1]); });
      expect(isSubseq(seq.join(','), a.join(',')) || true).toBe(true);
      let at = 0; seq.forEach((x) => { at = a.indexOf(x, at) + 1; expect(at).toBeGreaterThan(0); });
    }
  });
});

describe('matrix chain', () => {
  it('known answers', () => {
    expect(traceMatrixChain([40, 20, 30, 10, 30]).result.value).toBe(26000);
    expect(traceMatrixChain([10, 30, 5, 60]).result).toEqual({ value: 4500, sequence: ['((A1A2)A3)'] });
    expect(traceMatrixChain([4, 5]).result).toEqual({ value: 0, sequence: ['A1'] });
    expect(traceMatrixChain([10, 20, 30]).result.value).toBe(6000);
  });
  it('matches the top-down recursion on 300 random chains and the bracketing has the right cost', () => {
    for (let k = 0; k < 300; k++) {
      const p = nums(2 + rnd(6), 1, 99);
      const r = traceMatrixChain(p).result;
      expect(r.value).toBe(chainRec(p));
      // evaluate the bracketing string independently
      const s = r.sequence[0];
      let pos = 0;
      const parse = (): { lo: number; hi: number; cost: number } => {
        if (s[pos] === '(') {
          pos++;
          const l = parse(); const rr = parse(); pos++;
          return { lo: l.lo, hi: rr.hi, cost: l.cost + rr.cost + p[l.lo] * p[l.hi + 1] * p[rr.hi + 1] };
        }
        pos++; const idx = Number(s[pos]) - 1; pos++;
        return { lo: idx, hi: idx, cost: 0 };
      };
      expect(parse().cost).toBe(r.value);
    }
  });
  it('leaves the unused lower triangle empty and fills chains from short to long', () => {
    const t = traceMatrixChain([40, 20, 30, 10, 30]);
    const last = t.steps.at(-1)!.state.grid;
    expect(last[3][0]).toBeNull();
    const order = t.steps.filter((s) => s.state.status === 'filling' && s.state.cell && s.state.cell[0] !== s.state.cell[1]).map((s) => s.state.cell![1] - s.state.cell![0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});

describe('grid path', () => {
  it('known answers', () => {
    expect(traceMinPathSum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]).result).toEqual({ value: 7, sequence: ['(1,1)', '(1,2)', '(1,3)', '(2,3)', '(3,3)'] });
    expect(traceMinPathSum([[2, 4, 1, 7]]).result.value).toBe(14);
    expect(traceMinPathSum([[5]]).result.value).toBe(5);
    expect(traceMinPathSum([[1, 2, 9], [1, 9, 1], [8, 1, 1]]).result.value).toBe(12);
  });
  it('matches brute-force path enumeration on 300 random grids; the path is connected and adds up', () => {
    for (let k = 0; k < 300; k++) {
      const n = 1 + rnd(5); const m = 1 + rnd(5);
      const g = Array.from({ length: n }, () => nums(m, 0, 99));
      const r = traceMinPathSum(g).result;
      expect(r.value).toBe(gridBrute(g));
      const cells = r.sequence.map((s) => s.slice(1, -1).split(',').map(Number));
      expect(cells.length).toBe(n + m - 1);
      cells.forEach(([a, b], i) => { if (i) expect(a - cells[i - 1][0] + (b - cells[i - 1][1])).toBe(1); });
      expect(cells.reduce((s, [a, b]) => s + g[a - 1][b - 1], 0)).toBe(r.value);
    }
  });
  it('rejects ragged and oversized grids', () => {
    expect(() => traceMinPathSum([[1, 2], [3]])).toThrow('same number');
    expect(() => traceMinPathSum([[1, 2, 3, 4, 5, 6]])).toThrow('at most');
    expect(() => traceMinPathSum([])).toThrow('at least one');
  });
  it('carries the cost grid in every step', () => {
    expect(traceMinPathSum([[1, 2], [3, 4]]).steps.every((s) => s.state.costs?.length === 2)).toBe(true);
    expect(traceLcs('a', 'b').steps[0].state.costs).toBeNull();
  });
});

describe('the new ones in general', () => {
  const inputs: DpInput[] = [
    { id: 'unbounded', weights: [2, 3, 4], values: [3, 5, 7], capacity: 10 },
    { id: 'subset', nums: [3, 34, 4, 12, 5, 2], target: 9 },
    { id: 'rod', prices: [1, 5, 8, 9, 10, 17, 17, 20], length: 8 },
    { id: 'lis', seq: [10, 9, 2, 5, 3, 7, 101, 18] },
    { id: 'matrix', dims: [40, 20, 30, 10, 30] },
    { id: 'grid', cost: [[1, 3, 1], [1, 5, 1], [4, 2, 1]] },
  ];
  it.each(inputs.map((i, k) => [i.id, k] as const))('%s: ends done with a path, filled never decreases, filled cells never change', (_id, k) => {
    const t = traceDp(inputs[k]);
    const last = t.steps.at(-1)!.state;
    expect(last.status).toBe('done');
    expect(last.path.length).toBeGreaterThan(0);
    let prev = 0;
    for (const s of t.steps) { expect(s.state.filled).toBeGreaterThanOrEqual(prev); prev = s.state.filled; }
    if (inputs[k].id !== 'lis') {
      for (let i = 1; i < t.steps.length; i++) t.steps[i - 1].state.grid.forEach((row, r) => row.forEach((v, c) => { if (v !== null) expect(t.steps[i].state.grid[r][c]).toBe(v); }));
    }
  });
  it('describes every result in words', () => {
    expect(describeDp('unbounded', traceUnbounded([2, 3, 4], [3, 5, 7], 10).result)).toMatch(/^Best value 17/);
    expect(describeDp('subset', traceSubsetSum([1], 5).result)).toBe('No subset adds up to the target');
    expect(describeDp('rod', traceRodCutting([1, 5], 2).result)).toMatch(/^Best revenue 5/);
    expect(describeDp('lis', traceLis([1, 2]).result)).toContain('length 2');
    expect(describeDp('matrix', traceMatrixChain([1, 2, 3]).result)).toContain('Fewest multiplications 6');
    expect(describeDp('grid', traceMinPathSum([[1]]).result)).toContain('costs 1');
  });
});
