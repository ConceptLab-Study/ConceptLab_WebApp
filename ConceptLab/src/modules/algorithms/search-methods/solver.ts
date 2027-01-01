import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Seven more ways to search: jump, interpolation and exponential search, first and last occurrence
 * (lower and upper bound), search in a rotated sorted list, and binary search on the answer (the
 * smallest ship capacity). Pure TypeScript; every trace is recorded while the algorithm really runs.
 */
export const MAX_ITEMS = 60;
export const MAX_ABS = 1_000_000;

export type SearchMethodId = 'jump' | 'interpolation' | 'exponential' | 'first' | 'last' | 'rotated' | 'answer';
export type VTone = 'default' | 'done' | 'active' | 'bad' | 'dim';

export interface Fact { label: string; value: string }
export interface MethodState {
  values: readonly number[];
  param: number;
  tones: Readonly<Record<number, VTone>>;
  pointers: Readonly<Record<number, string>>;
  facts: readonly Fact[];
  comparisons: number;
  status: 'running' | 'found' | 'not-found' | 'done';
  foundIndex: number | null;
}
export type MethodStep = ExecutionStep<MethodState>;
export interface MethodResult { found: boolean; index: number | null; comparisons: number; answer: string }

interface Patch { tones?: Record<number, VTone>; pointers?: Record<number, string>; facts?: Fact[]; end?: 'found' | 'not-found' | 'done'; foundIndex?: number | null }

class Rec {
  steps: MethodStep[] = [];
  comparisons = 0;
  constructor(public values: readonly number[], public param: number) {}
  snap(line: number, action: string, explanation: string, p: Patch = {}) {
    this.steps.push({
      line, action, explanation,
      state: {
        values: this.values, param: this.param,
        tones: p.tones ?? {}, pointers: p.pointers ?? {}, facts: p.facts ?? [],
        comparisons: this.comparisons, status: p.end ?? 'running', foundIndex: p.foundIndex ?? null,
      },
    });
  }
}


const dim = (n: number, keep: readonly [number, number] | null): Record<number, VTone> => {
  const t: Record<number, VTone> = {};
  for (let i = 0; i < n; i++) if (!keep || i < keep[0] || i > keep[1]) t[i] = 'dim';
  return t;
};
const sortedFrom = (v: readonly number[]): number => { for (let i = 0; i + 1 < v.length; i++) if (v[i] > v[i + 1]) return i; return -1; };
const checkBase = (values: readonly number[]) => {
  if (values.length > MAX_ITEMS) throw new RangeError(`The list has more than ${MAX_ITEMS} items`);
  if (values.some((v) => !Number.isFinite(v))) throw new TypeError('Every list value must be a number');
};
const needSorted = (values: readonly number[]) => {
  const bad = sortedFrom(values);
  if (bad !== -1) throw new Error(`The list must be sorted from smallest to largest: a[${bad}] = ${values[bad]} is larger than a[${bad + 1}] = ${values[bad + 1]}`);
};
const needWhole = (values: readonly number[], target: number, what = 'This method') => {
  if (values.some((v) => !Number.isInteger(v)) || !Number.isInteger(target)) throw new Error(`${what} works with whole numbers only`);
  if (values.some((v) => Math.abs(v) > MAX_ABS) || Math.abs(target) > MAX_ABS) throw new RangeError(`Use numbers between -${MAX_ABS.toLocaleString('en-US')} and ${MAX_ABS.toLocaleString('en-US')}`);
};

/* ------------------------------------------------------------------ jump */

export const JUMP_CODE = [
  "int jumpSearch(const vector<int>& a, int target) {",
  "    int n = a.size(), step = max(1, (int)sqrt(n)), prev = 0;",
  "    while (prev < n && a[min(prev + step, n) - 1] < target) {",
  "        prev += step;",
  "    }",
  "    for (int i = prev; i < min(prev + step, n); i++) {",
  "        if (a[i] == target) return i;",
  "    }",
  "    return -1;",
  "}",
];

