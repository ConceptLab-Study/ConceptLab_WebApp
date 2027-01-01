import { Rec, at, list, num, plural, strip, type DTrace, type MethodInfo, type Table } from './common';

/**
 * More dynamic programming: coin change (number of ways), knapsack with one row, LCS with two rows,
 * longest palindromic subsequence, equal-sum partition, fast longest increasing subsequence,
 * word break and the maximum subarray (Kadane). Each trace follows its C++ listing line by line.
 */
const grid = (title: string, head: readonly (string | number)[], rows: readonly (readonly (string | number)[])[], hot: number[] = []): Table => ({ title, head: head.map(String), rows: rows.map((r) => r.map(String)), hot });

/* ------------------------------------------------------- coin change ways */

export const WAYS_CODE = [
  'long long ways(const vector<int>& coins, int amount) {',
  '    vector<long long> w(amount + 1, 0);',
  '    w[0] = 1;',
  '    for (int c : coins)',
  '        for (int a = c; a <= amount; a++)',
  '            w[a] += w[a - c];',
  '    return w[amount];',
  '}',
];
function traceWays(coins: number[], amount: number): DTrace {
  const C = WAYS_CODE;
  const L = { init: at(C, 'w[0] = 1;'), coin: at(C, 'for (int c : coins)'), add: at(C, 'w[a] += w[a - c];'), ret: at(C, 'return w[amount];') };
  const rec = new Rec();
  const w = Array.from({ length: amount + 1 }, (_, a) => (a === 0 ? 1 : 0));
  const rows: (string | number)[][] = [];
  const view = (act: Record<number, 'active' | 'done' | 'dim'> = {}, ptr: Record<number, string> = {}) => [strip('Ways to make each amount (w[a])', w, act, ptr)];
  const tbl = (hot: number[] = []) => grid('Ways after each coin has been allowed', ['Coins allowed', ...Array.from({ length: amount + 1 }, (_, a) => a)], rows, hot);
  rows.push(['none', ...w]);
  rec.snap(L.init, 'Only the empty set of coins makes 0', `w[a] counts the different sets of coins that add up to a. With no coins allowed, the only way to make 0 is to take nothing, so w[0] = 1 and every other amount has 0 ways.`, { strips: view({ 0: 'done' }), table: tbl([0]) });
  const used: number[] = [];
  for (const c of coins) {
    used.push(c);
    rec.snap(L.coin, `Allow coin ${c}`, `Now coin ${c} may be used any number of times. Going through the amounts in increasing order, w[a] += w[a − ${c}]: every way to make a − ${c} becomes a way to make a by adding one more ${c}. The coins are the outer loop, so 2 + 3 and 3 + 2 are counted once, as the same set.`, { strips: view(), table: tbl() });
    for (let a = c; a <= amount; a++) {
      const before = w[a];
      w[a] += w[a - c];
      rec.snap(L.add, `w[${a}] = ${before} + w[${a - c}] = ${w[a]}`, `${before} ways to make ${a} were known (without coin ${c}). Each of the w[${a - c}] = ${w[a - c]} ways to make ${a - c} plus one coin ${c} adds another. Total ${w[a]}.`, { strips: view({ [a]: 'active', [a - c]: 'done' }, { [a]: 'a', [a - c]: `a−${c}` }), table: tbl() });
    }
    rows.push([`${used.join(', ')}`, ...w]);
    rec.snap(L.coin, `Coin ${c} finished`, `All amounts now count the sets that use only the coins ${used.join(', ')}. The row is added to the table.`, { strips: view(), table: tbl([rows.length - 1]) });
  }
  rec.snap(L.ret, `${w[amount]} ways`, `w[${amount}] = ${w[amount]}: there ${w[amount] === 1 ? 'is 1 set' : `are ${w[amount]} different sets`} of coins with total ${amount}.`, { strips: view({ [amount]: 'done' }), table: tbl([rows.length - 1]), end: true });
  return rec.done({ answer: `${plural(w[amount], 'way')} to make ${amount} from ${coins.join(', ')}`, final: [String(w[amount])], output: [] });
}

/* ------------------------------------------------ knapsack with one row */

