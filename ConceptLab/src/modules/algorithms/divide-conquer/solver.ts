import type { ExecutionTrace } from '../../../engine/execution/types';
import { fmt, plural } from '../../../utils/format';
import { Rec, levelRows, type DcResult, type DcState, type Pt } from './core';
import { CLOSEST_CODE, traceClosest } from './closest';
import { KARATSUBA_CODE, traceKaratsuba } from './karatsuba';

export { Rec, levelRows } from './core';
export type { ClosestPlot, DcNode, DcResult, DcState, LevelRow, Pt } from './core';

/**
 * Divide and conquer, drawn as a recursion tree: fast exponentiation, maximum subarray sum and counting
 * inversions (a merge sort that counts). Every call is a node of the tree; the trace is recorded while the
 * recursion really runs. Pure TypeScript.
 */
export type DcId = 'power' | 'maxsub' | 'inversions' | 'closest' | 'karatsuba';
export const ALGORITHM_IDS: readonly DcId[] = ['power', 'maxsub', 'inversions', 'closest', 'karatsuba'];
export const LIMITS = { baseMin: 2, baseMax: 9, expMax: 15, items: 10, value: 99 } as const;

export const POWER_CODE: readonly string[] = [
  'long long power(long long b, int e) {',
  '    if (e == 0) return 1;',
  '    long long half = power(b, e / 2);',
  '    if (e % 2 == 0) return half * half;',
  '    return half * half * b;',
  '}',
];

export const MAXSUB_CODE: readonly string[] = [
  'int maxSub(const vector<int>& a, int lo, int hi) {',
  '    if (lo == hi) return a[lo];',
  '    int mid = (lo + hi) / 2;',
  '    int best = max(maxSub(a, lo, mid), maxSub(a, mid + 1, hi));',
  '    int left = INT_MIN, right = INT_MIN, sum = 0;',
  '    for (int i = mid; i >= lo; i--) {',
  '        sum += a[i];',
  '        left = max(left, sum);',
  '    }',
  '    sum = 0;',
  '    for (int i = mid + 1; i <= hi; i++) {',
  '        sum += a[i];',
  '        right = max(right, sum);',
  '    }',
  '    return max(best, left + right);',
  '}',
];

export const INVERSIONS_CODE: readonly string[] = [
  'long long countInv(vector<int>& a, vector<int>& tmp,',
  '                   int lo, int hi) {',
  '    if (lo >= hi) return 0;',
  '    int mid = (lo + hi) / 2;',
  '    long long inv = countInv(a, tmp, lo, mid)',
  '                  + countInv(a, tmp, mid + 1, hi);',
  '    int i = lo, j = mid + 1, k = lo;',
  '    while (i <= mid && j <= hi) {',
  '        if (a[i] <= a[j]) tmp[k++] = a[i++];',
  '        else { tmp[k++] = a[j++]; inv += mid - i + 1; }',
  '    }',
  '    while (i <= mid) tmp[k++] = a[i++];',
  '    while (j <= hi) tmp[k++] = a[j++];',
  '    for (k = lo; k <= hi; k++) a[k] = tmp[k];',
  '    return inv;',
  '}',
];

const lineOf = (code: readonly string[], text: string): number => {
  const i = code.findIndex((l) => l.includes(text));
  if (i < 0) throw new Error(`line "${text}" not found`);
  return i + 1;
};
export const LINES = {
  power: {
    base: lineOf(POWER_CODE, 'if (e == 0) return 1;'),
    half: lineOf(POWER_CODE, 'long long half = power(b, e / 2);'),
    even: lineOf(POWER_CODE, 'if (e % 2 == 0) return half * half;'),
    odd: lineOf(POWER_CODE, 'return half * half * b;'),
  },
  maxsub: {
    base: lineOf(MAXSUB_CODE, 'if (lo == hi) return a[lo];'),
    split: lineOf(MAXSUB_CODE, 'int mid = (lo + hi) / 2;'),
    halves: lineOf(MAXSUB_CODE, 'int best = max(maxSub('),
    cross: lineOf(MAXSUB_CODE, 'return max(best, left + right);'),
  },
  inversions: {
    base: lineOf(INVERSIONS_CODE, 'if (lo >= hi) return 0;'),
    split: lineOf(INVERSIONS_CODE, 'int mid = (lo + hi) / 2;'),
    halves: lineOf(INVERSIONS_CODE, 'long long inv = countInv('),
    merge: lineOf(INVERSIONS_CODE, 'if (a[i] <= a[j]) tmp[k++] = a[i++];'),
    done: lineOf(INVERSIONS_CODE, 'return inv;'),
  },
} as const;

