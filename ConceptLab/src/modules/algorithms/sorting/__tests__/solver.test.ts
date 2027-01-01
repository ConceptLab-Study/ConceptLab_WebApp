import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, MAX_ITEMS, describeResult, traceSort, type SortAlgorithmId } from '../solver';

const reference = (v: number[]) => [...v].sort((a, b) => a - b);
const swapBased: SortAlgorithmId[] = ['bubble', 'selection', 'quick', 'heap'];
const asSorted = (a: readonly number[]) => [...a].sort((x, y) => x - y);

/** Every list of the given length with values 0..vmax. */
function* lists(len: number, vmax: number): Generator<number[]> {
  const total = (vmax + 1) ** len;
  for (let n = 0; n < total; n++) {
    const list: number[] = [];
    let x = n;
    for (let i = 0; i < len; i++) { list.push(x % (vmax + 1)); x = Math.floor(x / (vmax + 1)); }
    yield list;
  }
}

describe.each(ALGORITHM_IDS)('%s sort', (id) => {
  it('sorts representative inputs', () => {
    for (const input of [[5, 2, 9, 1, 5, 6], [1, 2, 3, 4], [4, 3, 2, 1], [7], [], [3, 3, 3], [-2, 5, -9, 0, 5], [2.5, -1.5, 2.25]]) {
      // counting and radix sort need whole numbers (radix also 0 or more); their refusals are tested in more-sorts.test.ts
      if (id === 'counting' && input.some((v) => !Number.isInteger(v))) continue;
      if (id === 'radix' && input.some((v) => !Number.isInteger(v) || v < 0)) continue;
      expect(traceSort(id, input).result.sorted).toEqual(reference(input));
    }
  });

  it('never changes the input array', () => {
    const input = [3, 1, 2];
    traceSort(id, input);
    expect(input).toEqual([3, 1, 2]);
  });

  it('matches a reference sort on every list up to length 5 (values 0 to 3) and a spread of length 6 and 7', () => {
    let count = 0;
    for (let len = 0; len <= 5; len++) {
      for (const list of lists(len, 3)) {
        expect(traceSort(id, list).result.sorted).toEqual(reference(list));
        count++;
      }
    }
    for (const list of lists(6, 2)) { expect(traceSort(id, list).result.sorted).toEqual(reference(list)); count++; }
    for (const list of lists(7, 1)) { expect(traceSort(id, list).result.sorted).toEqual(reference(list)); count++; }
    expect(count).toBeGreaterThan(1900);
  });

  it('records a trace whose every step is consistent', () => {
    const input = [4, 1, 3, 1, 5, 2, 0];
    const { steps, result } = traceSort(id, input);
    const algo = ALGORITHMS[id];
    let prevC = 0;
    let prevM = 0;
    steps.forEach((s, k) => {
      if (s.line !== undefined) expect(s.line).toBeGreaterThanOrEqual(1);
      if (s.line !== undefined) expect(s.line).toBeLessThanOrEqual(algo.pseudocode.length);
      expect(s.action.length).toBeGreaterThan(0);
      expect(s.explanation.length).toBeGreaterThan(0);
      expect(s.state.comparisons).toBeGreaterThanOrEqual(prevC);
      expect(s.state.moves).toBeGreaterThanOrEqual(prevM);
      prevC = s.state.comparisons;
      prevM = s.state.moves;
      [...s.state.active, ...s.state.done].forEach((i) => { expect(i).toBeGreaterThanOrEqual(0); expect(i).toBeLessThan(input.length); });
      if (s.state.range) expect(s.state.range[0]).toBeLessThanOrEqual(s.state.range[1]);
      expect(s.state.values).toHaveLength(input.length);
      expect(s.state.status).toBe(k === steps.length - 1 ? 'done' : 'running');
    });
    expect(steps[0].state.values).toEqual(input);
    const last = steps[steps.length - 1].state;
    expect(last.values).toEqual(reference(input));
    expect(last.done).toHaveLength(input.length);
    expect(last.comparisons).toBe(result.comparisons);
    expect(last.moves).toBe(result.moves);
  });

  it('steps never share a values array (later steps cannot change earlier ones)', () => {
    const { steps } = traceSort(id, [3, 2, 1]);
    const arrays = new Set(steps.map((s) => s.state.values));
    expect(arrays.size).toBe(steps.length);
  });

  it('handles an empty list and a single item with a short, finished trace', () => {
    for (const input of [[], [8]]) {
      const { steps, result } = traceSort(id, input);
      expect(result.sorted).toEqual(input);
      expect(steps[steps.length - 1].state.status).toBe('done');
      expect(steps.length).toBeLessThanOrEqual(input.length === 0 ? 3 : 14);
    }
    expect(describeResult(traceSort(id, []).result)).toBe('Empty list: nothing to sort');
    expect(describeResult(traceSort(id, [2, 1]).result)).toBe('Sorted: 1, 2');
  });

  it('rejects bad input', () => {
    expect(() => traceSort(id, Array.from({ length: MAX_ITEMS + 1 }, (_, i) => i))).toThrow(RangeError);
    expect(() => traceSort(id, [1, NaN])).toThrow(TypeError);
    expect(() => traceSort(id, [1, Infinity])).toThrow(TypeError);
    expect(() => traceSort(id, Array.from({ length: MAX_ITEMS }, (_, i) => MAX_ITEMS - i))).not.toThrow();
  });

  it('keeps the original position of each value, and stable sorts keep equal values in order', () => {
    const input = [2, 1, 2, 1, 2, 0, 1];
    const { result } = traceSort(id, input);
    expect(result.sorted.map((_, i) => input[result.origin[i]])).toEqual(result.sorted);
    expect([...result.origin].sort((a, b) => a - b)).toEqual(input.map((_, i) => i));
    if (ALGORITHMS[id].stable) {
      for (const list of lists(6, 2)) {
        const { origin, sorted } = traceSort(id, list).result;
        for (let i = 0; i + 1 < sorted.length; i++) if (sorted[i] === sorted[i + 1]) expect(origin[i]).toBeLessThan(origin[i + 1]);
      }
    }
  });

  it('puts done items in their final place when the algorithm says they are final', () => {
    if (ALGORITHMS[id].doneMeaning !== 'final') return;
    for (const list of [...lists(5, 2), [9, 4, 7, 1, 8, 2, 6]]) {
      const { steps } = traceSort(id, list);
      const target = reference(list);
      steps.forEach((s) => s.state.done.forEach((i) => expect(s.state.values[i]).toBe(target[i])));
    }
  });
});