export const KNAP1_CODE = [
  'int knap(const vector<int>& wt, const vector<int>& val, int cap) {',
  '    vector<int> dp(cap + 1, 0);',
  '    for (size_t i = 0; i < wt.size(); i++)',
  '        for (int c = cap; c >= wt[i]; c--)',
  '            dp[c] = max(dp[c], dp[c - wt[i]] + val[i]);',
  '    return dp[cap];',
  '}',
];
function traceKnap1(wt: number[], val: number[], cap: number): DTrace {
  const C = KNAP1_CODE;
  const L = { init: at(C, 'vector<int> dp(cap + 1, 0);'), item: at(C, 'for (size_t i = 0;'), cell: at(C, 'dp[c] = max('), ret: at(C, 'return dp[cap];') };
  const rec = new Rec();
  const dp = Array(cap + 1).fill(0);
  const rows: (string | number)[][] = [['start', ...dp]];
  const tbl = (hot: number[] = []) => grid('Best value after each item (one row of the array, rewritten item by item)', ['After item', ...dp.map((_, c) => c)], rows, hot);
  const view = (act: Record<number, 'active' | 'done' | 'dim'> = {}, ptr: Record<number, string> = {}) => [strip('dp[c]: best value with capacity c', dp, act, ptr)];
  rec.snap(L.init, 'One row is enough', `The usual table has one row per item, but row i only needs row i − 1. So one array dp[c] (best value with capacity c) is rewritten for each item. It must be rewritten from the right (large c first), so dp[c − weight] still holds the old row, which keeps each item from being used twice.`, { strips: view(), table: tbl([0]) });
  wt.forEach((w, i) => {
    rec.snap(L.item, `Item ${i + 1}: weight ${w}, value ${val[i]}`, `For each capacity c from ${cap} down to ${w}: either keep dp[c], or take this item and add ${val[i]} to dp[c − ${w}].`, { strips: view(), table: tbl() });
    for (let c = cap; c >= w; c--) {
      const keep = dp[c], take = dp[c - w] + val[i];
      dp[c] = Math.max(keep, take);
      rec.snap(L.cell, `dp[${c}] = max(${keep}, ${take}) = ${dp[c]}`, `Keeping the old dp[${c}] gives ${keep}. Taking the item gives dp[${c - w}] + ${val[i]} = ${dp[c - w]} + ${val[i]} = ${take}. ${take > keep ? 'Taking it is better.' : 'Keeping is at least as good.'}`, { strips: view({ [c]: take > keep ? 'active' : 'dim', [c - w]: 'done' }, { [c]: 'c', [c - w]: `c−${w}` }), table: tbl() });
    }
    rows.push([`${i + 1} (w${w}, v${val[i]})`, ...dp]);
    rec.snap(L.item, `Item ${i + 1} finished`, `The row now holds the best values using the first ${i + 1} item${i ? 's' : ''}.`, { strips: view(), table: tbl([rows.length - 1]) });
  });
  rec.snap(L.ret, `Best value ${dp[cap]}`, `dp[${cap}] = ${dp[cap]} is the best total value that fits in capacity ${cap}. Memory is O(capacity) instead of O(items × capacity), but, unlike the full table, the array alone cannot tell you which items were chosen.`, { strips: view({ [cap]: 'done' }), table: tbl([rows.length - 1]), end: true });
  return rec.done({ answer: `Best value ${dp[cap]} with capacity ${cap}`, final: [String(dp[cap])], output: [] });
}

/* ---------------------------------------------------- LCS with two rows */

export const LCS2_CODE = [
  'int lcs2(const string& a, const string& b) {',
  '    int m = b.size();',
  '    vector<int> prev(m + 1, 0), cur(m + 1, 0);',
  '    for (size_t i = 1; i <= a.size(); i++) {',
  '        for (int j = 1; j <= m; j++)',
  '            if (a[i - 1] == b[j - 1]) cur[j] = prev[j - 1] + 1;',
  '            else cur[j] = max(prev[j], cur[j - 1]);',
  '        swap(prev, cur);',
  '    }',
  '    return prev[m];',
  '}',
];
function traceLcs2(a: string, b: string): DTrace {
  const C = LCS2_CODE;
  const L = { init: at(C, 'vector<int> prev('), match: at(C, 'if (a[i - 1] == b[j - 1])'), miss: at(C, 'else cur[j] = max('), swap: at(C, 'swap(prev, cur);'), ret: at(C, 'return prev[m];') };
  const rec = new Rec();
  const m = b.length;
  let prev = Array(m + 1).fill(0), cur = Array(m + 1).fill(0);
  const strips = (j: number, i: number, filled: boolean[]) => [
    strip(`Previous row (after "${a.slice(0, i - 1)}")`, prev, {}, j > 0 ? { [j]: 'above', [j - 1]: 'diag' } : {}),
    strip(`Current row (for "${a.slice(0, i)}")`, cur.map((v, k) => (filled[k] ? v : '·')), j > 0 ? { [j]: 'active', [j - 1]: 'done' } : {}, j > 0 ? { [j]: 'now', [j - 1]: 'left' } : {}),
  ];
  rec.snap(L.init, 'Two rows instead of a whole table', `The LCS table cell (i, j) needs only the cell above, the cell to the left and the cell diagonally up-left. So only the previous row and the current row are kept, and the result is the last cell of the last row. Memory is O(length of b), but the common subsequence itself can no longer be read back.`, { strips: [strip('Previous row', prev), strip('Current row', cur)] });
  for (let i = 1; i <= a.length; i++) {
    const filled = Array(m + 1).fill(false); filled[0] = true; cur[0] = 0;
    for (let j = 1; j <= m; j++) {
      const eq = a[i - 1] === b[j - 1];
      cur[j] = eq ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); filled[j] = true;
      rec.snap(eq ? L.match : L.miss, eq ? `"${a[i - 1]}" = "${b[j - 1]}": diagonal + 1 = ${cur[j]}` : `"${a[i - 1]}" ≠ "${b[j - 1]}": max(${prev[j]}, ${cur[j - 1]}) = ${cur[j]}`, eq ? `Letter ${i} of a ("${a[i - 1]}") equals letter ${j} of b, so the match extends the best answer without both letters: prev[${j - 1}] + 1 = ${prev[j - 1]} + 1 = ${cur[j]}.` : `The letters differ, so drop one of them: the best of "above" (${prev[j]}) and "left" (${cur[j - 1]}) is ${cur[j]}.`, { strips: strips(j, i, filled), facts: [{ label: 'Row', value: `${i} of ${a.length}` }] });
    }
    [prev, cur] = [cur, prev];
    rec.snap(L.swap, `Row ${i} done: swap the rows`, `Row ${i} is finished. It becomes the "previous" row, and the old previous row is reused as space for the next one (no new memory).`, { strips: [strip(`Previous row (after "${a.slice(0, i)}")`, prev, i === a.length ? { [m]: 'done' } : {}), strip('Current row (reused)', cur.map(() => '·'))] });
  }
  rec.snap(L.ret, `LCS length ${prev[m]}`, `The last cell of the last row, prev[${m}] = ${prev[m]}, is the length of the longest common subsequence of "${a}" and "${b}".`, { strips: [strip('Last row', prev, { [m]: 'done' })], end: true });
  return rec.done({ answer: `LCS length of "${a}" and "${b}" is ${prev[m]}`, final: [String(prev[m])], output: [] });
}