export function tracePower(base: number, exp: number): ExecutionTrace<DcState, DcResult> {
  if (!Number.isInteger(base) || base < LIMITS.baseMin || base > LIMITS.baseMax) throw new RangeError(`The base must be a whole number from ${LIMITS.baseMin} to ${LIMITS.baseMax}`);
  if (!Number.isInteger(exp) || exp < 0 || exp > LIMITS.expMax) throw new RangeError(`The exponent must be a whole number from 0 to ${LIMITS.expMax}`);
  const L = LINES.power;
  const r = new Rec([]);
  const pow = (e: number): number => {
    r.enter(`${base}^${e}`);
    if (e === 0) {
      r.snap(L.base, `Call ${base}^${e}`, `The exponent is 0, so the answer is 1 without any more calls.`, null);
      r.leave('1');
      r.snap(L.base, `${base}^0 = 1`, 'Base case reached: anything to the power 0 is 1.', null);
      return 1;
    }
    r.snap(L.base, `Call ${base}^${e}`, `Not the base case. Halve the exponent: ${e} ÷ 2 = ${Math.floor(e / 2)} (rounded down), and solve that one call instead of two.`, null);
    r.snap(L.half, `Need ${base}^${Math.floor(e / 2)}`, `One recursive call for the half. The answer for the full exponent is built by squaring it${e % 2 ? `, then multiplying by one more ${base}` : ''}.`, null);
    const half = pow(Math.floor(e / 2));
    const v = e % 2 === 0 ? half * half : half * half * base;
    r.leave(String(v));
    r.snap(e % 2 === 0 ? L.even : L.odd, `${base}^${e} = ${fmt(v)}`,
      e % 2 === 0 ? `${e} is even, so ${base}^${e} = (${base}^${e / 2})² = ${half}² = ${fmt(v)}.` : `${e} is odd, so ${base}^${e} = (${base}^${(e - 1) / 2})² × ${base} = ${half}² × ${base} = ${fmt(v)}.`, null);
    return v;
  };
  const value = pow(exp);
  r.snap(undefined, `${base}^${exp} = ${fmt(value)}`, `Done with ${plural(r.calls, 'call')}. Multiplying ${base} by itself ${exp} times would need ${Math.max(exp - 1, 0)} multiplications; halving the exponent needs only about log₂ ${exp || 1}.`, null, null, 'done');
  return { steps: r.steps, result: { value, calls: r.calls, depth: r.maxDepth } };
}

function checkList(a: readonly number[]): void {
  if (a.length === 0) throw new Error('Enter at least one number');
  if (a.length > LIMITS.items) throw new RangeError(`At most ${LIMITS.items} numbers`);
  a.forEach((x) => { if (!Number.isInteger(x) || Math.abs(x) > LIMITS.value) throw new RangeError(`Each number must be a whole number from -${LIMITS.value} to ${LIMITS.value}`); });
}

export function traceMaxSubarray(input: readonly number[]): ExecutionTrace<DcState, DcResult> {
  checkList(input);
  const a = [...input];
  const L = LINES.maxsub;
  const r = new Rec(a);
  const rec = (lo: number, hi: number): number => {
    r.enter(`[${lo}..${hi}]`);
    r.snap(L.base, `Call [${lo}..${hi}]`, lo === hi ? `One element, a[${lo}] = ${a[lo]}. The best subarray of a single number is that number.` : `${hi - lo + 1} elements. Split in the middle and solve each half.`, [lo, hi]);
    if (lo === hi) { r.leave(String(a[lo])); r.snap(L.base, `[${lo}..${hi}] = ${a[lo]}`, 'Base case: return the single element.', [lo, hi]); return a[lo]; }
    const mid = Math.floor((lo + hi) / 2);
    r.snap(L.split, `Split at ${mid}`, `Left half [${lo}..${mid}], right half [${mid + 1}..${hi}]. The best subarray is in the left half, in the right half, or it crosses the middle.`, [lo, hi], mid);
    const l = rec(lo, mid);
    const rr = rec(mid + 1, hi);
    const best = Math.max(l, rr);
    r.snap(L.halves, `Best inside a half: max(${l}, ${rr}) = ${best}`, `The left half's best is ${l} and the right half's best is ${rr}. Now check subarrays that cross the middle.`, [lo, hi], mid);
    let left = -Infinity; let sum = 0;
    for (let i = mid; i >= lo; i--) { sum += a[i]; left = Math.max(left, sum); }
    let right = -Infinity; sum = 0;
    for (let i = mid + 1; i <= hi; i++) { sum += a[i]; right = Math.max(right, sum); }
    const v = Math.max(best, left + right);
    r.leave(String(v));
    r.snap(L.cross, `[${lo}..${hi}] = ${v}`, `A crossing subarray must include a[${mid}] and a[${mid + 1}]. The best sum going left from the middle is ${left}, going right is ${right}, together ${left + right}. The answer is the largest of ${best} and ${left + right}: ${v}.`, [lo, hi], mid);
    return v;
  };
  const value = rec(0, a.length - 1);
  r.snap(undefined, `Maximum subarray sum ${value}`, `${plural(r.calls, 'call')}, recursion depth ${r.maxDepth}. Each level of the tree does O(n) work in total, and there are about log₂ n levels.`, null, null, 'done');
  return { steps: r.steps, result: { value, calls: r.calls, depth: r.maxDepth } };
}

