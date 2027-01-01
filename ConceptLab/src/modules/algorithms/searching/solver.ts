import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Three searching patterns on a list of numbers: linear search, two pointers (pair with a given sum
 * in a sorted list) and a sliding window (largest sum of k neighbours). Pure TypeScript; every trace
 * is recorded while the algorithm really runs. None of them changes the list, so all steps share it.
 */
export const MAX_ITEMS = 10_000;

export type SearchAlgorithmId = 'linear' | 'two-pointer' | 'sliding-window';

const checkList = (values: readonly number[]) => {
  if (values.length > MAX_ITEMS) throw new RangeError(`The list has more than ${MAX_ITEMS} items`);
  if (values.some((v) => !Number.isFinite(v))) throw new TypeError('Every list value must be a number');
};

/** Index of the first pair that is out of order, or -1 when the list is sorted (equal neighbours are fine). */
export function firstUnsortedIndex(values: readonly number[]): number {
  for (let i = 0; i + 1 < values.length; i++) if (values[i] > values[i + 1]) return i;
  return -1;
}

/** Rounds away floating-point noise such as 0.30000000000000004 for display. */
export const fmt = (x: number): string => String(Math.round(x * 1e10) / 1e10);

const items = (n: number) => `${n} item${n === 1 ? '' : 's'}`;

/* ---------------------------------------------------------------- linear */

export interface LinearState {
  values: readonly number[];
  target: number;
  /** The index being looked at, or null before the loop starts and when the list is empty. */
  index: number | null;
  status: 'running' | 'found' | 'not-found';
  foundIndex: number | null;
  comparisons: number;
}
export interface LinearResult { found: boolean; index: number | null; comparisons: number }
export type LinearStep = ExecutionStep<LinearState>;

export const LINEAR_PSEUDOCODE: readonly string[] = [
  "int linearSearch(const vector<double>& a, double target) {",
  "    for (int i = 0; i < (int)a.size(); i++) {",
  "        if (a[i] == target)",
  "            return i;",
  "    }",
  "    return -1;",
  "}",
];

export function traceLinearSearch(values: readonly number[], target: number): ExecutionTrace<LinearState, LinearResult> {
  checkList(values);
  if (!Number.isFinite(target)) throw new TypeError('The target must be a number');
  const steps: LinearStep[] = [];
  let comparisons = 0;
  const rec = (line: number, action: string, explanation: string, index: number | null, end?: number | null) =>
    steps.push({
      line, action, explanation,
      state: {
        values, target, index, comparisons,
        status: end === undefined ? 'running' : end === null ? 'not-found' : 'found',
        foundIndex: end ?? null,
      },
    });

  if (values.length === 0) {
    rec(2, 'The list is empty', 'There are no items to look at, so the loop does not run.', null);
  }
  for (let i = 0; i < values.length; i++) {
    rec(2, `i = ${i}`, `Move to index ${i}, where a[${i}] is ${values[i]}.`, i);
    comparisons++;
    if (values[i] === target) {
      rec(3, `a[${i}] = ${values[i]} equals the target ${target}`, 'This is the target.', i);
      rec(4, `Return ${i}`, `The first match is at index ${i}. Linear search stops at the first match.`, i, i);
      return { steps, result: { found: true, index: i, comparisons } };
    }
    rec(3, `a[${i}] = ${values[i]} is not ${target}`, 'Not a match, so move on to the next item.', i);
  }
  rec(6, 'Return not found', values.length === 0 ? `${target} cannot be in an empty list.` : `All ${items(values.length)} were checked and none equals ${target}.`, null, null);
  return { steps, result: { found: false, index: null, comparisons } };
}

export const describeLinear = (target: number, r: LinearResult): string =>
  r.found ? `${target} found at index ${r.index}` : `${target} is not in the list`;

/* ----------------------------------------------------------- two pointer */

export interface TwoPointerState {
  values: readonly number[];
  target: number;
  left: number;
  right: number;
  /** a[left] + a[right] once computed in this round, else null. */
  sum: number | null;
  status: 'running' | 'found' | 'not-found';
  pair: readonly [number, number] | null;
  /** How many sums have been computed. */
  rounds: number;
}
export interface TwoPointerResult { found: boolean; pair: [number, number] | null; rounds: number }
export type TwoPointerStep = ExecutionStep<TwoPointerState>;

export const TWO_POINTER_PSEUDOCODE: readonly string[] = [
  "pair<int, int> twoSum(const vector<double>& a, double target) {",
  "    int left = 0, right = (int)a.size() - 1;",
  "    while (left < right) {",
  "        double s = a[left] + a[right];",
  "        if (s == target)",
  "            return {left, right};",
  "        else if (s < target)",
  "            left++;",
  "        else",
  "            right--;",
  "    }",
  "    return {-1, -1};",
  "}",
];

