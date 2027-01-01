import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Dynamic programming with a table: 0/1 knapsack, longest common subsequence, edit distance and coin change.
 * Each trace fills the table one cell per step while the algorithm really runs, then traces back through the
 * table to recover the actual choices. Pure TypeScript. Unreachable values (coin change) are Infinity.
 */
export type DpId = 'knapsack' | 'unbounded' | 'subset' | 'rod' | 'lcs' | 'edit' | 'coins' | 'lis' | 'matrix' | 'grid';
export const ALGORITHM_IDS: readonly DpId[] = ['knapsack', 'unbounded', 'subset', 'rod', 'lcs', 'edit', 'coins', 'lis', 'matrix', 'grid'];

export const LIMITS = { items: 6, weight: 20, value: 99, capacity: 20, text: 12, coins: 6, coin: 50, amount: 40, nums: 6, num: 99, target: 40, rod: 12, price: 99, seq: 10, seqValue: 999, dims: 7, dim: 99, gridSide: 5, cost: 99 } as const;

export const KNAPSACK_CODE: readonly string[] = [
  'int knapsack(const vector<int>& wt,',
  '             const vector<int>& val, int W) {',
  '    int n = wt.size();',
  '    vector<vector<int>> dp(n + 1, vector<int>(W + 1, 0));',
  '    for (int i = 1; i <= n; i++) {',
  '        for (int w = 0; w <= W; w++) {',
  '            dp[i][w] = dp[i - 1][w];',
  '            if (wt[i - 1] <= w) {',
  '                int take = dp[i - 1][w - wt[i - 1]] + val[i - 1];',
  '                dp[i][w] = max(dp[i][w], take);',
  '            }',
  '        }',
  '    }',
  '    return dp[n][W];',
  '}',
];

export const LCS_CODE: readonly string[] = [
  'int lcs(const string& a, const string& b) {',
  '    int n = a.size(), m = b.size();',
  '    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));',
  '    for (int i = 1; i <= n; i++) {',
  '        for (int j = 1; j <= m; j++) {',
  '            if (a[i - 1] == b[j - 1])',
  '                dp[i][j] = dp[i - 1][j - 1] + 1;',
  '            else',
  '                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);',
  '        }',
  '    }',
  '    return dp[n][m];',
  '}',
];

export const EDIT_CODE: readonly string[] = [
  'int editDistance(const string& a, const string& b) {',
  '    int n = a.size(), m = b.size();',
  '    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));',
  '    for (int i = 0; i <= n; i++) dp[i][0] = i;',
  '    for (int j = 0; j <= m; j++) dp[0][j] = j;',
  '    for (int i = 1; i <= n; i++) {',
  '        for (int j = 1; j <= m; j++) {',
  '            if (a[i - 1] == b[j - 1])',
  '                dp[i][j] = dp[i - 1][j - 1];',
  '            else',
  '                dp[i][j] = 1 + min({dp[i - 1][j], dp[i][j - 1],',
  '                                    dp[i - 1][j - 1]});',
  '        }',
  '    }',
  '    return dp[n][m];',
  '}',
];

export const UNBOUNDED_CODE: readonly string[] = [
  'int unbounded(const vector<int>& wt,',
  '              const vector<int>& val, int W) {',
  '    vector<int> dp(W + 1, 0);',
  '    for (int w = 1; w <= W; w++) {',
  '        for (size_t i = 0; i < wt.size(); i++) {',
  '            if (wt[i] <= w)',
  '                dp[w] = max(dp[w], dp[w - wt[i]] + val[i]);',
  '        }',
  '    }',
  '    return dp[W];',
  '}',
];

export const SUBSET_CODE: readonly string[] = [
  'bool subsetSum(const vector<int>& a, int target) {',
  '    int n = a.size();',
  '    vector<vector<int>> dp(n + 1, vector<int>(target + 1, 0));',
  '    dp[0][0] = 1;',
  '    for (int i = 1; i <= n; i++) {',
  '        for (int s = 0; s <= target; s++) {',
  '            dp[i][s] = dp[i - 1][s];',
  '            if (a[i - 1] <= s && dp[i - 1][s - a[i - 1]])',
  '                dp[i][s] = 1;',
  '        }',
  '    }',
  '    return dp[n][target];',
  '}',
];

export const ROD_CODE: readonly string[] = [
  'int rodCut(const vector<int>& price, int n) {',
  '    vector<int> dp(n + 1, 0);',
  '    for (int len = 1; len <= n; len++) {',
  '        for (int k = 1; k <= len; k++)',
  '            dp[len] = max(dp[len], price[k - 1] + dp[len - k]);',
  '    }',
  '    return dp[n];',
  '}',
];

export const LIS_CODE: readonly string[] = [
  'int lis(const vector<int>& a) {',
  '    int n = a.size(), best = 0;',
  '    vector<int> dp(n, 1);',
  '    for (int i = 0; i < n; i++) {',
  '        for (int j = 0; j < i; j++) {',
  '            if (a[j] < a[i])',
  '                dp[i] = max(dp[i], dp[j] + 1);',
  '        }',
  '        best = max(best, dp[i]);',
  '    }',
  '    return best;',
  '}',
];

export const MATRIX_CODE: readonly string[] = [
  'int matrixChain(const vector<int>& p) {',
  '    int n = p.size() - 1;',
  '    vector<vector<int>> dp(n, vector<int>(n, 0));',
  '    for (int len = 2; len <= n; len++) {',
  '        for (int i = 0; i + len - 1 < n; i++) {',
  '            int j = i + len - 1;',
  '            dp[i][j] = INT_MAX;',
  '            for (int k = i; k < j; k++) {',
  '                int cost = dp[i][k] + dp[k + 1][j]',
  '                         + p[i] * p[k + 1] * p[j + 1];',
  '                dp[i][j] = min(dp[i][j], cost);',
  '            }',
  '        }',
  '    }',
  '    return dp[0][n - 1];',
  '}',
];

export const GRID_CODE: readonly string[] = [
  'int minPathSum(const vector<vector<int>>& g) {',
  '    int n = g.size(), m = g[0].size();',
  '    vector<vector<int>> dp(n, vector<int>(m, 0));',
  '    dp[0][0] = g[0][0];',
  '    for (int i = 0; i < n; i++) {',
  '        for (int j = 0; j < m; j++) {',
  '            if (i == 0 && j == 0) continue;',
  '            int best = INT_MAX;',
  '            if (i > 0) best = min(best, dp[i - 1][j]);',
  '            if (j > 0) best = min(best, dp[i][j - 1]);',
  '            dp[i][j] = g[i][j] + best;',
  '        }',
  '    }',
  '    return dp[n - 1][m - 1];',
  '}',
];

