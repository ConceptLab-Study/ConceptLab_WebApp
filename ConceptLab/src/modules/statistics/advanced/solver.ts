import { Steps, fmt, fmtP, lineOf, linspace, need, num, nums, row, sumOf, type Plot, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';
import { betaInv, betaPdf, logGamma, normCdf } from '../shared/special';

/** Rank tests, maximum likelihood, Bayesian updating and Markov chains. */
export type AdvId = 'mannwhitney' | 'wilcoxon' | 'mlebern' | 'mlepois' | 'mlenorm' | 'mleexp' | 'bayesupd' | 'markov';
export const IDS: readonly AdvId[] = ['mannwhitney', 'wilcoxon', 'mlebern', 'mlepois', 'mlenorm', 'mleexp', 'bayesupd', 'markov'];

export const MWU_CODE: readonly string[] = [
  'double normalCdf(double x, double mu, double sigma);',
  '',
  'struct Result { double a, b, z, p; };',
  '',
  'Result mannWhitney(const vector<double>& a,',
  '                   const vector<double>& b) {',
  '    int n1 = a.size(), n2 = b.size(), N = n1 + n2;',
  '    vector<pair<double, int>> all;',
  '    for (double v : a) all.push_back({v, 0});',
  '    for (double v : b) all.push_back({v, 1});',
  '    sort(all.begin(), all.end());',
  '    vector<double> rank(N);',
  '    for (int i = 0; i < N; ) {',
  '        int j = i;',
  '        while (j < N && all[j].first == all[i].first) j++;',
  '        for (int k = i; k < j; k++) rank[k] = (i + 1 + j) / 2.0;',
  '        i = j;',
  '    }',
  '    double r1 = 0;',
  '    for (int i = 0; i < N; i++)',
  '        if (all[i].second == 0) r1 += rank[i];',
  '    double u1 = r1 - n1 * (n1 + 1) / 2.0;',
  '    double u2 = (double)n1 * n2 - u1;',
  '    double mu = n1 * n2 / 2.0;',
  '    double sigma = sqrt(n1 * (double)n2 * (N + 1) / 12.0);',
  '    double z = (min(u1, u2) - mu + 0.5) / sigma;',
  '    return {u1, u2, z, min(1.0, 2 * normalCdf(z, 0, 1))};',
  '}',
];
export const WIL_CODE: readonly string[] = [
  'double normalCdf(double x, double mu, double sigma);',
  '',
  'struct Result { double a, b, z, p; };',
  '',
  'Result wilcoxon(const vector<double>& a,',
  '                const vector<double>& b) {',
  '    vector<pair<double, int>> d;   // |difference| and its sign',
  '    for (size_t i = 0; i < a.size(); i++) {',
  '        double x = a[i] - b[i];',
  '        if (x != 0) d.push_back({fabs(x), x > 0 ? 1 : -1});',
  '    }',
  '    int n = d.size();',
  '    sort(d.begin(), d.end());',
  '    double plus = 0, minus = 0;',
  '    for (int i = 0; i < n; ) {',
  '        int j = i;',
  '        while (j < n && d[j].first == d[i].first) j++;',
  '        double rank = (i + 1 + j) / 2.0;',
  '        for (int k = i; k < j; k++)',
  '            (d[k].second > 0 ? plus : minus) += rank;',
  '        i = j;',
  '    }',
  '    double mu = n * (n + 1) / 4.0;',
  '    double sigma = sqrt(n * (n + 1.0) * (2 * n + 1) / 24.0);',
  '    double z = (min(plus, minus) - mu + 0.5) / sigma;',
  '    return {plus, minus, z, min(1.0, 2 * normalCdf(z, 0, 1))};',
  '}',
];
export const MLEB_CODE: readonly string[] = [
  '// x[i] is 1 (success) or 0 (failure)',
  'double bernoulliMle(const vector<double>& x) {',
  '    double successes = 0;',
  '    for (double v : x) successes += v;',
  '    return successes / x.size();',
  '}',
  '',
  'double bernoulliLogLik(const vector<double>& x, double p) {',
  '    double ll = 0;',
  '    for (double v : x) ll += v ? log(p) : log(1 - p);',
  '    return ll;',
  '}',
];
export const MLEP_CODE: readonly string[] = [
  'double poissonMle(const vector<double>& x) {',
  '    double total = 0;',
  '    for (double v : x) total += v;',
  '    return total / x.size();',
  '}',
  '',
  'double poissonLogLik(const vector<double>& x, double lambda) {',
  '    double ll = 0;',
  '    for (double v : x)',
  '        ll += v * log(lambda) - lambda - lgamma(v + 1);',
  '    return ll;',
  '}',
];
export const MLEN_CODE: readonly string[] = [
  'struct Normal { double mu, variance; };',
  '',
  'Normal normalMle(const vector<double>& x) {',
  '    int n = x.size();',
  '    double mu = 0, ss = 0;',
  '    for (double v : x) mu += v / n;',
  '    for (double v : x) ss += (v - mu) * (v - mu);',
  '    return {mu, ss / n};          // divide by n, not n - 1',
  '}',
  '',
  'double normalLogLik(const vector<double>& x,',
  '                    double mu, double var) {',
  '    double ll = 0;',
  '    for (double v : x)',
  '        ll += -0.5 * log(2 * M_PI * var)',
  '              - (v - mu) * (v - mu) / (2 * var);',
  '    return ll;',
  '}',
];
export const MLEE_CODE: readonly string[] = [
  'double exponentialMle(const vector<double>& x) {',
  '    double total = 0;',
  '    for (double v : x) total += v;',
  '    return x.size() / total;      // 1 / sample mean',
  '}',
  '',
  'double exponentialLogLik(const vector<double>& x, double lambda) {',
  '    double ll = 0;',
  '    for (double v : x) ll += log(lambda) - lambda * v;',
  '    return ll;',
  '}',
];
export const BAYES_CODE: readonly string[] = [
  'double betaInv(double p, double a, double b);   // quantile',
  '',
  'struct Posterior { double a, b, mean, mode, low, high; };',
  '',
  'Posterior updateBeta(double a, double b, int x, int n,',
  '                     double level) {',
  '    double a2 = a + x, b2 = b + n - x;',
  '    double mean = a2 / (a2 + b2);',
  '    double mode = NAN;',
  '    if (a2 > 1 && b2 > 1) mode = (a2 - 1) / (a2 + b2 - 2);',
  '    double tail = (1 - level) / 2;',
  '    double low = betaInv(tail, a2, b2);',
  '    double high = betaInv(1 - tail, a2, b2);',
  '    return {a2, b2, mean, mode, low, high};',
  '}',
];
export const MARKOV_CODE: readonly string[] = [
  'typedef vector<vector<double>> Matrix;',
  '',
  'vector<double> step(const vector<double>& d, const Matrix& P) {',
  '    int k = d.size();',
  '    vector<double> next(k, 0);',
  '    for (int i = 0; i < k; i++)',
  '        for (int j = 0; j < k; j++) next[j] += d[i] * P[i][j];',
  '    return next;',
  '}',
  '',
  'vector<double> afterSteps(vector<double> d, const Matrix& P,',
  '                           int n) {',
  '    for (int s = 0; s < n; s++) d = step(d, P);',
  '    return d;',
  '}',
  '',
  '// stationary pi: pi P = pi and the entries add up to 1',
  'vector<double> stationary(const Matrix& P) {',
  '    int k = P.size();',
  '    Matrix a(k, vector<double>(k + 1, 0));',
  '    for (int j = 0; j < k - 1; j++)',
  '        for (int i = 0; i < k; i++) a[j][i] = P[i][j] - (i == j);',
  '    for (int i = 0; i <= k; i++) a[k - 1][i] = 1;',
  '    for (int c = 0; c < k; c++) {',
  '        int best = c;',
  '        for (int r = c + 1; r < k; r++)',
  '            if (fabs(a[r][c]) > fabs(a[best][c])) best = r;',
  '        swap(a[c], a[best]);',
  '        for (int r = 0; r < k; r++) {',
  '            if (r == c) continue;',
  '            double f = a[r][c] / a[c][c];',
  '            for (int j = c; j <= k; j++) a[r][j] -= f * a[c][j];',
  '        }',
  '    }',
  '    vector<double> pi(k);',
  '    for (int i = 0; i < k; i++) pi[i] = a[i][k] / a[i][i];',
  '    return pi;',
  '}',
];
export const CODE: Readonly<Record<AdvId, readonly string[]>> = { mannwhitney: MWU_CODE, wilcoxon: WIL_CODE, mlebern: MLEB_CODE, mlepois: MLEP_CODE, mlenorm: MLEN_CODE, mleexp: MLEE_CODE, bayesupd: BAYES_CODE, markov: MARKOV_CODE };
export const LINES = {
  mannwhitney: { sortRank: lineOf(MWU_CODE, 'sort(all.begin()'), ties: lineOf(MWU_CODE, 'rank[k] = '), r1: lineOf(MWU_CODE, 'r1 += rank[i];'), u: lineOf(MWU_CODE, 'double u1 = '), mu: lineOf(MWU_CODE, 'double sigma = '), z: lineOf(MWU_CODE, 'double z = '), p: lineOf(MWU_CODE, 'return {u1') },
  wilcoxon: { diff: lineOf(WIL_CODE, 'double x = a[i] - b[i];'), sortRank: lineOf(WIL_CODE, 'sort(d.begin()'), ranks: lineOf(WIL_CODE, 'double rank = '), sums: lineOf(WIL_CODE, '(d[k].second > 0'), mu: lineOf(WIL_CODE, 'double sigma = '), z: lineOf(WIL_CODE, 'double z = '), p: lineOf(WIL_CODE, 'return {plus') },
  mlebern: { count: lineOf(MLEB_CODE, 'successes += v;'), mle: lineOf(MLEB_CODE, 'return successes / x.size();'), ll: lineOf(MLEB_CODE, 'll += v ? log(p)') },
  mlepois: { total: lineOf(MLEP_CODE, 'total += v;'), mle: lineOf(MLEP_CODE, 'return total / x.size();'), ll: lineOf(MLEP_CODE, 'll += v * log(lambda)') },
  mlenorm: { mu: lineOf(MLEN_CODE, 'mu += v / n;'), ss: lineOf(MLEN_CODE, 'ss += (v - mu)'), mle: lineOf(MLEN_CODE, 'return {mu, ss / n};'), ll: lineOf(MLEN_CODE, 'll += -0.5') },
  mleexp: { total: lineOf(MLEE_CODE, 'total += v;'), mle: lineOf(MLEE_CODE, 'return x.size() / total;'), ll: lineOf(MLEE_CODE, 'll += log(lambda)') },
  bayesupd: { post: lineOf(BAYES_CODE, 'double a2 = '), mean: lineOf(BAYES_CODE, 'double mean = '), mode: lineOf(BAYES_CODE, 'if (a2 > 1'), tail: lineOf(BAYES_CODE, 'double tail = '), low: lineOf(BAYES_CODE, 'double low = '), high: lineOf(BAYES_CODE, 'double high = ') },
  markov: { step: lineOf(MARKOV_CODE, 'next[j] += d[i]'), after: lineOf(MARKOV_CODE, 'd = step(d, P);'), eqs: lineOf(MARKOV_CODE, 'a[j][i] = P[i][j]'), sum: lineOf(MARKOV_CODE, 'a[k - 1][i] = 1;'), elim: lineOf(MARKOV_CODE, 'a[r][j] -= f'), pi: lineOf(MARKOV_CODE, 'pi[i] = a[i][k]') },
} as const;

const mean = (v: readonly number[]) => sumOf(v) / v.length;
const sig = (p: number) => (p < 0.05 ? 'significant at the 5% level' : 'not significant at the 5% level');

/** Mid-ranks of values already sorted ascending: tied values share the average of their positions. */
export function midRanks(sorted: readonly number[]): number[] {
  const rank = new Array<number>(sorted.length);
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j < sorted.length && sorted[j] === sorted[i]) j++;
    for (let k = i; k < j; k++) rank[k] = (i + 1 + j) / 2;
    i = j;
  }
  return rank;
}

