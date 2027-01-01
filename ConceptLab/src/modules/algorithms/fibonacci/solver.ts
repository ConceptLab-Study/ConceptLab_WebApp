import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { fmt, plural } from '../../../utils/format';

/**
 * Fibonacci three ways: plain recursion, recursion with a memo (top-down dynamic programming) and a
 * table filled from the bottom up. Every trace is recorded while the algorithm really runs, so the
 * call counts shown on the page are measured, not estimated. Pure TypeScript.
 */
export type FibId = 'naive' | 'memo' | 'table';
export const ALGORITHM_IDS: readonly FibId[] = ['naive', 'memo', 'table'];

/** Plain recursion makes 2 * fib(n+1) - 1 calls, so it is capped. fib(70) is the last value a double holds exactly. */
export const MAX_N: Readonly<Record<FibId, number>> = { naive: 12, memo: 70, table: 70 };

export const NAIVE_CODE: readonly string[] = [
  'long long fib(int n) {',
  '    if (n <= 1)',
  '        return n;',
  '    return fib(n - 1) + fib(n - 2);',
  '}',
];

export const MEMO_CODE: readonly string[] = [
  'long long fib(int n, vector<long long>& memo) {',
  '    if (memo[n] != -1)',
  '        return memo[n];',
  '    memo[n] = fib(n - 1, memo) + fib(n - 2, memo);',
  '    return memo[n];',
  '}',
  '',
  'long long fibMemo(int n) {',
  '    vector<long long> memo(n + 1, -1);',
  '    memo[0] = 0;',
  '    if (n >= 1) memo[1] = 1;',
  '    return fib(n, memo);',
  '}',
];

export const TABLE_CODE: readonly string[] = [
  'long long fibTable(int n) {',
  '    if (n <= 1)',
  '        return n;',
  '    vector<long long> f(n + 1);',
  '    f[0] = 0;',
  '    f[1] = 1;',
  '    for (int i = 2; i <= n; i++)',
  '        f[i] = f[i - 1] + f[i - 2];',
  '    return f[n];',
  '}',
];

/** Highlighted line numbers (1-based) in the listings above. */
export const NAIVE_LINE = { enter: 2, base: 3, combine: 4 } as const;
export const MEMO_LINE = { check: 2, hit: 3, store: 4, setup: 10 } as const;
export const TABLE_LINE = { check: 2, base: 3, create: 4, fillBase: 5, fill: 8, done: 9 } as const;

/** One call in the recursion tree. Nodes are created in call order, so a node's index never changes. */
export interface CallNode {
  k: number;
  parent: number;
  /** waiting = on the stack below the top, active = the call being run, done = returned, hit = answered from the memo. */
  status: 'waiting' | 'active' | 'done' | 'hit';
  result: number | null;
}

export interface FibState {
  /** Every call made so far, in call order (empty for the table method). */
  nodes: readonly CallNode[];
  n: number;
  /** Stored values by index (memo and table); null while unknown. Always all null for plain recursion. */
  table: readonly (number | null)[];
  /** How many times each fib(i) has been called so far. */
  calls: readonly number[];
  /** Calls that have started and not returned, outermost first. */
  frames: readonly number[];
  /** The index being worked on, or null. */
  current: number | null;
  /** The value handed back by this step, if a call just returned. */
  returned: number | null;
  totalCalls: number;
  additions: number;
  status: 'running' | 'done';
}
export interface FibResult { value: number; calls: number; additions: number }

