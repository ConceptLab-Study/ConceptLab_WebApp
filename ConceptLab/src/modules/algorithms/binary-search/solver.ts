import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/** Binary search on a sorted list. Pure TypeScript; the trace is recorded as the algorithm really runs. */
export const MAX_ITEMS = 1_000_000;

export interface BinarySearchResult {
  found: boolean;
  /** Index of a matching element (any one, when the list has duplicates), or null. */
  index: number | null;
  /** Times a mid value was computed. At most floor(log2 n) + 1. */
  iterations: number;
  /** Comparisons of a[mid] with the target (pseudocode lines 4 and 6). */
  comparisons: number;
}

export interface BinarySearchState {
  /** Shared by every step. Binary search never changes the list, so it is not copied. */
  values: readonly number[];
  target: number;
  low: number;
  high: number;
  mid: number | null;
  status: 'running' | 'found' | 'not-found';
  foundIndex: number | null;
  iterations: number;
  comparisons: number;
}

export type BinarySearchStep = ExecutionStep<BinarySearchState>;

/** Line numbers match the C++ listing below (PSEUDOCODE holds its lines). */
export const LINE = {
  init: 2,
  check: 3,
  mid: 4,
  equal: 5,
  found: 6,
  less: 7,
  moveLow: 8,
  moveHigh: 10,
  notFound: 12,
} as const;

export const PSEUDOCODE: readonly string[] = [
  "int binarySearch(const vector<double>& a, double target) {",
  "    int low = 0, high = (int)a.size() - 1;",
  "    while (low <= high) {",
  "        int mid = (low + high) / 2;",
  "        if (a[mid] == target)",
  "            return mid;",
  "        else if (a[mid] < target)",
  "            low = mid + 1;",
  "        else",
  "            high = mid - 1;",
  "    }",
  "    return -1;",
  "}",
];

/** Index of the first pair that is out of order, or -1 when the list is sorted (equal neighbours are fine). */
export function firstUnsortedIndex(values: readonly number[]): number {
  for (let i = 0; i + 1 < values.length; i++) if (values[i] > values[i + 1]) return i;
  return -1;
}

/** The most iterations binary search can need for n items. */
export const maxIterations = (n: number): number => (n <= 0 ? 0 : Math.floor(Math.log2(n)) + 1);

const items = (n: number) => `${n} item${n === 1 ? '' : 's'}`;

export function traceBinarySearch(
  values: readonly number[],
  target: number,
): ExecutionTrace<BinarySearchState, BinarySearchResult> {
  if (values.length > MAX_ITEMS) throw new RangeError(`The list has more than ${MAX_ITEMS} items`);
  if (!Number.isFinite(target)) throw new TypeError('The target must be a number');
  if (values.some((v) => !Number.isFinite(v))) throw new TypeError('Every list value must be a number');
  const bad = firstUnsortedIndex(values);
  if (bad !== -1) throw new Error(`The list must be sorted: a[${bad}] = ${values[bad]} is larger than a[${bad + 1}] = ${values[bad + 1]}`);

  const steps: BinarySearchStep[] = [];
  let low = 0;
  let high = values.length - 1;
  let mid: number | null = null;
  let iterations = 0;
  let comparisons = 0;

  const record = (
    line: number,
    action: string,
    explanation: string,
    end?: { status: 'found' | 'not-found'; foundIndex: number | null },
  ) => {
    steps.push({
      line,
      action,
      explanation,
      state: {
        values,
        target,
        low,
        high,
        mid,
        status: end ? end.status : 'running',
        foundIndex: end ? end.foundIndex : null,
        iterations,
        comparisons,
      },
    });
  };
  const finish = (found: boolean, index: number | null): ExecutionTrace<BinarySearchState, BinarySearchResult> => ({
    steps,
    result: { found, index, iterations, comparisons },
  });

  record(
    LINE.init,
    `Set low = 0 and high = ${high}`,
    values.length === 0
      ? 'The list is empty, so the search range is empty from the start.'
      : `The search range is the whole list: indices 0 to ${high} (${items(values.length)}).`,
  );

  while (true) {
    if (low > high) {
      record(LINE.check, `Check low ≤ high: ${low} ≤ ${high} is false`, 'The search range is empty, so there is nowhere left to look.');
      mid = null;
      record(LINE.notFound, 'Return not found', `Every possible position was ruled out, so ${target} is not in the list.`, { status: 'not-found', foundIndex: null });
      return finish(false, null);
    }
    record(LINE.check, `Check low ≤ high: ${low} ≤ ${high} is true`, `${items(high - low + 1)} can still hold the target.`);

    mid = Math.floor((low + high) / 2);
    iterations++;
    const v = values[mid];
    record(LINE.mid, `mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}`, `Look at the middle of the range. a[${mid}] is ${v}.`);

    comparisons++;
    if (v === target) {
      record(LINE.equal, `a[${mid}] = ${v} equals the target ${target}`, 'The middle value is the target.');
      record(LINE.found, `Return ${mid}`, `The target ${target} is at index ${mid}.`, { status: 'found', foundIndex: mid });
      return finish(true, mid);
    }
    record(LINE.equal, `a[${mid}] = ${v} is not the target ${target}`, 'Not a match, so work out which half can still hold the target.');

    comparisons++;
    if (v < target) {
      record(LINE.less, `${v} < ${target}: the middle value is too small`, `The list is sorted, so everything from index ${low} to ${mid} is too small. The target can only be to the right.`);
      const from = low;
      low = mid + 1;
      record(LINE.moveLow, `low = ${mid} + 1 = ${low}`, `Discard indices ${from} to ${mid}. The new range starts at ${low}.`);
    } else {
      record(LINE.less, `${v} < ${target} is false, so ${v} > ${target}`, `The middle value is too big. Everything from index ${mid} to ${high} is too big, so the target can only be to the left.`);
      const to = high;
      high = mid - 1;
      record(LINE.moveHigh, `high = ${mid} − 1 = ${high}`, `Discard indices ${mid} to ${to}. The new range ends at ${high}.`);
    }
  }
}

export function describeResult(target: number, r: BinarySearchResult): string {
  return r.found ? `${target} found at index ${r.index}` : `${target} is not in the list`;
}
