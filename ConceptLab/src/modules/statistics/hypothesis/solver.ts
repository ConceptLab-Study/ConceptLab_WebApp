import { Steps, fmt, fmtP, lineOf, linspace, need, num, nums, row, sumOf, type Plot, type VizState, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';
import { chi2Cdf, chi2Inv, chi2Pdf, normCdf, normInv, normPdf, tCdf, tInv, tPdf } from '../shared/special';

/**
 * Hypothesis tests: one-sample z and t, two-sample t (Welch or pooled), paired t, one-proportion z, chi-square goodness
 * of fit and independence, and the power of a z test. Every test shows H₀ and H₁, the test statistic, the critical value
 * and rejection region, the p-value as a shaded area, and the decision.
 */
export type TestId = 'ztest' | 'ttest1' | 'ttest2' | 'paired' | 'prop' | 'gof' | 'indep' | 'power';
export const IDS: readonly TestId[] = ['ztest', 'ttest1', 'ttest2', 'paired', 'prop', 'gof', 'indep', 'power'];
type Tail = 'two' | 'left' | 'right';

const DECL_Z = ['double normalCdf(double x, double mu, double sigma);', ''];
const DECL_T = ['double tCdf(double t, double df);', ''];
const DECL_C = ['double chiSquareCdf(double x, double k);', ''];
const P_LINES = [
  '    double p = tail == 0 ? 2 * min(left, 1 - left)',
  '             : tail < 0 ? left : 1 - left;',
];
export const ZTEST_CODE: readonly string[] = [
  ...DECL_Z, 'struct TestResult { double stat, p; };', '',
  'TestResult zTest(double mean, double sigma, int n,',
  '                 double mu0, int tail) {    // tail: -1, 0, 1',
  '    double z = (mean - mu0) / (sigma / sqrt(n));',
  '    double left = normalCdf(z, 0, 1);', ...P_LINES,
  '    return {z, p};', '}',
];
export const TTEST1_CODE: readonly string[] = [
  ...DECL_T, 'struct TestResult { double stat, df, p; };', '',
  'TestResult tTest(double mean, double s, int n,',
  '                 double mu0, int tail) {',
  '    double t = (mean - mu0) / (s / sqrt(n));',
  '    double df = n - 1;',
  '    double left = tCdf(t, df);', ...P_LINES,
  '    return {t, df, p};', '}',
];
export const TTEST2_CODE: readonly string[] = [
  ...DECL_T, 'struct TestResult { double stat, df, p; };', '',
  'TestResult twoSample(double m1, double s1, int n1,',
  '                     double m2, double s2, int n2,',
  '                     bool pooled, int tail) {',
  '    double v1 = s1 * s1 / n1, v2 = s2 * s2 / n2;',
  '    double t, df;',
  '    if (pooled) {',
  '        df = n1 + n2 - 2;',
  '        double sp2 = ((n1-1)*s1*s1 + (n2-1)*s2*s2) / df;',
  '        t = (m1 - m2) / sqrt(sp2 * (1.0 / n1 + 1.0 / n2));',
  '    } else {',
  '        t = (m1 - m2) / sqrt(v1 + v2);',
  '        df = (v1 + v2) * (v1 + v2)',
  '           / (v1 * v1 / (n1 - 1) + v2 * v2 / (n2 - 1));',
  '    }',
  '    double left = tCdf(t, df);', ...P_LINES,
  '    return {t, df, p};', '}',
];
export const PAIRED_CODE: readonly string[] = [
  ...DECL_T, 'struct TestResult { double stat, df, p; };', '',
  'TestResult pairedT(const vector<double>& a,',
  '                   const vector<double>& b, int tail) {',
  '    int n = a.size();',
  '    double mean = 0, ss = 0;',
  '    for (int i = 0; i < n; i++) mean += (a[i] - b[i]) / n;',
  '    for (int i = 0; i < n; i++)',
  '        ss += pow(a[i] - b[i] - mean, 2);',
  '    double s = sqrt(ss / (n - 1));',
  '    double t = mean / (s / sqrt(n));',
  '    double df = n - 1;',
  '    double left = tCdf(t, df);', ...P_LINES,
  '    return {t, df, p};', '}',
];
export const PROP_CODE: readonly string[] = [
  ...DECL_Z, 'struct TestResult { double stat, p; };', '',
  'TestResult propTest(int x, int n, double p0, int tail) {',
  '    double phat = (double)x / n;',
  '    double z = (phat - p0) / sqrt(p0 * (1 - p0) / n);',
  '    double left = normalCdf(z, 0, 1);', ...P_LINES,
  '    return {z, p};', '}',
];
export const GOF_CODE: readonly string[] = [
  ...DECL_C, 'struct TestResult { double stat, df, p; };', '',
  'TestResult goodnessOfFit(const vector<double>& obs,',
  '                         const vector<double>& expected) {',
  '    double chi = 0;',
  '    for (size_t i = 0; i < obs.size(); i++)',
  '        chi += pow(obs[i] - expected[i], 2) / expected[i];',
  '    double df = obs.size() - 1;',
  '    double p = 1 - chiSquareCdf(chi, df);',
  '    return {chi, df, p};', '}',
];
export const INDEP_CODE: readonly string[] = [
  ...DECL_C, 'struct TestResult { double stat, df, p; };', '',
  'TestResult independence(const vector<vector<double>>& t) {',
  '    int R = t.size(), C = t[0].size();',
  '    vector<double> rowSum(R, 0), colSum(C, 0);',
  '    double total = 0;',
  '    for (int i = 0; i < R; i++)',
  '        for (int j = 0; j < C; j++) {',
  '            rowSum[i] += t[i][j];',
  '            colSum[j] += t[i][j];',
  '            total += t[i][j];',
  '        }',
  '    double chi = 0;',
  '    for (int i = 0; i < R; i++)',
  '        for (int j = 0; j < C; j++) {',
  '            double e = rowSum[i] * colSum[j] / total;',
  '            chi += (t[i][j] - e) * (t[i][j] - e) / e;',
  '        }',
  '    double df = (R - 1) * (C - 1);',
  '    double p = 1 - chiSquareCdf(chi, df);',
  '    return {chi, df, p};', '}',
];
export const POWER_CODE: readonly string[] = [
  'double normalCdf(double x, double mu, double sigma);',
  'double normalInv(double p);',
  '',
  'struct Power { double crit, power, beta; };',
  '',
  'double phi(double z) { return normalCdf(z, 0, 1); }',
  '',
  'Power zPower(double mu0, double mu1, double sigma, int n,',
  '             double alpha, int tail) {',
  '    double delta = (mu1 - mu0) / (sigma / sqrt(n));',
  '    double crit = normalInv(1 - (tail == 0 ? alpha / 2 : alpha));',
  '    double power;',
  '    if (tail == 0) power = phi(delta-crit) + phi(-delta-crit);',
  '    else if (tail > 0) power = phi(delta - crit);',
  '    else power = phi(-delta - crit);',
  '    return {crit, power, 1 - power};',
  '}',
];
export const CODE: Readonly<Record<TestId, readonly string[]>> = { ztest: ZTEST_CODE, ttest1: TTEST1_CODE, ttest2: TTEST2_CODE, paired: PAIRED_CODE, prop: PROP_CODE, gof: GOF_CODE, indep: INDEP_CODE, power: POWER_CODE };
const std = (c: readonly string[], text: string) => lineOf(c, text);
export const LINES = {
  ztest: { stat: std(ZTEST_CODE, 'double z = (mean - mu0)'), p: std(ZTEST_CODE, 'double p = tail == 0'), ret: std(ZTEST_CODE, 'return {z, p};') },
  ttest1: { stat: std(TTEST1_CODE, 'double t = (mean - mu0)'), df: std(TTEST1_CODE, 'double df = n - 1;'), p: std(TTEST1_CODE, 'double p = tail == 0'), ret: std(TTEST1_CODE, 'return {t, df, p};') },
  ttest2: { var: std(TTEST2_CODE, 'double v1 = s1 * s1 / n1'), pooled: std(TTEST2_CODE, 'double sp2 ='), welch: std(TTEST2_CODE, 't = (m1 - m2) / sqrt(v1 + v2);'), p: std(TTEST2_CODE, 'double p = tail == 0'), ret: std(TTEST2_CODE, 'return {t, df, p};') },
  paired: { diff: std(PAIRED_CODE, 'for (int i = 0; i < n; i++) mean +='), sd: std(PAIRED_CODE, 'double s = sqrt(ss / (n - 1));'), stat: std(PAIRED_CODE, 'double t = mean / (s / sqrt(n));'), p: std(PAIRED_CODE, 'double p = tail == 0'), ret: std(PAIRED_CODE, 'return {t, df, p};') },
  prop: { phat: std(PROP_CODE, 'double phat ='), stat: std(PROP_CODE, 'double z = (phat - p0)'), p: std(PROP_CODE, 'double p = tail == 0'), ret: std(PROP_CODE, 'return {z, p};') },
  gof: { stat: std(GOF_CODE, 'chi += pow(obs[i] - expected[i], 2)'), df: std(GOF_CODE, 'double df = obs.size() - 1;'), p: std(GOF_CODE, 'double p = 1 - chiSquareCdf(chi, df);'), ret: std(GOF_CODE, 'return {chi, df, p};') },
  indep: { expected: std(INDEP_CODE, 'double e = rowSum[i] * colSum[j] / total;'), stat: std(INDEP_CODE, 'chi += (t[i][j] - e)'), df: std(INDEP_CODE, 'double df = (R - 1) * (C - 1);'), p: std(INDEP_CODE, 'double p = 1 - chiSquareCdf(chi, df);'), ret: std(INDEP_CODE, 'return {chi, df, p};') },
  power: { delta: std(POWER_CODE, 'double delta ='), crit: std(POWER_CODE, 'double crit = normalInv'), power: std(POWER_CODE, 'if (tail == 0) power ='), ret: std(POWER_CODE, 'return {crit, power, 1 - power};') },
} as const;

function tail(v: Readonly<Record<string, string>>): Tail {
  const t = (v.tail ?? 'two').trim().toLowerCase();
  if (t.startsWith('two') || t === '2' || t === '!=') return 'two';
  if (t.startsWith('left') || t === 'less' || t === '<') return 'left';
  if (t.startsWith('right') || t === 'greater' || t === '>') return 'right';
  throw new Error('Tail must be two, left or right');
}
function alpha(v: Readonly<Record<string, string>>): number {
  const a = num(v.alpha, 'the significance level α');
  need(a > 0 && a < 0.5, 'α must be between 0 and 0.5 (for example 0.05)');
  return a;
}
const sign = (t: Tail, mu: string) => (t === 'two' ? `μ ≠ ${mu}` : t === 'left' ? `μ < ${mu}` : `μ > ${mu}`);
interface Null { pdf: (x: number) => number; cdf: (x: number) => number; inv: (p: number) => number; xs: number[]; symbol: string }
const zNull = (): Null => ({ pdf: normPdf, cdf: normCdf, inv: normInv, xs: linspace(-4.5, 4.5, 181), symbol: 'z' });
const tNull = (df: number): Null => ({ pdf: (x) => tPdf(x, df), cdf: (x) => tCdf(x, df), inv: (p) => tInv(p, df), xs: linspace(-5.5, 5.5, 181), symbol: 't' });
const cNull = (df: number): Null => ({ pdf: (x) => chi2Pdf(x, df), cdf: (x) => chi2Cdf(x, df), inv: (p) => chi2Inv(p, df), xs: linspace(df === 1 ? 0.03 : 0, Math.max(10, chi2Inv(0.9995, df)), 181), symbol: 'χ²' });
const pOf = (n: Null, stat: number, tl: Tail) => { const left = n.cdf(stat); return tl === 'left' ? left : tl === 'right' ? 1 - left : 2 * Math.min(left, 1 - left); };

/** Draws the null curve with the stat marked; `region` shades the rejection region, `pval` shades the p-value area. */
function nullPlot(n: Null, tl: Tail, stat: number, a: number, shade: 'none' | 'reject' | 'pvalue'): { plot: Plot; crit: number[] } {
  const lo = n.xs[0], hi = n.xs[n.xs.length - 1];
  const crit = tl === 'two' ? [n.inv(a / 2), n.inv(1 - a / 2)] : tl === 'left' ? [n.inv(a)] : [n.inv(1 - a)];
  const regs: { from: number; to: number }[] = [];
  if (shade === 'reject') { if (tl !== 'right') regs.push({ from: lo, to: crit[0] }); if (tl !== 'left') regs.push({ from: crit[crit.length - 1], to: hi }); }
  if (shade === 'pvalue') {
    const s = Math.min(Math.max(stat, lo), hi);
    if (tl === 'left') regs.push({ from: lo, to: s });
    else if (tl === 'right') regs.push({ from: s, to: hi });
    else if (n.symbol === 'χ²') regs.push({ from: s, to: hi });
    else { regs.push({ from: lo, to: -Math.abs(s) }); regs.push({ from: Math.abs(s), to: hi }); }
  }
  const mk = [...(shade === 'reject' || shade === 'none' ? [] : []), { x: Math.min(Math.max(stat, lo), hi), label: `${n.symbol} = ${fmt(stat)}`, tone: 'c' as const }, ...(shade !== 'pvalue' ? crit.filter((c) => c > lo && c < hi).map((c) => ({ x: c, label: `crit ${fmt(c)}`, tone: 'b' as const })) : [])];
  return { plot: { kind: 'curve', xs: n.xs, ys: n.xs.map(n.pdf), shade: regs, markers: mk }, crit };
}

/** The shared closing steps: critical value and rejection region, the p-value, and the decision. */
function conclude(s: Steps, p: { null: Null; tl: Tail; stat: number; a: number; lines: { p: number; ret: number }; statName: string; hyp: string }): { pv: number; reject: boolean; crit: number[] } {
  const { plot, crit } = nullPlot(p.null, p.tl, p.stat, p.a, 'reject');
  const pv = pOf(p.null, p.stat, p.tl);
  const reject = pv < p.a;
  s.add(undefined, `Critical value${crit.length > 1 ? 's' : ''} ${crit.map(fmt).join(' and ')}`, `With α = ${fmt(p.a)} the rejection region is ${p.tl === 'two' ? `the two tails beyond ${fmt(crit[0])} and ${fmt(crit[1])} (α ÷ 2 = ${fmt(p.a / 2)} in each)` : p.tl === 'left' ? `everything below ${fmt(crit[0])}` : `everything above ${fmt(crit[0])}`}. If the ${p.statName} lands in the shaded region we reject H₀.`, { plot, results: crit.map((c, i) => row(crit.length > 1 ? (i ? 'Upper critical' : 'Lower critical') : 'Critical value', fmt(c))) });
  const pp = nullPlot(p.null, p.tl, p.stat, p.a, 'pvalue').plot;
  s.add(p.lines.p, `p-value = ${fmtP(pv)}`, `The p-value is the probability, if H₀ were true, of a ${p.statName} at least as extreme as ${fmt(p.stat)}: the shaded area${p.tl === 'two' && p.null.symbol !== 'χ²' ? ', counting both tails (so twice one tail)' : ''}. p = ${fmtP(pv)}.`, { plot: pp, results: [row('p-value', fmtP(pv))] });
  s.add(p.lines.ret, reject ? `Reject H₀ (p = ${fmtP(pv)} < α = ${fmt(p.a)})` : `Do not reject H₀ (p = ${fmtP(pv)} ≥ α = ${fmt(p.a)})`, `${reject ? `Since p < α, the data would be unusual if H₀ were true, so we reject H₀ in favour of ${p.hyp}.` : `Since p ≥ α, the data are not unusual enough under H₀, so we do not reject H₀. This does not prove H₀ is true: it only means the evidence is not strong enough.`}`, { results: [row('Decision', reject ? 'reject H₀' : 'do not reject H₀')] });
  return { pv, reject, crit };
}
const finish = (s: Steps, c: { pv: number; reject: boolean; crit: number[] }, stat: number, df: number | null, name: string, a: number, extra: Record<string, number> = {}) =>
  s.finish(`${name} = ${fmt(stat)}${df !== null ? `, df = ${fmt(df)}` : ''}, p-value = ${fmtP(c.pv)}: ${c.reject ? 'reject' : 'do not reject'} H₀ at α = ${fmt(a)}`, { stat, df: df ?? 0, p: c.pv, reject: c.reject ? 1 : 0, crit: c.crit[c.crit.length - 1], ...extra });

type V = Readonly<Record<string, string>>;
function sample(v: V, dataKey: string, mean: string, sd: string, n: string, what: string): { mean: number; sd: number; n: number } {
  if ((v[dataKey] ?? '').trim() !== '') {
    const d = nums(v[dataKey], `the ${what} data`);
    need(d.length >= 2 && d.length <= 200, 'Enter 2 to 200 data values');
    const m = sumOf(d) / d.length;
    return { mean: m, sd: Math.sqrt(sumOf(d.map((x) => (x - m) ** 2)) / (d.length - 1)), n: d.length };
  }
  const nn = num(v[n], `n for ${what}`), m = num(v[mean], `the ${what} mean`), sdv = num(v[sd], `the ${what} standard deviation`);
  need(Number.isInteger(nn) && nn >= 2 && nn <= 100000, 'n must be a whole number from 2 to 100000'); need(sdv > 0, 'A standard deviation must be greater than 0');
  return { mean: m, sd: sdv, n: nn };
}

export function traceZTest(v: V): VizTrace {
  const tl = tail(v), a = alpha(v), mu0 = num(v.mu0, 'μ₀'), sigma = num(v.sigma, 'the population σ');
  need(sigma > 0, 'σ must be greater than 0');
  const sm = sample(v, 'data', 'mean', 'sd', 'n', 'sample');
  const L = LINES.ztest, se = sigma / Math.sqrt(sm.n), z = (sm.mean - mu0) / se, nd = zNull();
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `H₀: μ = ${fmt(mu0)} against H₁: ${sign(tl, fmt(mu0))}. σ = ${fmt(sigma)} is known, so we use a z test. Significance level α = ${fmt(a)}.`, { plot: nullPlot(nd, tl, z, a, 'none').plot, results: [row('H₀', `μ = ${fmt(mu0)}`), row('H₁', sign(tl, fmt(mu0)))] });
  s.add(L.stat, `z = (${fmt(sm.mean)} − ${fmt(mu0)}) ÷ (${fmt(sigma)} ÷ √${sm.n}) = ${fmt(z)}`, `The sample mean x̄ = ${fmt(sm.mean)} (n = ${sm.n}) is ${fmt(Math.abs(sm.mean - mu0))} away from μ₀. In standard errors (σ ÷ √n = ${fmt(se)}) that is z = ${fmt(z)}.`, { results: [row('x̄', fmt(sm.mean)), row('Standard error', fmt(se)), row('z', fmt(z))] });
  const c = conclude(s, { null: nd, tl, stat: z, a, lines: L, statName: 'z', hyp: `H₁ (${sign(tl, fmt(mu0))})` });
  return finish(s, c, z, null, 'z', a, { se });
}
export function traceTTest1(v: V): VizTrace {
  const tl = tail(v), a = alpha(v), mu0 = num(v.mu0, 'μ₀');
  const sm = sample(v, 'data', 'mean', 'sd', 'n', 'sample');
  const L = LINES.ttest1, se = sm.sd / Math.sqrt(sm.n), t = (sm.mean - mu0) / se, df = sm.n - 1, nd = tNull(df);
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `H₀: μ = ${fmt(mu0)} against H₁: ${sign(tl, fmt(mu0))}. σ is unknown, so the sample standard deviation s = ${fmt(sm.sd)} is used and the statistic follows a t distribution. α = ${fmt(a)}.`, { plot: nullPlot(nd, tl, t, a, 'none').plot, results: [row('H₀', `μ = ${fmt(mu0)}`), row('H₁', sign(tl, fmt(mu0)))] });
  s.add(L.stat, `t = (${fmt(sm.mean)} − ${fmt(mu0)}) ÷ (${fmt(sm.sd)} ÷ √${sm.n}) = ${fmt(t)}`, `Standard error = s ÷ √n = ${fmt(sm.sd)} ÷ ${fmt(Math.sqrt(sm.n))} = ${fmt(se)}. t = (x̄ − μ₀) ÷ SE = ${fmt(t)}.`, { results: [row('x̄', fmt(sm.mean)), row('s', fmt(sm.sd)), row('Standard error', fmt(se)), row('t', fmt(t))] });
  s.add(L.df, `Degrees of freedom = ${df}`, `For one sample, df = n − 1 = ${df}. Fewer degrees of freedom give heavier tails.`, { results: [row('df', String(df))] });
  const c = conclude(s, { null: nd, tl, stat: t, a, lines: L, statName: 't', hyp: `H₁ (${sign(tl, fmt(mu0))})` });
  return finish(s, c, t, df, 't', a, { se });
}
export function traceTTest2(v: V): VizTrace {
  const tl = tail(v), a = alpha(v);
  const pooled = ['yes', 'y', 'true', 'pooled'].includes((v.equalvar ?? 'no').trim().toLowerCase());
  const x = sample(v, 'data', 'mean', 'sd', 'n', 'first sample'), y = sample(v, 'data2', 'mean2', 'sd2', 'n2', 'second sample');
  const L = LINES.ttest2;
  const v1 = (x.sd * x.sd) / x.n, v2 = (y.sd * y.sd) / y.n;
  let t: number, df: number, se: number;
  if (pooled) { df = x.n + y.n - 2; const sp2 = ((x.n - 1) * x.sd ** 2 + (y.n - 1) * y.sd ** 2) / df; se = Math.sqrt(sp2 * (1 / x.n + 1 / y.n)); t = (x.mean - y.mean) / se; }
  else { se = Math.sqrt(v1 + v2); t = (x.mean - y.mean) / se; df = (v1 + v2) ** 2 / ((v1 * v1) / (x.n - 1) + (v2 * v2) / (y.n - 1)); }
  const nd = tNull(df);
  const hyp = tl === 'two' ? 'μ₁ ≠ μ₂' : tl === 'left' ? 'μ₁ < μ₂' : 'μ₁ > μ₂';
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `H₀: μ₁ = μ₂ against H₁: ${hyp}. Two independent samples: x̄₁ = ${fmt(x.mean)} (s = ${fmt(x.sd)}, n = ${x.n}) and x̄₂ = ${fmt(y.mean)} (s = ${fmt(y.sd)}, n = ${y.n}). ${pooled ? 'Equal variances are assumed, so the two samples are pooled.' : 'Variances are not assumed equal (Welch test).'}`, { plot: nullPlot(nd, tl, t, a, 'none').plot, results: [row('H₀', 'μ₁ = μ₂'), row('H₁', hyp)] });
  s.add(L.var, `s₁²÷n₁ = ${fmt(v1)}, s₂²÷n₂ = ${fmt(v2)}`, `Each sample mean has variance s² ÷ n: ${fmt(v1)} and ${fmt(v2)}.`, { results: [row('s₁² ÷ n₁', fmt(v1)), row('s₂² ÷ n₂', fmt(v2))] });
  if (pooled) {
    const sp2 = ((x.n - 1) * x.sd ** 2 + (y.n - 1) * y.sd ** 2) / df;
    s.add(L.pooled, `Pooled variance = ${fmt(sp2)}, df = ${df}`, `s²p = ((n₁ − 1)s₁² + (n₂ − 1)s₂²) ÷ (n₁ + n₂ − 2) = ${fmt(sp2)}, with df = ${df}. SE = √(s²p (1 ÷ n₁ + 1 ÷ n₂)) = ${fmt(se)}.`, { results: [row('Pooled s²', fmt(sp2)), row('df', String(df))] });
  } else s.add(L.welch, `Welch: SE = ${fmt(se)}, df = ${fmt(df)}`, `SE = √(${fmt(v1)} + ${fmt(v2)}) = ${fmt(se)}. The Welch–Satterthwaite formula gives df = ${fmt(df)}, usually not a whole number.`, { results: [row('Standard error', fmt(se)), row('df', fmt(df))] });
  s.add(L.welch, `t = (${fmt(x.mean)} − ${fmt(y.mean)}) ÷ ${fmt(se)} = ${fmt(t)}`, `The difference of the sample means is ${fmt(x.mean - y.mean)}; divided by its standard error ${fmt(se)} this is t = ${fmt(t)}.`, { results: [row('t', fmt(t))] });
  const c = conclude(s, { null: nd, tl, stat: t, a, lines: L, statName: 't', hyp: `H₁ (${hyp})` });
  return finish(s, c, t, df, 't', a, { se });
}
export function tracePaired(v: V): VizTrace {
  const tl = tail(v), a = alpha(v);
  const d1 = nums(v.data, 'the first measurements'), d2 = nums(v.data2, 'the second measurements');
  need(d1.length === d2.length, `There are ${d1.length} first measurements but ${d2.length} second ones: they must pair up`);
  need(d1.length >= 2 && d1.length <= 100, 'Enter 2 to 100 pairs');
  const L = LINES.paired, n = d1.length, diff = d1.map((x, i) => x - d2[i]), mean = sumOf(diff) / n;
  const sd = Math.sqrt(sumOf(diff.map((x) => (x - mean) ** 2)) / (n - 1));
  need(sd > 0, 'All the differences are equal, so their standard deviation is 0 and t is undefined');
  const se = sd / Math.sqrt(n), t = mean / se, df = n - 1, nd = tNull(df);
  const hyp = tl === 'two' ? 'μd ≠ 0' : tl === 'left' ? 'μd < 0' : 'μd > 0';
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `Each subject is measured twice, so work with the differences d = first − second. H₀: μd = 0 against H₁: ${hyp}. α = ${fmt(a)}.`, { plot: nullPlot(nd, tl, t, a, 'none').plot, results: [row('H₀', 'μd = 0'), row('H₁', hyp)] });
  s.add(L.diff, `Mean difference = ${fmt(mean)}`, `The ${n} differences are ${diff.map(fmt).join(', ')}. Their mean is d̄ = ${fmt(mean)}.`, { table: { headers: ['First', 'Second', 'd'], rows: d1.map((x, i) => [fmt(x), fmt(d2[i]), fmt(diff[i])]) }, results: [row('Mean difference d̄', fmt(mean))] });
  s.add(L.sd, `SD of differences = ${fmt(sd)}`, `s_d = √(Σ(d − d̄)² ÷ (n − 1)) = ${fmt(sd)}, so SE = ${fmt(sd)} ÷ √${n} = ${fmt(se)}.`, { results: [row('s_d', fmt(sd)), row('Standard error', fmt(se))] });
  s.add(L.stat, `t = ${fmt(mean)} ÷ ${fmt(se)} = ${fmt(t)}`, `A paired t test is a one-sample t test on the differences: t = d̄ ÷ SE = ${fmt(t)} with df = n − 1 = ${df}.`, { results: [row('t', fmt(t)), row('df', String(df))] });
  const c = conclude(s, { null: nd, tl, stat: t, a, lines: L, statName: 't', hyp: `H₁ (${hyp})` });
  return finish(s, c, t, df, 't', a, { meanDiff: mean });
}
export function traceProp(v: V): VizTrace {
  const tl = tail(v), a = alpha(v), p0 = num(v.p0, 'p₀'), x = num(v.succ, 'the number of successes'), n = num(v.trials, 'the number of trials');
  need(p0 > 0 && p0 < 1, 'p₀ must be strictly between 0 and 1'); need(Number.isInteger(n) && n >= 1 && n <= 1e6 && Number.isInteger(x) && x >= 0 && x <= n, 'Successes and trials must be whole numbers with 0 ≤ successes ≤ trials');
  const L = LINES.prop, phat = x / n, se = Math.sqrt((p0 * (1 - p0)) / n), z = (phat - p0) / se, nd = zNull();
  const hyp = tl === 'two' ? `p ≠ ${fmt(p0)}` : tl === 'left' ? `p < ${fmt(p0)}` : `p > ${fmt(p0)}`;
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `H₀: p = ${fmt(p0)} against H₁: ${hyp}. The standard error uses p₀ (not p̂) because we assume H₀. Check n p₀ = ${fmt(n * p0)} and n(1 − p₀) = ${fmt(n * (1 - p0))} are both at least 10 for the normal approximation${n * p0 >= 10 && n * (1 - p0) >= 10 ? ' (they are).' : ' (they are NOT, so treat the result with care).'}`, { plot: nullPlot(nd, tl, z, a, 'none').plot, results: [row('H₀', `p = ${fmt(p0)}`), row('H₁', hyp)] });
  s.add(L.phat, `p̂ = ${x} ÷ ${n} = ${fmt(phat)}`, `The sample proportion is ${fmt(phat)}.`, { results: [row('p̂', fmt(phat))] });
  s.add(L.stat, `z = (${fmt(phat)} − ${fmt(p0)}) ÷ ${fmt(se)} = ${fmt(z)}`, `SE = √(p₀(1 − p₀) ÷ n) = ${fmt(se)}, so z = ${fmt(z)}.`, { results: [row('Standard error', fmt(se)), row('z', fmt(z))] });
  const c = conclude(s, { null: nd, tl, stat: z, a, lines: L, statName: 'z', hyp: `H₁ (${hyp})` });
  return finish(s, c, z, null, 'z', a, { phat });
}
export function traceGof(v: V): VizTrace {
  const a = alpha(v), obs = nums(v.observed, 'the observed counts');
  need(obs.length >= 2 && obs.length <= 12, 'Enter 2 to 12 categories'); need(obs.every((o) => o >= 0 && Number.isFinite(o)), 'Counts cannot be negative');
  const total = sumOf(obs);
  need(total > 0, 'The counts add up to 0');
  let exp: number[];
  if (v.expected.trim() === '') exp = obs.map(() => total / obs.length);
  else {
    const e = nums(v.expected, 'the expected values');
    need(e.length === obs.length, `There are ${obs.length} observed counts but ${e.length} expected values`); need(e.every((x) => x > 0), 'Expected values must be positive');
    const es = sumOf(e);
    exp = Math.abs(es - 1) < 1e-6 ? e.map((x) => x * total) : e;
    need(Math.abs(sumOf(exp) - total) < 1e-6 * Math.max(1, total), `The expected values add up to ${fmt(sumOf(exp))} but the observed counts add up to ${fmt(total)}`);
  }
  const L = LINES.gof, parts = obs.map((o, i) => (o - exp[i]) ** 2 / exp[i]), chi = sumOf(parts), df = obs.length - 1, nd = cNull(df);
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `H₀: the data follow the expected distribution. H₁: they do not. Compare each observed count with its expected count. ${exp.some((x) => x < 5) ? 'Some expected counts are below 5, so the chi-square approximation may be poor.' : 'All expected counts are at least 5, as the approximation needs.'}`, { plot: { kind: 'bars', labels: obs.map((_, i) => `${i + 1}`), values: obs, extra: exp }, results: [row('Total', fmt(total)), row('Categories', String(obs.length))] });
  s.add(L.stat, `χ² = Σ (O − E)² ÷ E = ${fmt(chi)}`, `Each category adds (O − E)² ÷ E. The contributions are ${parts.map(fmt).join(', ')}, which add up to χ² = ${fmt(chi)}.`, { table: { headers: ['Category', 'O', 'E', '(O − E)² ÷ E'], rows: obs.map((o, i) => [String(i + 1), fmt(o), fmt(exp[i]), fmt(parts[i])]) }, results: [row('χ²', fmt(chi))] });
  s.add(L.df, `Degrees of freedom = ${obs.length} − 1 = ${df}`, `With ${obs.length} categories and the totals fixed, df = ${df}.`, { results: [row('df', String(df))] });
  const c = conclude(s, { null: nd, tl: 'right', stat: chi, a, lines: L, statName: 'χ²', hyp: 'H₁ (the distribution is different)' });
  return finish(s, c, chi, df, 'χ²', a);
}
export function traceIndep(v: V): VizTrace {
  const a = alpha(v), t = v.table.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean).map((l) => nums(l, 'the table'));
  need(t.length >= 2 && t.length <= 5 && t[0].length >= 2 && t[0].length <= 5, 'Use 2 to 5 rows and columns'); need(t.every((r) => r.length === t[0].length), 'Every row needs the same number of columns');
  need(t.flat().every((x) => Number.isFinite(x) && x >= 0), 'Counts cannot be negative');
  const R = t.length, C = t[0].length, rs = t.map(sumOf), cs = Array.from({ length: C }, (_, j) => sumOf(t.map((r) => r[j]))), tot = sumOf(rs);
  need(rs.every((x) => x > 0) && cs.every((x) => x > 0), 'Every row and column needs at least one count');
  const E = t.map((r, i) => r.map((_, j) => (rs[i] * cs[j]) / tot)), chi = sumOf(t.flatMap((r, i) => r.map((o, j) => (o - E[i][j]) ** 2 / E[i][j]))), df = (R - 1) * (C - 1), nd = cNull(df), L = LINES.indep;
  const s = new Steps();
  s.add(undefined, 'State the hypotheses', `H₀: the row variable and the column variable are independent. H₁: they are associated. Observed counts are shown; ${R} × ${C} table with ${fmt(tot)} observations.`, { table: { headers: ['', ...cs.map((_, j) => `Col ${j + 1}`), 'Total'], rows: t.map((r, i) => [`Row ${i + 1}`, ...r.map(fmt), fmt(rs[i])]).concat([['Total', ...cs.map(fmt), fmt(tot)]]) }, results: [row('N', fmt(tot))] });
  s.add(L.expected, 'Expected counts under independence', `If the variables were independent each cell would be (row total × column total) ÷ N. ${E.flat().some((e) => e < 5) ? 'Some are below 5, so the chi-square approximation may be poor.' : 'All are at least 5.'}`, { table: { headers: ['', ...cs.map((_, j) => `Col ${j + 1}`)], rows: E.map((r, i) => [`Row ${i + 1}`, ...r.map(fmt)]) } });
  s.add(L.stat, `χ² = ${fmt(chi)}`, `Add (O − E)² ÷ E over all ${R * C} cells: χ² = ${fmt(chi)}.`, { results: [row('χ²', fmt(chi))] });
  s.add(L.df, `Degrees of freedom = (${R} − 1)(${C} − 1) = ${df}`, `df = (rows − 1)(columns − 1) = ${df}.`, { results: [row('df', String(df))] });
  const c = conclude(s, { null: nd, tl: 'right', stat: chi, a, lines: L, statName: 'χ²', hyp: 'H₁ (the variables are associated)' });
  return finish(s, c, chi, df, 'χ²', a);
}
export function tracePower(v: V): VizTrace {
  const tl = tail(v), a = alpha(v), mu0 = num(v.mu0, 'μ₀'), mu1 = num(v.mu1, 'the true mean μ₁'), sigma = num(v.sigma, 'σ'), n = num(v.n, 'n');
  need(sigma > 0, 'σ must be greater than 0'); need(Number.isInteger(n) && n >= 1 && n <= 100000, 'n must be a whole number from 1 to 100000');
  const L = LINES.power, se = sigma / Math.sqrt(n), delta = (mu1 - mu0) / se;
  const crit = normInv(1 - (tl === 'two' ? a / 2 : a));
  const power = tl === 'two' ? normCdf(-crit + delta) + normCdf(-crit - delta) : tl === 'right' ? normCdf(delta - crit) : normCdf(-delta - crit);
  const xs = linspace(Math.min(mu0, mu1) - 4.5 * se, Math.max(mu0, mu1) + 4.5 * se, 241);
  const nullY = xs.map((x) => normPdf((x - mu0) / se) / se), altY = xs.map((x) => normPdf((x - mu1) / se) / se);
  const cl = mu0 - crit * se, cr = mu0 + crit * se;
  const reg = [...(tl !== 'right' ? [{ from: xs[0], to: cl }] : []), ...(tl !== 'left' ? [{ from: cr, to: xs[xs.length - 1] }] : [])];
  const hyp = tl === 'two' ? 'μ ≠ μ₀' : tl === 'left' ? 'μ < μ₀' : 'μ > μ₀';
  const mk = [...(tl !== 'right' ? [{ x: cl, label: `crit ${fmt(cl)}`, tone: 'b' as const }] : []), ...(tl !== 'left' ? [{ x: cr, label: `crit ${fmt(cr)}`, tone: 'b' as const }] : []), { x: mu0, label: `μ₀ = ${fmt(mu0)}`, tone: 'a' as const }, { x: mu1, label: `μ₁ = ${fmt(mu1)}`, tone: 'c' as const }];
  const s = new Steps();
  s.add(undefined, 'Two possible worlds', `The solid curve is the sampling distribution of x̄ if H₀ (μ = ${fmt(mu0)}) is true; the dashed curve is the one if the true mean is μ₁ = ${fmt(mu1)}. Both have standard error σ ÷ √n = ${fmt(se)}. We test H₀ against ${hyp} at α = ${fmt(a)}.`, { plot: { kind: 'curve', xs, ys: nullY, extra: { xs, ys: altY, label: 'true mean' }, markers: mk.slice(-2) }, results: [row('Standard error', fmt(se))] });
  s.add(L.delta, `Effect size δ = (${fmt(mu1)} − ${fmt(mu0)}) ÷ ${fmt(se)} = ${fmt(delta)}`, `δ measures how far apart the two worlds are, in standard errors: ${fmt(delta)}. The bigger |δ|, the easier it is to tell them apart.`, { results: [row('δ', fmt(delta))] });
  s.add(L.crit, `Reject H₀ if x̄ ${tl === 'two' ? `< ${fmt(cl)} or > ${fmt(cr)}` : tl === 'left' ? `< ${fmt(cl)}` : `> ${fmt(cr)}`}`, `The test rejects when x̄ falls in the shaded rejection region, which holds probability α = ${fmt(a)} under H₀ (Type I error, a false alarm). The critical z is ${fmt(crit)}.`, { plot: { kind: 'curve', xs, ys: nullY, shade: reg, extra: { xs, ys: altY, label: 'true mean' }, markers: mk }, results: [row('Critical z', fmt(crit)), row('Type I error α', fmt(a))] });
  s.add(L.power, `Power = ${fmt(power)}`, `Power is the chance the test rejects H₀ when the true mean really is μ₁: the area of the dashed curve inside the rejection region = ${fmt(power)}.`, { results: [row('Power 1 − β', fmt(power))] });
  s.add(L.ret, `Type II error β = ${fmt(1 - power)}`, `β = 1 − power = ${fmt(1 - power)} is the chance of missing a real difference of this size. To raise power: increase n, accept a larger α, or look for a bigger effect.`, { results: [row('Type II error β', fmt(1 - power))] });
  return s.finish(`Power = ${fmt(power)}, Type II error β = ${fmt(1 - power)} (n = ${n}, α = ${fmt(a)})`, { power, beta: 1 - power, crit, delta, se });
}
void ({} as VizState);

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<TestId, AlgoInfo>> = {
  ztest: info('z test for a mean', 'Is the population mean different from a claimed value, when σ is known?', 'z = (x̄ − μ₀) ÷ (σ ÷ √n). Reject H₀ if p < α.', 'Two-tailed critical values at α = 0.05: ±1.96.', 'Using a z test when σ is estimated from the sample.', 'O(1)', 'O(1)', ZTEST_CODE),
  ttest1: info('t test for a mean', 'The same question when σ is unknown.', 't = (x̄ − μ₀) ÷ (s ÷ √n), df = n − 1.', 'For a two-tailed test double the one-tail p-value.', 'Using the z table with a small sample.', 'O(1)', 'O(1)', TTEST1_CODE),
  ttest2: info('Two-sample t test', 'Do two independent groups have different means?', 't = (x̄₁ − x̄₂) ÷ SE. Welch: SE = √(s₁²/n₁ + s₂²/n₂). Pooled: SE = √(s²p(1/n₁ + 1/n₂)).', 'Welch is safe even when the variances differ.', 'Using this for the same subjects measured twice (use the paired test).', 'O(1)', 'O(1)', TTEST2_CODE),
  paired: info('Paired t test', 'Did the same subjects change between two measurements?', 'Take the differences d = first − second and run a one-sample t test on them with μ₀ = 0.', 'Pairing removes the variation between subjects.', 'Treating paired data as two independent samples.', 'O(n)', 'O(n)', PAIRED_CODE),
  prop: info('Test for a proportion', 'Is the population proportion different from a claimed p₀?', 'z = (p̂ − p₀) ÷ √(p₀(1 − p₀) ÷ n).', 'Needs n p₀ ≥ 10 and n(1 − p₀) ≥ 10.', 'Using p̂ in the standard error (that is for the confidence interval).', 'O(1)', 'O(1)', PROP_CODE),
  gof: info('Chi-square goodness of fit', 'Do counts in categories match an expected distribution?', 'χ² = Σ (O − E)² ÷ E, df = categories − 1. Right-tailed.', 'Expected counts should be at least 5.', 'Using percentages instead of counts.', 'O(k)', 'O(k)', GOF_CODE),
  indep: info('Chi-square independence', 'Are two categorical variables associated?', 'E = row total × column total ÷ N. χ² = Σ (O − E)² ÷ E, df = (r − 1)(c − 1).', 'Large χ² means the table differs from what independence predicts.', 'Concluding that association means one variable causes the other.', 'O(r·c)', 'O(r·c)', INDEP_CODE),
  power: info('Power and Type II error', 'How likely is the test to detect a real difference of a given size?', 'Power = P(reject H₀ | μ = μ₁) = 1 − β. It grows with n, α and the effect size.', 'Type I error α is a false alarm, Type II error β is a miss.', 'Mixing up α (rejecting a true H₀) with β (keeping a false H₀).', 'O(1)', 'O(1)', POWER_CODE),
};

