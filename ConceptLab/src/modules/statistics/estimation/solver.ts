import { Steps, fmt, fmtP, lineOf, linspace, need, num, nums, row, sumOf, type Plot, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';
import { chi2Inv, normInv, normPdf, tInv, tPdf, chi2Pdf } from '../shared/special';

/** Confidence intervals for a mean (σ known: z; σ unknown: t), a proportion, a variance, and the sample size needed for a chosen margin of error. */
export type EstId = 'ciz' | 'cit' | 'ciprop' | 'civar' | 'samplesize';
export const IDS: readonly EstId[] = ['ciz', 'cit', 'ciprop', 'civar', 'samplesize'];

const INV_DECL: readonly string[] = [
  'double normalInv(double p);     // z with P(Z <= z) = p',
  'double tInv(double p, double df);',
  'double chiSquareInv(double p, double k);',
  '',
];
export const CIZ_CODE: readonly string[] = [
  ...INV_DECL.slice(0, 1), '',
  'struct Interval { double low, high, margin; };',
  '',
  'Interval meanZ(double mean, double sigma, int n, double conf) {',
  '    double se = sigma / sqrt(n);',
  '    double z = normalInv((1 + conf) / 2);',
  '    double margin = z * se;',
  '    return {mean - margin, mean + margin, margin};',
  '}',
];
export const CIT_CODE: readonly string[] = [
  ...INV_DECL.slice(1, 2), '',
  'struct Interval { double low, high, margin; };',
  '',
  'Interval meanT(double mean, double s, int n, double conf) {',
  '    double se = s / sqrt(n);',
  '    double t = tInv((1 + conf) / 2, n - 1);',
  '    double margin = t * se;',
  '    return {mean - margin, mean + margin, margin};',
  '}',
];
export const CIPROP_CODE: readonly string[] = [
  ...INV_DECL.slice(0, 1), '',
  'struct Interval { double low, high; };',
  '',
  'Interval proportionWald(int x, int n, double conf) {',
  '    double p = (double)x / n;',
  '    double z = normalInv((1 + conf) / 2);',
  '    double margin = z * sqrt(p * (1 - p) / n);',
  '    return {p - margin, p + margin};',
  '}',
  '',
  'Interval proportionWilson(int x, int n, double conf) {',
  '    double p = (double)x / n;',
  '    double z = normalInv((1 + conf) / 2);',
  '    double z2 = z * z;',
  '    double centre = (p + z2 / (2 * n)) / (1 + z2 / n);',
  '    double half = z * sqrt(p * (1 - p) / n + z2 / (4.0 * n * n))',
  '                  / (1 + z2 / n);',
  '    return {centre - half, centre + half};',
  '}',
];
export const CIVAR_CODE: readonly string[] = [
  ...INV_DECL.slice(2, 3), '',
  'struct Interval { double low, high; };',
  '',
  'Interval variance(double s2, int n, double conf) {',
  '    double a = (1 - conf) / 2;',
  '    double lowChi = chiSquareInv(a, n - 1);',
  '    double highChi = chiSquareInv(1 - a, n - 1);',
  '    return {(n - 1) * s2 / highChi, (n - 1) * s2 / lowChi};',
  '}',
];
export const SAMPLESIZE_CODE: readonly string[] = [
  ...INV_DECL.slice(0, 1), '',
  'int sizeForMean(double sigma, double margin, double conf) {',
  '    double z = normalInv((1 + conf) / 2);',
  '    return (int)ceil(pow(z * sigma / margin, 2));',
  '}',
  '',
  'int sizeForProportion(double p, double margin, double conf) {',
  '    double z = normalInv((1 + conf) / 2);',
  '    return (int)ceil(z * z * p * (1 - p) / (margin * margin));',
  '}',
];
export const CODE: Readonly<Record<EstId, readonly string[]>> = { ciz: CIZ_CODE, cit: CIT_CODE, ciprop: CIPROP_CODE, civar: CIVAR_CODE, samplesize: SAMPLESIZE_CODE };
export const LINES = {
  ciz: { se: lineOf(CIZ_CODE, 'double se = sigma / sqrt(n);'), crit: lineOf(CIZ_CODE, 'double z = normalInv'), margin: lineOf(CIZ_CODE, 'double margin = z * se;'), interval: lineOf(CIZ_CODE, 'return {mean - margin') },
  cit: { se: lineOf(CIT_CODE, 'double se = s / sqrt(n);'), crit: lineOf(CIT_CODE, 'double t = tInv'), margin: lineOf(CIT_CODE, 'double margin = t * se;'), interval: lineOf(CIT_CODE, 'return {mean - margin') },
  ciprop: { phat: lineOf(CIPROP_CODE, 'double p = (double)x / n;'), crit: lineOf(CIPROP_CODE, 'double z = normalInv'), margin: lineOf(CIPROP_CODE, 'double margin = z * sqrt(p * (1 - p) / n);'), wald: lineOf(CIPROP_CODE, 'return {p - margin, p + margin};'), centre: lineOf(CIPROP_CODE, 'double centre ='), wilson: lineOf(CIPROP_CODE, 'return {centre - half, centre + half};') },
  civar: { alpha: lineOf(CIVAR_CODE, 'double a = (1 - conf) / 2;'), chi: lineOf(CIVAR_CODE, 'double highChi'), interval: lineOf(CIVAR_CODE, 'return {(n - 1) * s2 / highChi') },
  samplesize: { zc: lineOf(SAMPLESIZE_CODE, 'double z = normalInv', 1), mean: lineOf(SAMPLESIZE_CODE, 'return (int)ceil(pow(z * sigma / margin, 2));'), prop: lineOf(SAMPLESIZE_CODE, 'return (int)ceil(z * z * p * (1 - p)') },
} as const;

function conf(text: string): number {
  let c = num(text, 'the confidence level');
  if (c > 1) c /= 100;
  need(c >= 0.5 && c < 1, 'The confidence level must be from 50% to 99.99% (for example 0.95 or 95)');
  return c;
}
/** Mean, SD and n from raw data when given, otherwise from the summary fields. */
export function summary(v: Readonly<Record<string, string>>): { mean: number; sd: number; n: number; fromData: boolean } {
  if (v.data.trim() !== '') {
    const d = nums(v.data, 'the data');
    need(d.length >= 2 && d.length <= 200, 'Enter 2 to 200 data values');
    const m = sumOf(d) / d.length;
    return { mean: m, sd: Math.sqrt(sumOf(d.map((x) => (x - m) ** 2)) / (d.length - 1)), n: d.length, fromData: true };
  }
  const n = num(v.n, 'n'), mean = num(v.mean, 'the sample mean'), sd = num(v.sd, 'the standard deviation');
  need(Number.isInteger(n) && n >= 2 && n <= 100000, 'n must be a whole number from 2 to 100000');
  need(sd >= 0, 'The standard deviation cannot be negative');
  return { mean, sd, n, fromData: false };
}
const cc = (c: number) => `${fmt(c * 100)}%`;

/** A normal or t curve centred on the estimate, with the confidence interval shaded. */
function intervalPlot(kind: 'z' | 't', centre: number, se: number, df: number, lo: number, hi: number, label: string): Plot {
  const xs = linspace(centre - 4.5 * se, centre + 4.5 * se, 161);
  const ys = xs.map((x) => (kind === 'z' ? normPdf((x - centre) / se) : tPdf((x - centre) / se, df)) / se);
  return { kind: 'curve', xs, ys, shade: [{ from: Math.max(lo, xs[0]), to: Math.min(hi, xs[xs.length - 1]) }], markers: [{ x: lo, label: `${fmt(lo)}`, tone: 'b' }, { x: centre, label, tone: 'a' }, { x: hi, label: `${fmt(hi)}`, tone: 'b' }] };
}

function traceMean(kind: 'z' | 't', v: Readonly<Record<string, string>>): VizTrace {
  const c = conf(v.conf);
  const sm = summary(v);
  const sigma = kind === 'z' ? num(v.sigma, 'the population σ') : sm.sd;
  need(sigma > 0, kind === 'z' ? 'σ must be greater than 0' : 'The sample SD is 0 (all values equal), so the interval has no width to find');
  const L = LINES[kind === 'z' ? 'ciz' : 'cit'];
  const n = sm.n, df = n - 1, alpha = 1 - c;
  const se = sigma / Math.sqrt(n);
  const crit = kind === 'z' ? normInv(1 - alpha / 2) : tInv(1 - alpha / 2, df);
  const E = crit * se, lo = sm.mean - E, hi = sm.mean + E;
  const s = new Steps();
  const sym = kind === 'z' ? 'σ' : 's';
  s.add(L.se, `Standard error = ${fmt(sigma)} ÷ √${n} = ${fmt(se)}`, `The sample mean x̄ = ${fmt(sm.mean)} comes from ${n} values${sm.fromData ? ' (computed from your data)' : ''}. The standard error says how much a sample mean typically varies: ${sym} ÷ √n = ${fmt(sigma)} ÷ ${fmt(Math.sqrt(n))} = ${fmt(se)}.`, { plot: intervalPlot(kind, sm.mean, se, df, sm.mean, sm.mean, `x̄ = ${fmt(sm.mean)}`), results: [row('x̄', fmt(sm.mean)), row('n', String(n)), row(`${sym}`, fmt(sigma)), row('Standard error', fmt(se))] });
  s.add(L.crit, `${kind === 'z' ? 'z*' : `t* (df = ${df})`} = ${fmt(crit)}`, `For ${cc(c)} confidence leave α = ${fmt(alpha)} in the tails, ${fmt(alpha / 2)} on each side. The critical value that leaves ${fmt(alpha / 2)} above it is ${fmt(crit)}${kind === 't' ? ` (t distribution with ${df} degrees of freedom, because σ is estimated by s)` : ' (standard normal)'}.`, { results: [row(kind === 'z' ? 'Critical z*' : 'Critical t*', fmt(crit)), row('α', fmt(alpha))] });
  s.add(L.margin, `Margin of error = ${fmt(crit)} × ${fmt(se)} = ${fmt(E)}`, `Margin of error E = critical value × standard error = ${fmt(crit)} × ${fmt(se)} = ${fmt(E)}.`, { results: [row('Margin of error E', fmt(E))] });
  s.add(L.interval, `${cc(c)} CI: (${fmt(lo)}, ${fmt(hi)})`, `The interval is x̄ ± E = ${fmt(sm.mean)} ± ${fmt(E)} = (${fmt(lo)}, ${fmt(hi)}). If we repeated the sampling many times, about ${cc(c)} of intervals built this way would contain the true mean. It does not say there is a ${cc(c)} chance this particular interval does.`, { plot: intervalPlot(kind, sm.mean, se, df, lo, hi, `x̄ = ${fmt(sm.mean)}`), results: [row('Lower', fmt(lo)), row('Upper', fmt(hi))] });
  return s.finish(`${cc(c)} confidence interval for the mean: (${fmt(lo)}, ${fmt(hi)}), margin of error ${fmt(E)}`, { low: lo, high: hi, margin: E, crit, se });
}
export const traceCiz = (v: Readonly<Record<string, string>>) => traceMean('z', v);
export const traceCit = (v: Readonly<Record<string, string>>) => traceMean('t', v);

export function traceCiProp(v: Readonly<Record<string, string>>): VizTrace {
  const c = conf(v.conf), x = num(v.succ, 'the number of successes'), n = num(v.trials, 'the number of trials');
  need(Number.isInteger(n) && n >= 1 && n <= 1e6 && Number.isInteger(x) && x >= 0 && x <= n, 'Successes and trials must be whole numbers with 0 ≤ successes ≤ trials ≤ 1000000');
  const L = LINES.ciprop;
  const p = x / n, z = normInv(1 - (1 - c) / 2);
  const margin = z * Math.sqrt((p * (1 - p)) / n), lo = p - margin, hi = p + margin;
  const z2 = z * z, centre = (p + z2 / (2 * n)) / (1 + z2 / n), half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  const se = Math.sqrt((p * (1 - p)) / n) || 1e-9;
  const s = new Steps();
  s.add(L.phat, `Sample proportion p̂ = ${x} ÷ ${n} = ${fmt(p)}`, `${x} successes out of ${n} gives p̂ = ${fmt(p)}.`, { plot: intervalPlot('z', p, se, 0, p, p, `p̂ = ${fmt(p)}`), results: [row('p̂', fmt(p))] });
  s.add(L.crit, `z* = ${fmt(z)}`, `For ${cc(c)} confidence the critical value of the standard normal is z* = ${fmt(z)}.`, { results: [row('Critical z*', fmt(z))] });
  s.add(L.margin, `Margin of error = ${fmt(z)} × √(${fmt(p)} × ${fmt(1 - p)} ÷ ${n}) = ${fmt(margin)}`, `The standard error of a proportion is √(p̂(1 − p̂) ÷ n) = ${fmt(Math.sqrt((p * (1 - p)) / n))}, so E = ${fmt(margin)}.`, { results: [row('Margin of error', fmt(margin))] });
  s.add(L.wald, `Wald interval: (${fmt(lo)}, ${fmt(hi)})`, `The usual textbook interval is p̂ ± E = (${fmt(lo)}, ${fmt(hi)}). It works well when n p̂ and n(1 − p̂) are both at least 10 (here ${fmt(n * p)} and ${fmt(n * (1 - p))}).${lo < 0 || hi > 1 ? ' Part of this interval lies outside 0 to 1, a sign that Wald is unreliable here.' : ''}`, { plot: intervalPlot('z', p, se, 0, lo, hi, `p̂ = ${fmt(p)}`), results: [row('Wald lower', fmt(lo)), row('Wald upper', fmt(hi))] });
  s.add(L.centre, 'Wilson centre', `The Wilson interval pulls the centre slightly towards 0.5: (p̂ + z² ÷ 2n) ÷ (1 + z² ÷ n) = ${fmt(centre)}.`, { results: [row('Wilson centre', fmt(centre))] });
  s.add(L.wilson, `Wilson interval: (${fmt(centre - half)}, ${fmt(centre + half)})`, `Wilson interval = centre ± ${fmt(half)} = (${fmt(centre - half)}, ${fmt(centre + half)}). It stays inside 0 to 1 and is better for small n or p̂ near 0 or 1.`, { results: [row('Wilson lower', fmt(centre - half)), row('Wilson upper', fmt(centre + half))] });
  return s.finish(`${cc(c)} CI for the proportion: Wald (${fmt(lo)}, ${fmt(hi)}), Wilson (${fmt(centre - half)}, ${fmt(centre + half)})`, { phat: p, waldLow: lo, waldHigh: hi, wilsonLow: centre - half, wilsonHigh: centre + half });
}

export function traceCiVar(v: Readonly<Record<string, string>>): VizTrace {
  const c = conf(v.conf), sm = summary(v);
  need(sm.sd > 0, 'The sample SD must be greater than 0');
  const L = LINES.civar, n = sm.n, df = n - 1, s2 = sm.sd * sm.sd, a = (1 - c) / 2;
  const lowChi = chi2Inv(a, df), highChi = chi2Inv(1 - a, df);
  const lo = (df * s2) / highChi, hi = (df * s2) / lowChi;
  const xs = linspace(Math.max(0.01, chi2Inv(0.0005, df)), chi2Inv(0.9995, df), 161);
  const plot: Plot = { kind: 'curve', xs, ys: xs.map((x) => chi2Pdf(x, df)), shade: [{ from: lowChi, to: highChi }], markers: [{ x: lowChi, label: `χ² = ${fmt(lowChi)}`, tone: 'b' }, { x: highChi, label: `χ² = ${fmt(highChi)}`, tone: 'b' }] };
  const s = new Steps();
  s.add(L.alpha, `s² = ${fmt(s2)}, df = ${df}`, `The sample variance is s² = ${fmt(sm.sd)}² = ${fmt(s2)} with n = ${n}, so there are ${df} degrees of freedom. The quantity (n − 1)s² ÷ σ² follows a chi-square distribution with ${df} degrees of freedom. Leave α ÷ 2 = ${fmt(a)} in each tail.`, { results: [row('s²', fmt(s2)), row('df', String(df)), row('α ÷ 2', fmt(a))] });
  s.add(L.chi, `Chi-square values ${fmt(lowChi)} and ${fmt(highChi)}`, `The chi-square curve is not symmetric, so the two critical values are different: χ²(α/2) = ${fmt(lowChi)} and χ²(1 − α/2) = ${fmt(highChi)}.`, { plot, results: [row('χ² lower', fmt(lowChi)), row('χ² upper', fmt(highChi))] });
  s.add(L.interval, `${cc(c)} CI for σ²: (${fmt(lo)}, ${fmt(hi)})`, `The upper chi-square value gives the lower limit: (n − 1)s² ÷ ${fmt(highChi)} = ${fmt(lo)}. The lower chi-square value gives the upper limit: ${fmt(df * s2)} ÷ ${fmt(lowChi)} = ${fmt(hi)}. Taking square roots, the interval for σ is (${fmt(Math.sqrt(lo))}, ${fmt(Math.sqrt(hi))}).`, { results: [row('σ² lower', fmt(lo)), row('σ² upper', fmt(hi)), row('σ lower', fmt(Math.sqrt(lo))), row('σ upper', fmt(Math.sqrt(hi)))] });
  return s.finish(`${cc(c)} CI for the variance: (${fmt(lo)}, ${fmt(hi)}); for the SD: (${fmt(Math.sqrt(lo))}, ${fmt(Math.sqrt(hi))})`, { low: lo, high: hi, sdLow: Math.sqrt(lo), sdHigh: Math.sqrt(hi), lowChi, highChi });
}

export function traceSampleSize(v: Readonly<Record<string, string>>): VizTrace {
  const c = conf(v.conf);
  const L = LINES.samplesize, z = normInv(1 - (1 - c) / 2);
  const s = new Steps();
  const sigma = v.sigma.trim() === '' ? null : num(v.sigma, 'σ');
  const E = sigma === null ? 0 : num(v.margin, 'the margin of error for the mean');
  const Ep = num(v.pmargin, 'the margin of error for the proportion');
  need(Ep > 0 && Ep < 1, 'The margin of error for a proportion must be between 0 and 1 (for example 0.03)');
  if (sigma !== null) need(E > 0, 'The margin of error must be greater than 0');
  const p = v.pguess.trim() === '' ? 0.5 : num(v.pguess, 'the guess for p');
  need(p >= 0 && p <= 1, 'The guess for p must be from 0 to 1');
  if (sigma !== null) need(sigma > 0, 'σ must be greater than 0');
  s.add(L.zc, `z* = ${fmt(z)} for ${cc(c)} confidence`, `The width of the interval is set by z* = ${fmt(z)} and by the margin of error you want to achieve.`, { results: [row('z*', fmt(z))] });
  const out: Record<string, number> = {};
  const parts: string[] = [];
  if (sigma !== null) {
    const raw = ((z * sigma) / E) ** 2, n = Math.ceil(raw);
    s.add(L.mean, `For a mean: n = (${fmt(z)} × ${fmt(sigma)} ÷ ${fmt(E)})² = ${fmt(raw)} → ${n}`, `Solve E = z* σ ÷ √n for n: n = (z* σ ÷ E)² = ${fmt(raw)}. Always round UP (never down), so n = ${n}.`, { results: [row('n for a mean', String(n))] });
    out.meanN = n; parts.push(`${n} to estimate a mean`);
  }
  const rawP = (z * z * p * (1 - p)) / (Ep * Ep), nP = Math.ceil(rawP);
  s.add(L.prop, `For a proportion (p = ${fmt(p)}): n = ${fmt(rawP)} → ${nP}`, `n = z*² p(1 − p) ÷ E² = ${fmt(z * z)} × ${fmt(p * (1 - p))} ÷ ${fmt(Ep * Ep)} = ${fmt(rawP)}, rounded up to ${nP}. ${v.pguess.trim() === '' ? 'With no prior guess, p = 0.5 is used because it gives the largest, safest n.' : ''}`, { results: [row('n for a proportion', String(nP))] });
  out.propN = nP; parts.push(`${nP} to estimate a proportion`);
  return s.finish(`Sample size needed: ${parts.join('; ')}`, { ...out, z });
}

const info = (name: string, summary2: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary: summary2, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<EstId, AlgoInfo>> = {
  ciz: info('Mean, σ known (z)', 'A range of plausible values for the population mean when the population standard deviation is known.', 'x̄ ± z* · σ ÷ √n, where z* leaves (1 − C) ÷ 2 in each tail.', 'For 90%, 95%, 99% confidence z* is 1.645, 1.960, 2.576.', 'Reading a 95% interval as "95% of the data lie in it".', 'O(1)', 'O(1)', CIZ_CODE),
  cit: info('Mean, σ unknown (t)', 'The same, when σ is estimated by the sample standard deviation s.', 'x̄ ± t* · s ÷ √n, with t* from the t distribution with n − 1 degrees of freedom.', 't* is bigger than z* for small n, so the interval is wider.', 'Using z* with a small sample and unknown σ.', 'O(1)', 'O(1)', CIT_CODE),
  ciprop: info('Proportion', 'A range of plausible values for a population proportion.', 'p̂ ± z* √(p̂(1 − p̂) ÷ n). Wilson is a safer variant for small samples.', 'Check n p̂ ≥ 10 and n(1 − p̂) ≥ 10 for the usual interval.', 'Using the interval when p̂ is 0 or 1: it collapses to a single point.', 'O(1)', 'O(1)', CIPROP_CODE),
  civar: info('Variance and SD', 'A range of plausible values for σ² using the chi-square distribution.', '((n − 1)s² ÷ χ²₁₋α/₂ , (n − 1)s² ÷ χ²α/₂).', 'Take square roots of both ends for an interval for σ.', 'Using the larger chi-square value for the upper limit (it gives the lower limit).', 'O(1)', 'O(1)', CIVAR_CODE),
  samplesize: info('Sample size', 'How many observations are needed to reach a margin of error E.', 'Mean: n = (z* σ ÷ E)². Proportion: n = z*² p(1 − p) ÷ E². Round up.', 'Halving E needs four times the sample.', 'Rounding down, or forgetting p = 0.5 is the worst case.', 'O(1)', 'O(1)', SAMPLESIZE_CODE),
};

const f = (...ids: EstId[]) => ids as readonly string[];
export const CONFIG: PageConfig<EstId> = {
  title: 'Estimation',
  intro: 'Confidence intervals for a mean, a proportion and a variance, and the sample size needed for a chosen margin of error.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'data', label: 'Data', hint: 'optional: raw values, or leave blank and use the summary', initial: '', for: f('ciz', 'cit', 'civar') },
    { key: 'mean', label: 'Sample mean x̄', initial: '52', for: f('ciz', 'cit') },
    { key: 'sd', label: 'Sample SD s', initial: '8', for: f('cit', 'civar') },
    { key: 'sigma', label: 'Population σ', hint: 'known; for sample size optional', initial: '8', for: f('ciz', 'samplesize') },
    { key: 'n', label: 'Sample size n', initial: '36', for: f('ciz', 'cit', 'civar') },
    { key: 'succ', label: 'Successes', initial: '56', for: f('ciprop') },
    { key: 'trials', label: 'Trials', initial: '200', for: f('ciprop') },
    { key: 'margin', label: 'Margin of error for a mean', hint: 'used when σ is given', initial: '3', for: f('samplesize') },
    { key: 'pmargin', label: 'Margin of error for a proportion', hint: 'for example 0.03', initial: '0.03', for: f('samplesize') },
    { key: 'pguess', label: 'Guess for p', hint: 'blank means 0.5', initial: '', for: f('samplesize') },
    { key: 'conf', label: 'Confidence level', hint: '0.95 or 95', initial: '0.95' },
  ],
  examples: [
    { label: 'Mean, σ known', id: 'ciz', patch: { mean: '52', sigma: '8', n: '36', conf: '0.95' } },
    { label: 'Small sample (t)', id: 'cit', patch: { data: '12.1, 11.8, 12.6, 12.0, 11.5, 12.3, 12.8, 11.9', conf: '0.95' } },
    { label: 'Poll', id: 'ciprop', patch: { succ: '56', trials: '200', conf: '0.95' } },
    { label: 'Rare event', id: 'ciprop', patch: { succ: '2', trials: '40', conf: '0.95' } },
    { label: 'Variance', id: 'civar', patch: { data: '', sd: '4.2', n: '20', conf: '0.95' } },
    { label: 'Survey size', id: 'samplesize', patch: { sigma: '15', margin: '3', pmargin: '0.03', pguess: '', conf: '0.95' } },
  ],
  run(id, v) {
    const vals = { data: '', mean: '', sd: '', n: '', sigma: '', conf: '', pmargin: '', pguess: '', margin: '', ...v };
    switch (id) {
      case 'ciz': return traceCiz(vals);
      case 'cit': return traceCit(vals);
      case 'ciprop': return traceCiProp(vals);
      case 'civar': return traceCiVar(vals);
      case 'samplesize': return traceSampleSize(vals);
    }
  },
};
void fmtP;