describe('what each algorithm changes', () => {
  it.each(swapBased)('%s only ever swaps: every step holds the same values as the input', (id) => {
    for (const list of [[4, 1, 3, 1, 5, 2, 0], [3, 2, 1], [1, 1, 1, 2]]) {
      const key = reference(list).join();
      traceSort(id, list).steps.forEach((s) => expect(asSorted(s.state.values).join()).toBe(key));
    }
  });

  it('insertion sort keeps the sorted prefix sorted and always shows the held key', () => {
    const { steps } = traceSort('insertion', [5, 2, 4, 6, 1, 3]);
    steps.forEach((s) => {
      const prefix = s.state.done.map((i) => s.state.values[i]);
      // while a value is being shifted, the prefix can hold a temporary duplicate, but it is never out of order by more than the gap
      if (s.state.held === null && s.state.status === 'running') expect(prefix).toEqual(asSorted(prefix));
    });
    expect(steps.some((s) => s.state.held === 4)).toBe(true);
  });

  it('merge sort writes exactly n items per merge and records the ranges it merges', () => {
    const { steps, result } = traceSort('merge', [4, 3, 2, 1]);
    const merges = steps.filter((s) => s.line === 2).map((s) => s.state.range);
    expect(merges).toEqual([[0, 1], [2, 3], [0, 3]]);
    expect(result.moves).toBe(2 + 2 + 4);
  });

  it('quick sort places the pivot between smaller and not-smaller values', () => {
    const { steps } = traceSort('quick', [3, 8, 1, 5, 2]);
    const placed = steps.filter((s) => s.line === 10);
    expect(placed.length).toBeGreaterThan(0);
    placed.forEach((s) => {
      const p = s.state.active[0];
      const [lo, hi] = s.state.range!;
      for (let i = lo; i < p; i++) expect(s.state.values[i]).toBeLessThan(s.state.values[p]);
      for (let i = p + 1; i <= hi; i++) expect(s.state.values[i]).toBeGreaterThanOrEqual(s.state.values[p]);
    });
  });

  it('heap sort builds a valid max-heap before it starts moving the maximum out', () => {
    const { steps } = traceSort('heap', [3, 9, 2, 1, 4, 5, 8]);
    const firstExtract = steps.find((s) => s.line === 16)!;
    const v = firstExtract.state.values;
    // right after the first swap, the old root is at the end; before it, the array was a max-heap
    const before = [...v];
    [before[0], before[before.length - 1]] = [before[before.length - 1], before[0]];
    for (let i = 1; i < before.length; i++) expect(before[Math.floor((i - 1) / 2)]).toBeGreaterThanOrEqual(before[i]);
  });
});