export function traceFibonacci(id: FibId, n: number): ExecutionTrace<FibState, FibResult> {
  if (!Number.isInteger(n)) throw new TypeError('n must be a whole number');
  if (n < 0) throw new RangeError('n cannot be negative');
  if (n > MAX_N[id]) throw new RangeError(`n can be at most ${MAX_N[id]} for this method`);

  const steps: ExecutionStep<FibState>[] = [];
  const table: (number | null)[] = Array.from({ length: n + 1 }, () => null);
  const calls: number[] = Array.from({ length: n + 1 }, () => 0);
  const frames: number[] = [];
  const nodes: CallNode[] = [];
  const stackIds: number[] = [];
  let totalCalls = 0;
  let additions = 0;
  const snap = (line: number | undefined, action: string, explanation: string, current: number | null, returned: number | null = null, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: { n, nodes: nodes.map((c, i) => ({ ...c, status: c.status === 'waiting' || c.status === 'active' ? (i === stackIds[stackIds.length - 1] ? 'active' as const : 'waiting' as const) : c.status })), table: [...table], calls: [...calls], frames: [...frames], current, returned, totalCalls, additions, status },
    });
  const enter = (k: number) => {
    nodes.push({ k, parent: stackIds.length ? stackIds[stackIds.length - 1] : -1, status: 'active', result: null });
    stackIds.push(nodes.length - 1);
    frames.push(k); calls[k]++; totalCalls++;
  };
  const leave = (result: number, hit = false) => {
    const id = stackIds.pop()!;
    nodes[id].status = hit ? 'hit' : 'done';
    nodes[id].result = result;
  };

  if (id === 'naive') {
    const L = NAIVE_LINE;
    const fib = (k: number): number => {
      enter(k);
      snap(L.enter, `Call fib(${k})`, k <= 1 ? `fib(${k}) is a base case, so it can answer at once.` : `fib(${k}) is not a base case, so it needs fib(${k - 1}) and fib(${k - 2}).`, k);
      if (k <= 1) {
        frames.pop(); leave(k);
        snap(L.base, `fib(${k}) returns ${k}`, `For n ≤ 1 the answer is n itself.`, k, k);
        return k;
      }
      const a = fib(k - 1);
      const b = fib(k - 2);
      additions++;
      frames.pop(); leave(a + b);
      snap(L.combine, `fib(${k}) = ${a} + ${b} = ${a + b}`, `Both calls have returned, so add their answers and return ${a + b}.`, k, a + b);
      return a + b;
    };
    const value = fib(n);
    snap(undefined, `fib(${n}) = ${value}`, `The answer took ${plural(totalCalls, 'call')}. Notice how often the same small values were computed again.`, null, value, 'done');
    return { steps, result: { value, calls: totalCalls, additions } };
  }

  if (id === 'memo') {
    const L = MEMO_LINE;
    table[0] = 0;
    if (n >= 1) table[1] = 1;
    snap(L.setup, 'Create the memo and fill the base cases', `The memo starts empty (-1) except fib(0) = 0${n >= 1 ? ' and fib(1) = 1' : ''}. Any value stored here never has to be computed again.`, null);
    const fib = (k: number): number => {
      enter(k);
      snap(L.check, `Call fib(${k})`, `Is memo[${k}] already filled?`, k);
      if (table[k] !== null) {
        frames.pop(); leave(table[k]!, true);
        snap(L.hit, `memo[${k}] = ${table[k]}: reuse it`, `Yes, memo[${k}] holds ${table[k]}, so return it without any further calls.`, k, table[k]);
        return table[k]!;
      }
      const a = fib(k - 1);
      const b = fib(k - 2);
      additions++;
      table[k] = a + b;
      frames.pop(); leave(a + b);
      snap(L.store, `memo[${k}] = ${a} + ${b} = ${a + b}`, `Not filled yet, so fib(${k - 1}) and fib(${k - 2}) were computed. Their sum is stored in memo[${k}] and returned.`, k, a + b);
      return a + b;
    };
    const value = fib(n);
    snap(undefined, `fib(${n}) = ${value}`, `The answer took ${plural(totalCalls, 'call')} and ${plural(additions, 'addition')}. Every value was computed only once.`, null, value, 'done');
    return { steps, result: { value, calls: totalCalls, additions } };
  }

  const L = TABLE_LINE;
  if (n <= 1) {
    table[n] = n;
    snap(L.check, `n = ${n} is a base case`, 'For n ≤ 1 the answer is n itself, so no table is needed.', n);
    snap(L.base, `Return ${n}`, `fib(${n}) = ${n}.`, n, n, 'done');
    return { steps, result: { value: n, calls: 0, additions: 0 } };
  }
  snap(L.create, `Create a table f[0..${n}]`, 'One cell for every value from fib(0) up to fib(n). Each cell will be filled once, from the left.', null);
  table[0] = 0;
  table[1] = 1;
  snap(L.fillBase, 'Set f[0] = 0 and f[1] = 1', 'These are the two base cases. Everything else is built from them.', 1);
  for (let i = 2; i <= n; i++) {
    const a = table[i - 1]!;
    const b = table[i - 2]!;
    additions++;
    table[i] = a + b;
    snap(L.fill, `f[${i}] = f[${i - 1}] + f[${i - 2}] = ${a} + ${b} = ${a + b}`, `The two cells before ${i} are already filled, so f[${i}] needs just one addition.`, i);
  }
  const value = table[n]!;
  snap(L.done, `Return f[${n}] = ${value}`, `${plural(additions, 'addition')} in total, one for each cell from 2 to ${n}.`, n, value, 'done');
  return { steps, result: { value, calls: 0, additions } };
}

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  space: string;
  code: readonly string[];
}

export const ALGORITHMS: Readonly<Record<FibId, AlgorithmInfo>> = {
  naive: {
    name: 'Plain recursion',
    summary: 'fib(n) = fib(n - 1) + fib(n - 2), written exactly as the definition says. Simple, but it computes the same values again and again.',
    rule: 'fib(0) = 0, fib(1) = 1, and every other value is the sum of the two before it.',
    shortcut: 'The red cells below show values that were computed more than once. The number of calls grows as fast as the answer itself.',
    mistake: 'Thinking recursion is the problem. The problem is repeated work, which memoization or a table removes.',
    time: 'O(2ⁿ) (about 1.6ⁿ)',
    space: 'O(n) for the call stack',
    code: NAIVE_CODE,
  },
  memo: {
    name: 'Memoization',
    summary: 'The same recursion, but each answer is saved in a memo the first time it is computed. Later calls just look it up.',
    rule: 'Before computing fib(k), check the memo. If it is filled, return it. If not, compute it, store it, then return it.',
    shortcut: 'Each value is computed once, so there are about 2n calls instead of 2ⁿ. This is top-down dynamic programming.',
    mistake: 'Forgetting to store the result (then nothing is saved), or using a memo value that was never initialised.',
    time: 'O(n)',
    space: 'O(n) for the memo and the call stack',
    code: MEMO_CODE,
  },
  table: {
    name: 'Table (bottom-up)',
    summary: 'No recursion at all: fill a table from fib(0) upwards, so each cell only needs the two cells just before it.',
    rule: 'Start with f[0] and f[1]. For i from 2 to n, set f[i] = f[i - 1] + f[i - 2].',
    shortcut: 'Only the last two cells are ever needed, so the table can be shrunk to two variables (O(1) space).',
    mistake: 'Starting the loop at 0 or 1, which would read cells before the table begins.',
    time: 'O(n)',
    space: 'O(n) for the table',
    code: TABLE_CODE,
  },
};

export const describeFib = (n: number, r: FibResult): string => `fib(${n}) = ${fmt(r.value)}`;