export function traceJump(values: readonly number[], target: number): ExecutionTrace<MethodState, MethodResult> {
  checkBase(values); needSorted(values);
  const a = values, n = a.length, r = new Rec(a, target);
  const step = Math.max(1, Math.floor(Math.sqrt(n)));
  let prev = 0;
  r.snap(2, `Block size ${step}`, n === 0 ? 'The list is empty, so there is nothing to search.' : `The list has ${n} items, so each jump is ⌊√${n}⌋ = ${step} places. Jump from block to block until the target could be inside a block, then scan that block.`, { facts: [{ label: 'Block size', value: String(step) }] });
  while (prev < n) {
    const end = Math.min(prev + step, n) - 1;
    r.comparisons++;
    const less = a[end] < target;
    r.snap(3, `Last item of block [${prev}..${end}] is ${a[end]}`, less ? `${a[end]} < ${target}, so the target is not in this block (it is larger than everything here). Jump on.` : `${a[end]} is not less than ${target}, so if the target is present it is in this block.`,
      { tones: { ...dim(n, [prev, end]), [end]: 'active' }, pointers: { [prev]: 'block', [end]: 'end' }, facts: [{ label: 'Block size', value: String(step) }] });
    if (!less) break;
    prev += step;
    r.snap(4, `Jump to index ${prev}`, prev >= n ? 'That is past the end of the list.' : `The next block starts at index ${prev}.`, { tones: dim(n, prev < n ? [prev, n - 1] : null), pointers: prev < n ? { [prev]: 'block' } : {}, facts: [{ label: 'Block size', value: String(step) }] });
  }
  if (prev >= n) {
    r.snap(9, 'Return not found', `Every block ends with a value smaller than ${target}.`, { end: 'not-found', tones: dim(n, null) });
    return { steps: r.steps, result: { found: false, index: null, comparisons: r.comparisons, answer: `${target} is not in the list` } };
  }
  const end = Math.min(prev + step, n) - 1;
  for (let i = prev; i <= end; i++) {
    r.comparisons++;
    const hit = a[i] === target;
    r.snap(7, `Scan: a[${i}] = ${a[i]} ${hit ? '=' : '≠'} ${target}`, hit ? 'This is the target.' : 'Not it, look at the next one in this block.', { tones: { ...dim(n, [prev, end]), [i]: hit ? 'done' : 'active' }, pointers: { [i]: 'i' }, end: hit ? 'found' : undefined, foundIndex: hit ? i : null });
    if (hit) return { steps: r.steps, result: { found: true, index: i, comparisons: r.comparisons, answer: `${target} found at index ${i}` } };
  }
  r.snap(9, 'Return not found', `The block was scanned and ${target} is not in it.`, { end: 'not-found', tones: dim(n, null) });
  return { steps: r.steps, result: { found: false, index: null, comparisons: r.comparisons, answer: `${target} is not in the list` } };
}

/* --------------------------------------------------------- interpolation */

export const INTERP_CODE = [
  "int interpolationSearch(const vector<int>& a, int target) {",
  "    int lo = 0, hi = a.size() - 1;",
  "    while (lo <= hi && target >= a[lo] && target <= a[hi]) {",
  "        if (a[lo] == a[hi]) return a[lo] == target ? lo : -1;",
  "        int span = a[hi] - a[lo];",
  "        int pos = lo + (target - a[lo]) * (hi - lo) / span;",
  "        if (a[pos] == target) return pos;",
  "        if (a[pos] < target) lo = pos + 1;",
  "        else hi = pos - 1;",
  "    }",
  "    return -1;",
  "}",
];

