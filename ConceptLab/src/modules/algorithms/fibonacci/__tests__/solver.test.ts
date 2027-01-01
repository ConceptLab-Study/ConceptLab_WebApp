import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, MAX_N, MEMO_CODE, NAIVE_CODE, TABLE_CODE, describeFib, traceFibonacci, type FibId } from '../solver';

/** fib(0..n) by plain iteration, as an independent answer. */
const fibs = (n: number): number[] => {
  const f = [0, 1];
  for (let i = 2; i <= n; i++) f.push(f[i - 1] + f[i - 2]);
  return f.slice(0, n + 1);
};

describe('values', () => {
  it('matches iteration for every n each method accepts', () => {
    const f = fibs(70);
    for (const id of ALGORITHM_IDS) {
      for (let n = 0; n <= MAX_N[id]; n++) expect(traceFibonacci(id, n).result.value, `${id} ${n}`).toBe(f[n]);
    }
  });
  it('stays exact at the largest n a double holds', () => {
    expect(traceFibonacci('table', 70).result.value).toBe(190392490709135);
    expect(Number.isSafeInteger(traceFibonacci('memo', 70).result.value)).toBe(true);
  });
});

describe('work done', () => {
  it('plain recursion makes 2·fib(n+1) − 1 calls and fib(n+1) − 1 additions', () => {
    const f = fibs(13);
    for (let n = 0; n <= 12; n++) {
      const r = traceFibonacci('naive', n).result;
      expect(r.calls, `n=${n}`).toBe(2 * f[n + 1] - 1);
      expect(r.additions, `n=${n}`).toBe(f[n + 1] - 1);
    }
  });
  it('memoization makes about 2n calls and n − 1 additions', () => {
    for (let n = 2; n <= 70; n++) {
      const r = traceFibonacci('memo', n).result;
      expect(r.calls, `n=${n}`).toBe(2 * n - 1);
      expect(r.additions, `n=${n}`).toBe(n - 1);
    }
    expect(traceFibonacci('memo', 0).result.calls).toBe(1);
    expect(traceFibonacci('memo', 1).result.calls).toBe(1);
  });
  it('the table does one addition per cell and no calls', () => {
    for (let n = 2; n <= 70; n++) expect(traceFibonacci('table', n).result).toMatchObject({ calls: 0, additions: n - 1 });
    expect(traceFibonacci('table', 1).result).toMatchObject({ calls: 0, additions: 0 });
  });
  it('shows repeated work: fib(1) is computed fib(n) times by plain recursion', () => {
    const last = traceFibonacci('naive', 8).steps.at(-1)!.state;
    expect(last.calls[1]).toBe(21); // fib(8)
    expect(last.calls[8]).toBe(1);
    expect(traceFibonacci('memo', 8).steps.at(-1)!.state.calls.slice(2).every((c) => c >= 1)).toBe(true);
  });
});

describe('traces', () => {
  it('walks fib(3) by plain recursion in the right order', () => {
    const t = traceFibonacci('naive', 3);
    expect(t.steps.map((s) => s.action)).toEqual([
      'Call fib(3)', 'Call fib(2)', 'Call fib(1)', 'fib(1) returns 1', 'Call fib(0)', 'fib(0) returns 0', 'fib(2) = 1 + 0 = 1',
      'Call fib(1)', 'fib(1) returns 1', 'fib(3) = 1 + 1 = 2', 'fib(3) = 2',
    ]);
    expect(t.steps[2].state.frames).toEqual([3, 2, 1]);
    expect(t.steps[3].state).toMatchObject({ frames: [3, 2], returned: 1 });
  });
  it('memo reuses stored values instead of calling again', () => {
    const t = traceFibonacci('memo', 4);
    expect(t.steps[0].action).toBe('Create the memo and fill the base cases');
    expect(t.steps.some((s) => s.action === 'memo[1] = 1: reuse it')).toBe(true);
    const store = t.steps.filter((s) => s.action.startsWith('memo[') && s.action.includes('+'));
    expect(store.map((s) => s.action)).toEqual(['memo[2] = 1 + 0 = 1', 'memo[3] = 1 + 1 = 2', 'memo[4] = 2 + 1 = 3']);
  });
  it('the table fills one cell per step from the left', () => {
    const t = traceFibonacci('table', 5);
    expect(t.steps.map((s) => s.action).slice(0, 4)).toEqual(['Create a table f[0..5]', 'Set f[0] = 0 and f[1] = 1', 'f[2] = f[1] + f[0] = 1 + 0 = 1', 'f[3] = f[2] + f[1] = 1 + 1 = 2']);
    expect(t.steps.at(-2)!.state.table).toEqual([0, 1, 1, 2, 3, 5]);
  });
  it('a stored value never changes and the call stack is empty at the end', () => {
    for (const id of ['memo', 'table'] as FibId[]) {
      const t = traceFibonacci(id, 30);
      const seen: (number | null)[] = Array(31).fill(null);
      for (const s of t.steps) {
        s.state.table.forEach((v, i) => {
          if (seen[i] !== null) expect(v).toBe(seen[i]);
          seen[i] = v ?? seen[i];
        });
      }
      expect(t.steps.at(-1)!.state).toMatchObject({ status: 'done', frames: [], returned: t.result.value });
    }
  });
  it('handles n = 0 and n = 1 for every method', () => {
    for (const id of ALGORITHM_IDS) {
      expect(traceFibonacci(id, 0).result.value).toBe(0);
      expect(traceFibonacci(id, 1).result.value).toBe(1);
      expect(traceFibonacci(id, 0).steps.at(-1)!.state.status).toBe('done');
    }
  });
  it('gives every step an independent snapshot', () => {
    const t = traceFibonacci('memo', 6);
    const tables = t.steps.map((s) => s.state.table);
    expect(new Set(tables).size).toBe(tables.length);
  });
});