export function traceMannWhitney(v: Readonly<Record<string, string>>): VizTrace {
  const a = nums(v.a, 'sample A'), b = nums(v.b, 'sample B'), n1 = a.length, n2 = b.length, N = n1 + n2;
  need(n1 >= 3 && n2 >= 3 && N <= 80, 'Each sample needs at least 3 values (80 in total at most)');
  const all = [...a.map((x) => ({ x, g: 0 })), ...b.map((x) => ({ x, g: 1 }))].sort((p, q) => p.x - q.x || p.g - q.g);
  need(all[0].x !== all[N - 1].x, 'All values are equal, so there are no ranks to compare');
  const rank = midRanks(all.map((o) => o.x)), L = LINES.mannwhitney, s = new Steps();
  const tied = new Set(all.map((o) => o.x)).size < N;
  const bars = (): Plot => ({ kind: 'bars', labels: all.map((o) => fmt(o.x)), values: rank, highlight: all.flatMap((o, i) => (o.g === 0 ? [i] : [])) });
  const tab = { headers: ['Value', 'Sample', 'Rank'], rows: all.map((o, i) => [fmt(o.x), o.g === 0 ? 'A' : 'B', fmt(rank[i])]) };
  s.add(L.sortRank, `Rank all ${N} values together`, `Mix both samples and sort them. The smallest gets rank 1. ${tied ? 'Tied values share the average of the ranks they cover (a mid-rank).' : 'There are no ties here.'} If the samples came from the same population, the ranks of A would be spread evenly through the list.`, { plot: bars(), table: tab, results: [row('n₁ (A)', String(n1)), row('n₂ (B)', String(n2))] });
  if (tied) s.add(L.ties, 'Tied values get mid-ranks', 'For each group of equal values the shared rank is the average of the positions they occupy, for example two values at positions 3 and 4 both get 3.5.', {});
  else s.add(L.ties, 'Assign ranks 1 to N', 'With no ties each value simply gets its position in the sorted list.', {});
  let r1 = 0;
  all.forEach((o, i) => { if (o.g === 0) r1 += rank[i]; });
  s.add(L.r1, `Rank sum of A: R₁ = ${fmt(r1)}`, `Adding the ranks of the values from sample A (the highlighted bars) gives R₁ = ${fmt(r1)}. A very small or very large sum means A sits mostly below or above B.`, { results: [row('R₁', fmt(r1))] });
  const u1 = r1 - (n1 * (n1 + 1)) / 2, u2 = n1 * n2 - u1;
  s.add(L.u, `U₁ = ${fmt(u1)}, U₂ = ${fmt(u2)}`, `U₁ = R₁ − n₁(n₁ + 1) ÷ 2 counts how often a value of A beats a value of B (ties count half). U₂ = n₁n₂ − U₁ = ${fmt(u2)}. The test uses the smaller one, U = ${fmt(Math.min(u1, u2))}.`, { results: [row('U₁', fmt(u1)), row('U₂', fmt(u2)), row('U', fmt(Math.min(u1, u2)))] });
  const mu = (n1 * n2) / 2, sigma = Math.sqrt((n1 * n2 * (N + 1)) / 12);
  s.add(L.mu, `Under H₀: mean ${fmt(mu)}, SD ${fmt(sigma)}`, `If the samples are alike, U has mean n₁n₂ ÷ 2 = ${fmt(mu)} and standard deviation √(n₁n₂(N + 1) ÷ 12) = ${fmt(sigma)}. For samples of about 8 or more the distribution of U is close to normal. (This simple version has no tie correction.)`, { results: [row('Mean of U', fmt(mu)), row('SD of U', fmt(sigma))] });
  const z = (Math.min(u1, u2) - mu + 0.5) / sigma, p = Math.min(1, 2 * normCdf(z));
  s.add(L.z, `z = ${fmt(z)}`, `z = (U − mean + 0.5) ÷ SD = ${fmt(z)}. The 0.5 is a continuity correction because U moves in steps.`, { results: [row('z', fmt(z))] });
  s.add(L.p, `Two-tailed p-value = ${fmtP(p)}`, `p = 2 × P(Z ≤ ${fmt(z)}) = ${fmtP(p)}: ${sig(p)}. The test compares ranks, so it needs no normality assumption and is not thrown off by outliers.`, { results: [row('p-value', fmtP(p))] });
  return s.finish(`U = ${fmt(Math.min(u1, u2))} (U₁ = ${fmt(u1)}), z = ${fmt(z)}, p-value = ${fmtP(p)}: ${p < 0.05 ? 'the samples differ' : 'no significant difference'} at the 5% level`, { u1, u2, u: Math.min(u1, u2), r1, z, p });
}