export function traceTwoPointer(values: readonly number[], target: number): ExecutionTrace<TwoPointerState, TwoPointerResult> {
  checkList(values);
  if (!Number.isFinite(target)) throw new TypeError('The target must be a number');
  const bad = firstUnsortedIndex(values);
  if (bad !== -1) throw new Error(`The list must be sorted: a[${bad}] = ${values[bad]} is larger than a[${bad + 1}] = ${values[bad + 1]}`);

  const steps: TwoPointerStep[] = [];
  let left = 0;
  let right = values.length - 1;
  let sum: number | null = null;
  let rounds = 0;
  const rec = (line: number, action: string, explanation: string, end?: { pair: [number, number] | null }) =>
    steps.push({
      line, action, explanation,
      state: {
        values, target, left, right, sum, rounds,
        status: end ? (end.pair ? 'found' : 'not-found') : 'running',
        pair: end?.pair ?? null,
      },
    });

  rec(2, `left = 0, right = ${right}`, values.length < 2 ? `With ${items(values.length)} there is no pair to try.` : 'Start with the smallest value on the left and the largest on the right.');
  for (;;) {
    sum = null;
    if (!(left < right)) {
      rec(3, `Check left < right: ${left} < ${right} is false`, 'The pointers have met or crossed, so every useful pair has been ruled out.');
      rec(12, 'Return not found', `No two different items add up to ${fmt(target)}.`, { pair: null });
      return { steps, result: { found: false, pair: null, rounds } };
    }
    rec(3, `Check left < right: ${left} < ${right} is true`, 'There are still two different positions to try.');
    sum = values[left] + values[right];
    rounds++;
    rec(4, `s = a[${left}] + a[${right}] = ${fmt(values[left])} + ${fmt(values[right])} = ${fmt(sum)}`, `Add the values under the two pointers. The target is ${fmt(target)}.`);
    if (sum === target) {
      const pair: [number, number] = [left, right];
      rec(6, `${fmt(sum)} equals the target ${fmt(target)}`, `a[${left}] = ${fmt(values[left])} and a[${right}] = ${fmt(values[right])} add up to the target.`, { pair });
      return { steps, result: { found: true, pair, rounds } };
    }
    if (sum < target) {
      const from = left;
      left++;
      rec(8, `${fmt(sum)} < ${fmt(target)}: left = ${from} + 1 = ${left}`, `The sum is too small even with the largest remaining value on the right, so a[${from}] = ${fmt(values[from])} cannot be part of any answer. Drop it and try a larger left value.`);
    } else {
      const from = right;
      right--;
      rec(10, `${fmt(sum)} > ${fmt(target)}: right = ${from} − 1 = ${right}`, `The sum is too big even with the smallest remaining value on the left, so a[${from}] = ${fmt(values[from])} cannot be part of any answer. Drop it and try a smaller right value.`);
    }
  }
}

export const describeTwoPointer = (target: number, r: TwoPointerResult, values: readonly number[]): string =>
  r.pair
    ? `${fmt(values[r.pair[0]])} + ${fmt(values[r.pair[1]])} = ${fmt(target)} (indices ${r.pair[0]} and ${r.pair[1]})`
    : `No two items add up to ${fmt(target)}`;

/* -------------------------------------------------------- sliding window */

export interface SlidingState {
  values: readonly number[];
  k: number;
  /** First and last index of the current window (inclusive). */
  start: number;
  end: number;
  sum: number;
  best: number;
  bestStart: number;
  status: 'running' | 'done';
  /** How many times the window has moved. */
  slides: number;
}
export interface SlidingResult { best: number; start: number; end: number; slides: number }
export type SlidingStep = ExecutionStep<SlidingState>;

export const SLIDING_PSEUDOCODE: readonly string[] = [
  "pair<double, int> maxWindowSum(const vector<double>& a, int k) {",
  "    double sum = 0;",
  "    for (int i = 0; i < k; i++) sum += a[i];",
  "    double best = sum;",
  "    int start = 0;",
  "    for (int i = k; i < (int)a.size(); i++) {",
  "        sum += a[i] - a[i - k];",
  "        if (sum > best) {",
  "            best = sum;",
  "            start = i - k + 1;",
  "        }",
  "    }",
  "    return {best, start};",
  "}",
];

