import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, MAX_ITEMS, describeLinear, describeSliding, describeTwoPointer, fmt, firstUnsortedIndex,
  traceLinearSearch, traceSlidingWindow, traceTwoPointer,
  LINEAR_PSEUDOCODE, TWO_POINTER_PSEUDOCODE, SLIDING_PSEUDOCODE,
} from '../solver';

/** Every list of the given length with values lo..hi. */
function* lists(len: number, lo: number, hi: number): Generator<number[]> {
  const base = hi - lo + 1;
  for (let n = 0; n < base ** len; n++) {
    const list: number[] = [];
    let x = n;
    for (let i = 0; i < len; i++) { list.push(lo + (x % base)); x = Math.floor(x / base); }
    yield list;
  }
}
const sortedLists = function* (len: number, lo: number, hi: number) {
  for (const l of lists(len, lo, hi)) if (firstUnsortedIndex(l) === -1) yield l;
};

describe('linear search', () => {
  it('finds the first match, or reports not found, on every list up to length 5', () => {
    let cases = 0;
    for (let len = 0; len <= 5; len++) {
      for (const list of lists(len, 0, 3)) {
        for (let t = -1; t <= 4; t++) {
          const { result } = traceLinearSearch(list, t);
          const idx = list.indexOf(t);
          expect(result.found).toBe(idx !== -1);
          expect(result.index).toBe(idx === -1 ? null : idx);
          expect(result.comparisons).toBe(idx === -1 ? list.length : idx + 1);
          cases++;
        }
      }
    }
    expect(cases).toBeGreaterThan(5000);
  });

  it('has the exact line sequence for a hit and a miss', () => {
    expect(traceLinearSearch([4, 7], 7).steps.map((s) => s.line)).toEqual([2, 3, 2, 3, 4]);
    expect(traceLinearSearch([4, 7], 9).steps.map((s) => s.line)).toEqual([2, 3, 2, 3, 6]);
    expect(traceLinearSearch([], 9).steps.map((s) => s.line)).toEqual([2, 6]);
  });

  it('records a consistent trace: index moves one at a time, counters never drop, the end is final', () => {
    const { steps, result } = traceLinearSearch([5, 3, 8, 3, 1], 3);
    let prev = -1;
    let prevC = 0;
    steps.forEach((s, k) => {
      expect(s.state.comparisons).toBeGreaterThanOrEqual(prevC);
      prevC = s.state.comparisons;
      if (s.state.index !== null) { expect(s.state.index).toBeGreaterThanOrEqual(prev); expect(s.state.index - prev).toBeLessThanOrEqual(1); prev = s.state.index; }
      expect(s.state.status).toBe(k === steps.length - 1 ? 'found' : 'running');
      expect(s.line).toBeLessThanOrEqual(LINEAR_PSEUDOCODE.length);
    });
    expect(result).toEqual({ found: true, index: 1, comparisons: 2 });
    expect(steps[steps.length - 1].state.foundIndex).toBe(1);
  });

  it('shares one values array across steps and never changes the input', () => {
    const input = [3, 1, 2];
    const { steps } = traceLinearSearch(input, 2);
    expect(new Set(steps.map((s) => s.state.values)).size).toBe(1);
    expect(input).toEqual([3, 1, 2]);
  });

  it('handles negatives, decimals, a duplicate and a big list', () => {
    expect(traceLinearSearch([-2, 2.5, -2], -2).result.index).toBe(0);
    expect(traceLinearSearch([0.1, 0.2], 0.2).result.index).toBe(1);
    const big = Array.from({ length: MAX_ITEMS }, (_, i) => i);
    expect(traceLinearSearch(big, MAX_ITEMS - 1).result).toEqual({ found: true, index: MAX_ITEMS - 1, comparisons: MAX_ITEMS });
  });

  it('rejects bad input and describes results', () => {
    expect(() => traceLinearSearch(Array(MAX_ITEMS + 1).fill(0), 1)).toThrow(RangeError);
    expect(() => traceLinearSearch([1, NaN], 1)).toThrow(TypeError);
    expect(() => traceLinearSearch([1], Infinity)).toThrow(TypeError);
    expect(describeLinear(7, traceLinearSearch([7], 7).result)).toBe('7 found at index 0');
    expect(describeLinear(8, traceLinearSearch([7], 8).result)).toBe('8 is not in the list');
  });
});