export function traceInterpolation(values: readonly number[], target: number): ExecutionTrace<MethodState, MethodResult> {
  checkBase(values); needSorted(values); needWhole(values, target, 'Interpolation search');
  const a = values, n = a.length, r = new Rec(a, target);
  let lo = 0, hi = n - 1;
  const bar = (): Record<number, VTone> => dim(n, lo <= hi ? [lo, hi] : null);
  r.snap(2, `lo = 0, hi = ${hi}`, n === 0 ? 'The list is empty.' : 'Instead of the middle, guess where the target should be, as if the values were spread evenly.', { tones: bar(), pointers: n ? { [lo]: 'lo', [hi]: 'hi' } : {} });
  for (;;) {
    const inRange = lo <= hi && target >= a[lo] && target <= a[hi];
    if (!inRange) {
      r.snap(3, 'The loop condition fails', lo > hi ? 'No items are left.' : `${target} is ${target < a[lo] ? `smaller than a[${lo}] = ${a[lo]}` : `larger than a[${hi}] = ${a[hi]}`}, so it cannot be in the remaining part.`, { tones: dim(n, null) });
      r.snap(11, 'Return not found', `${target} is not in the list.`, { end: 'not-found', tones: dim(n, null) });
      return { steps: r.steps, result: { found: false, index: null, comparisons: r.comparisons, answer: `${target} is not in the list` } };
    }
    if (a[lo] === a[hi]) {
      r.comparisons++;
      const hit = a[lo] === target;
      r.snap(4, `All remaining values equal ${a[lo]}`, hit ? 'They all equal the target, so lo is an answer.' : 'They are all different from the target.', { tones: bar(), end: hit ? 'found' : 'not-found', foundIndex: hit ? lo : null });
      return { steps: r.steps, result: { found: hit, index: hit ? lo : null, comparisons: r.comparisons, answer: hit ? `${target} found at index ${lo}` : `${target} is not in the list` } };
    }
    const span = a[hi] - a[lo];
    const pos = lo + Math.trunc(((target - a[lo]) * (hi - lo)) / span);
    r.snap(6, `pos = ${lo} + (${target} − ${a[lo]}) × (${hi} − ${lo}) / ${span} = ${pos}`, `The target is ${Math.round(((target - a[lo]) / span) * 100)}% of the way from ${a[lo]} to ${a[hi]}, so guess ${Math.round(((target - a[lo]) / span) * 100)}% of the way along the indices: index ${pos}.`, { tones: { ...bar(), [pos]: 'active' }, pointers: { [lo]: 'lo', [hi]: 'hi', [pos]: 'pos' } });
    r.comparisons++;
    if (a[pos] === target) {
      r.snap(7, `a[${pos}] = ${a[pos]} is the target`, 'The guess was right.', { tones: { ...dim(n, null), [pos]: 'done' }, pointers: { [pos]: 'pos' }, end: 'found', foundIndex: pos });
      return { steps: r.steps, result: { found: true, index: pos, comparisons: r.comparisons, answer: `${target} found at index ${pos}` } };
    }
    if (a[pos] < target) { r.snap(8, `a[${pos}] = ${a[pos]} < ${target}: lo = ${pos + 1}`, 'Too small, so the target is to the right.', { tones: { ...bar(), [pos]: 'active' }, pointers: { [pos]: 'pos' } }); lo = pos + 1; }
    else { r.snap(9, `a[${pos}] = ${a[pos]} > ${target}: hi = ${pos - 1}`, 'Too big, so the target is to the left.', { tones: { ...bar(), [pos]: 'active' }, pointers: { [pos]: 'pos' } }); hi = pos - 1; }
  }
}

/* ----------------------------------------------------------- exponential */

export const EXP_CODE = [
  "int exponentialSearch(const vector<int>& a, int target) {",
  "    int n = a.size();",
  "    if (n == 0) return -1;",
  "    if (a[0] == target) return 0;",
  "    int bound = 1;",
  "    while (bound < n && a[bound] < target) bound *= 2;",
  "    int lo = bound / 2, hi = min(bound, n - 1);",
  "    while (lo <= hi) {",
  "        int mid = lo + (hi - lo) / 2;",
  "        if (a[mid] == target) return mid;",
  "        if (a[mid] < target) lo = mid + 1;",
  "        else hi = mid - 1;",
  "    }",
  "    return -1;",
  "}",
];