export function traceWilcoxon(v: Readonly<Record<string, string>>): VizTrace {
  const a = nums(v.a, 'the first sample'), b = nums(v.b, 'the second sample');
  need(a.length === b.length, `The samples have ${a.length} and ${b.length} values; they must pair up`);
  need(a.length >= 3 && a.length <= 60, 'Enter 3 to 60 pairs');
  const diffs = a.map((_, i) => a[i] - b[i]).filter((d) => d !== 0), n = diffs.length, L = LINES.wilcoxon, s = new Steps();
  need(n >= 3, 'At least 3 pairs must differ (pairs with no difference are dropped)');
  const zeros = a.length - n;
  s.add(L.diff, `${n} non-zero differences`, `Subtract each pair: d = A − B. Pairs with d = 0 carry no information and are dropped${zeros ? ` (${zeros} dropped here)` : ' (none here)'}.`, { table: { headers: ['A', 'B', 'd'], rows: a.map((x, i) => [fmt(x), fmt(b[i]), fmt(x - b[i])]) }, results: [row('Pairs used n', String(n))] });
  const items = diffs.map((d) => ({ abs: Math.abs(d), sign: d > 0 ? 1 : -1 })).sort((p, q) => p.abs - q.abs || p.sign - q.sign);
  const rank = midRanks(items.map((o) => o.abs));
  s.add(L.sortRank, 'Sort by |d|', 'Ignore the signs for a moment and sort the differences by size, smallest first.', { table: { headers: ['|d|', 'Sign'], rows: items.map((o) => [fmt(o.abs), o.sign > 0 ? '+' : '−']) } });
  s.add(L.ranks, 'Rank the sizes', 'The smallest |d| gets rank 1. Equal sizes share the average of their positions (mid-ranks).', { plot: { kind: 'bars', labels: items.map((o) => `${o.sign > 0 ? '+' : '−'}${fmt(o.abs)}`), values: rank, highlight: items.flatMap((o, i) => (o.sign > 0 ? [i] : [])) }, table: { headers: ['|d|', 'Sign', 'Rank'], rows: items.map((o, i) => [fmt(o.abs), o.sign > 0 ? '+' : '−', fmt(rank[i])]) } });
  let plus = 0, minus = 0;
  items.forEach((o, i) => { if (o.sign > 0) plus += rank[i]; else minus += rank[i]; });
  s.add(L.sums, `W⁺ = ${fmt(plus)}, W⁻ = ${fmt(minus)}`, `Add the ranks of the positive differences (highlighted) to get W⁺ = ${fmt(plus)} and of the negative ones W⁻ = ${fmt(minus)}. They always add to n(n + 1) ÷ 2 = ${fmt((n * (n + 1)) / 2)}. If A and B are alike the two sums should be close. The test statistic is W = ${fmt(Math.min(plus, minus))}.`, { results: [row('W⁺', fmt(plus)), row('W⁻', fmt(minus)), row('W', fmt(Math.min(plus, minus)))] });
  const mu = (n * (n + 1)) / 4, sigma = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24);
  s.add(L.mu, `Under H₀: mean ${fmt(mu)}, SD ${fmt(sigma)}`, `If there is no difference, W has mean n(n + 1) ÷ 4 = ${fmt(mu)} and SD √(n(n + 1)(2n + 1) ÷ 24) = ${fmt(sigma)} (normal approximation, no tie correction).`, { results: [row('Mean of W', fmt(mu)), row('SD of W', fmt(sigma))] });
  const z = (Math.min(plus, minus) - mu + 0.5) / sigma, p = Math.min(1, 2 * normCdf(z));
  s.add(L.z, `z = ${fmt(z)}`, `z = (W − mean + 0.5) ÷ SD = ${fmt(z)}, with a continuity correction.`, { results: [row('z', fmt(z))] });
  s.add(L.p, `Two-tailed p-value = ${fmtP(p)}`, `p = 2 × P(Z ≤ ${fmt(z)}) = ${fmtP(p)}: ${sig(p)}.`, { results: [row('p-value', fmtP(p))] });
  return s.finish(`W = ${fmt(Math.min(plus, minus))} (W⁺ = ${fmt(plus)}, W⁻ = ${fmt(minus)}), z = ${fmt(z)}, p-value = ${fmtP(p)}: ${p < 0.05 ? 'the paired samples differ' : 'no significant difference'} at the 5% level`, { plus, minus, w: Math.min(plus, minus), z, p, n });
}

