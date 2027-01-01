import { describe, expect, it } from 'vitest';
import {
  describeResult, firstUnsortedIndex, LINE, MAX_ITEMS, maxIterations, PSEUDOCODE, traceBinarySearch,
} from '../solver';

const lines = (v: number[], t: number) => traceBinarySearch(v, t).steps.map((s) => s.line);

describe('answers', () => {
  it('finds values in the middle, at both ends, and in a single-item list', () => {
    const a = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
    expect(traceBinarySearch(a, 23).result).toMatchObject({ found: true, index: 5 });
    expect(traceBinarySearch(a, 2).result).toMatchObject({ found: true, index: 0 });
    expect(traceBinarySearch(a, 91).result).toMatchObject({ found: true, index: 9 });
    expect(traceBinarySearch([7], 7).result).toMatchObject({ found: true, index: 0 });
  });
  it('reports not found for missing values, below, above, and between', () => {
    const a = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
    for (const t of [1, 40, 92, 6]) expect(traceBinarySearch(a, t).result).toMatchObject({ found: false, index: null });
    expect(traceBinarySearch([7], 3).result.found).toBe(false);
  });
  it('handles an empty list', () => {
    const t = traceBinarySearch([], 5);
    expect(t.result).toEqual({ found: false, index: null, iterations: 0, comparisons: 0 });
    expect(t.steps.map((s) => s.line)).toEqual([LINE.init, LINE.check, LINE.notFound]);
  });
  it('handles negatives, decimals and duplicates', () => {
    expect(traceBinarySearch([-9, -3.5, 0, 2.25, 8], -3.5).result.index).toBe(1);
    const dup = [1, 2, 2, 2, 3];
    const r = traceBinarySearch(dup, 2).result;
    expect(r.found).toBe(true);
    expect(dup[r.index!]).toBe(2);
    expect(traceBinarySearch([4, 4, 4, 4], 4).result.found).toBe(true);
  });
});

describe('exact step sequences', () => {
  const L = LINE;
  it('finds 7 in [1,3,5,7,9]', () => {
    expect(lines([1, 3, 5, 7, 9], 7)).toEqual([L.init, L.check, L.mid, L.equal, L.less, L.moveLow, L.check, L.mid, L.equal, L.found]);
  });
  it('misses 4 in [1,3,5,7,9]', () => {
    expect(lines([1, 3, 5, 7, 9], 4)).toEqual([
      L.init,
      L.check, L.mid, L.equal, L.less, L.moveHigh,
      L.check, L.mid, L.equal, L.less, L.moveLow,
      L.check, L.mid, L.equal, L.less, L.moveLow,
      L.check, L.notFound,
    ]);
  });
  it('finds the only item at once', () => expect(lines([5], 5)).toEqual([L.init, L.check, L.mid, L.equal, L.found]));
  it('shows low, mid and high as the range narrows', () => {
    const { steps } = traceBinarySearch([1, 3, 5, 7, 9], 7);
    const at = (n: number) => steps[n].state;
    expect([at(0).low, at(0).high, at(0).mid]).toEqual([0, 4, null]);
    expect(at(2).mid).toBe(2);
    expect([at(5).low, at(5).high]).toEqual([3, 4]);
    expect(at(8).mid).toBe(3);
    expect(steps.at(-1)!.state).toMatchObject({ status: 'found', foundIndex: 3 });
  });
  it('counts iterations and comparisons', () => {
    expect(traceBinarySearch([1, 3, 5, 7, 9], 7).result).toMatchObject({ iterations: 2, comparisons: 3 });
    expect(traceBinarySearch([1, 3, 5, 7, 9], 4).result).toMatchObject({ iterations: 3, comparisons: 6 });
  });
});