export const COINS_CODE: readonly string[] = [
  'int coinChange(const vector<int>& coins, int amount) {',
  '    const int INF = 1000000000;',
  '    vector<int> dp(amount + 1, INF);',
  '    dp[0] = 0;',
  '    for (int a = 1; a <= amount; a++) {',
  '        for (int c : coins) {',
  '            if (c <= a && dp[a - c] + 1 < dp[a])',
  '                dp[a] = dp[a - c] + 1;',
  '        }',
  '    }',
  '    return dp[amount] >= INF ? -1 : dp[amount];',
  '}',
];

const lineOf = (code: readonly string[], text: string): number => {
  const i = code.findIndex((l) => l.includes(text));
  if (i < 0) throw new Error(`line "${text}" not found`);
  return i + 1;
};

export const LINES = {
  knapsack: {
    setup: lineOf(KNAPSACK_CODE, 'vector<vector<int>> dp'),
    skip: lineOf(KNAPSACK_CODE, 'dp[i][w] = dp[i - 1][w];'),
    take: lineOf(KNAPSACK_CODE, 'dp[i][w] = max(dp[i][w], take);'),
    done: lineOf(KNAPSACK_CODE, 'return dp[n][W];'),
  },
  lcs: {
    setup: lineOf(LCS_CODE, 'vector<vector<int>> dp'),
    same: lineOf(LCS_CODE, 'dp[i][j] = dp[i - 1][j - 1] + 1;'),
    differ: lineOf(LCS_CODE, 'dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);'),
    done: lineOf(LCS_CODE, 'return dp[n][m];'),
  },
  edit: {
    borderA: lineOf(EDIT_CODE, 'dp[i][0] = i;'),
    borderB: lineOf(EDIT_CODE, 'dp[0][j] = j;'),
    same: lineOf(EDIT_CODE, 'dp[i][j] = dp[i - 1][j - 1];'),
    differ: lineOf(EDIT_CODE, 'dp[i][j] = 1 + min('),
    done: lineOf(EDIT_CODE, 'return dp[n][m];'),
  },
  coins: {
    setup: lineOf(COINS_CODE, 'dp[0] = 0;'),
    none: lineOf(COINS_CODE, 'for (int c : coins) {'),
    update: lineOf(COINS_CODE, 'dp[a] = dp[a - c] + 1;'),
    done: lineOf(COINS_CODE, 'return dp[amount]'),
  },
  unbounded: {
    setup: lineOf(UNBOUNDED_CODE, 'vector<int> dp(W + 1, 0);'),
    none: lineOf(UNBOUNDED_CODE, 'for (size_t i = 0;'),
    update: lineOf(UNBOUNDED_CODE, 'dp[w] = max(dp[w], dp[w - wt[i]] + val[i]);'),
    done: lineOf(UNBOUNDED_CODE, 'return dp[W];'),
  },
  subset: {
    setup: lineOf(SUBSET_CODE, 'dp[0][0] = 1;'),
    skip: lineOf(SUBSET_CODE, 'dp[i][s] = dp[i - 1][s];'),
    take: lineOf(SUBSET_CODE, 'dp[i][s] = 1;'),
    done: lineOf(SUBSET_CODE, 'return dp[n][target];'),
  },
  rod: {
    setup: lineOf(ROD_CODE, 'vector<int> dp(n + 1, 0);'),
    update: lineOf(ROD_CODE, 'dp[len] = max(dp[len], price[k - 1] + dp[len - k]);'),
    done: lineOf(ROD_CODE, 'return dp[n];'),
  },
  lis: {
    setup: lineOf(LIS_CODE, 'vector<int> dp(n, 1);'),
    extend: lineOf(LIS_CODE, 'dp[i] = max(dp[i], dp[j] + 1);'),
    keep: lineOf(LIS_CODE, 'best = max(best, dp[i]);'),
    done: lineOf(LIS_CODE, 'return best;'),
  },
  matrix: {
    setup: lineOf(MATRIX_CODE, 'vector<vector<int>> dp'),
    fill: lineOf(MATRIX_CODE, 'dp[i][j] = min(dp[i][j], cost);'),
    done: lineOf(MATRIX_CODE, 'return dp[0][n - 1];'),
  },
  grid: {
    setup: lineOf(GRID_CODE, 'dp[0][0] = g[0][0];'),
    cell: lineOf(GRID_CODE, 'dp[i][j] = g[i][j] + best;'),
    done: lineOf(GRID_CODE, 'return dp[n - 1][m - 1];'),
  },
} as const;

export type Cell = readonly [row: number, col: number];
export interface DpState {
  /** Row and column headings of the table. */
  rowLabels: readonly string[];
  colLabels: readonly string[];
  /** null = not filled yet, Infinity = cannot be reached. */
  grid: readonly (readonly (number | null)[])[];
  /** The cell being filled. */
  cell: Cell | null;
  /** The earlier cells it is built from. */
  deps: readonly Cell[];
  /** The traceback path (final steps only). */
  path: readonly Cell[];
  filled: number;
  status: 'filling' | 'done';
  /** The cost grid being walked (minimum path sum only). */
  costs: readonly (readonly number[])[] | null;
}
export interface DpResult {
  value: number;
  /** Knapsack: the items taken. LCS: the letters. Edit: the operations. Coins: the coins used. */
  sequence: readonly string[];
}

export type DpInput =
  | { id: 'knapsack'; weights: readonly number[]; values: readonly number[]; capacity: number }
  | { id: 'lcs' | 'edit'; a: string; b: string }
  | { id: 'coins'; coins: readonly number[]; amount: number }
  | { id: 'unbounded'; weights: readonly number[]; values: readonly number[]; capacity: number }
  | { id: 'subset'; nums: readonly number[]; target: number }
  | { id: 'rod'; prices: readonly number[]; length: number }
  | { id: 'lis'; seq: readonly number[] }
  | { id: 'matrix'; dims: readonly number[] }
  | { id: 'grid'; cost: readonly (readonly number[])[] };

