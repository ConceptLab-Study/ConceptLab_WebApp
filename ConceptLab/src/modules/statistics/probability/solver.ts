import { Steps, fmt, lineOf, need, nums, num, row, sumOf, type Plot, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';

/**
 * Probability: counting (permutations and combinations), Bayes' theorem, joint and marginal tables with an
 * independence check, and expected value with variance. Counting uses BigInt, so results are exact up to n = 20.
 */
export type ProbId = 'counting' | 'bayes' | 'joint' | 'expectation' | 'tree';
export const IDS: readonly ProbId[] = ['counting', 'bayes', 'joint', 'expectation', 'tree'];

export const COUNTING_CODE: readonly string[] = [
  'typedef unsigned long long u64;',
  '',
  'u64 factorial(int n) {',
  '    u64 f = 1;',
  '    for (int i = 2; i <= n; i++) f *= i;',
  '    return f;',
  '}',
  '',
  'u64 permutations(int n, int r) {',
  '    return factorial(n) / factorial(n - r);',
  '}',
  '',
  'u64 combinations(int n, int r) {',
  '    u64 c = 1;',
  '    for (int i = 1; i <= r; i++)',
  '        c = c * (n - r + i) / i;',
  '    return c;',
  '}',
  '',
  'u64 withRepetition(int n, int r) {',
  '    u64 p = 1;',
  '    for (int i = 0; i < r; i++) p *= n;',
  '    return p;',
  '}',
];
export const BAYES_CODE: readonly string[] = [
  'struct Bayes { double evidence, posterior; };',
  '',
  'Bayes bayes(double prior, double pBgivenA, double pBgivenNotA) {',
  '    double joint = prior * pBgivenA;',
  '    double other = (1 - prior) * pBgivenNotA;',
  '    double evidence = joint + other;',
  '    return {evidence, joint / evidence};',
  '}',
];
export const JOINT_CODE: readonly string[] = [
  'struct Joint {',
  '    vector<double> rows, cols;',
  '    double gap;                  // biggest |P(A,B) - P(A)P(B)|',
  '};',
  '',
  'Joint analyse(vector<vector<double>> t) {',
  '    int R = t.size(), C = t[0].size();',
  '    double total = 0;',
  '    for (auto& r : t) for (double x : r) total += x;',
  '    Joint j;',
  '    j.rows.assign(R, 0);',
  '    j.cols.assign(C, 0);',
  '    for (int a = 0; a < R; a++)',
  '        for (int b = 0; b < C; b++) {',
  '            j.rows[a] += t[a][b] / total;',
  '            j.cols[b] += t[a][b] / total;',
  '        }',
  '    j.gap = 0;',
  '    for (int a = 0; a < R; a++)',
  '        for (int b = 0; b < C; b++)',
  '            j.gap = max(j.gap, fabs(t[a][b] / total',
  '                                    - j.rows[a] * j.cols[b]));',
  '    return j;',
  '}',
];
export const EXPECTATION_CODE: readonly string[] = [
  'struct Moments { double mean, var, sd; };',
  '',
  'Moments moments(const vector<double>& x,',
  '                const vector<double>& p) {',
  '    double ex = 0, ex2 = 0;',
  '    for (size_t i = 0; i < x.size(); i++) {',
  '        ex += x[i] * p[i];',
  '        ex2 += x[i] * x[i] * p[i];',
  '    }',
  '    double var = ex2 - ex * ex;',
  '    return {ex, var, sqrt(var)};',
  '}',
];

export const TREE_CODE: readonly string[] = [
  'struct Node { string label; double p; vector<Node> kids; };',
  '',
  'bool hasAll(const set<string>& path, const set<string>& need) {',
  '    for (auto& s : need) if (!path.count(s)) return false;',
  '    return true;',
  '}',
  '',
  'void walk(const Node& n, double count, set<string> path,',
  '          const set<string>& find, const set<string>& given,',
  '          double& both, double& cond) {',
  '    count *= n.p;',
  '    path.insert(n.label);',
  '    if (n.kids.empty() && hasAll(path, given)) {',
  '        cond += count;',
  '        if (hasAll(path, find)) both += count;',
  '    }',
  '    for (auto& k : n.kids)',
  '        walk(k, count, path, find, given, both, cond);',
  '}',
  '',
  '// root.p = 1, count = base (100000): returns P(find | given)',
  'double ask(const Node& root, double base, set<string> find,',
  '           set<string> given) {',
  '    double both = 0, cond = 0;',
  '    walk(root, base, {}, find, given, both, cond);',
  '    return both / cond;',
  '}',
];

const L = {
  counting: { fact: lineOf(COUNTING_CODE, 'for (int i = 2; i <= n; i++) f *= i;'), perm: lineOf(COUNTING_CODE, 'return factorial(n) / factorial(n - r);'), comb: lineOf(COUNTING_CODE, 'c = c * (n - r + i) / i;'), rep: lineOf(COUNTING_CODE, 'for (int i = 0; i < r; i++) p *= n;') },
  bayes: { joint: lineOf(BAYES_CODE, 'double joint = prior * pBgivenA;'), other: lineOf(BAYES_CODE, 'double other = (1 - prior) * pBgivenNotA;'), evidence: lineOf(BAYES_CODE, 'double evidence = joint + other;'), post: lineOf(BAYES_CODE, 'return {evidence, joint / evidence};') },
  joint: { rows: lineOf(JOINT_CODE, 'j.rows[a] += t[a][b] / total;'), gap: lineOf(JOINT_CODE, 'j.gap = max(j.gap, fabs(t[a][b] / total'), total: lineOf(JOINT_CODE, 'for (auto& r : t) for (double x : r) total += x;') },
  expectation: { ex: lineOf(EXPECTATION_CODE, 'ex += x[i] * p[i];'), ex2: lineOf(EXPECTATION_CODE, 'ex2 += x[i] * x[i] * p[i];'), var: lineOf(EXPECTATION_CODE, 'double var = ex2 - ex * ex;'), sd: lineOf(EXPECTATION_CODE, 'return {ex, var, sqrt(var)};') },
  tree: { count: lineOf(TREE_CODE, 'count *= n.p;'), cond: lineOf(TREE_CODE, 'cond += count;'), both: lineOf(TREE_CODE, 'if (hasAll(path, find)) both += count;'), ratio: lineOf(TREE_CODE, 'return both / cond;') },
};
export const LINES = L;
export const CODE_FOR_TEST = true;

const fact = (n: number): bigint => { let f = 1n; for (let i = 2n; i <= BigInt(n); i++) f *= i; return f; };
const big = (b: bigint) => b.toString();

export function traceCounting(n: number, r: number): VizTrace {
  need(Number.isInteger(n) && n >= 0 && n <= 20, 'n must be a whole number from 0 to 20 (larger values do not fit exactly)');
  need(Number.isInteger(r) && r >= 0 && r <= n, `r must be a whole number from 0 to n (${n})`);
  const s = new Steps();
  const perm = fact(n) / fact(n - r);
  let comb = 1n;
  for (let i = 1n; i <= BigInt(r); i++) comb = (comb * (BigInt(n) - BigInt(r) + i)) / i;
  const rep = BigInt(n) ** BigInt(r);
  const combRep = (() => { let c = 1n; const nn = BigInt(n + r - 1); for (let i = 1n; i <= BigInt(r); i++) c = (c * (nn - BigInt(r) + i)) / i; return c; })();
  const pascal = Array.from({ length: n + 1 }, (_, k) => { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return Math.round(c); });
  const plot = { kind: 'bars' as const, labels: pascal.map((_, k) => String(k)), values: pascal, highlight: [r] };
  s.add(L.counting.fact, `${n}! = ${big(fact(n))} and ${n - r}! = ${big(fact(n - r))}`, `A factorial multiplies all whole numbers up to n: ${n}! = ${big(fact(n))}. ${n - r}! = ${big(fact(n - r))}. These count the ways to line things up in order.`, { results: [row(`${n}!`, big(fact(n)))] });
  s.add(L.counting.perm, `Permutations: ${n}P${r} = ${big(perm)}`, `When order matters, choose r = ${r} of n = ${n} in a row: n! ÷ (n − r)! = ${big(fact(n))} ÷ ${big(fact(n - r))} = ${big(perm)}. (First pick has ${n} options, the next ${Math.max(n - 1, 0)}, and so on, ${r} times.)`, { results: [row(`${n}P${r} (order matters)`, big(perm))] });
  s.add(L.counting.comb, `Combinations: ${n}C${r} = ${big(comb)}`, `When order does not matter, divide the permutations by the ${big(fact(r))} ways to reorder the chosen ${r}: ${big(perm)} ÷ ${big(fact(r))} = ${big(comb)}. This is the number in row ${n}, position ${r} of Pascal's triangle (the highlighted bar).`, { plot, results: [row(`${n}C${r} (order ignored)`, big(comb))] });
  s.add(L.counting.rep, `With repetition: ${n}^${r} = ${big(rep)}`, `If each pick can be repeated and order matters, there are n^r = ${n}^${r} = ${big(rep)} sequences. If repeats are allowed but order does not matter, there are C(n + r − 1, r) = ${big(combRep)} choices.`, { results: [row(`${n}^${r} (repeat, ordered)`, big(rep)), row(`C(${n + r - 1}, ${r}) (repeat, unordered)`, big(combRep))] });
  return s.finish(`${n}P${r} = ${big(perm)}, ${n}C${r} = ${big(comb)}, ${n}^${r} = ${big(rep)}`, { perm: Number(perm), comb: Number(comb), rep: Number(rep), combRep: Number(combRep) });
}

export function traceBayes(prior: number, sens: number, fpr: number): VizTrace {
  for (const [v, name] of [[prior, 'P(A)'], [sens, 'P(B | A)'], [fpr, 'P(B | not A)']] as const) need(v >= 0 && v <= 1, `${name} must be a probability from 0 to 1`);
  const joint = prior * sens, other = (1 - prior) * fpr, ev = joint + other;
  need(ev > 0, 'P(B) is 0, so P(A | B) is undefined: B can never happen with these numbers');
  const post = joint / ev;
  const s = new Steps();
  const bars = (vals: number[], extra?: number[]) => ({ kind: 'bars' as const, labels: ['P(A)', 'P(A | B)'], values: vals, extra });
  s.add(undefined, 'Start from the prior', `Before seeing B, the probability of A is the prior P(A) = ${fmt(prior)}. B happens with probability ${fmt(sens)} if A is true and ${fmt(fpr)} if A is false. Bayes' theorem turns this into P(A | B).`, { plot: bars([prior, 0]), results: [row('Prior P(A)', fmt(prior))] });
  s.add(L.bayes.joint, `P(A and B) = ${fmt(prior)} × ${fmt(sens)} = ${fmt(joint)}`, `The chance of A and then B is P(A) × P(B | A) = ${fmt(prior)} × ${fmt(sens)} = ${fmt(joint)}.`, { results: [row('P(A and B)', fmt(joint))] });
  s.add(L.bayes.other, `P(not A and B) = ${fmt(1 - prior)} × ${fmt(fpr)} = ${fmt(other)}`, `B can also happen without A: P(not A) × P(B | not A) = ${fmt(1 - prior)} × ${fmt(fpr)} = ${fmt(other)}.`, { results: [row('P(not A and B)', fmt(other))] });
  s.add(L.bayes.evidence, `P(B) = ${fmt(joint)} + ${fmt(other)} = ${fmt(ev)}`, `By the law of total probability, B happens either with A or without A: P(B) = ${fmt(ev)}.`, { results: [row('Evidence P(B)', fmt(ev))] });
  s.add(L.bayes.post, `P(A | B) = ${fmt(joint)} ÷ ${fmt(ev)} = ${fmt(post)}`, `Among all the ways B can happen, the share that come with A is P(A and B) ÷ P(B) = ${fmt(post)}. ${post > prior ? 'Seeing B raised the probability of A.' : post < prior ? 'Seeing B lowered the probability of A.' : 'B tells us nothing about A.'}`, { plot: bars([prior, post]), results: [row('Posterior P(A | B)', fmt(post))] });
  addTreeStep(s, `A ${prior}\n  B ${sens}\n  not B ${1 - sens}\nnot A ${1 - prior}\n  B ${fpr}\n  not B ${1 - fpr}`, 'The same problem by counting: split everyone by A, then by B. P(A | B) is the people with A and B divided by all the people with B.', (nd) => nd.map((x, i) => (x.label === 'B' && nd[x.parent].label === 'A' ? i : -1)).filter((i) => i >= 0));
  return s.finish(`P(B) = ${fmt(ev)}, P(A | B) = ${fmt(post)} (prior was ${fmt(prior)})`, { evidence: ev, posterior: post });
}

export function traceJoint(table: readonly (readonly number[])[]): VizTrace {
  need(table.length >= 2 && table.length <= 4, 'Use 2 to 4 rows');
  const C = table[0].length;
  need(C >= 2 && C <= 4, 'Use 2 to 4 columns');
  need(table.every((r) => r.length === C), 'Every row needs the same number of columns');
  need(table.flat().every((x) => Number.isFinite(x) && x >= 0 && x <= 1e6), 'Entries must be non-negative numbers');
  const total = sumOf(table.flat());
  need(total > 0, 'The table is all zeros');
  const R = table.length;
  const p = table.map((r) => r.map((x) => x / total));
  const rows = p.map((r) => sumOf(r));
  const cols = Array.from({ length: C }, (_, b) => sumOf(p.map((r) => r[b])));
  const gaps = p.map((r, a) => r.map((x, b) => Math.abs(x - rows[a] * cols[b])));
  const gap = Math.max(...gaps.flat());
  const independent = gap < 1e-9;
  const s = new Steps();
  const head = ['', ...Array.from({ length: C }, (_, b) => `B${b + 1}`), 'row total'];
  const mk = (cells: number[][], withTotals: boolean) => ({ headers: head, rows: cells.map((r, a) => [`A${a + 1}`, ...r.map(fmt), ...(withTotals ? [fmt(rows[a])] : [''])]).concat(withTotals ? [['column total', ...cols.map(fmt), '1']] : []) });
  const flat = p.flat();
  const plot = { kind: 'bars' as const, labels: flat.map((_, i) => `A${Math.floor(i / C) + 1}B${(i % C) + 1}`), values: flat };
  s.add(L.joint.total, `Total = ${fmt(total)}`, `Add every cell: ${fmt(total)}. ${Math.abs(total - 1) < 1e-9 ? 'The cells already sum to 1, so they are probabilities.' : 'Dividing each cell by this total turns counts into joint probabilities P(Aᵢ and Bⱼ).'}`, { table: mk(p, false), plot, results: [row('Total', fmt(total))] });
  s.add(L.joint.rows, 'Marginal probabilities', `Add along each row to get P(Aᵢ) (${rows.map(fmt).join(', ')}) and down each column to get P(Bⱼ) (${cols.map(fmt).join(', ')}). They are called marginal because they sit in the margins of the table.`, { table: mk(p, true), results: rows.map((x, a) => row(`P(A${a + 1})`, fmt(x))).concat(cols.map((x, b) => row(`P(B${b + 1})`, fmt(x)))) });
  const cond = p.map((r, a) => r.map((x) => (rows[a] > 0 ? x / rows[a] : 0)));
  s.add(undefined, 'Conditional probabilities P(B | A)', `Divide each cell by its row total: P(Bⱼ | Aᵢ) = P(Aᵢ and Bⱼ) ÷ P(Aᵢ). Each row now sums to 1. If the rows were all the same, knowing A would tell us nothing about B.`, { table: { headers: ['', ...Array.from({ length: C }, (_, b) => `P(B${b + 1} | A)`)], rows: cond.map((r, a) => [`A${a + 1}`, ...r.map(fmt)]) } });
  const worst = gaps.flat().indexOf(gap);
  s.add(L.joint.gap, independent ? 'Independent: every cell equals its row × column' : `Not independent: largest gap ${fmt(gap)}`, independent ? 'For independent events P(A and B) = P(A) × P(B) in every cell, and that holds here, so A and B are independent.' : `Independent events would have P(A and B) = P(A) × P(B) in every cell. The cell A${Math.floor(worst / C) + 1}B${(worst % C) + 1} differs by ${fmt(gap)} (joint ${fmt(flat[worst])} versus ${fmt(rows[Math.floor(worst / C)] * cols[worst % C])}), so A and B are dependent.`, { table: { headers: ['', ...Array.from({ length: C }, (_, b) => `B${b + 1}: joint vs product`)], rows: p.map((r, a) => [`A${a + 1}`, ...r.map((x, b) => `${fmt(x)} vs ${fmt(rows[a] * cols[b])}`)]), highlight: independent ? [] : [Math.floor(worst / C)] }, results: [row('Largest gap', fmt(gap)), row('Independent?', independent ? 'yes' : 'no')] });
  void R;
  if (R * C + R <= 20) addTreeStep(s, p.map((r, a) => `Row ${a + 1} ${rows[a]}\n${r.map((x, b) => `  Col ${b + 1} ${rows[a] > 0 ? x / rows[a] : 1 / C}`).join('\n')}`).join('\n'), 'The table as a tree: split by row (A), then by column (B). The final counts are the table cells scaled to 100,000 people.');
  return s.finish(independent ? 'The events are independent' : `The events are dependent (largest gap ${fmt(gap)})`, { gap, independent: independent ? 1 : 0, total });
}

export function traceExpectation(x: readonly number[], p: readonly number[]): VizTrace {
  need(x.length >= 2 && x.length <= 12, 'Enter 2 to 12 values');
  need(x.length === p.length, `There are ${x.length} values but ${p.length} probabilities`);
  need(p.every((v) => v >= 0 && v <= 1), 'Each probability must be from 0 to 1');
  const tot = sumOf(p);
  need(Math.abs(tot - 1) < 1e-6, `The probabilities add up to ${fmt(tot)}, they must add up to 1`);
  const ex = sumOf(x.map((v, i) => v * p[i])), ex2 = sumOf(x.map((v, i) => v * v * p[i]));
  const v = ex2 - ex * ex, sd = Math.sqrt(Math.max(v, 0));
  const s = new Steps();
  const plot = { kind: 'bars' as const, labels: x.map(fmt), values: [...p] };
  s.add(undefined, 'The distribution', `X takes the value ${x.map(fmt).join(', ')} with probabilities ${p.map(fmt).join(', ')}. The probabilities add up to 1, so this is a valid distribution.`, { plot, table: { headers: ['x', 'P(x)', 'x · P(x)', 'x² · P(x)'], rows: x.map((v2, i) => [fmt(v2), fmt(p[i]), fmt(v2 * p[i]), fmt(v2 * v2 * p[i])]) } });
  s.add(L.expectation.ex, `E[X] = ${fmt(ex)}`, `The expected value is the probability-weighted average: Σ x · P(x) = ${x.map((v2, i) => `${fmt(v2)}·${fmt(p[i])}`).join(' + ')} = ${fmt(ex)}. It is the long-run average, not necessarily a value X can take.`, { results: [row('E[X]', fmt(ex))] });
  s.add(L.expectation.ex2, `E[X²] = ${fmt(ex2)}`, `Square each value before weighting: Σ x² · P(x) = ${fmt(ex2)}.`, { results: [row('E[X²]', fmt(ex2))] });
  s.add(L.expectation.var, `Var(X) = ${fmt(ex2)} − ${fmt(ex)}² = ${fmt(v)}`, `Variance = E[X²] − (E[X])² = ${fmt(ex2)} − ${fmt(ex * ex)} = ${fmt(v)}.`, { results: [row('Var(X)', fmt(v))] });
  s.add(L.expectation.sd, `SD = √${fmt(v)} = ${fmt(sd)}`, `The standard deviation is the square root of the variance: ${fmt(sd)}. For a game, E[X] is the average win per play and SD is how much results swing around it.`, { results: [row('SD', fmt(sd))] });
  if (x.length <= 12) addTreeStep(s, x.map((v, i) => `x=${v} ${p[i]}`).join('\n'), 'The distribution as a tree: how many of 100,000 trials give each value of X. Multiply each value by its count and divide by 100,000 to get E[X].');
  return s.finish(`E[X] = ${fmt(ex)}, Var(X) = ${fmt(v)}, SD = ${fmt(sd)}`, { mean: ex, variance: v, sd });
}

// ---------------- Frequency tree (a population of 100,000) ----------------
export interface TNode { label: string; p: number; depth: number; parent: number; count: number; kids: number[] }
export function parseProb(t: string, what: string): number {
  const s = t.trim();
  let v: number;
  if (/^[\d.]+%$/.test(s)) v = Number(s.slice(0, -1)) / 100;
  else if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); v = b === 0 ? NaN : a / b; }
  else v = Number(s);
  if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error(`${what}: "${s}" is not a probability (use 0.25, 25% or 1/4)`);
  return v;
}
/** Parse an indented tree: one node per line, "label probability"; children are indented under their parent. */
export function parseTree(text: string, base: number): TNode[] {
  const nodes: TNode[] = [{ label: 'Population', p: 1, depth: 0, parent: -1, count: base, kids: [] }];
  const stack: { indent: number; idx: number }[] = [{ indent: -1, idx: 0 }];
  const lines = text.replace(/\t/g, '  ').split('\n').filter((l) => l.trim());
  need(lines.length >= 2, 'Write at least two branches, one per line');
  need(lines.length <= 30, 'Use at most 30 branches');
  for (const raw of lines) {
    const indent = raw.length - raw.trimStart().length, parts = raw.trim().split(/\s+/);
    need(parts.length >= 2, `"${raw.trim()}": write a label and then its probability, for example "Disease 0.01"`);
    const label = parts.slice(0, -1).join(' '), p = parseProb(parts[parts.length - 1], label);
    while (stack[stack.length - 1].indent >= indent) stack.pop();
    const par = stack[stack.length - 1].idx, depth = nodes[par].depth + 1;
    need(depth <= 3, 'Use at most 3 levels of branches');
    need(!(indent > 0 && stack.length === 1), 'The first line must not be indented');
    nodes.push({ label, p, depth, parent: par, count: nodes[par].count * p, kids: [] });
    nodes[par].kids.push(nodes.length - 1);
    stack.push({ indent, idx: nodes.length - 1 });
  }
  for (const n of nodes) if (n.kids.length) {
    const tot = n.kids.reduce((t, k) => t + nodes[k].p, 0);
    need(Math.abs(tot - 1) < 1e-6, `The branches under "${n.parent < 0 ? 'the top' : n.label}" add up to ${fmt(tot)}, they must add up to 1`);
  }
  need(nodes.filter((n) => !n.kids.length).length <= 16, 'Use at most 16 final branches');
  return nodes;
}
const pathOf = (nodes: TNode[], i: number): string[] => { const o: string[] = []; for (let k = i; k > 0; k = nodes[k].parent) o.unshift(nodes[k].label); return o; };
const cnt = (x: number) => (Math.abs(x - Math.round(x)) < 1e-6 ? Math.round(x).toLocaleString('en-US') : x.toLocaleString('en-US', { maximumFractionDigits: 2 }));
export { cnt as treeCount };
const labs = (t: string) => t.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