export function traceExponential(values: readonly number[], target: number): ExecutionTrace<MethodState, MethodResult> {
  checkBase(values); needSorted(values);
  const a = values, n = a.length, r = new Rec(a, target);
  const nf = (): ExecutionTrace<MethodState, MethodResult> => ({ steps: r.steps, result: { found: false, index: null, comparisons: r.comparisons, answer: `${target} is not in the list` } });
  if (n === 0) { r.snap(3, 'The list is empty', 'There is nothing to search.', { end: 'not-found' }); return nf(); }
  r.comparisons++;
  if (a[0] === target) { r.snap(4, 'a[0] is the target', 'Found at the very first place.', { end: 'found', foundIndex: 0, tones: { ...dim(n, [0, 0]), 0: 'done' } }); return { steps: r.steps, result: { found: true, index: 0, comparisons: r.comparisons, answer: `${target} found at index 0` } }; }
  r.snap(4, `a[0] = ${a[0]} is not ${target}`, 'Start the doubling at index 1.', { tones: dim(n, [0, 0]), pointers: { 0: '0' } });
  let bound = 1;
  while (bound < n) {
    r.comparisons++;
    const less = a[bound] < target;
    r.snap(6, `Check a[${bound}] = ${a[bound]}`, less ? `${a[bound]} < ${target}, so the target is further right. Double the index.` : `${a[bound]} is not less than ${target}, so the target (if present) lies at or before index ${bound}.`, { tones: { ...dim(n, [0, bound]), [bound]: 'active' }, pointers: { [bound]: 'bound' } });
    if (!less) break;
    bound *= 2;
  }
  let lo = Math.floor(bound / 2), hi = Math.min(bound, n - 1);
  r.snap(7, `Binary search between ${lo} and ${hi}`, `The doubling stopped at ${bound}. The target can only be between the last index that was too small (${lo}) and ${hi}, so binary search just that part.`, { tones: dim(n, [lo, hi]), pointers: { [lo]: 'lo', [hi]: 'hi' } });
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    r.comparisons++;
    if (a[mid] === target) { r.snap(10, `a[${mid}] = ${a[mid]} is the target`, 'Found.', { tones: { ...dim(n, null), [mid]: 'done' }, pointers: { [mid]: 'mid' }, end: 'found', foundIndex: mid }); return { steps: r.steps, result: { found: true, index: mid, comparisons: r.comparisons, answer: `${target} found at index ${mid}` } }; }
    const less = a[mid] < target;
    r.snap(less ? 11 : 12, `a[${mid}] = ${a[mid]} ${less ? '<' : '>'} ${target}`, less ? 'Too small: keep the right half.' : 'Too big: keep the left half.', { tones: { ...dim(n, [lo, hi]), [mid]: 'active' }, pointers: { [lo]: 'lo', [mid]: 'mid', [hi]: 'hi' } });
    if (less) lo = mid + 1; else hi = mid - 1;
  }
  r.snap(14, 'Return not found', `${target} is not in the list.`, { end: 'not-found', tones: dim(n, null) });
  return nf();
}

/* ------------------------------------------------- first and last copies */

export const FIRST_CODE = [
  "int firstOccurrence(const vector<int>& a, int target) {",
  "    int lo = 0, hi = a.size();",
  "    while (lo < hi) {",
  "        int mid = lo + (hi - lo) / 2;",
  "        if (a[mid] < target) lo = mid + 1;",
  "        else hi = mid;",
  "    }",
  "    return (lo < (int)a.size() && a[lo] == target) ? lo : -1;",
  "}",
];
export const LAST_CODE = [
  "int lastOccurrence(const vector<int>& a, int target) {",
  "    int lo = 0, hi = a.size();",
  "    while (lo < hi) {",
  "        int mid = lo + (hi - lo) / 2;",
  "        if (a[mid] <= target) lo = mid + 1;",
  "        else hi = mid;",
  "    }",
  "    return (lo > 0 && a[lo - 1] == target) ? lo - 1 : -1;",
  "}",
];