class Tracer {
  steps: ExecutionStep<DpState>[] = [];
  filled = 0;
  constructor(public grid: (number | null)[][], public rowLabels: string[], public colLabels: string[], public costs: readonly (readonly number[])[] | null = null) {}
  snap(line: number | undefined, action: string, explanation: string, cell: Cell | null, deps: readonly Cell[] = [], path: readonly Cell[] = [], status: 'filling' | 'done' = 'filling') {
    this.steps.push({
      line, action, explanation,
      state: { rowLabels: this.rowLabels, colLabels: this.colLabels, grid: this.grid.map((r) => [...r]), cell, deps, path, filled: this.filled, status, costs: this.costs },
    });
  }
  set(r: number, c: number, v: number) { this.grid[r][c] = v; this.filled++; }
}

const blank = (rows: number, cols: number): (number | null)[][] => Array.from({ length: rows }, () => Array<number | null>(cols).fill(null));
const show = (v: number): string => (v === Infinity ? '∞' : String(v));

export function traceKnapsack(weights: readonly number[], values: readonly number[], capacity: number): ExecutionTrace<DpState, DpResult> {
  if (weights.length !== values.length) throw new Error('Give one value for every weight');
  if (weights.length > LIMITS.items) throw new RangeError(`At most ${LIMITS.items} items`);
  if (!Number.isInteger(capacity) || capacity < 0 || capacity > LIMITS.capacity) throw new RangeError(`Capacity must be a whole number from 0 to ${LIMITS.capacity}`);
  weights.forEach((w) => { if (!Number.isInteger(w) || w < 1 || w > LIMITS.weight) throw new RangeError(`Each weight must be a whole number from 1 to ${LIMITS.weight}`); });
  values.forEach((v) => { if (!Number.isInteger(v) || v < 0 || v > LIMITS.value) throw new RangeError(`Each value must be a whole number from 0 to ${LIMITS.value}`); });
  const n = weights.length;
  const L = LINES.knapsack;
  const grid = blank(n + 1, capacity + 1);
  const t = new Tracer(grid, ['no items', ...weights.map((w, i) => `item ${i + 1} (w ${w}, v ${values[i]})`)], Array.from({ length: capacity + 1 }, (_, w) => String(w)));
  for (let w = 0; w <= capacity; w++) t.set(0, w, 0);
  t.snap(L.setup, 'Row 0: with no items the best value is 0', `How to read the table: each cell dp[i][w] is the best total value using only the first i items with a bag that holds w. Rows go down by item, columns go across by capacity, and every cell is worked out from cells above it. With no items, every capacity gives 0, so row 0 is all zeros.`, null);
  for (let i = 1; i <= n; i++) {
    const wt = weights[i - 1];
    const val = values[i - 1];
    for (let w = 0; w <= capacity; w++) {
      const skip = grid[i - 1][w]!;
      if (wt > w) {
        t.set(i, w, skip);
        t.snap(L.skip, `dp[${i}][${w}] = ${skip}: item ${i} does not fit`, `Item ${i} weighs ${wt}, more than ${w}, so it cannot be taken. The best value is the same as without it: dp[${i - 1}][${w}] = ${skip}.`, [i, w], [[i - 1, w]]);
        continue;
      }
      const take = grid[i - 1][w - wt]! + val;
      t.set(i, w, Math.max(skip, take));
      const better = take > skip;
      t.snap(better ? L.take : L.skip, `dp[${i}][${w}] = max(${skip}, ${take}) = ${Math.max(skip, take)}`,
        `Leave item ${i} out: dp[${i - 1}][${w}] = ${skip}. Take it: its value ${val} plus the best for the remaining capacity ${w - wt}, dp[${i - 1}][${w - wt}] = ${grid[i - 1][w - wt]}, which is ${take}. ${better ? 'Taking it is better.' : 'Leaving it out is at least as good.'}`,
        [i, w], [[i - 1, w], [i - 1, w - wt]]);
    }
  }
  // traceback
  const path: Cell[] = [[n, capacity]];
  const chosen: number[] = [];
  let w = capacity;
  for (let i = n; i >= 1; i--) {
    if (grid[i][w] !== grid[i - 1][w]) { chosen.push(i); w -= weights[i - 1]; }
    path.push([i - 1, w]);
  }
  chosen.reverse();
  const value = grid[n][capacity]!;
  const totalW = chosen.reduce((s, i) => s + weights[i - 1], 0);
  t.snap(L.done, `Best value ${value}`, chosen.length === 0
    ? `The best value is ${value}: no item is worth taking.`
    : `The best value is dp[${n}][${capacity}] = ${value}. Walking back: whenever a cell differs from the one above it, that item was taken. Items ${chosen.join(', ')} (total weight ${totalW}).`,
  [n, capacity], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: chosen.map((i) => `item ${i}`) } };
}

function checkText(s: string, name: string): void {
  if ([...s].length > LIMITS.text) throw new RangeError(`${name} can have at most ${LIMITS.text} characters`);
  if (/[^\x20-\x7e]/.test(s)) throw new Error(`${name} can only use printable ASCII characters`);
}

export function traceLcs(aText: string, bText: string): ExecutionTrace<DpState, DpResult> {
  checkText(aText, 'The first string'); checkText(bText, 'The second string');
  const a = [...aText]; const b = [...bText];
  const n = a.length; const m = b.length;
  const L = LINES.lcs;
  const grid = blank(n + 1, m + 1);
  const t = new Tracer(grid, ['', ...a], ['', ...b]);
  for (let j = 0; j <= m; j++) t.set(0, j, 0);
  for (let i = 1; i <= n; i++) t.set(i, 0, 0);
  t.snap(L.setup, 'Row 0 and column 0 are 0', 'dp[i][j] = length of the longest common subsequence of the first i letters of a and the first j letters of b. If either string is empty the answer is 0.', null);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1] === b[j - 1]) {
        const v = grid[i - 1][j - 1]! + 1;
        t.set(i, j, v);
        t.snap(L.same, `dp[${i}][${j}] = ${v}: "${a[i - 1]}" matches`, `a[${i - 1}] = "${a[i - 1]}" and b[${j - 1}] = "${b[j - 1]}" are equal, so the match extends the best answer for both shorter strings: dp[${i - 1}][${j - 1}] + 1 = ${v}.`, [i, j], [[i - 1, j - 1]]);
      } else {
        const up = grid[i - 1][j]!; const left = grid[i][j - 1]!;
        t.set(i, j, Math.max(up, left));
        t.snap(L.differ, `dp[${i}][${j}] = max(${up}, ${left}) = ${Math.max(up, left)}`, `"${a[i - 1]}" and "${b[j - 1]}" differ, so at most one of them can be used. Drop a's letter: dp[${i - 1}][${j}] = ${up}. Drop b's letter: dp[${i}][${j - 1}] = ${left}. Keep the larger.`, [i, j], [[i - 1, j], [i, j - 1]]);
      }
    }
  }
  const path: Cell[] = [[n, m]];
  const letters: string[] = [];
  let i = n; let j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) { letters.push(a[i - 1]); i--; j--; } else if (grid[i - 1][j]! >= grid[i][j - 1]!) i--; else j--;
    path.push([i, j]);
  }
  letters.reverse();
  const value = grid[n][m]!;
  t.snap(L.done, `Length ${value}${value ? `: "${letters.join('')}"` : ''}`, value === 0
    ? 'The strings share no letter, so the longest common subsequence is empty.'
    : `Walk back from the bottom-right corner: on a match go diagonally and keep the letter, otherwise move towards the larger neighbour. The letters collected spell "${letters.join('')}".`,
  [n, m], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: letters } };
}