/* -------------------------------------- longest palindromic subsequence */

export const LPS_CODE = [
  'string lps(const string& s) {',
  '    int n = s.size();',
  '    vector<vector<int>> dp(n, vector<int>(n, 0));',
  '    for (int i = n - 1; i >= 0; i--) {',
  '        dp[i][i] = 1;',
  '        for (int j = i + 1; j < n; j++) {',
  '            if (s[i] == s[j])',
  '                dp[i][j] = dp[i + 1][j - 1] + 2;',
  '            else',
  '                dp[i][j] = max(dp[i + 1][j], dp[i][j - 1]);',
  '        }',
  '    }',
  '    string left, right;',
  '    int i = 0, j = n - 1;',
  '    while (i <= j) {',
  '        if (i == j) { left += s[i]; break; }',
  '        if (s[i] == s[j]) {',
  '            left += s[i]; right += s[j];',
  '            i++; j--;',
  '        } else if (dp[i + 1][j] >= dp[i][j - 1]) i++;',
  '        else j--;',
  '    }',
  '    reverse(right.begin(), right.end());',
  '    return left + right;',
  '}',
];
function traceLps(s: string): DTrace {
  const C = LPS_CODE, n = s.length;
  const L = { diag: at(C, 'dp[i][i] = 1;'), eq: at(C, 'dp[i][j] = dp[i + 1][j - 1] + 2;'), ne: at(C, 'dp[i][j] = max(dp[i + 1][j], dp[i][j - 1]);'), tb: at(C, 'int i = 0, j = n - 1;'), mid: at(C, 'if (i == j) {'), take: at(C, 'left += s[i]; right += s[j];'), skipL: at(C, '} else if (dp[i + 1][j] >= dp[i][j - 1]) i++;'), skipR: at(C, 'else j--;'), ret: at(C, 'return left + right;') };
  const rec = new Rec();
  const dp = Array.from({ length: n }, () => Array(n).fill(0));
  const known = Array.from({ length: n }, () => Array(n).fill(false));
  const tbl = (cur: [number, number] | null, path: Set<string> = new Set()): Table => grid('dp[i][j] = length of the longest palindromic subsequence of s[i..j] (· = not computed, ▶ = now)', ['i \\ j', ...s.split('').map((ch, j) => `${j}:${ch}`)], dp.map((row, i) => [`${i}:${s[i]}`, ...row.map((v, j) => (cur && cur[0] === i && cur[1] === j ? `▶${v}` : path.has(`${i},${j}`) ? `[${v}]` : known[i][j] ? v : '·'))]), cur ? [cur[0]] : []);
  rec.snap(L.diag, 'Palindromes inside a string', `dp[i][j] is the length of the longest palindromic subsequence of the part s[i..j]. A single letter is a palindrome of length 1 (the diagonal). Cells are filled from the bottom row up and left to right, because dp[i][j] needs dp[i+1][j−1] (down-left), dp[i+1][j] (below) and dp[i][j−1] (left).`, { table: tbl(null) });
  for (let i = n - 1; i >= 0; i--) {
    dp[i][i] = 1; known[i][i] = true;
    if (n > 1 && i === n - 1) rec.snap(L.diag, `Diagonal: every single letter counts 1`, `Each dp[i][i] = 1 because one letter is a palindrome. The last row only has its diagonal cell.`, { table: tbl([i, i]) });
    for (let j = i + 1; j < n; j++) {
      const eq = s[i] === s[j];
      dp[i][j] = eq ? (i + 1 <= j - 1 ? dp[i + 1][j - 1] : 0) + 2 : Math.max(dp[i + 1][j], dp[i][j - 1]);
      known[i][j] = true;
      rec.snap(eq ? L.eq : L.ne, eq ? `s[${i}] = s[${j}] = "${s[i]}": inner + 2 = ${dp[i][j]}` : `"${s[i]}" ≠ "${s[j]}": max(below ${dp[i + 1][j]}, left ${dp[i][j - 1]}) = ${dp[i][j]}`, eq ? `The ends of "${s.slice(i, j + 1)}" are both "${s[i]}", so wrap them around the best palindrome of the inside "${s.slice(i + 1, j)}" (${i + 1 <= j - 1 ? dp[i + 1][j - 1] : 0}) and add 2.` : `The ends differ, so one of them is left out: skip s[${i}] (below: ${dp[i + 1][j]}) or skip s[${j}] (left: ${dp[i][j - 1]}), whichever is better.`, { table: tbl([i, j]) });
    }
  }
  rec.snap(L.tb, `Length ${dp[0][n - 1]}: now read the palindrome back`, `The answer to the whole string is dp[0][${n - 1}] = ${dp[0][n - 1]}. To see the palindrome itself, walk from the top-right cell: matching ends are taken (one into the left half, one into the right half) and the walk moves inward; otherwise it moves to the neighbour with the bigger value.`, { table: tbl([0, n - 1], new Set([`0,${n - 1}`])) });
  let left = '', right = '', i = 0, j = n - 1;
  const path = new Set<string>([`${i},${j}`]);
  while (i <= j) {
    if (i === j) { left += s[i]; rec.snap(L.mid, `One letter "${s[i]}" is left: it goes in the middle`, `i = j, so a single letter remains. It becomes the middle of the palindrome.`, { table: tbl(null, path), output: [left + [...right].reverse().join('')] }); break; }
    if (s[i] === s[j]) {
      left += s[i]; right += s[j]; i++; j--; path.add(`${i},${j}`);
      rec.snap(L.take, `Take "${s[i - 1]}" on both sides`, `The ends of the current part are both "${s[i - 1]}": one goes to the left half and one to the right half, and both ends move inward. Left so far: ${left}.`, { table: tbl(null, path), output: [left] });
    } else if (dp[i + 1][j] >= dp[i][j - 1]) { i++; path.add(`${i},${j}`); rec.snap(L.skipL, `Skip s[${i - 1}] = "${s[i - 1]}"`, `The ends differ and dropping the left end keeps the larger value (the cell below is at least as large as the cell to the left), so move down.`, { table: tbl(null, path), output: [left] }); }
    else { j--; path.add(`${i},${j}`); rec.snap(L.skipR, `Skip s[${j + 1}] = "${s[j + 1]}"`, `The ends differ and dropping the right end keeps the larger value, so move left.`, { table: tbl(null, path), output: [left] }); }
  }
  const pal = left + [...right].reverse().join('');
  rec.snap(L.ret, `Longest palindromic subsequence: ${pal}`, `Joining the left half and the reversed right half gives "${pal}", length ${pal.length}. (It is a subsequence, not a block: letters may be skipped. Other palindromes of the same length may exist.)`, { table: tbl(null, path), output: [pal], end: true });
  return rec.done({ answer: `Longest palindromic subsequence of "${s}": "${pal}" (length ${pal.length})`, final: [String(pal.length), pal], output: [] });
}