export function traceSlidingWindow(values: readonly number[], k: number): ExecutionTrace<SlidingState, SlidingResult> {
  checkList(values);
  if (!Number.isInteger(k) || k < 1) throw new RangeError('The window size k must be a whole number of at least 1');
  if (k > values.length) throw new RangeError(`The window size k = ${k} is larger than the list (${items(values.length)})`);

  const steps: SlidingStep[] = [];
  let start = 0;
  let end = k - 1;
  let sum = 0;
  for (let i = 0; i < k; i++) sum += values[i];
  let best = sum;
  let bestStart = 0;
  let slides = 0;
  const rec = (line: number, action: string, explanation: string, done = false) =>
    steps.push({ line, action, explanation, state: { values, k, start, end, sum, best, bestStart, slides, status: done ? 'done' : 'running' } });

  rec(3, `Sum of the first ${k} item${k === 1 ? '' : 's'} = ${fmt(sum)}`, `Add up indices 0 to ${k - 1} once. This is the first window and, so far, the best.`);
  for (let i = k; i < values.length; i++) {
    const out = values[i - k];
    const into = values[i];
    start = i - k + 1;
    end = i;
    sum = sum + into - out;
    slides++;
    rec(7, `Slide to [${start}..${end}]: add ${fmt(into)}, remove ${fmt(out)}`, `Instead of adding all ${k} values again, add the new item a[${i}] = ${fmt(into)} and subtract the one that left, a[${i - k}] = ${fmt(out)}. The sum is now ${fmt(sum)}.`);
    if (sum > best) {
      best = sum;
      bestStart = start;
      rec(8, `${fmt(sum)} > best: new best`, `This window beats the old best, so remember it (it starts at index ${bestStart}).`);
    } else {
      rec(8, `${fmt(sum)} is not above the best ${fmt(best)}`, 'The best window stays the same. On a tie the earlier window is kept.');
    }
  }
  rec(13, `Return best = ${fmt(best)}`, `The best window is [${bestStart}..${bestStart + k - 1}] with sum ${fmt(best)}.`, true);
  return { steps, result: { best, start: bestStart, end: bestStart + k - 1, slides } };
}

export const describeSliding = (r: SlidingResult): string =>
  `Largest sum ${fmt(r.best)}, from indices ${r.start} to ${r.end}`;

/* -------------------------------------------------------------- registry */

export interface SearchAlgorithm {
  id: SearchAlgorithmId;
  name: string;
  pseudocode: readonly string[];
  summary: string;
  time: string;
  space: string;
  needsSorted: boolean;
  rule: string;
  shortcut: string;
  mistake: string;
}

export const ALGORITHMS: Record<SearchAlgorithmId, SearchAlgorithm> = {
  linear: {
    id: 'linear', name: 'Linear search', pseudocode: LINEAR_PSEUDOCODE, time: 'O(n)', space: 'O(1)', needsSorted: false,
    summary: 'Look at the items one by one until the target turns up or the list ends.',
    rule: 'Check a[0], a[1], a[2], … in order and stop at the first match.',
    shortcut: 'Works on any list, sorted or not. Best case 1 check, worst case n checks, and about n/2 on average when the target is there.',
    mistake: 'Returning the last match by accident: stopping at the first one means you always get the first index. If the list is sorted, binary search is much faster.',
  },
  'two-pointer': {
    id: 'two-pointer', name: 'Two pointers', pseudocode: TWO_POINTER_PSEUDOCODE, time: 'O(n)', space: 'O(1)', needsSorted: true,
    summary: 'In a sorted list, find two items that add up to a target by moving a left and a right pointer towards each other.',
    rule: 'Add a[left] and a[right]. Too small: move left up. Too big: move right down. Equal: done.',
    shortcut: 'Each step discards one value for good, so there are at most n − 1 steps. The brute force way tries every pair, which is O(n²).',
    mistake: 'The list must be sorted, otherwise moving a pointer can skip the answer. The loop is left < right, so an item is never paired with itself.',
  },
  'sliding-window': {
    id: 'sliding-window', name: 'Sliding window', pseudocode: SLIDING_PSEUDOCODE, time: 'O(n)', space: 'O(1)', needsSorted: false,
    summary: 'Find the largest sum of k neighbouring items by sliding a window along the list.',
    rule: 'Keep the sum of the current window. To move one place right, add the new item and subtract the one that left.',
    shortcut: 'Adding all k items for every window costs O(n·k). Updating the sum costs O(1) per move, so the whole run is O(n).',
    mistake: 'Off-by-one errors: the window ending at i starts at i − k + 1, and there are n − k + 1 windows in total.',
  },
};

export const ALGORITHM_IDS = Object.keys(ALGORITHMS) as SearchAlgorithmId[];