export function traceEditDistance(aText: string, bText: string): ExecutionTrace<DpState, DpResult> {
  checkText(aText, 'The first string'); checkText(bText, 'The second string');
  const a = [...aText]; const b = [...bText];
  const n = a.length; const m = b.length;
  const L = LINES.edit;
  const grid = blank(n + 1, m + 1);
  const t = new Tracer(grid, ['', ...a], ['', ...b]);
  for (let i = 0; i <= n; i++) t.set(i, 0, i);
  t.snap(L.borderA, 'Column 0: turning a prefix of a into nothing', `dp[i][0] = i: deleting the first i letters of a takes i operations.`, null);
  for (let j = 1; j <= m; j++) t.set(0, j, j);
  t.snap(L.borderB, 'Row 0: building a prefix of b from nothing', `dp[0][j] = j: inserting j letters takes j operations.`, null);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1] === b[j - 1]) {
        const v = grid[i - 1][j - 1]!;
        t.set(i, j, v);
        t.snap(L.same, `dp[${i}][${j}] = ${v}: "${a[i - 1]}" = "${b[j - 1]}"`, `The letters are equal, so no operation is needed: copy dp[${i - 1}][${j - 1}] = ${v}.`, [i, j], [[i - 1, j - 1]]);
      } else {
        const del = grid[i - 1][j]!; const ins = grid[i][j - 1]!; const rep = grid[i - 1][j - 1]!;
        const v = 1 + Math.min(del, ins, rep);
        t.set(i, j, v);
        t.snap(L.differ, `dp[${i}][${j}] = 1 + min(${del}, ${ins}, ${rep}) = ${v}`, `The letters differ. Delete "${a[i - 1]}": 1 + dp[${i - 1}][${j}] = ${1 + del}. Insert "${b[j - 1]}": 1 + dp[${i}][${j - 1}] = ${1 + ins}. Replace it: 1 + dp[${i - 1}][${j - 1}] = ${1 + rep}. The cheapest is ${v}.`, [i, j], [[i - 1, j], [i, j - 1], [i - 1, j - 1]]);
      }
    }
  }
  const path: Cell[] = [[n, m]];
  const ops: string[] = [];
  let i = n; let j = m;
  while (i > 0 || j > 0) {
    const cur = grid[i][j]!;
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && cur === grid[i - 1][j - 1]) { i--; j--; }
    else if (i > 0 && j > 0 && cur === grid[i - 1][j - 1]! + 1) { ops.push(`replace "${a[i - 1]}" with "${b[j - 1]}"`); i--; j--; }
    else if (i > 0 && cur === grid[i - 1][j]! + 1) { ops.push(`delete "${a[i - 1]}"`); i--; }
    else { ops.push(`insert "${b[j - 1]}"`); j--; }
    path.push([i, j]);
  }
  ops.reverse();
  const value = grid[n][m]!;
  t.snap(L.done, `Edit distance ${value}`, value === 0
    ? 'The strings are equal, so no operation is needed.'
    : `Walk back from the corner: a diagonal move with the same letter costs nothing, otherwise the move shows which operation was used. ${plural(value, 'operation')}: ${ops.join(', ')}.`,
  [n, m], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: ops } };
}

export function traceCoinChange(coins: readonly number[], amount: number): ExecutionTrace<DpState, DpResult> {
  if (coins.length === 0) throw new Error('Enter at least one coin');
  if (coins.length > LIMITS.coins) throw new RangeError(`At most ${LIMITS.coins} coins`);
  coins.forEach((c) => { if (!Number.isInteger(c) || c < 1 || c > LIMITS.coin) throw new RangeError(`Each coin must be a whole number from 1 to ${LIMITS.coin}`); });
  if (!Number.isInteger(amount) || amount < 0 || amount > LIMITS.amount) throw new RangeError(`The amount must be a whole number from 0 to ${LIMITS.amount}`);
  const L = LINES.coins;
  const grid = blank(1, amount + 1);
  const t = new Tracer(grid, ['fewest coins'], Array.from({ length: amount + 1 }, (_, a) => String(a)));
  const pick: number[] = Array(amount + 1).fill(0);
  t.set(0, 0, 0);
  t.snap(L.setup, 'dp[0] = 0', 'dp[a] = the fewest coins that make exactly a. Zero coins make 0. Every other amount starts as unknown.', [0, 0]);
  for (let a = 1; a <= amount; a++) {
    let best = Infinity;
    const deps: Cell[] = [];
    for (const c of coins) {
      if (c > a) continue;
      deps.push([0, a - c]);
      const cand = grid[0][a - c]! + 1;
      if (cand < best) { best = cand; pick[a] = c; }
    }
    t.set(0, a, best);
    if (best === Infinity) {
      t.snap(L.none, `dp[${a}] = ∞: no coin works`, coins.every((c) => c > a) ? `Every coin is bigger than ${a}.` : `Every smaller amount reachable by a coin is itself impossible, so ${a} cannot be made.`, [0, a], deps);
    } else {
      t.snap(L.update, `dp[${a}] = ${best}: use coin ${pick[a]}`, `Try each coin c: dp[${a} − c] + 1. ${deps.map(([, k]) => `c = ${a - k} gives ${show(grid[0][k]!)} + 1`).join('; ')}. The smallest is ${best}.`, [0, a], deps);
    }
  }
  const path: Cell[] = [[0, amount]];
  const used: number[] = [];
  const value = grid[0][amount]!;
  if (value !== Infinity) for (let a = amount; a > 0; a -= pick[a]) { used.push(pick[a]); path.push([0, a - pick[a]]); }
  t.snap(L.done, value === Infinity ? 'Cannot be made' : `${plural(value, 'coin')} needed`, value === Infinity
    ? `The amount ${amount} cannot be made with these coins, so the answer is -1.`
    : `dp[${amount}] = ${value}. Walking back, each cell remembers the coin that gave it its value: ${used.join(' + ') || 'none'}${amount ? ` = ${amount}` : ''}.`,
  [0, amount], [], path, 'done');
  return { steps: t.steps, result: { value: value === Infinity ? -1 : value, sequence: used.map(String) } };
}