export function traceBound(values: readonly number[], target: number, last: boolean): ExecutionTrace<MethodState, MethodResult> {
  checkBase(values); needSorted(values);
  const a = values, n = a.length, r = new Rec(a, target);
  let lo = 0, hi = n;
  const view = (mid?: number): Patch => ({ tones: { ...dim(n, lo < hi ? [lo, hi - 1] : null), ...(mid !== undefined ? { [mid]: 'active' as VTone } : {}) }, pointers: { ...(lo < n ? { [lo]: 'lo' } : {}), ...(hi < n ? { [hi]: 'hi' } : {}), ...(mid !== undefined ? { [mid]: 'mid' } : {}) }, facts: [{ label: 'Search area', value: `[${lo}, ${hi})` }] });
  r.snap(2, `lo = 0, hi = ${n}`, `Search the half-open range [lo, hi). hi starts one past the end because the answer may be "after every item". The goal is the ${last ? 'place just after the last copy of the target' : 'first place where the target could go'}.`, view());
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    r.snap(4, `mid = ${mid}`, `Look at a[${mid}] = ${a[mid]}.`, view(mid));
    r.comparisons++;
    const goRight = last ? a[mid] <= target : a[mid] < target;
    if (goRight) { r.snap(5, `a[${mid}] = ${a[mid]} ${last ? '≤' : '<'} ${target}: lo = ${mid + 1}`, last ? 'This value is not past the target, so the last copy is to the right (or is this one).' : 'This value is smaller than the target, so every copy is to the right.', view(mid)); lo = mid + 1; }
    else { r.snap(6, `a[${mid}] = ${a[mid]} ${last ? '>' : '≥'} ${target}: hi = ${mid}`, last ? 'This value is past the target, so it could be the place just after the last copy. Keep it as the right edge.' : 'This value could be the first copy (or is already bigger), so keep it as the right edge.', view(mid)); hi = mid; }
  }
  const idx = last ? lo - 1 : lo;
  const hit = idx >= 0 && idx < n && a[idx] === target;
  const copies = a.filter((v) => v === target).length;
  r.snap(8, hit ? `Return ${idx}` : 'Return not found', hit ? `${last ? 'The last' : 'The first'} copy of ${target} is at index ${idx}. The list has ${copies} cop${copies === 1 ? 'y' : 'ies'} of it.` : `${target} is not in the list. It would go at index ${lo}.`, { end: hit ? 'found' : 'not-found', foundIndex: hit ? idx : null, tones: hit ? { ...dim(n, null), [idx]: 'done' } : dim(n, null), pointers: hit ? { [idx]: last ? 'last' : 'first' } : {}, facts: [{ label: 'Insertion point', value: String(lo) }] });
  return { steps: r.steps, result: { found: hit, index: hit ? idx : null, comparisons: r.comparisons, answer: hit ? `${last ? 'Last' : 'First'} ${target} is at index ${idx} (${copies} cop${copies === 1 ? 'y' : 'ies'})` : `${target} is not in the list (it would go at index ${lo})` } };
}

/* --------------------------------------------------------------- rotated */

export const ROTATED_CODE = [
  "int searchRotated(const vector<int>& a, int target) {",
  "    int lo = 0, hi = a.size() - 1;",
  "    while (lo <= hi) {",
  "        int mid = lo + (hi - lo) / 2;",
  "        if (a[mid] == target) return mid;",
  "        if (a[lo] <= a[mid]) {",
  "            if (a[lo] <= target && target < a[mid]) hi = mid - 1;",
  "            else lo = mid + 1;",
  "        } else {",
  "            if (a[mid] < target && target <= a[hi]) lo = mid + 1;",
  "            else hi = mid - 1;",
  "        }",
  "    }",
  "    return -1;",
  "}",
];

/** A rotated sorted list has at most one drop, and when it has one the last value is below the first. */
export function checkRotated(values: readonly number[]): void {
  const drops = values.filter((v, i) => i > 0 && values[i - 1] > v).length;
  if (new Set(values).size !== values.length) throw new Error('Every value must be different for this method (equal values can hide which half is sorted)');
  if (drops > 1 || (drops === 1 && values[values.length - 1] > values[0])) throw new Error('The list must be a sorted list that was turned around once, like 6, 7, 9, 1, 3, 4 (sorted, with the front moved to the back)');
}