describe('input checks', () => {
  it('rejects values outside the supported range', () => {
    expect(() => traceFibonacci('naive', 13)).toThrow(RangeError);
    expect(() => traceFibonacci('memo', 71)).toThrow(RangeError);
    expect(() => traceFibonacci('table', -1)).toThrow(/negative/);
    expect(() => traceFibonacci('table', 2.5)).toThrow(TypeError);
    expect(() => traceFibonacci('table', NaN)).toThrow(TypeError);
  });
});

describe('registry and listings', () => {
  it('describes each method and highlights real code lines', () => {
    expect(describeFib(10, traceFibonacci('table', 10).result)).toBe('fib(10) = 55');
    const code: Record<FibId, readonly string[]> = { naive: NAIVE_CODE, memo: MEMO_CODE, table: TABLE_CODE };
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      for (const n of [0, 1, 6]) {
        for (const s of traceFibonacci(id, n).steps) {
          if (s.line === undefined) continue;
          expect(s.line).toBeGreaterThanOrEqual(1);
          expect(s.line).toBeLessThanOrEqual(code[id].length);
          expect(code[id][s.line - 1].trim()).not.toMatch(/^([{}]*|)$/);
        }
      }
    }
  });
});

describe('call tree', () => {
  const lastNodes = (id: 'naive' | 'memo', n: number) => { const t = traceFibonacci(id, n); return t.steps[t.steps.length - 1].state.nodes; };
  it('plain recursion makes one node per call, each with its answer', () => {
    const nodes = lastNodes('naive', 5);
    expect(nodes).toHaveLength(15);
    expect(nodes[0]).toMatchObject({ k: 5, parent: -1, status: 'done', result: 5 });
    expect(nodes.every((c) => c.status === 'done' && c.result !== null)).toBe(true);
    expect(nodes.filter((c) => c.parent === 0).map((c) => c.k)).toEqual([4, 3]);
  });
  it('memoization marks reused calls as hits and does not expand them', () => {
    const nodes = lastNodes('memo', 6);
    const hits = nodes.filter((c) => c.status === 'hit');
    expect(hits.length).toBeGreaterThan(0);
    nodes.forEach((c, i) => { if (c.status === 'hit') expect(nodes.some((d) => d.parent === i)).toBe(false); });
    expect(nodes).toHaveLength(traceFibonacci('memo', 6).result.calls);
  });
  it('has exactly one active node while running and the table method has none', () => {
    const t = traceFibonacci('naive', 4);
    for (const s of t.steps.slice(0, -1)) {
      const active = s.state.nodes.filter((c) => c.status === 'active').length;
      const stack = s.state.frames.length;
      expect(active).toBe(stack > 0 ? 1 : 0);
      expect(s.state.nodes.filter((c) => c.status === 'waiting').length).toBe(Math.max(0, stack - 1));
    }
    expect(traceFibonacci('table', 6).steps.every((s) => s.state.nodes.length === 0)).toBe(true);
  });
});