function intIn(v: number, lo: number, hi: number, msg: string): void {
  if (!Number.isInteger(v) || v < lo || v > hi) throw new RangeError(msg);
}

export function traceUnbounded(weights: readonly number[], values: readonly number[], capacity: number): ExecutionTrace<DpState, DpResult> {
  if (weights.length === 0) throw new Error('Enter at least one item');
  if (weights.length !== values.length) throw new Error('Give one value for every weight');
  if (weights.length > LIMITS.items) throw new RangeError(`At most ${LIMITS.items} items`);
  intIn(capacity, 0, LIMITS.capacity, `Capacity must be a whole number from 0 to ${LIMITS.capacity}`);
  weights.forEach((w) => intIn(w, 1, LIMITS.weight, `Each weight must be a whole number from 1 to ${LIMITS.weight}`));
  values.forEach((v) => intIn(v, 0, LIMITS.value, `Each value must be a whole number from 0 to ${LIMITS.value}`));
  const L = LINES.unbounded;
  const grid = blank(1, capacity + 1);
  const t = new Tracer(grid, ['best value'], Array.from({ length: capacity + 1 }, (_, w) => String(w)));
  const pick: number[] = Array(capacity + 1).fill(-1);
  t.set(0, 0, 0);
  t.snap(L.setup, 'dp[0] = 0', 'dp[w] = the best value for a bag that holds w, where every item may be used any number of times. An empty bag holds nothing.', [0, 0]);
  for (let w = 1; w <= capacity; w++) {
    let best = 0;
    const deps: Cell[] = [];
    const tries: string[] = [];
    weights.forEach((wt, i) => {
      if (wt > w) return;
      deps.push([0, w - wt]);
      const cand = grid[0][w - wt]! + values[i];
      tries.push(`item ${i + 1}: dp[${w - wt}] + ${values[i]} = ${cand}`);
      if (cand > best) { best = cand; pick[w] = i; }
    });
    t.set(0, w, best);
    t.snap(pick[w] >= 0 ? L.update : L.none, `dp[${w}] = ${best}${pick[w] >= 0 ? `: use item ${pick[w] + 1}` : ''}`,
      tries.length === 0 ? `No item fits in ${w}, so the value is 0.` : `Try each item that fits as the last one added: ${tries.join('; ')}. The best is ${best}.${best === 0 ? ' Nothing is worth adding.' : ''}`, [0, w], deps);
  }
  const path: Cell[] = [[0, capacity]];
  const used: string[] = [];
  for (let w = capacity; w > 0 && pick[w] >= 0; w -= weights[pick[w]]) { used.push(`item ${pick[w] + 1}`); path.push([0, w - weights[pick[w]]]); }
  const value = grid[0][capacity]!;
  t.snap(L.done, `Best value ${value}`, used.length === 0 ? `The best value is ${value}: no item is worth taking.` : `dp[${capacity}] = ${value}. Walking back, each cell remembers the item that gave it its value: ${used.join(', ')}. The same item can appear more than once.`, [0, capacity], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: used } };
}

export function traceSubsetSum(nums: readonly number[], target: number): ExecutionTrace<DpState, DpResult> {
  if (nums.length === 0) throw new Error('Enter at least one number');
  if (nums.length > LIMITS.nums) throw new RangeError(`At most ${LIMITS.nums} numbers`);
  nums.forEach((x) => intIn(x, 1, LIMITS.num, `Each number must be a whole number from 1 to ${LIMITS.num}`));
  intIn(target, 0, LIMITS.target, `The target must be a whole number from 0 to ${LIMITS.target}`);
  const n = nums.length;
  const L = LINES.subset;
  const grid = blank(n + 1, target + 1);
  const t = new Tracer(grid, ['no numbers', ...nums.map((x, i) => `number ${i + 1} (${x})`)], Array.from({ length: target + 1 }, (_, s) => String(s)));
  for (let s = 0; s <= target; s++) t.set(0, s, s === 0 ? 1 : 0);
  t.snap(L.setup, 'Row 0: only the sum 0 is possible', 'dp[i][s] is 1 if some choice among the first i numbers adds up to exactly s, otherwise 0. With no numbers, only the empty choice exists and it adds up to 0.', null);
  for (let i = 1; i <= n; i++) {
    const x = nums[i - 1];
    for (let s = 0; s <= target; s++) {
      const without = grid[i - 1][s]!;
      const withIt = x <= s ? grid[i - 1][s - x]! : 0;
      const v = without || withIt ? 1 : 0;
      t.set(i, s, v);
      const deps: Cell[] = x <= s ? [[i - 1, s], [i - 1, s - x]] : [[i - 1, s]];
      t.snap(!without && withIt ? L.take : L.skip, `dp[${i}][${s}] = ${v}`,
        x > s ? `${x} is bigger than ${s}, so it cannot be used. The answer is the same as without it: dp[${i - 1}][${s}] = ${without}.`
          : `Without ${x}: dp[${i - 1}][${s}] = ${without}. With ${x}: the rest must make ${s - x}, dp[${i - 1}][${s - x}] = ${withIt}. ${v ? (without ? 'Already possible without it.' : `Possible by adding ${x}.`) : 'Neither works.'}`,
        [i, s], deps);
    }
  }
  const ok = grid[n][target] === 1;
  const path: Cell[] = [[n, target]];
  const chosen: number[] = [];
  if (ok) {
    let s = target;
    for (let i = n; i >= 1; i--) {
      if (grid[i - 1][s] === 1) { path.push([i - 1, s]); } else { chosen.push(nums[i - 1]); s -= nums[i - 1]; path.push([i - 1, s]); }
    }
    chosen.reverse();
  }
  t.snap(L.done, ok ? `Yes: ${chosen.join(' + ') || 'empty choice'}` : `No subset adds up to ${target}`, ok
    ? `dp[${n}][${target}] = 1. Walking back: if the cell above is also 1 the number was not needed, otherwise it was used. ${chosen.length ? `${chosen.join(' + ')} = ${target}.` : 'The empty choice adds up to 0.'}`
    : `dp[${n}][${target}] = 0, so no choice of these numbers adds up to ${target}.`, [n, target], [], path, 'done');
  return { steps: t.steps, result: { value: ok ? 1 : 0, sequence: chosen.map(String) } };
}

