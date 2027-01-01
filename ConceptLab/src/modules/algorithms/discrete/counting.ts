import { Rec, at, list, num, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

export const PASCAL_CODE = [
  'long long choose(int n, int k) {',
  '  vector<vector<long long>> c(n + 1, vector<long long>(k + 1, 0));',
  '  for (int i = 0; i <= n; i++) {',
  '    c[i][0] = 1;',
  '    for (int j = 1; j <= min(i, k); j++)',
  '      c[i][j] = c[i - 1][j - 1] + c[i - 1][j];',
  '  }',
  '  return c[n][k];',
  '}',
] as const;
export const PERM_CODE = [
  'bool nextPerm(vector<int>& a) {',
  '  int i = a.size() - 2;',
  '  while (i >= 0 && a[i] >= a[i + 1]) i--;',
  '  if (i < 0) return false;',
  '  int j = a.size() - 1;',
  '  while (a[j] <= a[i]) j--;',
  '  swap(a[i], a[j]);',
  '  reverse(a.begin() + i + 1, a.end());',
  '  return true;',
  '}',
] as const;
export const COMB_CODE = [
  'using V = vector<int>;',
  'void pick(int start, int k, V& cur, const V& a, vector<V>& out) {',
  '  if (k == 0) { out.push_back(cur); return; }',
  '  for (int i = start; i < (int)a.size(); i++) {',
  '    cur.push_back(a[i]);',
  '    pick(i + 1, k - 1, cur, a, out);',
  '    cur.pop_back();',
  '  }',
  '}',
] as const;
export const INCL_CODE = [
  'int countDivisible(int n, vector<int> d) {',
  '  int total = 0, k = d.size();',
  '  for (int mask = 1; mask < (1 << k); mask++) {',
  '    long long l = 1;',
  '    int bits = 0;',
  '    for (int i = 0; i < k; i++)',
  '      if (mask >> i & 1) { l = lcm(l, d[i]); bits++; }',
  '    total += (bits % 2 ? 1 : -1) * (int)(n / l);',
  '  }',
  '  return total;',
  '}',
] as const;
export const HAVEL_CODE = [
  'bool graphical(vector<int> d) {',
  '  while (true) {',
  '    sort(d.rbegin(), d.rend());',
  '    if (d[0] == 0) return true;',
  '    int k = d[0];',
  '    d.erase(d.begin());',
  '    if (k > (int)d.size()) return false;',
  '    for (int i = 0; i < k; i++)',
  '      if (--d[i] < 0) return false;',
  '  }',
  '}',
] as const;

const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));

/* ------------------------------------------------------------------ Pascal / nCr */
export function tracePascal(n: number, k: number): DTrace {
  if (k > n) throw new Error('k: choose at most n things (k cannot be bigger than n)');
  const L = { base: at(PASCAL_CODE, 'c[i][0] = 1;'), sum: at(PASCAL_CODE, 'c[i][j] = c[i - 1]'), ret: at(PASCAL_CODE, 'return c[n][k];') };
  const rec = new Rec();
  const rows: string[][] = [];
  const c: number[][] = [];
  const tbl = (hot: number[]): Table => ({ title: "Pascal's triangle, row i holds C(i, 0), C(i, 1), …", head: ['i', ...Array.from({ length: k + 1 }, (_, j) => `j=${j}`)], rows: rows.map((r) => [...r]), hot });
  const fact = (m: number) => { let f = 1; for (let i = 2; i <= m; i++) f *= i; return f; };
  rec.snap(undefined, `How many ways to choose ${k} from ${n}?`, `C(n, k) counts the ways to pick k things from n when order does not matter. Each entry of Pascal's triangle is the sum of the two above it: C(i, j) = C(i−1, j−1) + C(i−1, j). Reason: the thing number i is either taken (C(i−1, j−1) ways) or left out (C(i−1, j) ways).`, { table: tbl([]) });
  for (let i = 0; i <= n; i++) {
    c[i] = new Array<number>(k + 1).fill(0); c[i][0] = 1;
    for (let j = 1; j <= Math.min(i, k); j++) c[i][j] = c[i - 1][j - 1] + c[i - 1][j];
    rows.push([String(i), ...c[i].map((x, j) => (j <= i ? String(x) : ''))]);
    const last = Math.min(i, k);
    rec.snap(last >= 1 ? L.sum : L.base, i === 0 ? 'Row 0: C(0, 0) = 1' : last >= 1 ? `Row ${i} is done, C(${i}, ${last}) = ${c[i][last]}` : `Row ${i}: C(${i}, 0) = 1`, i === 0 ? 'Choosing nothing from nothing can be done in exactly one way.' : last >= 1 ? `Every entry is the two entries above it added together, for example C(${i}, ${last}) = ${c[i - 1][last - 1]} + ${c[i - 1][last]} = ${c[i][last]}. The first entry C(${i}, 0) is always 1.` : `C(${i}, 0) = 1: there is one way to choose nothing.`, { table: tbl([i]), facts: [{ label: `C(${i}, ${last})`, value: String(c[i][last]) }] });
  }
  const res = c[n][k];
  rec.snap(L.ret, `C(${n}, ${k}) = ${res}`, `Check with the formula n! ÷ (k! × (n−k)!) = ${fact(n)} ÷ (${fact(k)} × ${fact(n - k)}) = ${res}. Also C(${n}, ${k}) = C(${n}, ${n - k}), and ${res} × ${fact(k)} = ${res * fact(k)} is the number of ordered picks P(${n}, ${k}).`, { table: tbl([n]), facts: [{ label: 'Answer', value: String(res) }], end: true });
  return rec.done({ answer: `C(${n}, ${k}) = ${res}. Ordered picks P(${n}, ${k}) = ${res * fact(k)}.`, final: [String(res)], output: [] });
}