export function treeAnswer(nodes: TNode[], find: string[], given: string[]) {
  const leaves = nodes.map((_, i) => i).filter((i) => i > 0 && !nodes[i].kids.length);
  const has = (i: number, ls: string[]) => { const p = pathOf(nodes, i).map((x) => x.toLowerCase()); return ls.every((l) => p.includes(l)); };
  let both = 0, cond = 0;
  for (const i of leaves) if (has(i, given)) { cond += nodes[i].count; if (has(i, find)) both += nodes[i].count; }
  return { both, cond, leaves, has };
}

/** Draw a frequency tree: columns by depth, final branches spread down the page, counts inside the boxes. */
function treePlot(nodes: TNode[], base: number, upTo: number, active: number[] = []): Plot {
  const ys: number[] = new Array(nodes.length).fill(0);
  nodes.map((_, i) => i).filter((i) => i > 0 && !nodes[i].kids.length).forEach((i, k) => { ys[i] = 40 + k * 54; });
  for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i].kids.length) ys[i] = (ys[nodes[i].kids[0]] + ys[nodes[i].kids[nodes[i].kids.length - 1]]) / 2;
  const maxD = Math.max(...nodes.map((n) => n.depth)), colW = maxD ? 500 / maxD : 0;
  const short = (s: string) => (s.length > 9 ? `${s.slice(0, 8)}…` : s);
  const keep = nodes.map((n, i) => (n.depth <= upTo ? i : -1)).filter((k) => k >= 0), idx = new Map(keep.map((k, j) => [k, j]));
  return { kind: 'graph', nodes: keep.map((i) => ({ label: i === 0 ? String(cnt(base)) : short(nodes[i].label), x: 70 + nodes[i].depth * colW, y: ys[i], note: i === 0 ? 'people' : cnt(nodes[i].count) })), edges: keep.filter((i) => i > 0).map((i) => ({ from: idx.get(nodes[i].parent)!, to: idx.get(i)!, label: fmt(nodes[i].p) })), active: active.flatMap((a) => (idx.has(a) ? [idx.get(a)!] : [])) };
}
/** The same problem as a 100,000-person tree, added as the last step of every probability view. */
function addTreeStep(s: Steps, text: string, why: string, active: (nodes: TNode[]) => number[] = () => []) {
  const base = 100000, nodes = parseTree(text, base), maxD = Math.max(...nodes.map((n) => n.depth));
  s.add(undefined, 'Frequency tree (100,000 people)', `${why} Each box is a number of people out of ${cnt(base)}: parent count × branch probability.`, { plot: treePlot(nodes, base, maxD, active(nodes)), table: { headers: ['Final branch', 'People'], rows: nodes.map((_, i) => i).filter((i) => i > 0 && !nodes[i].kids.length).map((i) => [pathOf(nodes, i).join(' → '), cnt(nodes[i].count)]) } });
}