describe('two pointers (pair with a given sum)', () => {
  it('agrees with brute force on every sorted list up to length 6, for every target', () => {
    let cases = 0;
    for (let len = 0; len <= 6; len++) {
      for (const list of sortedLists(len, 0, 4)) {
        for (let t = -1; t <= 9; t++) {
          const { result } = traceTwoPointer(list, t);
          let exists = false;
          for (let i = 0; i < len; i++) for (let j = i + 1; j < len; j++) if (list[i] + list[j] === t) exists = true;
          expect(result.found).toBe(exists);
          if (result.pair) {
            const [l, r] = result.pair;
            expect(l).toBeLessThan(r);
            expect(list[l] + list[r]).toBe(t);
          }
          expect(result.rounds).toBeLessThanOrEqual(Math.max(0, len - 1));
          cases++;
        }
      }
    }
    expect(cases).toBeGreaterThan(5000);
  });

  it('has the exact line sequence for a hit, a miss, and tiny lists', () => {
    // [1,2,4,7] target 9: 1+7=8 <9 -> left; 2+7=9 found
    expect(traceTwoPointer([1, 2, 4, 7], 9).steps.map((s) => s.line)).toEqual([2, 3, 4, 8, 3, 4, 6]);
    // target 100: 8, 9... pointers move until they meet
    expect(traceTwoPointer([1, 2, 4], 100).steps.map((s) => s.line)).toEqual([2, 3, 4, 8, 3, 4, 8, 3, 12]);
    expect(traceTwoPointer([], 1).steps.map((s) => s.line)).toEqual([2, 3, 12]);
    expect(traceTwoPointer([5], 5).steps.map((s) => s.line)).toEqual([2, 3, 12]);
  });

  it('moves the pointers only towards each other, never skipping a possible pair', () => {
    for (const list of sortedLists(6, 0, 3)) {
      for (let t = 0; t <= 6; t++) {
        const { steps } = traceTwoPointer(list, t);
        let l = 0;
        let r = list.length - 1;
        steps.forEach((s) => {
          expect(s.state.left).toBeGreaterThanOrEqual(l);
          expect(s.state.right).toBeLessThanOrEqual(r);
          l = s.state.left; r = s.state.right;
          if (s.line === 4) expect(s.state.sum).toBe(list[s.state.left] + list[s.state.right]);
          if (s.line === 3) expect(s.state.sum).toBeNull();
        });
      }
    }
  });

  it('keeps a consistent final state', () => {
    const { steps, result } = traceTwoPointer([1, 3, 5, 8, 11], 13);
    const last = steps[steps.length - 1];
    expect(last.state.status).toBe('found');
    expect(last.state.pair).toEqual(result.pair);
    expect(result.pair).toEqual([2, 3]);
    steps.slice(0, -1).forEach((s) => expect(s.state.status).toBe('running'));
    expect(describeTwoPointer(13, result, [1, 3, 5, 8, 11])).toBe('5 + 8 = 13 (indices 2 and 3)');
    expect(describeTwoPointer(99, traceTwoPointer([1, 2], 99).result, [1, 2])).toBe('No two items add up to 99');
  });

  it('works with negatives and decimals, and never pairs an item with itself', () => {
    expect(traceTwoPointer([-5, -1, 0, 3, 8], 3).result.pair).toEqual([0, 4]);
    expect(traceTwoPointer([0.5, 1.5, 2.25], 2).result.pair).toEqual([0, 1]);
    expect(traceTwoPointer([2, 5], 4).result.found).toBe(false);
  });

  it('requires a sorted list and rejects bad input', () => {
    expect(() => traceTwoPointer([3, 1, 2], 4)).toThrow('The list must be sorted: a[0] = 3 is larger than a[1] = 1');
    expect(() => traceTwoPointer([1, 2], NaN)).toThrow(TypeError);
    expect(() => traceTwoPointer(Array(MAX_ITEMS + 1).fill(0), 1)).toThrow(RangeError);
  });

  it('handles a large sorted list in at most n - 1 rounds', () => {
    const big = Array.from({ length: MAX_ITEMS }, (_, i) => i);
    const { result } = traceTwoPointer(big, 2 * MAX_ITEMS - 3);
    expect(result.pair).toEqual([MAX_ITEMS - 2, MAX_ITEMS - 1]);
    expect(traceTwoPointer(big, -5).result.rounds).toBeLessThanOrEqual(MAX_ITEMS - 1);
  });
});