/* ------------------------------------------------------------------ permutations */
export function tracePerms(a0: number[]): DTrace {
  const L = { pivot: at(PERM_CODE, 'while (i >= 0'), none: at(PERM_CODE, 'if (i < 0)'), find: at(PERM_CODE, 'while (a[j] <= a[i]) j--;'), swap: at(PERM_CODE, 'swap(a[i], a[j]);'), rev: at(PERM_CODE, 'reverse(a.begin()'), ret: at(PERM_CODE, 'return true;') };
  const a = [...a0].sort((x, y) => x - y);
  const n = a.length;
  const rec = new Rec();
  const rows: string[][] = [];
  const all: string[] = [];
  const total = a.reduce((f, _, i) => f * (i + 1), 1);
  const tbl = (hot: number[]): Table => ({ title: 'Permutations in dictionary order', head: ['#', 'Order'], rows: rows.map((r) => [...r]), hot });
  const record = () => { all.push(a.join('')); rows.push([String(all.length), a.join(' ')]); };
  record();
  rec.snap(undefined, `First permutation: ${a.join(' ')}`, `${n} different items can be arranged in ${n}! = ${total} ways. Start from the smallest arrangement (sorted order) and keep asking for the next one in dictionary order until none is left.`, { strips: [strip('Current order', a)], table: tbl([0]), output: all });
  for (;;) {
    let i = n - 2;
    while (i >= 0 && a[i] >= a[i + 1]) i--;
    if (i < 0) {
      rec.snap(L.none, 'No pivot: this was the last permutation', `The whole list is in falling order, the biggest arrangement. There is no next one.`, { strips: [strip('Current order', a, Object.fromEntries(a.map((_, k) => [k, 'done' as CellTone])))], table: tbl([]), output: all });
      break;
    }
    const tones: Record<number, CellTone> = { [i]: 'active' };
    rec.snap(L.pivot, `Pivot: ${a[i]} (the last item that is smaller than its right neighbour)`, `Scan from the right while the items keep falling. The first rise is at position ${i + 1}: ${a[i]} < ${a[i + 1]}. The part after it, ${a.slice(i + 1).join(' ')}, is already as big as it can be.`, { strips: [strip('Current order', a, tones, { [i]: 'pivot' })] });
    let j = n - 1; while (a[j] <= a[i]) j--;
    rec.snap(L.find, `Swap partner: ${a[j]} (the smallest item after the pivot that is bigger than ${a[i]})`, `From the right, the first item bigger than ${a[i]} is ${a[j]}.`, { strips: [strip('Current order', a, { [i]: 'active', [j]: 'done' }, { [i]: 'pivot', [j]: 'swap' })] });
    [a[i], a[j]] = [a[j], a[i]];
    rec.snap(L.swap, `Swap them: ${a.join(' ')}`, `Exchange the pivot and its partner. The front part is now correct and bigger than before.`, { strips: [strip('Current order', a, { [i]: 'active', [j]: 'done' })] });
    const tail = a.slice(i + 1).reverse(); a.splice(i + 1, tail.length, ...tail);
    record();
    rec.snap(L.rev, `Reverse the tail: ${a.join(' ')}`, `The tail was in falling order. Reversing it makes it rising, the smallest possible, so this is the very next permutation. That is number ${all.length} of ${total}.`, { strips: [strip('Current order', a, Object.fromEntries(a.slice(i + 1).map((_, k) => [i + 1 + k, 'done' as CellTone])))], table: tbl([rows.length - 1]), output: all, facts: [{ label: 'Found', value: `${all.length} of ${total}` }] });
  }
  rec.snap(undefined, `${total} permutations`, `All ${n}! = ${total} arrangements were listed once each, in dictionary order.`, { table: tbl([]), output: all, end: true });
  return rec.done({ answer: `${plural(total, 'permutation')} of ${a.join(', ')}: ${n}! = ${total}.`, final: all, output: [] });
}