export function traceTree(text: string, baseText: string, findText: string, givenText: string): VizTrace {
  const base = num(baseText, 'Population');
  need(Number.isInteger(base) && base >= 100 && base <= 1e9, 'Population must be a whole number from 100 to 1,000,000,000');
  const nodes = parseTree(text, base), find = labs(findText), given = labs(givenText);
  need(find.length > 0, 'Write what to find, for example "Disease"');
  const known = new Set(nodes.map((n) => n.label.toLowerCase()));
  for (const l of [...find, ...given]) need(known.has(l), `"${l}" is not a label in the tree`);
  const { both, cond, leaves, has } = treeAnswer(nodes, find, given);
  need(cond > 0, 'No branch matches the "given" labels, so the condition can never happen');
  const post = both / cond;
  const maxD = Math.max(...nodes.map((n) => n.depth));
  const plotOf = (upTo: number, active: number[] = []): Plot => treePlot(nodes, base, upTo, active);
  const s = new Steps();
  s.add(undefined, `Start with ${cnt(base)} people`, `Imagine a population of ${cnt(base)}. Every branch splits the group above it in proportion to its probability, so each box shows how many people are on that branch. Working with whole people instead of fractions turns probability into counting.`, { plot: plotOf(0), results: [row('Population', cnt(base))] });
  for (let d = 1; d <= maxD; d++) {
    const lv = nodes.map((_, i) => i).filter((i) => nodes[i].depth === d);
    s.add(L.tree.count, `Level ${d}: split by probability`, `Each group is multiplied by its branch probability: count = parent count × probability. ${lv.slice(0, 3).map((i) => `${cnt(nodes[nodes[i].parent].count)} × ${fmt(nodes[i].p)} = ${cnt(nodes[i].count)} (${nodes[i].label})`).join('; ')}${lv.length > 3 ? '; …' : ''}.`, { plot: plotOf(d, lv), results: lv.map((i) => row(pathOf(nodes, i).join(' → '), cnt(nodes[i].count))) });
  }
  const ends = leaves.map((i) => i);
  const gl = leaves.filter((i) => has(i, given)), bl = gl.filter((i) => has(i, find));
  s.add(L.tree.cond, given.length ? `People with "${givenText.trim()}": ${cnt(cond)}` : `Everyone: ${cnt(cond)}`, given.length ? `The condition restricts attention to the final branches whose path contains ${given.map((g) => `"${g}"`).join(' and ')}. Adding their counts gives ${cnt(cond)} people. Everyone else is ignored.` : `With no condition, every final branch counts: ${cnt(cond)} people.`, { plot: plotOf(maxD, gl), table: { headers: ['Final branch', 'Count', 'Matches the condition'], rows: ends.map((i) => [pathOf(nodes, i).join(' → '), cnt(nodes[i].count), has(i, given) ? 'yes' : 'no']), highlight: gl.map((i) => ends.indexOf(i)) }, results: [row('Given', cnt(cond))] });
  s.add(L.tree.both, `Of those, with "${findText.trim()}": ${cnt(both)}`, `Among the people who satisfy the condition, count those whose path also contains ${find.map((g) => `"${g}"`).join(' and ')}: ${cnt(both)}.`, { plot: plotOf(maxD, bl), results: [row('Find and given', cnt(both))] });
  const answer = `P(${findText.trim()}${given.length ? ` | ${givenText.trim()}` : ''}) = ${cnt(both)} ÷ ${cnt(cond)} = ${fmt(post)}`;
  s.add(L.tree.ratio, answer, `Probability is a share of the people: ${cnt(both)} out of ${cnt(cond)} is ${fmt(post)} (${(post * 100).toPrecision(4)}%). This is Bayes' theorem done by counting instead of by formula.`, { plot: plotOf(maxD, bl), results: [row('Probability', fmt(post))] });
  return s.finish(answer, { count: both, given: cond, probability: post });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<ProbId, AlgoInfo>> = {
  counting: info('Permutations and combinations', 'How many ways can you pick r things out of n?', 'Order matters: nPr = n! ÷ (n − r)!. Order ignored: nCr = n! ÷ (r! (n − r)!). Repeats allowed: nʳ ordered.', 'nCr = nPr ÷ r!, and nCr = nC(n − r).', 'Using permutations when the order of the chosen items does not matter.', 'O(r)', 'O(1)', COUNTING_CODE),
  bayes: info("Bayes' theorem", 'Update the probability of A after seeing evidence B.', 'P(A | B) = P(B | A) P(A) ÷ P(B), with P(B) = P(B | A) P(A) + P(B | not A) P(not A).', 'Rare events stay unlikely even after a positive test: check the prior.', 'Swapping P(A | B) and P(B | A) (the base-rate fallacy).', 'O(1)', 'O(1)', BAYES_CODE),
  joint: info('Joint and marginal tables', 'From a table of counts find marginal and conditional probabilities and test independence.', 'P(A) is a row total, P(B) a column total. A and B are independent when P(A and B) = P(A) P(B) in every cell.', 'Independent means every row of P(B | A) is the same.', 'Checking only one cell, or comparing counts instead of probabilities.', 'O(R·C)', 'O(R·C)', JOINT_CODE),
  tree: info('Frequency tree (100,000 people)', 'Solve conditional, joint and Bayes problems by counting people on a tree.', 'Split a population of 100,000 along the branches: count = parent count × branch probability. P(A | B) = people with A and B ÷ people with B.', 'Add up the final branches that match the condition, then take a ratio. No formula needed.', 'Giving branch probabilities that do not add up to 1 under the same parent, or using P(B | A) where P(A | B) is needed.', 'O(nodes)', 'O(nodes)', TREE_CODE),
  expectation: info('Expected value and variance', 'The average and spread of a random variable with a known distribution.', 'E[X] = Σ x P(x). Var(X) = E[X²] − (E[X])². SD = √Var.', 'E[aX + b] = a E[X] + b and Var(aX + b) = a² Var(X).', 'Forgetting to square E[X] in the variance, or probabilities that do not add up to 1.', 'O(n)', 'O(1)', EXPECTATION_CODE),
};

export const CONFIG: PageConfig<ProbId> = {
  title: 'Probability',
  intro: 'Counting arrangements, updating beliefs with Bayes\' theorem, reading joint tables and finding expected values, one step at a time.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'n', label: 'n', hint: '0 to 20', initial: '5', for: ['counting'] },
    { key: 'r', label: 'r', hint: '0 to n', initial: '2', for: ['counting'] },
    { key: 'prior', label: 'P(A)', hint: 'prior probability', initial: '0.01', for: ['bayes'] },
    { key: 'sens', label: 'P(B | A)', hint: 'for example test sensitivity', initial: '0.95', for: ['bayes'] },
    { key: 'fpr', label: 'P(B | not A)', hint: 'for example false positive rate', initial: '0.05', for: ['bayes'] },
    { key: 'table', label: 'Table', hint: 'one row per line, 2 to 4 rows and columns, counts or probabilities', initial: '20 30\n10 40', multiline: true, rows: 3, for: ['joint'] },
    { key: 'tree', label: 'Tree', hint: 'one branch per line as "label probability"; indent children by two spaces; probabilities under one parent add up to 1', initial: 'Disease 0.01\n  Positive 0.95\n  Negative 0.05\nHealthy 0.99\n  Positive 0.05\n  Negative 0.95', multiline: true, rows: 8, for: ['tree'] },
    { key: 'base', label: 'Population', hint: 'starting number of people', initial: '100000', for: ['tree'] },
    { key: 'find', label: 'Find', hint: 'label(s) to look for, separated by commas', initial: 'Disease', for: ['tree'] },
    { key: 'given', label: 'Given', hint: 'label(s) that are known to be true (leave empty for none)', initial: 'Positive', for: ['tree'] },
    { key: 'xs', label: 'Values x', hint: 'separated by commas', initial: '0, 1, 2, 3', for: ['expectation'] },
    { key: 'ps', label: 'Probabilities', hint: 'must add up to 1', initial: '0.1, 0.4, 0.3, 0.2', for: ['expectation'] },
  ],
  examples: [
    { label: 'Race podium', id: 'counting', patch: { n: '8', r: '3' } },
    { label: 'Committee', id: 'counting', patch: { n: '10', r: '4' } },
    { label: 'Medical test', id: 'bayes', patch: { prior: '0.01', sens: '0.95', fpr: '0.05' } },
    { label: 'Spam filter', id: 'bayes', patch: { prior: '0.4', sens: '0.7', fpr: '0.1' } },
    { label: 'Dependent', id: 'joint', patch: { table: '20 30\n10 40' } },
    { label: 'Independent', id: 'joint', patch: { table: '12 18\n8 12' } },
    { label: 'Bayes tree', id: 'tree', patch: { tree: 'Disease 0.01\n  Positive 0.95\n  Negative 0.05\nHealthy 0.99\n  Positive 0.05\n  Negative 0.95', find: 'Disease', given: 'Positive' } },
    { label: 'Two machines', id: 'tree', patch: { tree: 'MachineA 0.6\n  Defect 0.02\n  Fine 0.98\nMachineB 0.4\n  Defect 0.05\n  Fine 0.95', find: 'MachineB', given: 'Defect' } },
    { label: 'Fair die', id: 'expectation', patch: { xs: '1, 2, 3, 4, 5, 6', ps: '0.1666666667, 0.1666666667, 0.1666666667, 0.1666666667, 0.1666666667, 0.1666666666' } },
    { label: 'Game payoff', id: 'expectation', patch: { xs: '-5, 0, 10, 50', ps: '0.5, 0.3, 0.15, 0.05' } },
  ],
  run(id, v) {
    switch (id) {
      case 'counting': return traceCounting(num(v.n, 'n'), num(v.r, 'r'));
      case 'bayes': return traceBayes(num(v.prior, 'P(A)'), num(v.sens, 'P(B | A)'), num(v.fpr, 'P(B | not A)'));
      case 'joint': return traceJoint(v.table.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean).map((l) => nums(l, 'the table')));
      case 'tree': return traceTree(v.tree, v.base, v.find, v.given);
      case 'expectation': return traceExpectation(nums(v.xs, 'the values'), nums(v.ps, 'the probabilities'));
    }
  },
};