/* ----------------------------------------------------- equal partition */

export const PART_CODE = [
  'bool partition(const vector<int>& a, vector<int>& pick) {',
  '    int sum = accumulate(a.begin(), a.end(), 0);',
  '    if (sum % 2) return false;',
  '    int half = sum / 2, n = a.size();',
  '    vector<vector<char>> ok(n + 1, vector<char>(half + 1, 0));',
  '    for (int i = 0; i <= n; i++) ok[i][0] = 1;',
  '    for (int i = 1; i <= n; i++)',
  '        for (int s = 1; s <= half; s++) {',
  '            ok[i][s] = ok[i - 1][s];',
  '            if (s >= a[i - 1] && ok[i - 1][s - a[i - 1]])',
  '                ok[i][s] = 1;',
  '        }',
  '    if (!ok[n][half]) return false;',
  '    for (int i = n, s = half; i > 0; i--)',
  '        if (!ok[i - 1][s]) {',
  '            pick.push_back(a[i - 1]);',
  '            s -= a[i - 1];',
  '        }',
  '    return true;',
  '}',
];
function tracePartition(a: number[]): DTrace {
  const C = PART_CODE, n = a.length;
  const L = { sum: at(C, 'int sum = accumulate('), odd: at(C, 'if (sum % 2) return false;'), half: at(C, 'int half = sum / 2'), row: at(C, 'ok[i][s] = ok[i - 1][s];'), no: at(C, 'if (!ok[n][half]) return false;'), pick: at(C, 'pick.push_back(a[i - 1]);'), ret: at(C, 'return true;') };
  const rec = new Rec();
  const sum = a.reduce((x, y) => x + y, 0);
  if (sum > 40) throw new RangeError(`Numbers: the total is ${sum}; please keep it at most 40 so the table fits`);
  rec.snap(L.sum, `Total is ${sum}`, `Splitting the numbers into two groups with the same sum is only possible if the total is even. The numbers add up to ${sum}.`, { strips: [strip('Numbers', a)] });
  if (sum % 2) {
    rec.snap(L.odd, 'Odd total: impossible', `${sum} is odd, so it cannot be cut into two equal whole-number halves. The answer is no, with no table needed.`, { strips: [strip('Numbers', a)], end: true });
    return rec.done({ answer: `No: the total ${sum} is odd`, final: ['no'], output: [] });
  }
  const half = sum / 2;
  rec.snap(L.half, `One group must add up to ${half}`, `If some numbers add up to ${half}, the rest add up to ${half} too. So the question becomes: can some of the numbers make exactly ${half}? ok[i][s] is true when the first i numbers can make the sum s.`, { strips: [strip('Numbers', a)] });
  const ok = Array.from({ length: n + 1 }, () => Array.from({ length: half + 1 }, (_, s) => s === 0));
  const tbl = (hot: number[], mark: Set<string> = new Set()): Table => grid('ok[i][s]: can the first i numbers make sum s? (1 = yes)', ['numbers used', ...Array.from({ length: half + 1 }, (_, s) => s)], ok.map((row, i) => [i === 0 ? 'none' : `first ${i} (+${a[i - 1]})`, ...row.map((v, s) => (mark.has(`${i},${s}`) ? (v ? '[1]' : '[0]') : v ? '1' : '·'))]), hot);
  rec.snap(L.row, 'Row 0: only the empty selection', `With no numbers, only the sum 0 can be made. Every row starts with ok[i][0] = true (take nothing).`, { table: tbl([0]) });
  for (let i = 1; i <= n; i++) {
    const added: number[] = [];
    for (let s = 1; s <= half; s++) {
      ok[i][s] = ok[i - 1][s];
      if (s >= a[i - 1] && ok[i - 1][s - a[i - 1]]) { if (!ok[i][s]) added.push(s); ok[i][s] = true; }
    }
    rec.snap(L.row, `Row ${i}: allow ${a[i - 1]}`, `A sum s is possible with the first ${i} numbers if it was already possible without ${a[i - 1]} (copy the cell above), or if s − ${a[i - 1]} was possible without it (then add ${a[i - 1]}). ${added.length ? `New sums in this row: ${added.join(', ')}.` : 'No new sums appear.'}`, { table: tbl([i]) });
  }
  if (!ok[n][half]) {
    rec.snap(L.no, `${half} cannot be made`, `The last cell ok[${n}][${half}] is false: no selection of the numbers adds up to ${half}, so no equal split exists.`, { table: tbl([n], new Set([`${n},${half}`])), end: true });
    return rec.done({ answer: `No: nothing adds up to ${half}`, final: ['no'], output: [] });
  }
  const pick: number[] = []; const mark = new Set<string>([`${n},${half}`]);
  rec.snap(L.no, `${half} can be made: find which numbers`, `ok[${n}][${half}] is true, so an equal split exists. To find the numbers, walk up from the bottom right: if the cell above is false, this number was needed (take it and subtract it); otherwise skip it.`, { table: tbl([n], mark) });
  for (let i = n, s = half; i > 0; i--) {
    if (!ok[i - 1][s]) { pick.push(a[i - 1]); s -= a[i - 1]; mark.add(`${i - 1},${s}`); rec.snap(L.pick, `Take ${a[i - 1]}`, `The cell above (first ${i - 1} numbers, sum ${s + a[i - 1]}) is false, so ${a[i - 1]} is needed. Take it; ${s} is left to make.`, { table: tbl([i - 1], mark), output: pick.map(String) }); }
    else { mark.add(`${i - 1},${s}`); }
  }
  const rest = [...a]; pick.forEach((p) => rest.splice(rest.indexOf(p), 1));
  rec.snap(L.ret, `Group 1: ${pick.join(' + ')} = ${half}`, `One group is ${pick.join(', ')} (sum ${half}); the other is ${rest.join(', ')} (sum ${half}). Table size is O(n · sum/2).`, { table: tbl([0], mark), output: pick.map(String), end: true });
  return rec.done({ answer: `Yes: {${pick.join(', ')}} and {${rest.join(', ')}} both add up to ${half}`, final: ['yes', ...pick.map(String)], output: pick.map(String) });
}