export function traceInversions(input: readonly number[]): ExecutionTrace<DcState, DcResult> {
  checkList(input);
  const a = [...input];
  const tmp = Array<number>(a.length).fill(0);
  const L = LINES.inversions;
  const r = new Rec(a);
  const rec = (lo: number, hi: number): number => {
    r.enter(`[${lo}..${hi}]`);
    r.snap(L.base, `Call [${lo}..${hi}]`, lo >= hi ? 'One element or none: nothing is out of order inside it.' : `${hi - lo + 1} elements. Count the inversions inside each half, then the ones between the halves while merging them.`, [lo, hi]);
    if (lo >= hi) { r.leave('0'); r.snap(L.base, `[${lo}..${hi}]: 0 inversions`, 'Base case.', [lo, hi]); return 0; }
    const mid = Math.floor((lo + hi) / 2);
    r.snap(L.split, `Split at ${mid}`, `Halves [${lo}..${mid}] and [${mid + 1}..${hi}].`, [lo, hi], mid);
    const l = rec(lo, mid);
    const rr = rec(mid + 1, hi);
    r.snap(L.halves, `Inside the halves: ${l} + ${rr} = ${l + rr}`, `Each half is now sorted, with ${l} and ${rr} inversions inside them.`, [lo, hi], mid);
    let inv = l + rr; let cross = 0;
    let i = lo; let j = mid + 1; let k = lo;
    const before = a.slice(lo, hi + 1).join(', ');
    while (i <= mid && j <= hi) {
      if (a[i] <= a[j]) tmp[k++] = a[i++];
      else { tmp[k++] = a[j++]; cross += mid - i + 1; }
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= hi) tmp[k++] = a[j++];
    for (k = lo; k <= hi; k++) a[k] = tmp[k];
    inv += cross;
    r.leave(String(inv));
    r.snap(L.merge, `Merge [${lo}..${hi}]: ${cross} new, ${inv} in total`,
      `Merging (${before}) into sorted order. Whenever a number from the right half goes first, it jumps over every number still waiting in the left half, and each of those pairs is an inversion. That gave ${cross} between the halves, ${inv} in this range.`, [lo, hi], mid);
    return inv;
  };
  const value = rec(0, a.length - 1);
  r.snap(L.done, `${value} inversions`, `An inversion is a pair that is out of order: a bigger number before a smaller one. Counting them took ${plural(r.calls, 'call')}, like merge sort, in O(n log n) instead of checking all pairs.`, null, null, 'done');
  return { steps: r.steps, result: { value, calls: r.calls, depth: r.maxDepth } };
}

export type DcInput =
  | { id: 'power'; base: number; exp: number }
  | { id: 'maxsub'; list: readonly number[] }
  | { id: 'inversions'; list: readonly number[] }
  | { id: 'closest'; points: readonly Pt[] }
  | { id: 'karatsuba'; x: number; y: number; cutoff: number; shown: number };

const kadane = (a: readonly number[]) => { let best = a[0]; let cur = a[0]; for (let i = 1; i < a.length; i++) { cur = Math.max(a[i], cur + a[i]); best = Math.max(best, cur); } return best; };
const pairsOutOfOrder = (a: readonly number[]) => { let c = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) c++; return c; };