export function traceRodCutting(prices: readonly number[], length: number): ExecutionTrace<DpState, DpResult> {
  if (prices.length === 0) throw new Error('Enter at least one price');
  if (prices.length > LIMITS.rod) throw new RangeError(`At most ${LIMITS.rod} prices`);
  prices.forEach((p) => intIn(p, 1, LIMITS.price, `Each price must be a whole number from 1 to ${LIMITS.price}`));
  intIn(length, 0, LIMITS.rod, `The rod length must be a whole number from 0 to ${LIMITS.rod}`);
  if (length > prices.length) throw new RangeError(`There are only ${prices.length} prices, so the rod can be at most ${prices.length} long`);
  const L = LINES.rod;
  const grid = blank(1, length + 1);
  const t = new Tracer(grid, ['best revenue'], Array.from({ length: length + 1 }, (_, k) => String(k)));
  const pick: number[] = Array(length + 1).fill(0);
  t.set(0, 0, 0);
  t.snap(L.setup, 'dp[0] = 0', `dp[len] = the most money from a rod of length len. A piece of length k sells for the k-th price (${prices.slice(0, Math.max(length, 1)).join(', ')}…). A rod of length 0 earns nothing.`, [0, 0]);
  for (let len = 1; len <= length; len++) {
    let best = -1;
    const deps: Cell[] = [];
    const tries: string[] = [];
    for (let k = 1; k <= len; k++) {
      const cand = prices[k - 1] + grid[0][len - k]!;
      deps.push([0, len - k]);
      tries.push(`first piece ${k}: ${prices[k - 1]} + dp[${len - k}] = ${cand}`);
      if (cand > best) { best = cand; pick[len] = k; }
    }
    t.set(0, len, best);
    t.snap(L.update, `dp[${len}] = ${best}: cut a piece of ${pick[len]}`, `Try every length k for the first piece: ${tries.join('; ')}. The best is ${best}.`, [0, len], deps);
  }
  const path: Cell[] = [[0, length]];
  const pieces: string[] = [];
  for (let len = length; len > 0; len -= pick[len]) { pieces.push(String(pick[len])); path.push([0, len - pick[len]]); }
  const value = grid[0][length]!;
  t.snap(L.done, `Best revenue ${value}`, length === 0 ? 'A rod of length 0 earns 0.' : `dp[${length}] = ${value}. Walking back, each cell remembers the first piece cut: ${pieces.join(' + ')} = ${length}.`, [0, length], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: pieces } };
}

export function traceLis(seq: readonly number[]): ExecutionTrace<DpState, DpResult> {
  if (seq.length === 0) throw new Error('Enter at least one number');
  if (seq.length > LIMITS.seq) throw new RangeError(`At most ${LIMITS.seq} numbers`);
  seq.forEach((x) => intIn(x, -LIMITS.seqValue, LIMITS.seqValue, `Each number must be a whole number from -${LIMITS.seqValue} to ${LIMITS.seqValue}`));
  const n = seq.length;
  const L = LINES.lis;
  const grid = blank(1, n);
  const t = new Tracer(grid, ['longest ending here'], seq.map(String));
  const prev: number[] = Array(n).fill(-1);
  for (let i = 0; i < n; i++) t.set(0, i, 1);
  t.snap(L.setup, 'Every number alone is a sequence of length 1', 'dp[i] = the length of the longest increasing subsequence that ends exactly at position i. Start with 1: the number by itself.', null);
  for (let i = 0; i < n; i++) {
    const deps: Cell[] = [];
    const tries: string[] = [];
    for (let j = 0; j < i; j++) {
      if (seq[j] < seq[i]) {
        deps.push([0, j]);
        tries.push(`${seq[j]} < ${seq[i]}: dp[${j}] + 1 = ${grid[0][j]! + 1}`);
        if (grid[0][j]! + 1 > grid[0][i]!) { grid[0][i] = grid[0][j]! + 1; prev[i] = j; }
      }
    }
    t.snap(deps.length ? L.extend : L.keep, `dp[${i}] = ${grid[0][i]}${prev[i] >= 0 ? `: extends ${seq[prev[i]]}` : ''}`,
      deps.length ? `Look at every earlier number that is smaller than ${seq[i]}: ${tries.join('; ')}. The longest is ${grid[0][i]}.` : `No earlier number is smaller than ${seq[i]}, so it can only start a new sequence: length 1.`, [0, i], deps);
  }
  let end = 0;
  for (let i = 1; i < n; i++) if (grid[0][i]! > grid[0][end]!) end = i;
  const path: Cell[] = [];
  const out: number[] = [];
  for (let i = end; i >= 0; i = prev[i]) { out.push(seq[i]); path.push([0, i]); if (prev[i] < 0) break; }
  out.reverse();
  const value = grid[0][end]!;
  t.snap(L.done, `Length ${value}: ${out.join(' < ')}`, `The answer is the largest dp value, ${value}, at position ${end}. Walking back through the remembered predecessors gives ${out.join(', ')}.`, [0, end], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: out.map(String) } };
}