/* ----------------------------------------- fast longest increasing subsequence */

export const LISF_CODE = [
  'int lisFast(const vector<int>& a) {',
  '    vector<int> tails;',
  '    for (int x : a) {',
  '        auto it = lower_bound(tails.begin(), tails.end(), x);',
  '        if (it == tails.end()) tails.push_back(x);',
  '        else *it = x;',
  '    }',
  '    return tails.size();',
  '}',
];
function traceLisFast(a: number[]): DTrace {
  const C = LISF_CODE;
  const L = { find: at(C, 'auto it = lower_bound('), push: at(C, 'tails.push_back(x);'), put: at(C, '*it = x;'), ret: at(C, 'return tails.size();') };
  const rec = new Rec();
  const tails: number[] = [];
  rec.snap(L.find, 'Keep the best tail for each length', `tails[k] is the smallest possible last value of an increasing subsequence of length k + 1. The list stays sorted, so each new number can find its place by binary search (lower_bound: the first tail that is not smaller than x). If x is bigger than all tails it extends the longest subsequence; otherwise it replaces a tail, giving a better (smaller) ending for that length.`, { strips: [strip('Numbers', a), strip('tails', [])] });
  a.forEach((x, idx) => {
    let lo = 0, hi = tails.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (tails[mid] < x) lo = mid + 1; else hi = mid; }
    const nums = strip('Numbers', a, { [idx]: 'active' }, { [idx]: 'x' });
    if (lo === tails.length) {
      tails.push(x);
      rec.snap(L.push, `${x} is larger than every tail: add it`, `The first tail that is not smaller than ${x} does not exist, so ${x} can extend the longest subsequence found so far. The longest length becomes ${tails.length}.`, { strips: [nums, strip('tails', tails, { [lo]: 'active' })], facts: [{ label: 'Length', value: String(tails.length) }] });
    } else {
      const old = tails[lo]; tails[lo] = x;
      rec.snap(L.put, `${x} replaces ${old}`, `The first tail not smaller than ${x} is ${old} (position ${lo + 1}). A subsequence of length ${lo + 1} can end in ${x}, which is ${x === old ? 'the same' : 'smaller'}, so ${x} takes its place. The length stays ${tails.length}. (The tails are not themselves the subsequence.)`, { strips: [nums, strip('tails', tails, { [lo]: 'active' })], facts: [{ label: 'Length', value: String(tails.length) }] });
    }
  });
  rec.snap(L.ret, `Length ${tails.length}`, `tails has ${tails.length} entries, so the longest strictly increasing subsequence has length ${tails.length}. Each number needs one binary search, so the total time is O(n log n) instead of O(n²).`, { strips: [strip('Numbers', a), strip('tails', tails, Object.fromEntries(tails.map((_, k) => [k, 'done' as const])))], end: true });
  return rec.done({ answer: `Longest increasing subsequence has length ${tails.length}`, final: [String(tails.length)], output: [] });
}

/* ------------------------------------------------------------ word break */