/* ------------------------------------------------------------------ combinations */
export function traceCombos(a0: number[], k: number): DTrace {
  if (k > a0.length) throw new Error(`Choose: pick at most ${a0.length} items (the size of the list)`);
  const a = [...a0].sort((x, y) => x - y);
  const L = { done: at(COMB_CODE, 'if (k == 0)'), push: at(COMB_CODE, 'cur.push_back(a[i]);'), pop: at(COMB_CODE, 'cur.pop_back();') };
  const rec = new Rec();
  const found: string[] = [], out: string[] = [];
  const cur: number[] = [];
  const view = (done?: boolean) => [strip('Items to choose from', a, Object.fromEntries(a.map((x, i) => [i, cur.includes(x) ? (done ? 'done' : 'active') : 'default' as CellTone]))), strip('Chosen so far', cur)];
  rec.snap(undefined, `Choose ${k} of ${a.join(', ')}`, `Pick ${k} items where order does not matter. To avoid repeats, always pick later items than the one before (start index i + 1). Go deeper by choosing, record when k items are chosen, then step back (pop) and try the next item.`, { strips: view() });
  const pick = (start: number, left: number) => {
    if (left === 0) { found.push(cur.join('')); out.push(`{${cur.join(',')}}`); rec.snap(L.done, `Found {${cur.join(', ')}}`, `${k} items chosen: that is combination number ${found.length}.`, { strips: view(true), output: out, facts: [{ label: 'Found', value: String(found.length) }] }); return; }
    for (let i = start; i < a.length; i++) {
      cur.push(a[i]);
      rec.snap(L.push, `Choose ${a[i]}`, `Add ${a[i]}. ${left - 1} more to choose, from the items after it.`, { strips: view() });
      pick(i + 1, left - 1);
      cur.pop();
      rec.snap(L.pop, `Remove ${a[i]}`, `Step back: take ${a[i]} out again and try the next item in its place.`, { strips: view() });
    }
  };
  pick(0, k);
  rec.snap(undefined, `${found.length} combinations`, `C(${a.length}, ${k}) = ${found.length}, and each combination was found once.`, { strips: view(), output: out, end: true });
  return rec.done({ answer: `${plural(found.length, 'combination')} of ${k} from ${a.join(', ')}: C(${a.length}, ${k}) = ${found.length}.`, final: found, output: [] });
}