const logLikPlot = (xs: number[], ys: number[], at: number, label: string): Plot => ({ kind: 'curve', xs, ys, markers: [{ x: at, label, tone: 'a' }] });
const bernLL = (x: readonly number[], p: number) => sumOf(x.map((v) => (v ? (p > 0 ? Math.log(p) : -Infinity) : p < 1 ? Math.log(1 - p) : -Infinity)));
export function traceMleBern(v: Readonly<Record<string, string>>): VizTrace {
  const x = nums(v.bdata, 'the data');
  need(x.length >= 1 && x.length <= 200 && x.every((t) => t === 0 || t === 1), 'Enter 1 to 200 values, each 0 or 1');
  const L = LINES.mlebern, n = x.length, k = sumOf(x), p = k / n, s = new Steps();
  s.add(L.count, `${k} successes in ${n} trials`, `Each value is 1 (success) or 0 (failure). The likelihood of the data for a success probability p is p^${k} × (1 − p)^${n - k}; the log-likelihood is ${k}·ln p + ${n - k}·ln(1 − p).`, { results: [row('n', String(n)), row('Successes', String(k))] });
  const xs = linspace(0.005, 0.995, 120);
  s.add(L.mle, `p̂ = ${k} ÷ ${n} = ${fmt(p)}`, `The log-likelihood curve peaks at the maximum likelihood estimate. Setting its slope to 0 gives p̂ = ${k} ÷ ${n} = ${fmt(p)}, the sample proportion.`, { plot: logLikPlot(xs, xs.map((q) => bernLL(x, q)), p, `p̂ = ${fmt(p)}`), results: [row('p̂', fmt(p))] });
  const ll = bernLL(x, p);
  s.add(L.ll, `Log-likelihood at p̂ = ${fmt(ll)}`, `Plugging p̂ back in gives the largest log-likelihood any p can reach: ${fmt(ll)}.`, { results: [row('Max log-likelihood', fmt(ll))] });
  return s.finish(`MLE p̂ = ${fmt(p)}, log-likelihood ${fmt(ll)}`, { p, loglik: ll, n });
}
export function traceMlePois(v: Readonly<Record<string, string>>): VizTrace {
  const x = nums(v.pdata, 'the data');
  need(x.length >= 1 && x.length <= 200 && x.every((t) => Number.isInteger(t) && t >= 0), 'Enter 1 to 200 whole numbers that are 0 or more');
  const L = LINES.mlepois, n = x.length, total = sumOf(x), lam = total / n, s = new Steps();
  need(lam > 0, 'All counts are 0, so λ̂ = 0 and the Poisson model has no curve to draw');
  const ll = (l: number) => sumOf(x.map((t) => t * Math.log(l) - l - logGamma(t + 1)));
  s.add(L.total, `Total count = ${fmt(total)} over ${n} observations`, 'For a Poisson model with rate λ the log-likelihood is Σ(xᵢ ln λ − λ − ln xᵢ!).', { results: [row('n', String(n)), row('Total', fmt(total))] });
  const xs = linspace(Math.max(0.01, lam / 3), lam * 2.2, 120);
  s.add(L.mle, `λ̂ = ${fmt(total)} ÷ ${n} = ${fmt(lam)}`, `Setting the slope of the log-likelihood to 0 gives λ̂ = x̄ = ${fmt(lam)}: the best Poisson rate is the sample mean.`, { plot: logLikPlot(xs, xs.map(ll), lam, `λ̂ = ${fmt(lam)}`), results: [row('λ̂', fmt(lam))] });
  s.add(L.ll, `Log-likelihood at λ̂ = ${fmt(ll(lam))}`, `The highest log-likelihood is ${fmt(ll(lam))}.`, { results: [row('Max log-likelihood', fmt(ll(lam)))] });
  return s.finish(`MLE λ̂ = ${fmt(lam)}, log-likelihood ${fmt(ll(lam))}`, { lambda: lam, loglik: ll(lam), n });
}
export function traceMleNorm(v: Readonly<Record<string, string>>): VizTrace {
  const x = nums(v.ndata, 'the data');
  need(x.length >= 2 && x.length <= 200, 'Enter 2 to 200 values');
  const L = LINES.mlenorm, n = x.length, mu = mean(x), s = new Steps();
  const ss = sumOf(x.map((t) => (t - mu) ** 2)), variance = ss / n;
  need(variance > 0, 'All values are equal, so the variance estimate is 0');
  const ll = (m: number, vr: number) => sumOf(x.map((t) => -0.5 * Math.log(2 * Math.PI * vr) - (t - m) ** 2 / (2 * vr)));
  s.add(L.mu, `μ̂ = ${fmt(mu)}`, `Maximising the normal likelihood over μ gives the sample mean μ̂ = ${fmt(mu)}.`, { plot: { kind: 'curve', xs: linspace(mu - 3 * Math.sqrt(variance), mu + 3 * Math.sqrt(variance), 120), ys: linspace(mu - 3 * Math.sqrt(variance), mu + 3 * Math.sqrt(variance), 120).map((m) => ll(m, variance)), markers: [{ x: mu, label: `μ̂ = ${fmt(mu)}`, tone: 'a' }] }, results: [row('n', String(n)), row('μ̂', fmt(mu))] });
  s.add(L.ss, `Σ(x − μ̂)² = ${fmt(ss)}`, 'The sum of squared distances from the mean is needed for the variance.', { results: [row('Sum of squares', fmt(ss))] });
  s.add(L.mle, `σ̂² = ${fmt(ss)} ÷ ${n} = ${fmt(variance)}`, `Maximising over σ² gives σ̂² = Σ(x − μ̂)² ÷ n = ${fmt(variance)}. This divides by n, so it is slightly smaller than the usual sample variance ${fmt(ss / (n - 1))} that divides by n − 1: the MLE is biased for small n.`, { results: [row('σ̂²', fmt(variance)), row('σ̂', fmt(Math.sqrt(variance))), row('Sample variance (n − 1)', fmt(ss / (n - 1)))] });
  s.add(L.ll, `Log-likelihood at the MLE = ${fmt(ll(mu, variance))}`, `The highest log-likelihood is ${fmt(ll(mu, variance))}.`, { results: [row('Max log-likelihood', fmt(ll(mu, variance)))] });
  return s.finish(`MLE μ̂ = ${fmt(mu)}, σ̂² = ${fmt(variance)} (σ̂ = ${fmt(Math.sqrt(variance))}), log-likelihood ${fmt(ll(mu, variance))}`, { mu, variance, sd: Math.sqrt(variance), loglik: ll(mu, variance), n });
}
export function traceMleExp(v: Readonly<Record<string, string>>): VizTrace {
  const x = nums(v.edata, 'the data');
  need(x.length >= 1 && x.length <= 200 && x.every((t) => t > 0), 'Enter 1 to 200 values that are greater than 0');
  const L = LINES.mleexp, n = x.length, total = sumOf(x), lam = n / total, s = new Steps();
  const ll = (l: number) => n * Math.log(l) - l * total;
  s.add(L.total, `Total = ${fmt(total)} over ${n} values`, 'For an exponential model with rate λ the log-likelihood is n ln λ − λ Σxᵢ.', { results: [row('n', String(n)), row('Σx', fmt(total))] });
  s.add(L.mle, `λ̂ = ${n} ÷ ${fmt(total)} = ${fmt(lam)}`, `Setting the slope n ÷ λ − Σx to 0 gives λ̂ = n ÷ Σx = 1 ÷ x̄ = ${fmt(lam)}, so the estimated mean is ${fmt(1 / lam)}.`, { plot: logLikPlot(linspace(lam / 3, lam * 2.2, 120), linspace(lam / 3, lam * 2.2, 120).map(ll), lam, `λ̂ = ${fmt(lam)}`), results: [row('λ̂', fmt(lam)), row('Mean 1 ÷ λ̂', fmt(1 / lam))] });
  s.add(L.ll, `Log-likelihood at λ̂ = ${fmt(ll(lam))}`, `The highest log-likelihood is ${fmt(ll(lam))}.`, { results: [row('Max log-likelihood', fmt(ll(lam)))] });
  return s.finish(`MLE λ̂ = ${fmt(lam)} (mean ${fmt(1 / lam)}), log-likelihood ${fmt(ll(lam))}`, { lambda: lam, loglik: ll(lam), n });
}

