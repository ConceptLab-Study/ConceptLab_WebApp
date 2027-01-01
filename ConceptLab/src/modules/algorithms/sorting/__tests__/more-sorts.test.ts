import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, PIVOT_RULES, stabilityReport, traceSort, type PivotRule, type SortAlgorithmId } from '../solver';

const ints = (seed: number, n: number, lo = 0, hi = 40): number[] => {
  let a = seed;
  return Array.from({ length: n }, () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return lo + (a % (hi - lo + 1)); });
};
const NEW: SortAlgorithmId[] = ['shell', 'counting', 'radix', 'bucket'];

describe('ten sorting algorithms', () => {
  it('has the four new ones', () => { expect(ALGORITHM_IDS).toHaveLength(10); for (const id of NEW) expect(ALGORITHM_IDS).toContain(id); });

  it.each(ALGORITHM_IDS)('%s sorts 300 random lists correctly, including duplicates and tiny lists', (id) => {
    for (let t = 0; t < 300; t++) {
      const list = ints(t + 1, t % 14, 0, t % 3 === 0 ? 5 : 60);
      const tr = traceSort(id, list);
      expect(tr.result.sorted, `${id} ${list}`).toEqual([...list].sort((a, b) => a - b));
      expect(tr.steps[tr.steps.length - 1].state.status).toBe('done');
      expect([...tr.result.origin].sort((a, b) => a - b)).toEqual(list.map((_, i) => i));
    }
  });

  it('counting, shell and bucket also handle negatives; bucket handles decimals', () => {
    for (const id of ['counting', 'shell', 'bucket'] as const) expect(traceSort(id, [3, -2, 0, -2, 7, -9]).result.sorted).toEqual([-9, -2, -2, 0, 3, 7]);
    expect(traceSort('bucket', [0.5, 0.25, 0.75, 0.1, 0.9]).result.sorted).toEqual([0.1, 0.25, 0.5, 0.75, 0.9]);
    expect(traceSort('bucket', [4, 4, 4]).result.sorted).toEqual([4, 4, 4]);
  });

  it('refuses input a method cannot handle, in plain words', () => {
    expect(() => traceSort('counting', [1.5, 2])).toThrow(/whole numbers/);
    expect(() => traceSort('counting', [0, 5000])).toThrow(/apart/);
    expect(() => traceSort('radix', [3, -1])).toThrow(/0 or more/);
    expect(() => traceSort('radix', [2.5])).toThrow(/whole numbers/);
  });

  it('counting and radix make no comparisons; counting shows counts, radix shows one pass per digit', () => {
    const c = traceSort('counting', [4, 2, 2, 8, 3, 3, 1]);
    expect(c.result.comparisons).toBe(0);
    expect(c.steps.some((s) => s.state.aux?.title.startsWith('count'))).toBe(true);
    expect(c.steps.some((s) => s.state.aux?.title.startsWith('out'))).toBe(true);
    const r = traceSort('radix', [170, 45, 75, 90, 802, 24, 2, 66]);
    expect(r.result.comparisons).toBe(0);
    expect(r.steps.filter((s) => /^Pass \d: the/.test(s.action))).toHaveLength(3);
    expect(r.result.sorted).toEqual([2, 24, 45, 66, 75, 90, 170, 802]);
    expect(traceSort('radix', [0, 0]).result.sorted).toEqual([0, 0]);
  });

  it('the stable ones are stable and the unstable ones can be caught being unstable', () => {
    for (const id of ALGORITHM_IDS) {
      let caught = false;
      for (let t = 0; t < 200; t++) {
        const list = ints(t + 7, 9, 0, 4);
        const tr = traceSort(id, list);
        const rep = stabilityReport(list, tr.result);
        if (!rep.stable) caught = true;
      }
      expect(caught, `${id} stable=${ALGORITHMS[id].stable}`).toBe(!ALGORITHMS[id].stable);
    }
  });

  it('stability report names the pair', () => {
    const list = [4, 2, 4, 1, 2, 3, 1];
    const tr = traceSort('selection', list);
    const rep = stabilityReport(list, tr.result);
    if (!rep.stable) expect(rep.text).toMatch(/swapped their original order/);
    expect(stabilityReport([1, 2, 3], traceSort('bubble', [1, 2, 3]).result).text).toMatch(/no equal values/);
    expect(stabilityReport([2, 2], traceSort('bubble', [2, 2]).result).stable).toBe(true);
  });

  it.each(Object.keys(PIVOT_RULES) as PivotRule[])('quick sort with the %s pivot sorts correctly and is repeatable', (pivot) => {
    for (let t = 0; t < 150; t++) {
      const list = ints(t + 3, t % 15, 0, 30);
      const a = traceSort('quick', list, { pivot });
      expect(a.result.sorted).toEqual([...list].sort((x, y) => x - y));
      expect(traceSort('quick', list, { pivot }).steps.length).toBe(a.steps.length);
    }
  });

  it('on a sorted list the middle and median-of-three pivots avoid the lopsided worst case', () => {
    const sorted = Array.from({ length: 30 }, (_, i) => i);
    const last = traceSort('quick', sorted, { pivot: 'last' }).result.comparisons;
    const mid = traceSort('quick', sorted, { pivot: 'middle' }).result.comparisons;
    const med = traceSort('quick', sorted, { pivot: 'median3' }).result.comparisons;
    expect(last).toBe(30 * 29 / 2);
    expect(mid).toBeLessThan(last / 2);
    expect(med).toBeLessThan(last / 2);
  });

  it('shell sort uses a smaller gap each round and ends with gap 1', () => {
    const t = traceSort('shell', [9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(t.steps.filter((s) => /^Gap /.test(s.action)).map((s) => s.action)).toEqual(['Gap 4', 'Gap 2', 'Gap 1']);
  });
});