/* ------------------------------------------------------------------ inclusion-exclusion */
export function traceIncl(n: number, ds: number[]): DTrace {
  const L = { mask: at(INCL_CODE, 'for (int mask'), lcm: at(INCL_CODE, 'l = lcm(l, d[i])'), add: at(INCL_CODE, 'total += ('), ret: at(INCL_CODE, 'return total;') };
  const k = ds.length;
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'One row for every group of the divisors', head: ['Group', 'lcm', `⌊${n} ÷ lcm⌋`, 'Sign', 'Running total'], rows: rows.map((r) => [...r]), hot });
  rec.snap(undefined, `Count the numbers from 1 to ${n} divisible by ${ds.join(', ')}`, `Counting multiples of each divisor and adding double-counts numbers that are multiples of two divisors. Inclusion–exclusion fixes that: add the single counts, subtract the counts for every pair, add back every triple, and so on. The count for a group is ⌊n ÷ lcm⌋, because the numbers divisible by all of them are exactly the multiples of their lcm.`, { table: tbl([]) });
  let total = 0;
  for (let mask = 1; mask < 1 << k; mask++) {
    const group = ds.filter((_, i) => (mask >> i) & 1);
    const l = group.reduce((x, y) => (x / gcdOf(x, y)) * y, 1);
    const cnt = Math.floor(n / l), sign = group.length % 2 ? 1 : -1;
    total += sign * cnt;
    rows.push([group.join(' & '), String(l), String(cnt), sign > 0 ? '+' : '−', String(total)]);
    rec.snap(L.add, `${group.join(' & ')}: ${sign > 0 ? '+' : '−'}${cnt}, total ${total}`, `Numbers divisible by ${group.length === 1 ? String(group[0]) : `both ${group.join(' and ')}`} are the multiples of ${l}: ⌊${n} ÷ ${l}⌋ = ${cnt}. ${group.length % 2 ? `A group of ${group.length} is added.` : `A group of ${group.length} is subtracted, because those numbers were counted ${group.length} times already.`}`, { table: tbl([rows.length - 1]), facts: [{ label: 'Total', value: String(total) }] });
  }
  let brute = 0; for (let x = 1; x <= n; x++) if (ds.some((d) => x % d === 0)) brute++;
  rec.snap(L.ret, `${total} numbers`, `Check by counting directly: ${brute} numbers from 1 to ${n} are divisible by at least one of ${ds.join(', ')}. ${brute === total ? 'The two counts agree.' : 'The counts differ, which should not happen.'} The other ${n - total} are divisible by none of them.`, { table: tbl([]), facts: [{ label: 'Total', value: String(total) }, { label: 'None', value: String(n - total) }], end: true });
  return rec.done({ answer: `${total} of the numbers 1 to ${n} are divisible by at least one of ${ds.join(', ')}; ${n - total} are divisible by none.`, final: [String(total)], output: [] });
}