export function traceRotated(values: readonly number[], target: number): ExecutionTrace<MethodState, MethodResult> {
  checkBase(values); checkRotated(values);
  const a = values, n = a.length, r = new Rec(a, target);
  let lo = 0, hi = n - 1;
  const view = (mid?: number, sorted?: readonly [number, number]): Patch => ({
    tones: { ...dim(n, lo <= hi ? [lo, hi] : null), ...(mid !== undefined ? { [mid]: 'active' as VTone } : {}) },
    pointers: { ...(lo <= hi && n ? { [lo]: 'lo', [hi]: 'hi' } : {}), ...(mid !== undefined ? { [mid]: 'mid' } : {}) },
    facts: sorted ? [{ label: 'Sorted half', value: `[${sorted[0]}..${sorted[1]}]` }] : [],
  });
  r.snap(2, `lo = 0, hi = ${hi}`, n === 0 ? 'The list is empty.' : 'The list is a sorted list that was rotated, so it is not sorted as a whole. But when you cut it at any middle, at least one half is still sorted.', view());
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    r.comparisons++;
    if (a[mid] === target) { r.snap(5, `a[${mid}] = ${a[mid]} is the target`, 'Found.', { tones: { ...dim(n, null), [mid]: 'done' }, pointers: { [mid]: 'mid' }, end: 'found', foundIndex: mid }); return { steps: r.steps, result: { found: true, index: mid, comparisons: r.comparisons, answer: `${target} found at index ${mid}` } }; }
    r.snap(4, `mid = ${mid}, a[mid] = ${a[mid]}`, 'Not the target. Work out which half is sorted.', view(mid));
    if (a[lo] <= a[mid]) {
      const inside = a[lo] <= target && target < a[mid];
      r.snap(6, `a[${lo}] = ${a[lo]} ≤ a[${mid}] = ${a[mid]}: the left half is sorted`, inside ? `${target} lies between ${a[lo]} and ${a[mid]}, so it can only be in the left half.` : `${target} is not between ${a[lo]} and ${a[mid]}, so it can only be in the right half.`, view(mid, [lo, mid]));
      if (inside) { hi = mid - 1; r.snap(7, `Keep the left half: hi = ${hi}`, 'Throw the right half away.', view()); }
      else { lo = mid + 1; r.snap(8, `Keep the right half: lo = ${lo}`, 'Throw the left half away.', view()); }
    } else {
      const inside = a[mid] < target && target <= a[hi];
      r.snap(9, `a[${lo}] = ${a[lo]} > a[${mid}] = ${a[mid]}: the right half is sorted`, inside ? `${target} lies between ${a[mid]} and ${a[hi]}, so it can only be in the right half.` : `${target} is not between ${a[mid]} and ${a[hi]}, so it can only be in the left half.`, view(mid, [mid, hi]));
      if (inside) { lo = mid + 1; r.snap(10, `Keep the right half: lo = ${lo}`, 'Throw the left half away.', view()); }
      else { hi = mid - 1; r.snap(11, `Keep the left half: hi = ${hi}`, 'Throw the right half away.', view()); }
    }
  }
  r.snap(14, 'Return not found', `${target} is not in the list.`, { end: 'not-found', tones: dim(n, null) });
  return { steps: r.steps, result: { found: false, index: null, comparisons: r.comparisons, answer: `${target} is not in the list` } };
}

/* ---------------------------------------------------- binary search answer */

export const SHIP_CODE = [
  "bool canShip(const vector<int>& w, int days, int cap) {",
  "    int used = 1, load = 0;",
  "    for (int x : w) {",
  "        if (load + x > cap) { used++; load = 0; }",
  "        load += x;",
  "    }",
  "    return used <= days;",
  "}",
  "",
  "int minCapacity(const vector<int>& w, int days) {",
  "    int lo = *max_element(w.begin(), w.end());",
  "    int hi = accumulate(w.begin(), w.end(), 0);",
  "    while (lo < hi) {",
  "        int mid = lo + (hi - lo) / 2;",
  "        if (canShip(w, days, mid)) hi = mid;",
  "        else lo = mid + 1;",
  "    }",
  "    return lo;",
  "}",
];

export const MAX_WEIGHT = 99;

/** Packages go in order; a new day starts when the next package would not fit. Returns the day of each package. */
export function packDays(w: readonly number[], cap: number): number[] {
  const day: number[] = [];
  let used = 1, load = 0;
  for (const x of w) { if (load + x > cap) { used++; load = 0; } load += x; day.push(used); }
  return day;
}