export function traceMatrixChain(dims: readonly number[]): ExecutionTrace<DpState, DpResult> {
  if (dims.length < 2) throw new Error('Enter at least two dimensions');
  if (dims.length > LIMITS.dims) throw new RangeError(`At most ${LIMITS.dims} dimensions (${LIMITS.dims - 1} matrices)`);
  dims.forEach((d) => intIn(d, 1, LIMITS.dim, `Each dimension must be a whole number from 1 to ${LIMITS.dim}`));
  const n = dims.length - 1;
  const L = LINES.matrix;
  const names = Array.from({ length: n }, (_, i) => `A${i + 1}`);
  const grid = blank(n, n);
  const t = new Tracer(grid, names.map((x, i) => `${x} (${dims[i]}×${dims[i + 1]})`), names);
  const split: number[][] = Array.from({ length: n }, () => Array(n).fill(-1));
  for (let i = 0; i < n; i++) t.set(i, i, 0);
  t.snap(L.setup, 'A single matrix costs 0', `dp[i][j] = the fewest scalar multiplications to multiply matrices Ai … Aj. Multiplying a ${dims[0]}×${dims[1]} matrix by a ${dims[1]}×${dims[2] ?? '…'} matrix costs ${dims[0]} · ${dims[1]} · ${dims[2] ?? '…'}. One matrix on its own needs no multiplication. Longer chains are filled from short to long.`, null);
  for (let len = 2; len <= n; len++) {
    for (let i = 0; i + len - 1 < n; i++) {
      const j = i + len - 1;
      let best = Infinity;
      const deps: Cell[] = [];
      const tries: string[] = [];
      for (let k = i; k < j; k++) {
        const cost = grid[i][k]! + grid[k + 1][j]! + dims[i] * dims[k + 1] * dims[j + 1];
        deps.push([i, k], [k + 1, j]);
        tries.push(`split after ${names[k]}: ${grid[i][k]} + ${grid[k + 1][j]} + ${dims[i]}·${dims[k + 1]}·${dims[j + 1]} = ${cost}`);
        if (cost < best) { best = cost; split[i][j] = k; }
      }
      t.set(i, j, best);
      t.snap(L.fill, `dp[${i}][${j}] = ${best} (${names[i]}…${names[j]})`, `Try every place to split ${names[i]}…${names[j]} into two groups: ${tries.join('; ')}. The cheapest is ${best}.`, [i, j], deps);
    }
  }
  const path: Cell[] = [];
  const paren = (i: number, j: number): string => {
    path.push([i, j]);
    return i === j ? names[i] : `(${paren(i, split[i][j])}${paren(split[i][j] + 1, j)})`;
  };
  const order = paren(0, n - 1);
  const value = grid[0][n - 1]!;
  t.snap(L.done, `Cheapest order costs ${value}: ${order}`, n === 1 ? 'With one matrix there is nothing to multiply.' : `dp[0][${n - 1}] = ${value}. Each cell remembers its best split; following them from the top gives the bracketing ${order}.`, [0, n - 1], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: [order] } };
}

export function traceMinPathSum(cost: readonly (readonly number[])[]): ExecutionTrace<DpState, DpResult> {
  const n = cost.length;
  if (n === 0 || cost[0].length === 0) throw new Error('Enter at least one row of numbers');
  const m = cost[0].length;
  if (cost.some((r) => r.length !== m)) throw new Error('Every row must have the same number of values');
  if (n > LIMITS.gridSide || m > LIMITS.gridSide) throw new RangeError(`The grid can be at most ${LIMITS.gridSide} by ${LIMITS.gridSide}`);
  cost.forEach((r) => r.forEach((v) => intIn(v, 0, LIMITS.cost, `Each value must be a whole number from 0 to ${LIMITS.cost}`)));
  const L = LINES.grid;
  const grid = blank(n, m);
  const t = new Tracer(grid, Array.from({ length: n }, (_, i) => `row ${i + 1}`), Array.from({ length: m }, (_, j) => `col ${j + 1}`), cost);
  t.set(0, 0, cost[0][0]);
  t.snap(L.setup, `dp[0][0] = ${cost[0][0]}`, 'dp[i][j] = the cheapest total of a path from the top-left corner to this cell, moving only right or down. The start cell costs its own value.', [0, 0]);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      if (i === 0 && j === 0) continue;
      const deps: Cell[] = [];
      if (i > 0) deps.push([i - 1, j]);
      if (j > 0) deps.push([i, j - 1]);
      const best = Math.min(...deps.map(([a, b]) => grid[a][b]!));
      t.set(i, j, cost[i][j] + best);
      t.snap(L.cell, `dp[${i}][${j}] = ${cost[i][j]} + ${best} = ${cost[i][j] + best}`,
        `This cell costs ${cost[i][j]}. You can arrive from ${deps.length === 2 ? `above (${grid[i - 1][j]}) or from the left (${grid[i][j - 1]})` : i > 0 ? `above (${grid[i - 1][j]}) only` : `the left (${grid[i][j - 1]}) only`}. Take the cheaper, ${best}.`, [i, j], deps);
    }
  }
  const path: Cell[] = [[n - 1, m - 1]];
  let i = n - 1; let j = m - 1;
  while (i > 0 || j > 0) {
    if (i === 0) j--; else if (j === 0) i--; else if (grid[i - 1][j]! <= grid[i][j - 1]!) i--; else j--;
    path.push([i, j]);
  }
  path.reverse();
  const value = grid[n - 1][m - 1]!;
  t.snap(L.done, `Cheapest path costs ${value}`, `dp[${n - 1}][${m - 1}] = ${value}. Walking back from the bottom-right corner, always to the cheaper of the cell above and the cell to the left (above on a tie), draws the path.`, [n - 1, m - 1], [], path, 'done');
  return { steps: t.steps, result: { value, sequence: path.map(([a, b]) => `(${a + 1},${b + 1})`) } };
}

export function traceDp(input: DpInput): ExecutionTrace<DpState, DpResult> {
  switch (input.id) {
    case 'knapsack': return traceKnapsack(input.weights, input.values, input.capacity);
    case 'lcs': return traceLcs(input.a, input.b);
    case 'edit': return traceEditDistance(input.a, input.b);
    case 'coins': return traceCoinChange(input.coins, input.amount);
    case 'unbounded': return traceUnbounded(input.weights, input.values, input.capacity);
    case 'subset': return traceSubsetSum(input.nums, input.target);
    case 'rod': return traceRodCutting(input.prices, input.length);
    case 'lis': return traceLis(input.seq);
    case 'matrix': return traceMatrixChain(input.dims);
    case 'grid': return traceMinPathSum(input.cost);
  }
}

export function describeDp(id: DpId, r: DpResult): string {
  switch (id) {
    case 'knapsack': return r.sequence.length ? `Best value ${r.value}, taking ${r.sequence.join(', ')}` : `Best value ${r.value}, taking nothing`;
    case 'lcs': return r.value ? `Longest common subsequence has length ${r.value}: "${r.sequence.join('')}"` : 'Longest common subsequence has length 0 (nothing in common)';
    case 'edit': return r.value ? `Edit distance ${r.value}: ${r.sequence.join(', ')}` : 'Edit distance 0: the strings are equal';
    case 'unbounded': return r.sequence.length ? `Best value ${r.value}, taking ${r.sequence.join(', ')}` : `Best value ${r.value}, taking nothing`;
    case 'subset': return r.value ? `Yes, a subset adds up to the target: ${r.sequence.join(' + ') || 'the empty choice'}` : 'No subset adds up to the target';
    case 'rod': return r.sequence.length ? `Best revenue ${r.value}, cutting pieces of length ${r.sequence.join(', ')}` : `Best revenue ${r.value} (no cuts)`;
    case 'lis': return `Longest increasing subsequence has length ${r.value}: ${r.sequence.join(', ')}`;
    case 'matrix': return r.sequence[0] === 'A1' ? 'Only one matrix: 0 multiplications' : `Fewest multiplications ${r.value}, ordered ${r.sequence[0]}`;
    case 'grid': return `Cheapest path costs ${r.value}: ${r.sequence.join(' → ')}`;
    case 'coins': return r.value < 0 ? 'The amount cannot be made with these coins (answer -1)' : r.value === 0 ? 'Fewest coins: 0' : `Fewest coins: ${r.value} (${r.sequence.join(' + ')})`;
  }
}