/* ------------------------------------------------------------------ Havel-Hakimi */
export function traceHavel(d0: number[]): DTrace {
  const n = d0.length;
  d0.forEach((x) => { if (x > n - 1) throw new RangeError(`Degrees: a vertex among ${n} can have at most ${n - 1} neighbours, but ${x} was entered`); });
  const L = { sort: at(HAVEL_CODE, 'sort(d.rbegin()'), zero: at(HAVEL_CODE, 'if (d[0] == 0)'), take: at(HAVEL_CODE, 'int k = d[0];'), big: at(HAVEL_CODE, 'if (k > (int)d.size())'), sub: at(HAVEL_CODE, 'if (--d[i] < 0)') };
  const rec = new Rec();
  const sum = d0.reduce((x, y) => x + y, 0);
  const rows: string[][] = [];
  const tbl = (): Table => ({ title: 'Each round', head: ['Round', 'Sorted degrees'], rows: rows.map((r) => [...r]), hot: [rows.length - 1] });
  rec.snap(undefined, `Can ${d0.join(', ')} be the degrees of a simple graph?`, `The degree of a vertex is its number of neighbours. Handshake lemma: the degrees add up to twice the number of edges, so the sum must be even. Here ${d0.join(' + ')} = ${sum}, which is ${sum % 2 ? 'odd' : 'even'}.`, { strips: [strip('Degrees', d0)] });
  if (sum % 2) {
    rec.snap(undefined, 'The sum is odd, so no graph exists', `Every edge adds 1 to the degree of two vertices, so the sum of the degrees is always even. An odd sum is impossible.`, { strips: [strip('Degrees', d0, Object.fromEntries(d0.map((_, i) => [i, 'bad' as CellTone])))], end: true });
    return rec.done({ answer: `No: the sum ${sum} is odd, but the degrees of a graph always add up to an even number (twice the edges).`, final: ['0'], output: [] });
  }
  let d = [...d0]; let round = 0;
  for (;;) {
    d.sort((x, y) => y - x); round++;
    rows.push([String(round), d.join(' ')]);
    rec.snap(L.sort, `Round ${round}: sort the degrees, biggest first`, `Sorted: ${d.join(', ')}.`, { strips: [strip('Degrees, biggest first', d, { 0: 'active' })], table: tbl() });
    if (d[0] === 0) {
      rec.snap(L.zero, 'All degrees are 0: yes, a graph exists', `Every vertex has all its neighbours, so the construction worked.`, { strips: [strip('Degrees', d, Object.fromEntries(d.map((_, i) => [i, 'done' as CellTone])))], table: tbl(), end: true });
      return rec.done({ answer: `Yes: ${d0.join(', ')} is the degree sequence of a simple graph with ${sum / 2} edges.`, final: ['1'], output: [] });
    }
    const k = d[0]; d = d.slice(1);
    rec.snap(L.take, `Take the biggest, ${k}`, `Connect this vertex to the next ${k} biggest vertices. That uses its ${k} edges, so remove it and subtract 1 from each of those ${k} degrees.`, { strips: [strip('Remaining degrees', d, Object.fromEntries(d.slice(0, k).map((_, i) => [i, 'active' as CellTone])))] });
    if (k > d.length) {
      rec.snap(L.big, `${k} is more than the ${d.length} vertices left: no`, `The vertex needs ${k} neighbours but only ${d.length} other vertices remain.`, { strips: [strip('Remaining degrees', d, Object.fromEntries(d.map((_, i) => [i, 'bad' as CellTone])))], end: true });
      return rec.done({ answer: `No: after round ${round} a vertex needs ${k} neighbours but only ${d.length} are left.`, final: ['0'], output: [] });
    }
    for (let i = 0; i < k; i++) d[i]--;
    const neg = d.slice(0, k).some((x) => x < 0);
    rec.snap(L.sub, neg ? 'A degree went below 0: no' : `Subtract 1: ${d.join(', ')}`, neg ? 'A vertex would need a negative number of further neighbours, which is impossible.' : `Those ${plural(k, 'vertex')} each have one edge fewer to place.`, { strips: [strip('Remaining degrees', d, Object.fromEntries(d.slice(0, k).map((x, i) => [i, (x < 0 ? 'bad' : 'done') as CellTone])))], end: neg });
    if (neg) return rec.done({ answer: `No: after round ${round} a degree would be negative.`, final: ['0'], output: [] });
  }
}