describe('input checks', () => {
  it('rejects an unsorted list and says where', () => {
    expect(() => traceBinarySearch([1, 5, 3], 3)).toThrow(/a\[1\] = 5 is larger than a\[2\] = 3/);
    expect(firstUnsortedIndex([1, 2, 2, 3])).toBe(-1);
    expect(firstUnsortedIndex([3, 2])).toBe(0);
    expect(firstUnsortedIndex([])).toBe(-1);
  });
  it('rejects non-numbers and oversized lists', () => {
    expect(() => traceBinarySearch([1, NaN, 3], 1)).toThrow(TypeError);
    expect(() => traceBinarySearch([1, 2], NaN)).toThrow(TypeError);
    expect(() => traceBinarySearch([1, 2], Infinity)).toThrow(TypeError);
    expect(() => traceBinarySearch({ length: MAX_ITEMS + 1 } as unknown as number[], 1)).toThrow(RangeError);
  });
  it('describes results', () => {
    expect(describeResult(23, traceBinarySearch([5, 23], 23).result)).toBe('23 found at index 1');
    expect(describeResult(9, traceBinarySearch([5, 23], 9).result)).toBe('9 is not in the list');
  });
});

describe('invariants hold for every small sorted list and target', () => {
  // All non-decreasing lists over values 0..4 with length 0..6, and every target from -1 to 5.
  const lists: number[][] = [];
  const build = (prefix: number[], min: number) => {
    lists.push(prefix);
    if (prefix.length === 6) return;
    for (let v = min; v <= 4; v++) build([...prefix, v], v);
  };
  build([], 0);

  it('matches linear search and keeps every step consistent', () => {
    expect(lists).toHaveLength(462);
    let cases = 0;
    for (const a of lists) {
      for (let t = -1; t <= 5; t++) {
        const { steps, result } = traceBinarySearch(a, t);
        const present = a.includes(t);
        expect(result.found, `${a} / ${t}`).toBe(present);
        if (result.found) expect(a[result.index!]).toBe(t);
        expect(result.iterations).toBeLessThanOrEqual(maxIterations(a.length));
        expect(steps.at(-1)!.state.status).toBe(present ? 'found' : 'not-found');

        let prevSize = Infinity;
        steps.forEach((s, i) => {
          const x = s.state;
          expect(s.line).toBeGreaterThanOrEqual(1);
          expect(s.line).toBeLessThanOrEqual(PSEUDOCODE.length);
          if (i < steps.length - 1) expect(x.status).toBe('running');
          expect(x.low).toBeGreaterThanOrEqual(0);
          expect(x.high).toBeLessThan(a.length);
          const size = Math.max(0, x.high - x.low + 1);
          expect(size).toBeLessThanOrEqual(prevSize); // the range never grows
          prevSize = size;
          if (x.mid !== null && s.line !== LINE.notFound && x.status === 'running') {
            expect(x.mid).toBeGreaterThanOrEqual(0);
            expect(x.mid).toBeLessThan(a.length);
          }
          // If the target is in the list, an occurrence always stays inside the range until it is found.
          if (present && x.status === 'running') {
            const inside = a.slice(x.low, x.high + 1).includes(t);
            expect(inside, `${a} / ${t} step ${i}`).toBe(true);
          }
        });
        cases++;
      }
    }
    expect(cases).toBe(462 * 7);
  });
});

describe('size and the snapshot design', () => {
  it('handles a 100,000 item list in about 17 iterations without copying the list', () => {
    const big = Array.from({ length: 100_000 }, (_, i) => i * 2);
    const t = traceBinarySearch(big, 99_998);
    expect(t.result.found).toBe(true);
    expect(t.result.iterations).toBeLessThanOrEqual(maxIterations(100_000));
    expect(maxIterations(100_000)).toBe(17);
    expect(t.steps[0].state.values).toBe(t.steps.at(-1)!.state.values); // same array object in every step
  });
  it('computes the iteration bound', () => {
    expect([0, 1, 2, 3, 4, 7, 8, 1000].map(maxIterations)).toEqual([0, 1, 2, 2, 3, 3, 4, 10]);
  });
});