export const WORD_CODE = [
  'bool wordBreak(const string& s, const vector<string>& dict) {',
  '    int n = s.size();',
  '    vector<char> ok(n + 1, 0);',
  '    ok[0] = 1;',
  '    for (int i = 1; i <= n; i++)',
  '        for (const string& w : dict) {',
  '            int L = w.size();',
  '            if (L <= i && ok[i - L] &&',
  '                s.compare(i - L, L, w) == 0)',
  '                ok[i] = 1;',
  '        }',
  '    return ok[n];',
  '}',
];
function traceWord(s: string, dict: string[]): DTrace {
  const C = WORD_CODE, n = s.length;
  const L = { init: at(C, 'ok[0] = 1;'), loop: at(C, 'for (int i = 1; i <= n; i++)'), set: at(C, 'ok[i] = 1;'), ret: at(C, 'return ok[n];') };
  const rec = new Rec();
  const ok: boolean[] = Array(n + 1).fill(false); ok[0] = true;
  const how: (string | null)[] = Array(n + 1).fill(null);
  const view = (i: number | null) => [strip('Text (letters)', s.split(''), i ? Object.fromEntries(Array.from({ length: i }, (_, k) => [k, 'done' as const])) : {}), strip('ok[i]: can the first i letters be built from the words? (0 = none yet)', ok.map((v) => (v ? 1 : 0)), i !== null ? { [i]: ok[i] ? 'done' : 'bad' } : { 0: 'done' }, i !== null ? { [i]: 'i' } : {})];
  rec.snap(L.init, 'Can the text be cut into dictionary words?', `ok[i] says whether the first i letters can be written as a row of dictionary words (a word may be used any number of times). The empty start is fine, so ok[0] = true. For each i, look for a word that ends exactly at letter i and starts where an earlier ok is true.`, { strips: view(null) });
  for (let i = 1; i <= n; i++) {
    const hits: string[] = [];
    for (const w of dict) {
      const Lw = w.length;
      if (Lw <= i && ok[i - Lw] && s.slice(i - Lw, i) === w) { if (!ok[i]) how[i] = w; ok[i] = true; hits.push(w); }
    }
    rec.snap(hits.length ? L.set : L.loop, `Prefix "${s.slice(0, i)}": ${ok[i] ? 'yes' : 'no'}`, hits.length ? `The word "${hits[0]}" ends at letter ${i}, and the text before it ("${s.slice(0, i - hits[0].length)}") is already OK. So ok[${i}] = true${hits.length > 1 ? ` (also works with ${hits.slice(1).map((h) => `"${h}"`).join(', ')})` : ''}.` : `No word of the dictionary matches the letters ending at ${i} after an OK position, so ok[${i}] stays false.`, { strips: view(i) });
  }
  let answer = '';
  if (ok[n]) { const parts: string[] = []; for (let i = n; i > 0; i -= how[i]!.length) parts.unshift(how[i]!); answer = parts.join(' '); }
  rec.snap(L.ret, ok[n] ? 'Yes' : 'No', ok[n] ? `ok[${n}] is true, so "${s}" can be cut into words. One way (reading the winning words back from the end): ${answer}.` : `ok[${n}] is false: somewhere the text cannot continue with a dictionary word.`, { strips: view(n), end: true });
  return rec.done({ answer: ok[n] ? `Yes: ${answer}` : `No: "${s}" cannot be cut into the given words`, final: [ok[n] ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------- Kadane */

export const KADANE_CODE = [
  'int kadane(const vector<int>& a, int& lo, int& hi) {',
  '    int best = a[0], cur = a[0], start = 0;',
  '    lo = hi = 0;',
  '    for (size_t i = 1; i < a.size(); i++) {',
  '        if (cur < 0) { cur = a[i]; start = i; }',
  '        else cur += a[i];',
  '        if (cur > best) { best = cur; lo = start; hi = i; }',
  '    }',
  '    return best;',
  '}',
];
function traceKadane(a: number[]): DTrace {
  const C = KADANE_CODE;
  const L = { init: at(C, 'int best = a[0]'), restart: at(C, 'if (cur < 0)'), extend: at(C, 'else cur += a[i];'), better: at(C, 'if (cur > best)'), ret: at(C, 'return best;') };
  const rec = new Rec();
  let best = a[0], cur = a[0], start = 0, lo = 0, hi = 0;
  const view = (i: number) => {
    const tones: Record<number, 'active' | 'done' | 'dim'> = {};
    for (let k = 0; k < a.length; k++) tones[k] = k > i ? 'dim' : k >= start ? 'active' : 'default' as never;
    for (let k = lo; k <= hi; k++) tones[k] = 'done';
    for (let k = start; k <= i; k++) if (!(k >= lo && k <= hi)) tones[k] = 'active';
    return [strip('Numbers (green: best block so far, blue: current block)', a, tones, { [start]: 'start', [i]: i === start ? 'start, i' : 'i' })];
  };
  const facts = () => [{ label: 'Current sum', value: String(cur) }, { label: 'Best sum', value: String(best) }];
  rec.snap(L.init, `Start with ${a[0]}`, `The best block that ends at position i is either the number a[i] alone or a[i] added to the best block that ended at i − 1. If the sum so far (cur) is negative it can only hurt, so a new block starts. best remembers the largest cur ever seen. Start: cur = best = ${a[0]}.`, { strips: view(0), facts: facts() });
  for (let i = 1; i < a.length; i++) {
    const neg = cur < 0, before = cur;
    if (neg) { cur = a[i]; start = i; } else cur += a[i];
    rec.snap(neg ? L.restart : L.extend, neg ? `cur = ${before} is negative: start again at ${a[i]}` : `Extend: ${before} + ${a[i]} = ${cur}`, neg ? `The block so far adds up to ${before}, below zero, so carrying it along would only lower any later block. Drop it and start a new block at position ${i} (${a[i]}).` : `The block so far (${before}) is not negative, so it helps. Add ${a[i]}: cur = ${cur}.`, { strips: view(i), facts: facts() });
    if (cur > best) { best = cur; lo = start; hi = i; rec.snap(L.better, `New best ${best}`, `${cur} beats the old best, so the best block is now positions ${lo + 1} to ${hi + 1}: ${a.slice(lo, hi + 1).join(', ')}.`, { strips: view(i), facts: facts() }); }
  }
  rec.snap(L.ret, `Maximum subarray sum ${best}`, `The best contiguous block is ${a.slice(lo, hi + 1).join(', ')} (positions ${lo + 1} to ${hi + 1}) with sum ${best}. One pass, O(n) time and O(1) memory. If every number is negative the answer is the largest single number.`, { strips: view(a.length - 1), facts: facts(), end: true });
  return rec.done({ answer: `Maximum subarray sum ${best}: ${a.slice(lo, hi + 1).join(', ')} (positions ${lo + 1} to ${hi + 1})`, final: [String(best), String(lo), String(hi)], output: [] });
}

/* ------------------------------------------------------------- registry */

const words = (text: string, label: string, max: number, maxLen: number): string[] => {
  const w = (text ?? '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (w.length === 0) throw new Error(`${label}: enter at least one word`);
  if (w.length > max) throw new RangeError(`${label}: at most ${max} words`);
  w.forEach((x) => { if (!/^[a-z]+$/.test(x)) throw new Error(`${label}: "${x}" must use letters a to z only`); if (x.length > maxLen) throw new RangeError(`${label}: "${x}" is longer than ${maxLen} letters`); });
  return w;
};
const letters = (text: string, label: string, max: number): string => {
  const t = (text ?? '').trim().toLowerCase();
  if (!/^[a-z]+$/.test(t)) throw new Error(`${label}: use the letters a to z only, with no spaces`);
  if (t.length > max) throw new RangeError(`${label}: at most ${max} letters (you entered ${t.length})`);
  return t;
};
export const DP_MORE: MethodInfo[] = [
  { id: 'ways', name: 'Coin change: number of ways', code: WAYS_CODE, time: 'O(coins × amount)', fields: [{ label: 'Coins', hint: 'up to 4 different values from 1 to 20' }, { label: 'Amount', hint: 'a number from 1 to 15' }],
    examples: [{ label: '1, 2, 5 make 10', values: ['1 2 5', '10'] }, { label: 'Only 2 and 3', values: ['2 3', '7'] }, { label: 'No way', values: ['4 6', '9'] }, { label: 'Classic 5', values: ['1 2 5', '5'] }],
    summary: 'Count the different sets of coins that add up to an amount (the order does not matter).', rule: 'w[0] = 1. For each coin c, for a from c up to the amount: w[a] += w[a − c]. Coins are the outer loop so each set is counted once.', shortcut: 'Swap the loops (amounts outside, coins inside) and you count ordered sequences instead.', mistake: 'Putting the amount loop outside counts 1 + 2 and 2 + 1 as two different ways.',
    run: (v) => traceWays(list(v[0], 'Coins', 1, 4, 1, 20, true), num(v[1], 'Amount', 1, 15)) },
  { id: 'knap1', name: 'Knapsack with one row', code: KNAP1_CODE, time: 'O(items × capacity) time, O(capacity) memory', fields: [{ label: 'Weights', hint: 'up to 5 numbers from 1 to 10' }, { label: 'Values', hint: 'the same count, 1 to 99' }, { label: 'Capacity', hint: 'a number from 1 to 15' }],
    examples: [{ label: 'Textbook', values: ['1 3 4 5', '1 4 5 7', '7'] }, { label: 'All fit', values: ['2 3', '10 20', '10'] }, { label: 'Nothing fits', values: ['5 6', '10 20', '4'] }, { label: 'Value per weight trap', values: ['3 4 2', '4 5 3', '6'] }],
    summary: '0/1 knapsack using a single array, rewritten from the right so no item is used twice.', rule: 'dp[c] = max(dp[c], dp[c − w] + v) for c from the capacity down to w, once per item.', shortcut: 'The backwards loop is what makes it 0/1. A forward loop is the unbounded knapsack (items can repeat).', mistake: 'Looping c upwards: dp[c − w] has already been updated for this item, so the item gets counted again.',
    run: (v) => { const wt = list(v[0], 'Weights', 1, 5, 1, 10), val = list(v[1], 'Values', 1, 5, 1, 99); if (wt.length !== val.length) throw new Error('Weights and values need the same number of items'); return traceKnap1(wt, val, num(v[2], 'Capacity', 1, 15)); } },
  { id: 'lcs2', name: 'LCS with two rows', code: LCS2_CODE, time: 'O(m·n) time, O(n) memory', fields: [{ label: 'First string', hint: 'up to 8 letters', maxLength: 10 }, { label: 'Second string', hint: 'up to 8 letters', maxLength: 10 }],
    examples: [{ label: 'ABCBDAB', values: ['abcbdab', 'bdcaba'] }, { label: 'Same word', values: ['table', 'table'] }, { label: 'Nothing shared', values: ['abc', 'xyz'] }, { label: 'Short', values: ['kitten', 'sitting'] }],
    summary: 'Length of the longest common subsequence, keeping only the previous row and the current one.', rule: 'cur[j] = prev[j − 1] + 1 if the letters match, otherwise max(prev[j], cur[j − 1]). Then swap the two rows.', shortcut: 'Memory drops from m·n to n, which matters for long strings.', mistake: 'The common subsequence itself cannot be rebuilt from two rows. Keep the full table if you need it.',
    run: (v) => traceLcs2(letters(v[0], 'First string', 8), letters(v[1], 'Second string', 8)) },
  { id: 'lps', name: 'Longest palindromic subsequence', code: LPS_CODE, time: 'O(n²)', fields: [{ label: 'Text', hint: 'up to 9 letters', maxLength: 12 }],
    examples: [{ label: 'bbbab', values: ['bbbab'] }, { label: 'character', values: ['character'] }, { label: 'Already a palindrome', values: ['racecar'] }, { label: 'All different', values: ['abcde'] }],
    summary: 'The longest palindrome that can be made by deleting letters (without reordering), by filling a table of substrings.', rule: 'dp[i][i] = 1. If s[i] = s[j]: dp[i][j] = dp[i+1][j−1] + 2, otherwise max(dp[i+1][j], dp[i][j−1]). Fill by shorter parts first.', shortcut: 'It equals the LCS of the text and its reverse.', mistake: 'Confusing it with the longest palindromic substring, which must be a block of neighbouring letters.',
    run: (v) => traceLps(letters(v[0], 'Text', 9)) },
  { id: 'partition', name: 'Equal-sum partition', code: PART_CODE, time: 'O(n · sum)', fields: [{ label: 'Numbers', hint: 'up to 6 whole numbers from 1 to 20, total at most 40' }],
    examples: [{ label: 'Splits (yes)', values: ['1 5 11 5'] }, { label: 'Odd total (no)', values: ['1 2 4'] }, { label: 'Even but no split', values: ['3 3 3 9 4'] }, { label: 'Pairs', values: ['2 2 3 3'] }],
    summary: 'Can the numbers be split into two groups with the same sum? A subset-sum table for half of the total, then walk back to find the groups.', rule: 'Total must be even. ok[i][s] is true when the first i numbers can make s: ok[i−1][s] or ok[i−1][s − a[i]]. Ask for s = total / 2.', shortcut: 'If one group adds to half, the other group does too.', mistake: 'Forgetting the odd-total check; an odd total can never be split equally.',
    run: (v) => tracePartition(list(v[0], 'Numbers', 1, 6, 1, 20)) },
  { id: 'lisfast', name: 'Increasing subsequence in O(n log n)', code: LISF_CODE, time: 'O(n log n)', fields: [{ label: 'Numbers', hint: 'up to 10 whole numbers from −99 to 99' }],
    examples: [{ label: 'Textbook', values: ['10 9 2 5 3 7 99 18'] }, { label: 'Already sorted', values: ['1 2 3 4 5'] }, { label: 'Falling', values: ['9 7 5 3'] }, { label: 'Repeats', values: ['2 2 3 3 4'] }],
    summary: 'Length of the longest strictly increasing subsequence using a short sorted list of the best tails and binary search.', rule: 'tails[k] is the smallest possible end of an increasing subsequence of length k + 1. For each x: find the first tail not smaller than x (lower_bound); replace it, or append if there is none.', shortcut: 'The list stays sorted, so the search is binary and the whole thing is O(n log n).', mistake: 'The list of tails is not the subsequence itself, only a table of best endings.',
    run: (v) => traceLisFast(list(v[0], 'Numbers', 1, 10, -99, 99)) },
  { id: 'wordbreak', name: 'Word break', code: WORD_CODE, time: 'O(n · words · length)', fields: [{ label: 'Text', hint: 'up to 12 letters', maxLength: 14 }, { label: 'Words', hint: 'up to 5 words of up to 6 letters, separated by spaces' }],
    examples: [{ label: 'Yes', values: ['applepie', 'apple pie'] }, { label: 'No', values: ['catsandog', 'cats dog sand and cat'] }, { label: 'Reuse a word', values: ['aaaa', 'a aa'] }, { label: 'Several splits', values: ['catsand', 'cat cats and sand'] }],
    summary: 'Can a text be cut into dictionary words? ok[i] says whether the first i letters can.', rule: 'ok[0] = true. ok[i] is true if some word w ends at letter i and ok[i − len(w)] is true.', shortcut: 'A word may be used any number of times.', mistake: 'Greedy matching (always taking the longest word) can fail: "cats" blocks "cat" + "sand".',
    run: (v) => traceWord(letters(v[0], 'Text', 12), words(v[1], 'Words', 5, 6)) },
  { id: 'kadane', name: 'Maximum subarray (Kadane)', code: KADANE_CODE, time: 'O(n)', fields: [{ label: 'Numbers', hint: 'up to 12 whole numbers from −20 to 20' }],
    examples: [{ label: 'Textbook', values: ['-2 1 -3 4 -1 2 1 -5 4'] }, { label: 'All negative', values: ['-5 -2 -8 -3'] }, { label: 'All positive', values: ['3 4 5'] }, { label: 'Late restart', values: ['5 -9 6 -1 7'] }],
    summary: 'The contiguous block with the largest sum, in one pass.', rule: 'cur = a[i] if cur < 0, otherwise cur += a[i]. best = max(best, cur), remembering where the block started.', shortcut: 'A negative running sum is never worth keeping: start fresh.', mistake: 'Starting best at 0 gives the wrong answer when every number is negative. Start it at a[0].',
    run: (v) => traceKadane(list(v[0], 'Numbers', 1, 12, -20, 20)) },
];