export interface AlgorithmInfo {
  name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[];
}
export const ALGORITHMS: Readonly<Record<DpId, AlgorithmInfo>> = {
  knapsack: {
    name: '0/1 knapsack',
    summary: 'Choose items, each at most once, to get the largest total value without going over the weight limit.',
    rule: 'dp[i][w] = max(dp[i-1][w], dp[i-1][w - weight] + value), where the second option only exists if the item fits.',
    shortcut: 'Each cell asks one question: is the best answer with this item better than the best answer without it?',
    mistake: 'Using dp[i][w - weight] (same row) instead of the row above. That would let an item be taken many times.',
    time: 'O(n · W)', space: 'O(n · W)', code: KNAPSACK_CODE,
  },
  lcs: {
    name: 'Longest common subsequence',
    summary: 'The longest list of letters that appears in both strings in the same order, though not necessarily next to each other.',
    rule: 'If the letters match, dp[i][j] = dp[i-1][j-1] + 1. Otherwise dp[i][j] = max(dp[i-1][j], dp[i][j-1]).',
    shortcut: 'Fill row by row. A match always comes from the diagonal; a mismatch from the larger of the cell above and the cell to the left.',
    mistake: 'Mixing up a subsequence (letters may be apart) with a substring (letters must touch).',
    time: 'O(n · m)', space: 'O(n · m)', code: LCS_CODE,
  },
  edit: {
    name: 'Edit distance',
    summary: 'The fewest single-letter inserts, deletes and replacements that turn one string into the other (Levenshtein distance).',
    rule: 'Equal letters: dp[i][j] = dp[i-1][j-1]. Different: 1 + min(delete, insert, replace) = 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]).',
    shortcut: 'Up is a delete, left is an insert, diagonal is a replace (or a free copy when the letters are equal).',
    mistake: 'Forgetting the border: dp[i][0] = i and dp[0][j] = j.',
    time: 'O(n · m)', space: 'O(n · m)', code: EDIT_CODE,
  },
  unbounded: {
    name: 'Unbounded knapsack',
    summary: 'Like the knapsack, but every item can be taken as many times as you like.',
    rule: 'dp[w] = max over items that fit of dp[w - weight] + value. dp[0] = 0.',
    shortcut: 'One row is enough, because taking an item again is just another look at a smaller bag in the same row.',
    mistake: 'Using the 0/1 knapsack rule (row above). Here the same row is reused on purpose.',
    time: 'O(W · n)', space: 'O(W)', code: UNBOUNDED_CODE,
  },
  subset: {
    name: 'Subset sum',
    summary: 'Can some of the numbers, each used at most once, add up to exactly the target?',
    rule: 'dp[i][s] = dp[i-1][s] OR dp[i-1][s - a[i]]. Only dp[0][0] starts as true.',
    shortcut: 'It is the 0/1 knapsack with yes/no answers instead of values.',
    mistake: 'Forgetting that 0 is always reachable (the empty choice), which every other cell relies on.',
    time: 'O(n · target)', space: 'O(n · target)', code: SUBSET_CODE,
  },
  rod: {
    name: 'Rod cutting',
    summary: 'A rod can be cut into whole-length pieces that sell at different prices. Find the cuts that earn the most.',
    rule: 'dp[len] = max over k from 1 to len of price[k] + dp[len - k].',
    shortcut: 'The first piece has some length k; the rest is a smaller rod already solved.',
    mistake: 'Assuming the longest piece is always best. A higher price per length can come from shorter pieces.',
    time: 'O(n²)', space: 'O(n)', code: ROD_CODE,
  },
  lis: {
    name: 'Longest increasing subsequence',
    summary: 'The longest list of numbers, in their original order but not necessarily next to each other, that keeps getting bigger.',
    rule: 'dp[i] = 1 + max dp[j] over earlier j with a[j] < a[i] (or 1 if there is none). The answer is the largest dp[i].',
    shortcut: 'dp[i] is the best sequence that ENDS at i, so the answer is the maximum over all i, not dp[n-1].',
    mistake: 'Returning dp[n-1] instead of the largest value, or using ≤ when the sequence must be strictly increasing.',
    time: 'O(n²)', space: 'O(n)', code: LIS_CODE,
  },
  matrix: {
    name: 'Matrix chain multiplication',
    summary: 'Multiplying several matrices gives the same result in any bracketing, but the number of multiplications can differ hugely. Find the cheapest bracketing.',
    rule: 'dp[i][j] = min over k of dp[i][k] + dp[k+1][j] + p[i] · p[k+1] · p[j+1]. Single matrices cost 0.',
    shortcut: 'Fill by chain length: all chains of 2 first, then 3, and so on, so both halves are always ready.',
    mistake: 'Filling row by row. A cell needs cells below and to the left of it, which would still be empty.',
    time: 'O(n³)', space: 'O(n²)', code: MATRIX_CODE,
  },
  grid: {
    name: 'Grid path (minimum sum)',
    summary: 'Walk from the top-left to the bottom-right corner moving only right or down, and make the total of the numbers you step on as small as possible.',
    rule: 'dp[i][j] = cost[i][j] + min(dp[i-1][j], dp[i][j-1]). The first row and column have only one way in.',
    shortcut: 'Every cell is reached from above or from the left, so the cheaper of those two is the best way in.',
    mistake: 'Taking the cheaper neighbour at each step while walking forward (greedy). The table looks backwards from each cell instead.',
    time: 'O(n · m)', space: 'O(n · m)', code: GRID_CODE,
  },
  coins: {
    name: 'Coin change',
    summary: 'The fewest coins that add up to an amount exactly, with as many coins of each kind as you like.',
    rule: 'dp[a] = 1 + min(dp[a - c]) over every coin c that is at most a. dp[0] = 0.',
    shortcut: 'Greedy (always take the biggest coin) can be wrong, for example 6 from coins 1, 3, 4. The table never is.',
    mistake: 'Adding 1 to "impossible" (∞) and treating it as a real count.',
    time: 'O(amount · coins)', space: 'O(amount)', code: COINS_CODE,
  },
};