export function traceShip(weights: readonly number[], days: number): ExecutionTrace<MethodState, MethodResult> {
  checkBase(weights);
  if (weights.length === 0) throw new Error('Enter at least one package weight');
  if (weights.some((x) => !Number.isInteger(x) || x < 1 || x > MAX_WEIGHT)) throw new Error(`Each weight must be a whole number from 1 to ${MAX_WEIGHT}`);
  if (!Number.isInteger(days) || days < 1 || days > weights.length) throw new Error(`The number of days must be a whole number from 1 to ${weights.length}`);
  const w = weights, r = new Rec(w, days);
  let lo = Math.max(...w), hi = w.reduce((s, x) => s + x, 0);
  const facts = (extra: Fact[] = []): Fact[] => [{ label: 'Smallest possible', value: String(lo) }, { label: 'Biggest needed', value: String(hi) }, ...extra];
  r.snap(11, `Search between ${lo} and ${hi}`, `A ship must carry the heaviest package, so the capacity is at least ${lo}. One day with everything on board needs ${hi}, which always works. The answer is somewhere in between, and bigger capacity never needs more days, so we can binary search the capacity itself.`, { facts: facts() });
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    r.snap(14, `Try capacity ${mid}`, `Halfway between ${lo} and ${hi} is ${mid}. Can the packages be shipped in ${days} day${days === 1 ? '' : 's'} with a ship that carries ${mid} a day?`, { facts: facts([{ label: 'Trying', value: String(mid) }]) });
    const day = packDays(w, mid);
    const need = day[day.length - 1];
    const ok = need <= days;
    const tones: Record<number, VTone> = {};
    const pointers: Record<number, string> = {};
    day.forEach((d, i) => { tones[i] = ok ? 'done' : d > days ? 'bad' : 'default'; if (i === 0 || day[i - 1] !== d) pointers[i] = `day ${d}`; });
    r.snap(4, `Capacity ${mid} needs ${need} day${need === 1 ? '' : 's'}`, `Load packages in order and start a new day when the next one would not fit. That takes ${need} day${need === 1 ? '' : 's'}, which is ${ok ? `at most ${days}, so ${mid} works` : `more than ${days}, so ${mid} is too small`}.`, { tones, pointers, facts: facts([{ label: 'Trying', value: String(mid) }, { label: 'Days needed', value: String(need) }]) });
    r.comparisons++;
    if (ok) { hi = mid; r.snap(15, `Works: hi = ${mid}`, `Capacity ${mid} is enough, so the answer is ${mid} or smaller. Keep the lower half.`, { facts: facts() }); }
    else { lo = mid + 1; r.snap(16, `Too small: lo = ${mid + 1}`, `Capacity ${mid} is not enough, so the answer is larger than ${mid}. Keep the upper half.`, { facts: facts() }); }
  }
  const day = packDays(w, lo);
  const tones: Record<number, VTone> = {}, pointers: Record<number, string> = {};
  day.forEach((d, i) => { tones[i] = 'done'; if (i === 0 || day[i - 1] !== d) pointers[i] = `day ${d}`; });
  r.snap(18, `Return ${lo}`, `lo and hi have met at ${lo}: the smallest capacity that ships everything within ${days} day${days === 1 ? '' : 's'}.`, { end: 'done', tones, pointers, facts: facts([{ label: 'Answer', value: String(lo) }]) });
  return { steps: r.steps, result: { found: true, index: null, comparisons: r.comparisons, answer: `Smallest capacity: ${lo} (packages of ${w.join(', ')} in ${days} day${days === 1 ? '' : 's'})` } };
}

/* -------------------------------------------------------------- registry */

export interface MethodInfo {
  id: SearchMethodId;
  name: string;
  code: readonly string[];
  listLabel: string;
  paramLabel: string;
  best: string; average: string; worst: string; space: string;
  summary: string;
  rule: string; shortcut: string; mistake: string;
  trace: (values: readonly number[], param: number) => ExecutionTrace<MethodState, MethodResult>;
}