export function traceBayes(v: Readonly<Record<string, string>>): VizTrace {
  const a = num(v.pa, 'the prior a'), b = num(v.pb, 'the prior b'), x = num(v.bx, 'the number of successes'), n = num(v.bn, 'the number of trials');
  let lv = num(v.level, 'the credible level');
  if (lv > 1) lv /= 100;
  need(a > 0 && b > 0 && a <= 1000 && b <= 1000, 'The prior a and b must be greater than 0 (and at most 1000)');
  need(Number.isInteger(n) && n >= 0 && n <= 1e6 && Number.isInteger(x) && x >= 0 && x <= n, 'Successes and trials must be whole numbers with 0 ≤ successes ≤ trials');
  need(lv >= 0.5 && lv < 1, 'The credible level must be from 50% to 99.99% (for example 0.95)');
  const L = LINES.bayesupd, s = new Steps();
  const a2 = a + x, b2 = b + n - x, mean2 = a2 / (a2 + b2), tail = (1 - lv) / 2;
  const mode = a2 > 1 && b2 > 1 ? (a2 - 1) / (a2 + b2 - 2) : NaN;
  const low = betaInv(tail, a2, b2), high = betaInv(1 - tail, a2, b2);
  const xs = linspace(0.0025, 0.9975, 200), prior = xs.map((t) => Math.min(betaPdf(t, a, b), 1e3)), post = xs.map((t) => Math.min(betaPdf(t, a2, b2), 1e3));
  s.add(L.post, `Posterior = Beta(${fmt(a2)}, ${fmt(b2)})`, `The prior Beta(${fmt(a)}, ${fmt(b)}) is your belief about the probability p before seeing data (the dashed curve). Observing ${x} successes and ${n - x} failures simply adds them to the counts: Beta(${fmt(a)} + ${x}, ${fmt(b)} + ${n - x}) = Beta(${fmt(a2)}, ${fmt(b2)}). This works because the beta prior is conjugate to the binomial.`, { plot: { kind: 'curve', xs, ys: post, extra: { xs, ys: prior, label: 'prior' } }, results: [row('Posterior a', fmt(a2)), row('Posterior b', fmt(b2))] });
  s.add(L.mean, `Posterior mean = ${fmt(mean2)}`, `The mean of a Beta(a, b) is a ÷ (a + b) = ${fmt(a2)} ÷ ${fmt(a2 + b2)} = ${fmt(mean2)}. It sits between the prior mean ${fmt(a / (a + b))} and the data proportion ${n ? fmt(x / n) : '(no data)'}; more data pulls it towards the data.`, { results: [row('Prior mean', fmt(a / (a + b))), row('Posterior mean', fmt(mean2))] });
  s.add(L.mode, Number.isNaN(mode) ? 'No interior mode' : `Posterior mode = ${fmt(mode)}`, Number.isNaN(mode) ? 'With a or b at most 1 the curve peaks at an end (0 or 1) instead of inside, so there is no interior mode.' : `The most likely value (the peak) is (a − 1) ÷ (a + b − 2) = ${fmt(mode)}.`, { results: [row('Posterior mode', Number.isNaN(mode) ? 'none' : fmt(mode))] });
  s.add(L.tail, `${fmt(lv * 100)}% credible interval leaves ${fmt(tail)} in each tail`, `A credible interval is a range that holds the stated probability of the parameter itself, given the data. Leave ${fmt(tail)} in each tail.`, {});
  s.add(L.low, `Lower limit = ${fmt(low)}`, `The lower limit is the ${fmt(tail * 100)}th percentile of the posterior: ${fmt(low)}.`, { results: [row('Lower', fmt(low))] });
  s.add(L.high, `Upper limit = ${fmt(high)}`, `The upper limit is the ${fmt((1 - tail) * 100)}th percentile: ${fmt(high)}. Unlike a confidence interval, you may say: given the data and the prior, p lies in (${fmt(low)}, ${fmt(high)}) with probability ${fmt(lv * 100)}%.`, { plot: { kind: 'curve', xs, ys: post, extra: { xs, ys: prior, label: 'prior' }, shade: [{ from: low, to: high }], markers: [{ x: mean2, label: `mean ${fmt(mean2)}`, tone: 'a' }] }, results: [row('Upper', fmt(high))] });
  return s.finish(`Posterior Beta(${fmt(a2)}, ${fmt(b2)}): mean ${fmt(mean2)}, ${fmt(lv * 100)}% credible interval (${fmt(low)}, ${fmt(high)})`, { a: a2, b: b2, mean: mean2, mode, low, high });
}

