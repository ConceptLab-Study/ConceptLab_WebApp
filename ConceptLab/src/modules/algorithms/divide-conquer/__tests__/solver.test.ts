import { describe, expect, it } from 'vitest';
import { ALGORITHMS, INVERSIONS_CODE, LINES, MAXSUB_CODE, POWER_CODE, describeDc, traceDc, traceInversions, traceMaxSubarray, tracePower, type DcInput } from '../solver';

let seed = 99;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const list = (n: number, lo = -99, hi = 99) => Array.from({ length: n }, () => lo + rnd(hi - lo + 1));

// Independent references.
const kadane = (a: number[]) => { let best = a[0]; let cur = a[0]; for (let i = 1; i < a.length; i++) { cur = Math.max(a[i], cur + a[i]); best = Math.max(best, cur); } return best; };
const maxBrute = (a: number[]) => { let b = -Infinity; for (let i = 0; i < a.length; i++) { let s = 0; for (let j = i; j < a.length; j++) { s += a[j]; b = Math.max(b, s); } } return b; };
const invBrute = (a: number[]) => { let c = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) c++; return c; };

describe('fast power', () => {
  it('known values', () => {
    expect(tracePower(2, 10).result.value).toBe(1024);
    expect(tracePower(3, 13).result.value).toBe(1594323);
    expect(tracePower(5, 0).result).toMatchObject({ value: 1, calls: 1 });
    expect(tracePower(2, 15).result.value).toBe(32768);
  });
  it('matches repeated multiplication for every base and exponent', () => {
    for (let b = 2; b <= 9; b++) for (let e = 0; e <= 15; e++) expect(tracePower(b, e).result.value).toBe(b ** e);
  });
  it('makes about log2(e) + 2 calls, one chain', () => {
    expect(tracePower(2, 10).result.calls).toBe(5); // 10, 5, 2, 1, 0
    const nodes = tracePower(2, 10).steps.at(-1)!.state.nodes;
    nodes.forEach((n, i) => expect(n.parent).toBe(i - 1));
  });
  it('rejects bad input', () => {
    expect(() => tracePower(1, 3)).toThrow('base');
    expect(() => tracePower(2, 16)).toThrow('exponent');
    expect(() => tracePower(2, -1)).toThrow('exponent');
  });
});

describe('maximum subarray', () => {
  it('known values', () => {
    expect(traceMaxSubarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]).result.value).toBe(6);
    expect(traceMaxSubarray([-4, -2, -7, -1]).result.value).toBe(-1);
    expect(traceMaxSubarray([7]).result).toMatchObject({ value: 7, calls: 1 });
  });
  it('matches Kadane and brute force on 500 random lists', () => {
    for (let k = 0; k < 500; k++) {
      const a = list(1 + rnd(10));
      const v = traceMaxSubarray(a).result.value;
      expect(v).toBe(kadane(a));
      expect(v).toBe(maxBrute(a));
    }
  });
  it('the call tree has 2n - 1 nodes', () => {
    for (let n = 1; n <= 10; n++) expect(traceMaxSubarray(list(n)).result.calls).toBe(2 * n - 1);
  });
});

describe('counting inversions', () => {
  it('known values', () => {
    expect(traceInversions([8, 4, 2, 1]).result.value).toBe(6);
    expect(traceInversions([1, 2, 3, 4, 5]).result.value).toBe(0);
    expect(traceInversions([2, 4, 1, 3, 5]).result.value).toBe(3);
    expect(traceInversions([3, 3, 3]).result.value).toBe(0);
  });
  it('matches the pair-by-pair count on 500 random lists (with many repeats too)', () => {
    for (let k = 0; k < 500; k++) {
      const a = k % 2 ? list(1 + rnd(10)) : list(1 + rnd(10), 0, 3);
      expect(traceInversions(a).result.value).toBe(invBrute(a));
    }
  });
  it('the list is sorted at the end', () => {
    const a = [5, 2, 9, 1, 7, 3];
    expect(traceInversions(a).steps.at(-1)!.state.arr).toEqual([...a].sort((x, y) => x - y));
  });
  it('rejects empty, long and big input', () => {
    expect(() => traceInversions([])).toThrow('at least one');
    expect(() => traceInversions(Array(11).fill(1))).toThrow('At most');
    expect(() => traceMaxSubarray([100])).toThrow('from -99');
  });
});

describe('traces in general', () => {
  const inputs: DcInput[] = [{ id: 'power', base: 2, exp: 10 }, { id: 'maxsub', list: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, { id: 'inversions', list: [8, 4, 2, 1, 7, 3] }];
  it.each([0, 1, 2])('input %i: the tree is consistent at every step', (k) => {
    const t = traceDc(inputs[k]);
    const final = t.steps.at(-1)!.state;
    expect(final.status).toBe('done');
    expect(final.nodes.every((n) => n.status === 'done' && n.result !== null)).toBe(true);
    let prev = 0;
    for (const s of t.steps) {
      expect(s.state.nodes.length).toBeGreaterThanOrEqual(prev); prev = s.state.nodes.length;
      const active = s.state.nodes.filter((n) => n.status === 'active').length;
      expect(active).toBeLessThanOrEqual(1);
      s.state.nodes.forEach((n, i) => { if (n.parent >= 0) expect(n.parent).toBeLessThan(i); });
      expect(s.state.calls).toBe(s.state.nodes.length);
    }
  });
  it('highlights real lines, uses every named line, and the listings fit', () => {
    type Old = 'power' | 'maxsub' | 'inversions';
    const lists: Record<Old, readonly string[]> = { power: POWER_CODE, maxsub: MAXSUB_CODE, inversions: INVERSIONS_CODE };
    const cases: Record<Old, DcInput[]> = {
      power: [{ id: 'power', base: 2, exp: 10 }, { id: 'power', base: 3, exp: 0 }],
      maxsub: [{ id: 'maxsub', list: [1, -2, 3, 4] }],
      inversions: [{ id: 'inversions', list: [3, 1, 2] }],
    };
    for (const id of ['power', 'maxsub', 'inversions'] as const) {
      const used = new Set(cases[id].flatMap((c) => traceDc(c).steps.map((s) => s.line)));
      Object.entries(LINES[id]).forEach(([name, n]) => expect(used.has(n), `${id}.${name}`).toBe(true));
      used.forEach((n) => { if (n !== undefined) expect(lists[id][n - 1].trim()).not.toBe(''); });
      lists[id].forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      expect(ALGORITHMS[id].code).toBe(lists[id]);
    }
  });
  it('describes results', () => {
    const p = traceDc(inputs[0]); expect(describeDc('power', p.result, inputs[0])).toBe('2^10 = 1024');
    expect(describeDc('inversions', traceInversions([1, 2]).result, inputs[2])).toContain('No inversions');
    expect(describeDc('maxsub', traceMaxSubarray([4]).result, inputs[1])).toBe('Maximum subarray sum: 4');
  });
});