/* ------------------------------------------------------------------ registry */
export const COUNTING: MethodInfo[] = [
  { id: 'pascal', name: "Pascal's triangle (nCr)", code: PASCAL_CODE, time: 'O(n · k) additions', fields: [{ label: 'n', hint: 'whole number from 0 to 12' }, { label: 'k', hint: 'whole number from 0 up to n' }],
    examples: [{ label: 'C(5, 2)', values: ['5', '2'] }, { label: 'C(10, 3)', values: ['10', '3'] }, { label: 'C(12, 6)', values: ['12', '6'] }, { label: 'C(6, 0)', values: ['6', '0'] }],
    summary: 'How many ways to choose k items from n when order does not matter, built from Pascal\'s triangle.', rule: 'C(n, k) = C(n−1, k−1) + C(n−1, k), with C(n, 0) = 1. Also C(n, k) = n! ÷ (k! (n−k)!).', shortcut: 'C(n, k) = C(n, n−k), so choose the smaller of k and n−k. Order matters? Multiply by k! to get P(n, k).', mistake: 'Using the formula with big factorials directly: they overflow quickly. The additions in the triangle never do.',
    run: (v) => { const n = num(v[0], 'n', 0, 12); return tracePascal(n, num(v[1], 'k', 0, 12)); } },
  { id: 'perms', name: 'Permutations in order', code: PERM_CODE, time: 'O(n) per permutation, n! in total', fields: [{ label: 'Items', hint: 'up to 4 different whole numbers from 1 to 9', maxLength: 20 }],
    examples: [{ label: 'Three items', values: ['1 2 3'] }, { label: 'Four items', values: ['1 2 3 4'] }, { label: 'Unsorted input', values: ['3 1 2'] }, { label: 'One item', values: ['7'] }],
    summary: 'List every arrangement of some items in dictionary order, with the next-permutation rule.', rule: 'Find the pivot (the last item smaller than its right neighbour), swap it with the smallest bigger item to its right, then reverse the part after the pivot.', shortcut: 'n different items have n! arrangements. With repeats, divide by the factorial of each repeat count.', mistake: 'Forgetting to reverse the tail after the swap. The result would skip some permutations.',
    run: (v) => tracePerms(list(v[0], 'Items', 1, 4, 1, 9, true)) },
  { id: 'combos', name: 'Combinations (list them)', code: COMB_CODE, time: 'O(k · C(n, k))', fields: [{ label: 'Items', hint: 'up to 6 different whole numbers from 1 to 9', maxLength: 20 }, { label: 'k', hint: 'how many to choose, from 0 to the number of items' }],
    examples: [{ label: '3 of 5', values: ['1 2 3 4 5', '3'] }, { label: '2 of 4', values: ['1 2 3 4', '2'] }, { label: 'All of them', values: ['4 5 6', '3'] }, { label: '2 of 6', values: ['1 2 3 4 5 6', '2'] }],
    summary: 'List every way to choose k items (order does not matter) by choosing, going deeper and stepping back.', rule: 'Choose an item, then choose the remaining k−1 only from items after it (start at i + 1). When k items are chosen, record them. Then remove the item and try the next.', shortcut: 'There are C(n, k) of them. Choosing items after the last one avoids repeats like {1,2} and {2,1}.', mistake: 'Starting each deeper choice at 0 instead of i + 1 lists every combination in every order.',
    run: (v) => { const items = list(v[0], 'Items', 1, 6, 1, 9, true); return traceCombos(items, num(v[1], 'k', 0, 6)); } },
  { id: 'incl', name: 'Inclusion–exclusion', code: INCL_CODE, time: 'O(2ᵏ · k) for k divisors', fields: [{ label: 'n', hint: 'count the numbers 1 to n (up to 1000)' }, { label: 'Divisors', hint: '1 to 3 whole numbers from 2 to 30', maxLength: 20 }],
    examples: [{ label: '2, 3 up to 100', values: ['100', '2 3'] }, { label: '3, 5, 7 up to 100', values: ['100', '3 5 7'] }, { label: 'Overlap (4, 6)', values: ['60', '4 6'] }, { label: 'One divisor', values: ['50', '7'] }],
    summary: 'Count the numbers up to n divisible by at least one of a few divisors, without counting anything twice.', rule: '|A ∪ B ∪ C| = |A| + |B| + |C| − |A ∩ B| − |A ∩ C| − |B ∩ C| + |A ∩ B ∩ C|. A number divisible by two divisors is divisible by their lcm.', shortcut: 'Numbers divisible by none = n − (answer). That is how to count numbers coprime to something.', mistake: 'Using the product instead of the lcm when the divisors share a factor (like 4 and 6).',
    run: (v) => { const n = num(v[0], 'n', 1, 1000); return traceIncl(n, list(v[1], 'Divisors', 1, 3, 2, 30, true)); } },
  { id: 'havel', name: 'Degree sequence (Havel–Hakimi)', code: HAVEL_CODE, time: 'O(n² log n)', fields: [{ label: 'Degrees', hint: '2 to 8 whole numbers from 0 to 7', maxLength: 30 }],
    examples: [{ label: 'Possible', values: ['3 3 2 2 2'] }, { label: 'Odd sum', values: ['3 2 2 2'] }, { label: 'Even sum, still impossible', values: ['4 4 4 1 1'] }, { label: 'Star graph', values: ['4 1 1 1 1'] }],
    summary: 'Decide whether numbers can be the vertex degrees of a simple graph (no loops, no repeated edges).', rule: 'The sum must be even (handshake lemma). Then repeat: sort, remove the biggest degree k, subtract 1 from the next k degrees. If all become 0 it works; if one goes negative or k is too big, it does not.', shortcut: 'Check the sum first: an odd sum is impossible straight away. The number of edges is the sum divided by 2.', mistake: 'Believing an even sum is enough. 4 4 4 1 1 has an even sum but cannot be drawn.',
    run: (v) => traceHavel(list(v[0], 'Degrees', 2, 8, 0, 7)) },
];