describe('sliding window (largest sum of k neighbours)', () => {
  it('agrees with brute force (including the earliest best window) for every list up to length 6', () => {
    let cases = 0;
    for (let len = 1; len <= 6; len++) {
      for (const list of lists(len, -2, 2)) {
        for (let k = 1; k <= len; k++) {
          let best = -Infinity;
          let start = -1;
          for (let s = 0; s + k <= len; s++) {
            const sum = list.slice(s, s + k).reduce((a, b) => a + b, 0);
            if (sum > best) { best = sum; start = s; }
          }
          const { result } = traceSlidingWindow(list, k);
          expect(result).toEqual({ best, start, end: start + k - 1, slides: len - k });
          cases++;
        }
      }
    }
    expect(cases).toBeGreaterThan(20000);
  });

  it('has the exact line sequence and keeps a correct running sum on every step', () => {
    const list = [2, 1, 5, 1, 3, 2];
    const { steps } = traceSlidingWindow(list, 3);
    expect(steps.map((s) => s.line)).toEqual([3, 7, 8, 7, 8, 7, 8, 13]);
    steps.forEach((s) => {
      const { start, end, sum, k, best, bestStart } = s.state;
      expect(end - start + 1).toBe(k);
      expect(sum).toBe(list.slice(start, end + 1).reduce((a, b) => a + b, 0));
      expect(best).toBe(list.slice(bestStart, bestStart + k).reduce((a, b) => a + b, 0));
      // once a window has been compared, the best is at least as large as the window's sum
      if (s.line !== 7) expect(best).toBeGreaterThanOrEqual(sum);
    });
    const last = steps[steps.length - 1];
    expect(last.state.status).toBe('done');
    expect(last.state.best).toBe(9);
    expect(describeSliding({ best: 9, start: 2, end: 4, slides: 3 })).toBe('Largest sum 9, from indices 2 to 4');
  });

  it('the best sum never decreases and the window moves one place at a time', () => {
    const { steps } = traceSlidingWindow([4, -1, 2, 8, -3, 7, 1], 2);
    let best = -Infinity;
    let start = 0;
    steps.forEach((s) => {
      expect(s.state.best).toBeGreaterThanOrEqual(best);
      best = s.state.best;
      expect(s.state.start - start).toBeGreaterThanOrEqual(0);
      expect(s.state.start - start).toBeLessThanOrEqual(1);
      start = s.state.start;
    });
  });

  it('handles k = 1, k = n, one item, negatives only, and ties (the earlier window wins)', () => {
    expect(traceSlidingWindow([3, 9, 4], 1).result).toMatchObject({ best: 9, start: 1 });
    expect(traceSlidingWindow([3, 9, 4], 3)).toMatchObject({ result: { best: 16, start: 0, slides: 0 } });
    expect(traceSlidingWindow([3, 9, 4], 3).steps.map((s) => s.line)).toEqual([3, 13]);
    expect(traceSlidingWindow([5], 1).result.best).toBe(5);
    expect(traceSlidingWindow([-5, -2, -9], 2).result).toMatchObject({ best: -7, start: 0 });
    expect(traceSlidingWindow([1, 2, 2, 1], 2).result).toMatchObject({ best: 4, start: 1 });
    expect(traceSlidingWindow([2, 2, 2, 2], 2).result.start).toBe(0);
  });

  it('handles decimals without showing floating point noise', () => {
    const { result, steps } = traceSlidingWindow([0.1, 0.2, 0.3, 0.1], 2);
    expect(result.best).toBeCloseTo(0.5, 10);
    expect(fmt(0.1 + 0.2)).toBe('0.3');
    steps.forEach((s) => expect(s.action).not.toMatch(/0000000|9999999/));
  });

  it('rejects a bad window size or list', () => {
    expect(() => traceSlidingWindow([1, 2, 3], 0)).toThrow(RangeError);
    expect(() => traceSlidingWindow([1, 2, 3], 1.5)).toThrow(RangeError);
    expect(() => traceSlidingWindow([1, 2, 3], NaN)).toThrow(RangeError);
    expect(() => traceSlidingWindow([1, 2, 3], 4)).toThrow('larger than the list');
    expect(() => traceSlidingWindow([], 1)).toThrow(RangeError);
    expect(() => traceSlidingWindow([1, Infinity], 1)).toThrow(TypeError);
  });

  it('handles a large list quickly', () => {
    const big = Array.from({ length: MAX_ITEMS }, (_, i) => (i * 31) % 17);
    const { result } = traceSlidingWindow(big, 100);
    expect(result.slides).toBe(MAX_ITEMS - 100);
    expect(result.end - result.start).toBe(99);
  });
});

describe('registry', () => {
  it('lists three algorithms whose C++ code is the listing the page shows', () => {
    expect(Object.keys(ALGORITHMS)).toEqual(['linear', 'two-pointer', 'sliding-window']);
    expect(ALGORITHMS.linear.pseudocode).toBe(LINEAR_PSEUDOCODE);
    expect(ALGORITHMS['two-pointer'].pseudocode).toBe(TWO_POINTER_PSEUDOCODE);
    expect(ALGORITHMS['sliding-window'].pseudocode).toBe(SLIDING_PSEUDOCODE);
    expect(ALGORITHMS['two-pointer'].needsSorted).toBe(true);
    expect(ALGORITHMS.linear.needsSorted).toBe(false);
  });
});