export const METHODS: Record<SearchMethodId, MethodInfo> = {
  jump: { id: 'jump', name: 'Jump search', code: JUMP_CODE, listLabel: 'Sorted list', paramLabel: 'Target', best: 'O(1)', average: 'O(√n)', worst: 'O(√n)', space: 'O(1)',
    summary: 'Jump ahead in blocks of about √n until the target could be inside a block, then scan that block.',
    rule: 'Check the last item of each block. While it is smaller than the target, jump to the next block. Then scan one block from its start.', shortcut: 'The best block size is √n: n/√n jumps plus up to √n scan steps, about 2√n in all.', mistake: 'The list must be sorted. A block size of 1 is plain linear search and a block size of n is a plain scan.', trace: traceJump },
  interpolation: { id: 'interpolation', name: 'Interpolation search', code: INTERP_CODE, listLabel: 'Sorted list of whole numbers', paramLabel: 'Target', best: 'O(1)', average: 'O(log log n)', worst: 'O(n)', space: 'O(1)',
    summary: 'Guess where the target is from its value, the way you open a dictionary near the end for "zebra".',
    rule: 'pos = lo + (target − a[lo]) × (hi − lo) / (a[hi] − a[lo]). Check a[pos], then narrow the range like binary search.', shortcut: 'Very fast when the values are spread evenly (about log log n looks). Try the "Even spread" and "Uneven spread" examples.', mistake: 'It slows to O(n) when the values are very uneven, and it divides by a[hi] − a[lo], so equal ends need a special case.', trace: traceInterpolation },
  exponential: { id: 'exponential', name: 'Exponential search', code: EXP_CODE, listLabel: 'Sorted list', paramLabel: 'Target', best: 'O(1)', average: 'O(log i)', worst: 'O(log n)', space: 'O(1)',
    summary: 'Double an index until it passes the target, then binary search the last stretch.',
    rule: 'Check a[1], a[2], a[4], a[8] ... until a value is not smaller than the target, then binary search between the last two indices.', shortcut: 'It takes O(log i) steps when the target is at position i, so it is fast for targets near the front and useful when the list has no known end.', mistake: 'Remember to cap the upper end at n − 1 and to search from bound / 2, not from 0.', trace: traceExponential },
  first: { id: 'first', name: 'First occurrence', code: FIRST_CODE, listLabel: 'Sorted list (duplicates allowed)', paramLabel: 'Target', best: 'O(log n)', average: 'O(log n)', worst: 'O(log n)', space: 'O(1)',
    summary: 'Binary search that keeps going left after a match, to find the first copy of a repeated value (the lower bound).',
    rule: 'Search the half-open range [lo, hi). If a[mid] < target move lo past it, otherwise hi = mid. The loop ends at the first place a copy could be.', shortcut: 'lo ends at the number of items smaller than the target. That is also where the target would be inserted.', mistake: 'Using hi = mid − 1 after a match skips the first copy. Start hi at n, not n − 1.', trace: (v, t) => traceBound(v, t, false) },
  last: { id: 'last', name: 'Last occurrence', code: LAST_CODE, listLabel: 'Sorted list (duplicates allowed)', paramLabel: 'Target', best: 'O(log n)', average: 'O(log n)', worst: 'O(log n)', space: 'O(1)',
    summary: 'The same search with ≤ instead of <, which lands just after the last copy (the upper bound). Take one step back.',
    rule: 'If a[mid] ≤ target move lo past it, otherwise hi = mid. At the end lo − 1 is the last copy.', shortcut: 'Last − first + 1 counts the copies of a value in O(log n), without scanning.', mistake: 'The answer is lo − 1, not lo. Check the index is not negative before reading a[lo − 1].', trace: (v, t) => traceBound(v, t, true) },
  rotated: { id: 'rotated', name: 'Rotated sorted list', code: ROTATED_CODE, listLabel: 'Rotated sorted list (all different)', paramLabel: 'Target', best: 'O(1)', average: 'O(log n)', worst: 'O(log n)', space: 'O(1)',
    summary: 'Binary search on a sorted list whose front was moved to the back, such as 6, 7, 9, 1, 3, 4.',
    rule: 'Find the middle. One half is always sorted. If the target lies inside the sorted half, keep that half, otherwise keep the other.', shortcut: 'Compare a[lo] with a[mid] to find the sorted half. Equal values would break this test, which is why values must differ.', mistake: 'Use ≤ in a[lo] ≤ a[mid] (the two can be the same item), and a strict < on the edge where the middle was already checked.', trace: traceRotated },
  answer: { id: 'answer', name: 'Search on the answer', code: SHIP_CODE, listLabel: 'Package weights', paramLabel: 'Days', best: 'O(n log S)', average: 'O(n log S)', worst: 'O(n log S)', space: 'O(1)',
    summary: 'When you cannot search a list but can test a guess, binary search the answer itself. Here: the smallest ship capacity that moves all packages, in order, within a number of days.',
    rule: 'Find the smallest and largest possible answers. Try the middle: if it works keep the lower half (it might be even smaller), if not keep the upper half.', shortcut: 'S is the size of the range (total weight). It works whenever "does this guess work?" is false for small guesses and true from some point on.', mistake: 'Use hi = mid (not mid − 1) when the guess works, because mid itself may be the answer, and loop while lo < hi.', trace: traceShip },
};

export const METHOD_IDS = Object.keys(METHODS) as SearchMethodId[];

export function traceMethod(id: SearchMethodId, values: readonly number[], param: number): ExecutionTrace<MethodState, MethodResult> {
  const m = METHODS[id];
  if (!m) throw new RangeError(`Unknown search method: ${String(id)}`);
  if (!Number.isFinite(param)) throw new TypeError(id === 'answer' ? 'The number of days must be a number' : 'The target must be a number');
  return m.trace(values, param);
}