export function parseMatrix(text: string): number[][] {
  const rows = text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => nums(l, 'the matrix'));
  const k = rows.length;
  need(k >= 2 && k <= 5, 'Enter 2 to 5 rows, one per line');
  rows.forEach((r, i) => {
    need(r.length === k, `Row ${i + 1} has ${r.length} numbers but the matrix needs ${k} (it must be square)`);
    need(r.every((x) => x >= 0 && x <= 1), `Row ${i + 1} has a probability outside 0 to 1`);
    need(Math.abs(sumOf(r) - 1) < 1e-9, `Row ${i + 1} adds up to ${fmt(sumOf(r))}; each row must add up to 1`);
  });
  return rows;
}
export function stepDist(d: readonly number[], P: readonly (readonly number[])[]): number[] {
  const next = d.map(() => 0);
  for (let i = 0; i < d.length; i++) for (let j = 0; j < d.length; j++) next[j] += d[i] * P[i][j];
  return next;
}
export function stationary(P: readonly (readonly number[])[]): number[] {
  const k = P.length, a = Array.from({ length: k }, () => new Array<number>(k + 1).fill(0));
  for (let j = 0; j < k - 1; j++) for (let i = 0; i < k; i++) a[j][i] = P[i][j] - (i === j ? 1 : 0);
  for (let i = 0; i <= k; i++) a[k - 1][i] = 1;
  for (let c = 0; c < k; c++) {
    let best = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(a[r][c]) > Math.abs(a[best][c])) best = r;
    need(Math.abs(a[best][c]) > 1e-10, 'There is no single stationary distribution: the chain has more than one closed group of states, so where it ends up depends on where it starts');
    [a[c], a[best]] = [a[best], a[c]];
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = a[r][c] / a[c][c];
      for (let j = c; j <= k; j++) a[r][j] -= f * a[c][j];
    }
  }
  return a.map((r, i) => r[k] / r[i]);
}
export function traceMarkov(v: Readonly<Record<string, string>>): VizTrace {
  const P = parseMatrix(v.matrix), k = P.length;
  let d: number[] = v.start.trim() === '' ? P.map((_, i) => (i === 0 ? 1 : 0)) : nums(v.start, 'the starting distribution');
  need(d.length === k && d.every((x) => x >= 0) && Math.abs(sumOf(d) - 1) < 1e-9, `The starting distribution needs ${k} probabilities that add up to 1`);
  const steps = num(v.steps, 'the number of steps');
  need(Number.isInteger(steps) && steps >= 1 && steps <= 200, 'The number of steps must be a whole number from 1 to 200');
  const names = P.map((_, i) => `S${i + 1}`), L = LINES.markov, s = new Steps();
  const graph = (dist: readonly number[]): Plot => ({ kind: 'graph', nodes: names.map((nm, i) => ({ label: nm, x: 320 + 230 * Math.cos((2 * Math.PI * i) / k - Math.PI / 2), y: 110 + 80 * Math.sin((2 * Math.PI * i) / k - Math.PI / 2), note: fmt(dist[i]) })), edges: P.flatMap((r, i) => r.flatMap((p, j) => (i !== j && p > 0 ? [{ from: i, to: j, label: fmt(p) }] : []))) });
  const hist: number[][] = [d];
  s.add(L.step, `Start: ${d.map(fmt).join(', ')}`, `The matrix P holds the one-step probabilities: row i is where state ${names[0] === 'S1' ? 'Sᵢ' : 'i'} goes next. The numbers inside the circles are the current probabilities of being in each state. One step multiplies the distribution by P: new probability of j = Σ over i of (probability of i) × P(i → j).`, { plot: graph(d), table: { headers: ['Step', ...names], rows: [['0', ...d.map(fmt)]] }, results: [row('States', String(k))] });
  const shown = Math.min(steps, 12);
  for (let t = 1; t <= steps; t++) {
    d = stepDist(d, P); hist.push(d);
    if (t <= shown && t < steps) s.add(L.after, `After ${t} step${t > 1 ? 's' : ''}: ${d.map(fmt).join(', ')}`, `Multiply by P once more: ${d.map((x, i) => `${names[i]} = ${fmt(x)}`).join(', ')}.`, { plot: graph(d), table: { headers: ['Step', ...names], rows: hist.slice(0, t + 1).map((h, i) => [String(i), ...h.map(fmt)]) } });
  }
  s.add(L.after, `After ${steps} steps: ${d.map(fmt).join(', ')}`, `After ${steps} steps the distribution is ${d.map((x, i) => `${names[i]} = ${fmt(x)}`).join(', ')}.`, { plot: graph(d), table: { headers: ['Step', ...names], rows: [...hist.slice(0, shown + 1), ...(steps > shown ? [hist[steps]] : [])].map((h, i, all) => [i === all.length - 1 && steps > shown ? String(steps) : String(i), ...h.map(fmt)]) }, results: [row(`After ${steps} steps`, d.map(fmt).join(', '))] });
  let pi: number[] | null = null, why = '';
  try {
    pi = stationary(P);
  } catch (e) { why = (e as Error).message; }
  if (pi) {
    s.add(L.eqs, 'Set up πP = π', 'The stationary (long-run) distribution π does not change when you take a step: πP = π. Writing that out gives one equation per state; one of them is redundant.', {});
    s.add(L.sum, 'Replace one equation with Σπ = 1', 'The probabilities must also add up to 1, so the redundant equation is replaced by π₁ + … + πₖ = 1.', {});
    s.add(L.elim, 'Gaussian elimination', 'Elimination with partial pivoting turns the system into one value per row.', {});
    s.add(L.pi, `π = (${pi.map(fmt).join(', ')})`, `Reading off the solution gives the stationary distribution π = (${pi.map(fmt).join(', ')}). In the long run the chain spends about ${pi.map((x, i) => `${fmt(x * 100)}% of its time in ${names[i]}`).join(', ')}. ${hist[steps].every((x, i) => Math.abs(x - pi![i]) < 1e-3) ? 'The distribution after your steps is already very close to it.' : 'The distribution after your steps has not reached it yet; try more steps.'}`, { plot: graph(pi), results: [row('Stationary π', pi.map(fmt).join(', '))] });
  } else {
    s.add(L.eqs, 'No unique stationary distribution', why, {});
  }
  return s.finish(`After ${steps} steps: (${d.map(fmt).join(', ')}); ${pi ? `stationary distribution (${pi.map(fmt).join(', ')})` : 'no unique stationary distribution'}`, { ...Object.fromEntries(d.map((x, i) => [`d${i}`, x])), ...(pi ? Object.fromEntries(pi.map((x, i) => [`pi${i}`, x])) : {}), k });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<AdvId, AlgoInfo>> = {
  mannwhitney: info('Mann-Whitney U', 'Compares two independent samples using ranks instead of the values themselves.', 'U₁ = R₁ − n₁(n₁ + 1) ÷ 2; z = (U − n₁n₂ ÷ 2 + 0.5) ÷ √(n₁n₂(N + 1) ÷ 12).', 'U₁ + U₂ = n₁n₂ always.', 'Using it for paired data (use Wilcoxon), or trusting the normal approximation for tiny samples.', 'O(N log N)', 'O(N)', MWU_CODE),
  wilcoxon: info('Wilcoxon signed-rank', 'The rank version of the paired t test.', 'Rank |d|, add ranks of positive and negative d, W = min(W⁺, W⁻); z = (W − n(n + 1) ÷ 4 + 0.5) ÷ SD.', 'W⁺ + W⁻ = n(n + 1) ÷ 2.', 'Keeping zero differences instead of dropping them.', 'O(n log n)', 'O(n)', WIL_CODE),
  mlebern: info('MLE: Bernoulli', 'The success probability that makes the observed 0/1 data most likely.', 'p̂ = successes ÷ n.', 'The MLE is where the log-likelihood curve peaks.', 'Maximising the likelihood instead of its log makes the algebra harder, not the answer different.', 'O(n)', 'O(1)', MLEB_CODE),
  mlepois: info('MLE: Poisson', 'The rate that makes the observed counts most likely.', 'λ̂ = x̄.', 'Needs counts that are whole numbers 0 or more.', 'Forgetting that all-zero counts give λ̂ = 0.', 'O(n)', 'O(1)', MLEP_CODE),
  mlenorm: info('MLE: Normal', 'The mean and variance that make the data most likely under a bell curve.', 'μ̂ = x̄, σ̂² = Σ(x − x̄)² ÷ n.', 'σ̂² is slightly smaller than the n − 1 sample variance.', 'Calling the MLE of σ² unbiased.', 'O(n)', 'O(1)', MLEN_CODE),
  mleexp: info('MLE: Exponential', 'The rate that makes the observed waiting times most likely.', 'λ̂ = n ÷ Σx = 1 ÷ x̄.', 'The estimated mean waiting time is the sample mean.', 'Mixing up the rate λ with the mean 1 ÷ λ.', 'O(n)', 'O(1)', MLEE_CODE),
  bayesupd: info('Bayesian updating (beta-binomial)', 'Update a belief about a probability after seeing successes and failures.', 'Prior Beta(a, b) + x successes in n trials → posterior Beta(a + x, b + n − x).', 'Beta(1, 1) is the flat "know nothing" prior.', 'Reading a credible interval as a confidence interval: the credible one really is a probability statement about the parameter, but only given the prior.', 'O(1)', 'O(1)', BAYES_CODE),
  markov: info('Markov chain', 'A system that jumps between states, where the next state depends only on the current one.', 'Next distribution = current distribution × P. Stationary π solves πP = π, Σπ = 1.', 'Every row of P adds up to 1.', 'Expecting convergence to π from any start: only chains with a single closed group of states have a unique π.', 'O(n k²) steps, O(k³) stationary', 'O(k²)', MARKOV_CODE),
};

const f = (...ids: AdvId[]) => ids as readonly string[];
export const CONFIG: PageConfig<AdvId> = {
  title: 'Advanced statistics',
  intro: 'Rank tests that need no bell curve, maximum likelihood estimates, Bayesian updating and Markov chains.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'a', label: 'Sample A', hint: 'numbers separated by spaces or commas; for Wilcoxon the pairs line up', initial: '12, 15, 11, 18, 14, 16, 13, 17', for: f('mannwhitney', 'wilcoxon') },
    { key: 'b', label: 'Sample B', initial: '10, 14, 12, 15, 11, 13, 12, 14', for: f('mannwhitney', 'wilcoxon') },
    { key: 'bdata', label: 'Data (0 or 1)', initial: '1, 0, 1, 1, 0, 1, 1, 1, 0, 1', for: f('mlebern') },
    { key: 'pdata', label: 'Counts', initial: '2, 3, 1, 4, 2, 5, 3, 2', for: f('mlepois') },
    { key: 'ndata', label: 'Data', initial: '4.2, 5.1, 3.8, 6.0, 4.9, 5.5, 4.4', for: f('mlenorm') },
    { key: 'edata', label: 'Waiting times', initial: '1.2, 0.4, 2.5, 0.8, 1.9, 0.6', for: f('mleexp') },
    { key: 'pa', label: 'Prior a (α)', hint: 'prior successes + 1; Beta(1, 1) is flat', initial: '2', for: f('bayesupd') },
    { key: 'pb', label: 'Prior b (β)', initial: '2', for: f('bayesupd') },
    { key: 'bx', label: 'Successes', initial: '7', for: f('bayesupd') },
    { key: 'bn', label: 'Trials', initial: '10', for: f('bayesupd') },
    { key: 'level', label: 'Credible level', initial: '0.95', for: f('bayesupd') },
    { key: 'matrix', label: 'Transition matrix P', hint: 'one row per line; each row adds up to 1', initial: '0.9 0.1 0\n0.2 0.7 0.1\n0 0.3 0.7', multiline: true, rows: 4, for: f('markov') },
    { key: 'start', label: 'Starting distribution', hint: 'blank means start in S1', initial: '', for: f('markov') },
    { key: 'steps', label: 'Steps', initial: '5', for: f('markov') },
  ],
  examples: [
    { label: 'Two teaching groups', id: 'mannwhitney', patch: { a: '12, 15, 11, 18, 14, 16, 13, 17', b: '10, 14, 12, 15, 11, 13, 12, 14' } },
    { label: 'Clear difference', id: 'mannwhitney', patch: { a: '31, 35, 29, 38, 33, 36', b: '20, 24, 19, 26, 22, 21' } },
    { label: 'Before and after', id: 'wilcoxon', patch: { a: '82, 75, 90, 68, 77, 85, 71, 80', b: '78, 72, 85, 70, 70, 80, 69, 74' } },
    { label: 'Coin flips', id: 'mlebern', patch: { bdata: '1, 0, 1, 1, 0, 1, 1, 1, 0, 1' } },
    { label: 'Calls per hour', id: 'mlepois', patch: { pdata: '2, 3, 1, 4, 2, 5, 3, 2' } },
    { label: 'Heights', id: 'mlenorm', patch: { ndata: '4.2, 5.1, 3.8, 6.0, 4.9, 5.5, 4.4' } },
    { label: 'Waiting times', id: 'mleexp', patch: { edata: '1.2, 0.4, 2.5, 0.8, 1.9, 0.6' } },
    { label: 'Weak prior', id: 'bayesupd', patch: { pa: '2', pb: '2', bx: '7', bn: '10', level: '0.95' } },
    { label: 'Strong prior', id: 'bayesupd', patch: { pa: '40', pb: '40', bx: '7', bn: '10', level: '0.95' } },
    { label: 'Weather chain', id: 'markov', patch: { matrix: '0.9 0.1 0\n0.2 0.7 0.1\n0 0.3 0.7', start: '', steps: '5' } },
    { label: 'Two states', id: 'markov', patch: { matrix: '0.7 0.3\n0.4 0.6', start: '1 0', steps: '10' } },
  ],
  run(id, v) {
    const vals = { a: '', b: '', bdata: '', pdata: '', ndata: '', edata: '', pa: '', pb: '', bx: '', bn: '', level: '', matrix: '', start: '', steps: '', ...v };
    switch (id) {
      case 'mannwhitney': return traceMannWhitney(vals);
      case 'wilcoxon': return traceWilcoxon(vals);
      case 'mlebern': return traceMleBern(vals);
      case 'mlepois': return traceMlePois(vals);
      case 'mlenorm': return traceMleNorm(vals);
      case 'mleexp': return traceMleExp(vals);
      case 'bayesupd': return traceBayes(vals);
      case 'markov': return traceMarkov(vals);
    }
  },
};