export function traceDc(input: DcInput): ExecutionTrace<DcState, DcResult> {
  const t = input.id === 'power' ? tracePower(input.base, input.exp)
    : input.id === 'maxsub' ? traceMaxSubarray(input.list)
      : input.id === 'inversions' ? traceInversions(input.list)
        : input.id === 'closest' ? traceClosest(input.points)
          : traceKaratsuba(input.x, input.y, input.cutoff, input.shown);
  const res = t.result;
  // Every answer is checked against a simple method that does not divide and conquer.
  if (res.check === undefined) {
    res.check = input.id === 'power' ? BigInt(input.base) ** BigInt(input.exp) === BigInt(res.value)
      : input.id === 'maxsub' ? kadane(input.list) === res.value
        : input.id === 'inversions' ? pairsOutOfOrder(input.list) === res.value : true;
  }
  res.levels ??= levelRows(t.steps[t.steps.length - 1].state.nodes);
  return t;
}

export function describeDc(id: DcId, r: DcResult, input: DcInput): string {
  if (r.shown) return r.shown;
  if (id === 'power' && input.id === 'power') return `${input.base}^${input.exp} = ${fmt(r.value)}`;
  if (id === 'maxsub') return `Maximum subarray sum: ${r.value}`;
  return r.value === 0 ? 'No inversions: the list is already in order' : `${plural(r.value, 'inversion')}`;
}

export interface AlgorithmInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export const ALGORITHMS: Readonly<Record<DcId, AlgorithmInfo>> = {
  power: {
    name: 'Fast power',
    summary: 'Compute b to the power e with about log₂ e multiplications by halving the exponent.',
    rule: 'b^0 = 1. Otherwise let half = b^(e/2). Then b^e = half² if e is even, and half² · b if e is odd.',
    shortcut: 'Call the halved problem once and reuse it. Calling it twice would throw the saving away.',
    mistake: 'Writing power(b, e/2) * power(b, e/2): two calls per level makes it O(e) again.',
    time: 'O(log e)', space: 'O(log e) for the call stack', code: POWER_CODE,
  },
  maxsub: {
    name: 'Maximum subarray',
    summary: 'Find the contiguous stretch of a list with the largest sum, by splitting the list in half.',
    rule: 'best = max(best of the left half, best of the right half, best sum crossing the middle).',
    shortcut: 'A crossing subarray is the best suffix of the left half plus the best prefix of the right half.',
    mistake: 'Forgetting the crossing case, which is the one that is not solved by the recursion.',
    time: 'O(n log n)', space: 'O(log n)', code: MAXSUB_CODE,
  },
  inversions: {
    name: 'Counting inversions',
    summary: 'Count the pairs that are out of order, using merge sort and counting while merging.',
    rule: 'inversions = inversions in the left half + in the right half + pairs between them, counted when a right-hand number is merged before left-hand ones.',
    shortcut: 'When a number from the right goes first, it forms an inversion with every number still left in the left half.',
    mistake: 'Counting between-half pairs before sorting the halves. The merge only works on sorted halves.',
    time: 'O(n log n)', space: 'O(n)', code: INVERSIONS_CODE,
  },
  closest: {
    name: 'Closest pair of points',
    summary: 'Find the two closest points among many, by splitting them with a vertical line and checking only a thin strip.',
    rule: 'closest = the smaller of the best pair in the left half and the best pair in the right half, unless a pair that crosses the dividing line is even closer. Only points within d of the line can form such a pair.',
    shortcut: 'Keep the strip points sorted by y. Each one needs comparing only with the next few points above it (those less than d higher).',
    mistake: 'Comparing every pair inside the strip. Without the "less than d higher" stop it is O(n²) again.',
    time: 'O(n log n)', space: 'O(n)', code: CLOSEST_CODE,
  },
  karatsuba: {
    name: 'Karatsuba multiplication',
    summary: 'Multiply two big numbers with three smaller multiplications instead of four.',
    rule: 'Split x = a·10^h + b and y = c·10^h + d. Then x·y = ac·10^2h + ((a+b)(c+d) − ac − bd)·10^h + bd.',
    shortcut: 'ad + bc equals (a+b)(c+d) − ac − bd, so the cross term costs no extra multiplication.',
    mistake: 'Forgetting to subtract ac and bd from (a+b)(c+d) before using it as the middle term.',
    time: 'O(n^1.58)', space: 'O(n)', code: KARATSUBA_CODE,
  },
};