describe('known counts', () => {
  it('bubble sort stops after one pass on sorted input', () => {
    const { result } = traceSort('bubble', [1, 2, 3, 4, 5]);
    expect(result.comparisons).toBe(4);
    expect(result.moves).toBe(0);
  });
  it('bubble sort on a reversed list of 4 needs 6 comparisons and 6 swaps', () => {
    const { result } = traceSort('bubble', [4, 3, 2, 1]);
    expect(result.comparisons).toBe(6);
    expect(result.moves).toBe(6);
  });
  it('selection sort always makes n(n-1)/2 comparisons and at most n-1 swaps', () => {
    for (const list of [[5, 4, 3, 2, 1], [1, 2, 3, 4, 5], [3, 1, 2, 5, 4]]) {
      const { result } = traceSort('selection', list);
      expect(result.comparisons).toBe(10);
      expect(result.moves).toBeLessThanOrEqual(4);
    }
  });
  it('insertion sort on sorted input makes n-1 comparisons and no writes', () => {
    const { result } = traceSort('insertion', [1, 2, 3, 4, 5]);
    expect(result.comparisons).toBe(4);
    expect(result.moves).toBe(0);
  });
  it('insertion sort on a reversed list of 4 shifts 6 times and writes 3 keys', () => {
    const { result } = traceSort('insertion', [4, 3, 2, 1]);
    expect(result.moves).toBe(6 + 3);
  });
  it('quick sort is quadratic on sorted input and much cheaper on a balanced one', () => {
    const sorted = traceSort('quick', Array.from({ length: 32 }, (_, i) => i)).result.comparisons;
    expect(sorted).toBe((32 * 31) / 2);
    const balanced = traceSort('quick', [8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]).result.comparisons;
    expect(balanced).toBeLessThan(sorted / 2);
  });
  it('merge sort comparisons stay under n log2 n', () => {
    const list = Array.from({ length: 64 }, (_, i) => (i * 37) % 64);
    expect(traceSort('merge', list).result.comparisons).toBeLessThanOrEqual(64 * 6);
  });
  it('sorts a full-size list of 100', () => {
    const list = Array.from({ length: 100 }, (_, i) => (i * 7919) % 101);
    for (const id of ALGORITHM_IDS) expect(traceSort(id, list).result.sorted).toEqual(reference(list));
  });
  it('rejects an unknown algorithm', () => {
    expect(() => traceSort('bogus' as SortAlgorithmId, [1])).toThrow(RangeError);
  });
});