const f = (...ids: TestId[]) => ids as readonly string[];
export const CONFIG: PageConfig<TestId> = {
  title: 'Hypothesis testing',
  intro: 'z and t tests, tests for proportions, chi-square tests and the power of a test: hypotheses, test statistic, rejection region, p-value and decision.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'data', label: 'Sample data', hint: 'optional raw values (first sample)', initial: '', for: f('ztest', 'ttest1', 'ttest2', 'paired') },
    { key: 'data2', label: 'Second sample data', hint: 'optional raw values (second measurements for paired)', initial: '', for: f('ttest2', 'paired') },
    { key: 'mean', label: 'Sample mean x̄', initial: '103', for: f('ztest', 'ttest1', 'ttest2') },
    { key: 'sd', label: 'Sample SD s', initial: '12', for: f('ttest1', 'ttest2') },
    { key: 'n', label: 'Sample size n', initial: '36', for: f('ztest', 'ttest1', 'ttest2') },
    { key: 'mean2', label: 'Second mean x̄₂', initial: '98', for: f('ttest2') },
    { key: 'sd2', label: 'Second SD s₂', initial: '15', for: f('ttest2') },
    { key: 'n2', label: 'Second size n₂', initial: '40', for: f('ttest2') },
    { key: 'equalvar', label: 'Pool variances?', hint: 'no = Welch, yes = pooled', initial: 'no', for: f('ttest2') },
    { key: 'mu0', label: 'Claimed mean μ₀', initial: '100', for: f('ztest', 'ttest1', 'power') },
    { key: 'mu1', label: 'True mean μ₁', initial: '105', for: f('power') },
    { key: 'sigma', label: 'Population σ', initial: '12', for: f('ztest', 'power') },
    { key: 'succ', label: 'Successes', initial: '58', for: f('prop') },
    { key: 'trials', label: 'Trials', initial: '100', for: f('prop') },
    { key: 'p0', label: 'Claimed p₀', initial: '0.5', for: f('prop') },
    { key: 'observed', label: 'Observed counts', hint: 'one per category', initial: '18, 22, 16, 14, 12, 18', for: f('gof') },
    { key: 'expected', label: 'Expected', hint: 'counts or probabilities, blank = all equal', initial: '', for: f('gof') },
    { key: 'table', label: 'Table of counts', hint: 'one row per line', initial: '30 20\n20 30', multiline: true, rows: 3, for: f('indep') },
    { key: 'tail', label: 'Tail', hint: 'two, left or right', initial: 'two', for: f('ztest', 'ttest1', 'ttest2', 'paired', 'prop', 'power') },
    { key: 'alpha', label: 'Significance level α', initial: '0.05' },
  ],
  examples: [
    { label: 'z test, σ known', id: 'ztest', patch: { data: '', mean: '103', n: '36', mu0: '100', sigma: '12', tail: 'two' } },
    { label: 'Small sample t', id: 'ttest1', patch: { data: '102, 98, 110, 105, 99, 107, 111, 104', mu0: '100', tail: 'right' } },
    { label: 'Two groups', id: 'ttest2', patch: { data: '', data2: '', mean: '103', sd: '12', n: '36', mean2: '98', sd2: '15', n2: '40', equalvar: 'no', tail: 'two' } },
    { label: 'Before and after', id: 'paired', patch: { data: '82, 75, 90, 68, 77, 85, 71, 80', data2: '78, 72, 85, 70, 70, 80, 69, 74', tail: 'right' } },
    { label: 'Fair coin?', id: 'prop', patch: { succ: '58', trials: '100', p0: '0.5', tail: 'two' } },
    { label: 'Loaded die?', id: 'gof', patch: { observed: '18, 22, 16, 14, 12, 18', expected: '' } },
    { label: 'Linked variables', id: 'indep', patch: { table: '30 20\n20 30' } },
    { label: 'Power', id: 'power', patch: { mu0: '100', mu1: '105', sigma: '12', n: '36', tail: 'two' } },
  ],
  run(id, v) {
    const vals = { data: '', data2: '', ...v };
    switch (id) {
      case 'ztest': return traceZTest(vals);
      case 'ttest1': return traceTTest1(vals);
      case 'ttest2': return traceTTest2(vals);
      case 'paired': return tracePaired(vals);
      case 'prop': return traceProp(vals);
      case 'gof': return traceGof(vals);
      case 'indep': return traceIndep(vals);
      case 'power': return tracePower(vals);
    }
  },
};
