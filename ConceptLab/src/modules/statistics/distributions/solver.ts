import { Steps, fmt, fmtP, lineOf, linspace, need, num, row, type Plot, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';
import { betaI, binomPmf, chi2Cdf, chi2Inv, chi2Pdf, fCdf, fInv, fPdf, geomPmf, gammaP, invert, normCdf, normInv, normPdf, poissonPmf, tCdf, tInv, tPdf } from '../shared/special';

/**
 * Probability distributions: binomial, Poisson, geometric (discrete) and uniform, normal, exponential, t, chi-square, F
 * (continuous), plus a central limit theorem demonstration. Every page step names the formula and fills in the numbers.
 */
export type DistId = 'binomial' | 'poisson' | 'geometric' | 'normal' | 'uniform' | 'exponential' | 'tdist' | 'chisq' | 'fdist' | 'clt';
export const IDS: readonly DistId[] = ['binomial', 'poisson', 'geometric', 'normal', 'uniform', 'exponential', 'tdist', 'chisq', 'fdist', 'clt'];

const BINOM_CODE: readonly string[] = [
  'double binomialPmf(int k, int n, double p) {',
  '    if (k < 0 || k > n) return 0;',
  '    if (p == 0) return k == 0;',
  '    if (p == 1) return k == n;',
  '    double logC = lgamma(n + 1) - lgamma(k + 1)',
  '                - lgamma(n - k + 1);',
  '    return exp(logC + k * log(p) + (n - k) * log(1 - p));',
  '}',
  '',
  'double binomialCdf(int k, int n, double p) {',
  '    double s = 0;',
  '    for (int i = 0; i <= k; i++) s += binomialPmf(i, n, p);',
  '    return s;',
  '}',
];
const POISSON_CODE: readonly string[] = [
  'double poissonPmf(int k, double lambda) {',
  '    if (k < 0) return 0;',
  '    return exp(-lambda + k * log(lambda) - lgamma(k + 1));',
  '}',
  '',
  'double poissonCdf(int k, double lambda) {',
  '    double s = 0;',
  '    for (int i = 0; i <= k; i++) s += poissonPmf(i, lambda);',
  '    return s;',
  '}',
];
const GEOM_CODE: readonly string[] = [
  'double geometricPmf(int k, double p) {',
  '    if (k < 1) return 0;',
  '    return pow(1 - p, k - 1) * p;     // first success on try k',
  '}',
  '',
  'double geometricCdf(int k, double p) {',
  '    if (k < 1) return 0;',
  '    return 1 - pow(1 - p, k);',
  '}',
];
const QUANTILE = (params: string, lo: string, hi: string, call: string): readonly string[] => [
  '',
  `double quantile(double p, ${params}) {`,
  `    double lo = ${lo}, hi = ${hi};`,
  '    for (int i = 0; i < 200; i++) {',
  '        double m = (lo + hi) / 2;',
  `        if (${call} < p) lo = m; else hi = m;`,
  '    }',
  '    return (lo + hi) / 2;',
  '}',
];
const NORMAL_CODE: readonly string[] = [
  'double normalPdf(double x, double mu, double sigma) {',
  '    double z = (x - mu) / sigma;',
  '    return exp(-z * z / 2) / (sigma * sqrt(2 * M_PI));',
  '}',
  '',
  'double normalCdf(double x, double mu, double sigma) {',
  '    return 0.5 * erfc(-(x - mu) / (sigma * sqrt(2.0)));',
  '}',
  ...QUANTILE('double mu, double sigma', 'mu - 40 * sigma', 'mu + 40 * sigma', 'normalCdf(m, mu, sigma)'),
];
const UNIFORM_CODE: readonly string[] = [
  'double uniformPdf(double x, double a, double b) {',
  '    return (x >= a && x <= b) ? 1 / (b - a) : 0;',
  '}',
  '',
  'double uniformCdf(double x, double a, double b) {',
  '    if (x <= a) return 0;',
  '    if (x >= b) return 1;',
  '    return (x - a) / (b - a);',
  '}',
];
const EXP_CODE: readonly string[] = [
  'double exponentialPdf(double x, double rate) {',
  '    return x < 0 ? 0 : rate * exp(-rate * x);',
  '}',
  '',
  'double exponentialCdf(double x, double rate) {',
  '    return x < 0 ? 0 : 1 - exp(-rate * x);',
  '}',
];
export const BETA_CODE: readonly string[] = [
  '',
  'double betacf(double x, double a, double b) {',
  '    const double tiny = 1e-300;',
  '    double qab = a + b, qap = a + 1, qam = a - 1;',
  '    double c = 1, d = 1 - qab * x / qap;',
  '    if (fabs(d) < tiny) d = tiny;',
  '    d = 1 / d;',
  '    double h = d;',
  '    for (int m = 1; m < 1000; m++) {',
  '        int m2 = 2 * m;',
  '        double aa = m * (b - m) * x / ((qam + m2) * (a + m2));',
  '        d = 1 + aa * d; if (fabs(d) < tiny) d = tiny;',
  '        c = 1 + aa / c; if (fabs(c) < tiny) c = tiny;',
  '        d = 1 / d; h *= d * c;',
  '        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));',
  '        d = 1 + aa * d; if (fabs(d) < tiny) d = tiny;',
  '        c = 1 + aa / c; if (fabs(c) < tiny) c = tiny;',
  '        d = 1 / d;',
  '        double del = d * c;',
  '        h *= del;',
  '        if (fabs(del - 1) < 1e-16) break;',
  '    }',
  '    return h;',
  '}',
  '',
  'double betaI(double x, double a, double b) {   // I_x(a, b)',
  '    if (x <= 0) return 0;',
  '    if (x >= 1) return 1;',
  '    double front = exp(lgamma(a + b) - lgamma(a) - lgamma(b)',
  '                       + a * log(x) + b * log(1 - x));',
  '    if (x < (a + 1) / (a + b + 2))',
  '        return front * betacf(x, a, b) / a;',
  '    return 1 - front * betacf(1 - x, b, a) / b;',
  '}',
];
export const GAMMA_CODE: readonly string[] = [
  '',
  'double gammaP(double a, double x) {   // regularised P(a, x)',
  '    if (x <= 0) return 0;',
  '    double ap = a, del = 1 / a, sum = del;',
  '    if (x < a + 1) {',
  '        for (int n = 0; n < 1000; n++) {',
  '            ap++; del *= x / ap; sum += del;',
  '            if (fabs(del) < fabs(sum) * 1e-16) break;',
  '        }',
  '        return sum * exp(-x + a * log(x) - lgamma(a));',
  '    }',
  '    const double tiny = 1e-300;',
  '    double b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;',
  '    for (int i = 1; i < 1000; i++) {',
  '        double an = -i * (i - a);',
  '        b += 2;',
  '        d = an * d + b; if (fabs(d) < tiny) d = tiny;',
  '        c = b + an / c; if (fabs(c) < tiny) c = tiny;',
  '        d = 1 / d;',
  '        double del2 = d * c;',
  '        h *= del2;',
  '        if (fabs(del2 - 1) < 1e-16) break;',
  '    }',
  '    return 1 - exp(-x + a * log(x) - lgamma(a)) * h;',
  '}',
];
const T_CODE: readonly string[] = [
  ...BETA_CODE.slice(1),
  '',
  'double tPdf(double t, double df) {',
  '    double logc = lgamma((df + 1) / 2) - lgamma(df / 2)',
  '                - 0.5 * log(df * M_PI);',
  '    return exp(logc - (df + 1) / 2 * log(1 + t * t / df));',
  '}',
  '',
  'double tCdf(double t, double df) {',
  '    double tail = 0.5 * betaI(df / (df + t * t), df / 2, 0.5);',
  '    return t > 0 ? 1 - tail : tail;',
  '}',
  ...QUANTILE('double df', '-1e4', '1e4', 'tCdf(m, df)'),
];
const CHISQ_CODE: readonly string[] = [
  ...GAMMA_CODE.slice(1),
  '',
  'double chiSquarePdf(double x, double k) {',
  '    if (x <= 0) return 0;',
  '    return exp((k / 2 - 1) * log(x) - x / 2',
  '               - (k / 2) * log(2.0) - lgamma(k / 2));',
  '}',
  '',
  'double chiSquareCdf(double x, double k) {',
  '    return gammaP(k / 2, x / 2);',
  '}',
  ...QUANTILE('double k', '0', '1e4', 'chiSquareCdf(m, k)'),
];
const F_CODE: readonly string[] = [
  ...BETA_CODE.slice(1),
  '',
  'double fCdf(double x, double d1, double d2) {',
  '    if (x <= 0) return 0;',
  '    return betaI(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2);',
  '}',
  ...QUANTILE('double d1, double d2', '0', '1e5', 'fCdf(m, d1, d2)'),
];
export const CLT_CODE: readonly string[] = [
  'double nextUniform(unsigned& seed) {',
  '    seed = seed * 1664525u + 1013904223u;',
  '    return (seed >> 8) / 16777216.0;',
  '}',
  '',
  'double draw(int source, unsigned& seed) {',
  '    double u = nextUniform(seed);',
  '    if (source == 0) return u;                  // uniform(0, 1)',
  '    if (source == 1) return -log(1 - u);        // exponential(1)',
  '    return u < 0.2 ? 1 : 0;                     // Bernoulli(0.2)',
  '}',
  '',
  'vector<double> sampleMeans(int source, int n, int trials,',
  '                           unsigned seed) {',
  '    vector<double> means;',
  '    for (int t = 0; t < trials; t++) {',
  '        double sum = 0;',
  '        for (int i = 0; i < n; i++) sum += draw(source, seed);',
  '        means.push_back(sum / n);',
  '    }',
  '    return means;',
  '}',
];
export const CODE: Readonly<Record<DistId, readonly string[]>> = { binomial: BINOM_CODE, poisson: POISSON_CODE, geometric: GEOM_CODE, normal: NORMAL_CODE, uniform: UNIFORM_CODE, exponential: EXP_CODE, tdist: T_CODE, chisq: CHISQ_CODE, fdist: F_CODE, clt: CLT_CODE };

export const LINES = {
  binomial: { pmf: lineOf(BINOM_CODE, 'return exp(logC + k * log(p)'), cdf: lineOf(BINOM_CODE, 'for (int i = 0; i <= k; i++) s += binomialPmf') },
  poisson: { pmf: lineOf(POISSON_CODE, 'return exp(-lambda + k * log(lambda)'), cdf: lineOf(POISSON_CODE, 'for (int i = 0; i <= k; i++) s += poissonPmf') },
  geometric: { pmf: lineOf(GEOM_CODE, 'return pow(1 - p, k - 1) * p;'), cdf: lineOf(GEOM_CODE, 'return 1 - pow(1 - p, k);') },
  normal: { pdf: lineOf(NORMAL_CODE, 'return exp(-z * z / 2)'), cdf: lineOf(NORMAL_CODE, 'return 0.5 * erfc('), quantile: lineOf(NORMAL_CODE, 'if (normalCdf(m, mu, sigma) < p) lo = m; else hi = m;') },
  uniform: { pdf: lineOf(UNIFORM_CODE, 'return (x >= a && x <= b) ? 1 / (b - a) : 0;'), cdf: lineOf(UNIFORM_CODE, 'return (x - a) / (b - a);') },
  exponential: { pdf: lineOf(EXP_CODE, 'return x < 0 ? 0 : rate * exp(-rate * x);'), cdf: lineOf(EXP_CODE, 'return x < 0 ? 0 : 1 - exp(-rate * x);') },
  tdist: { pdf: lineOf(T_CODE, 'return exp(logc - (df + 1) / 2'), cdf: lineOf(T_CODE, 'return t > 0 ? 1 - tail : tail;'), quantile: lineOf(T_CODE, 'if (tCdf(m, df) < p) lo = m; else hi = m;') },
  chisq: { pdf: lineOf(CHISQ_CODE, '- (k / 2) * log(2.0) - lgamma(k / 2));'), cdf: lineOf(CHISQ_CODE, 'return gammaP(k / 2, x / 2);'), quantile: lineOf(CHISQ_CODE, 'if (chiSquareCdf(m, k) < p) lo = m; else hi = m;') },
  fdist: { pdf: lineOf(F_CODE, 'if (x <= 0) return 0;'), cdf: lineOf(F_CODE, 'return betaI(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2);'), quantile: lineOf(F_CODE, 'if (fCdf(m, d1, d2) < p) lo = m; else hi = m;') },
  clt: { draw: lineOf(CLT_CODE, 'double u = nextUniform(seed);'), mean: lineOf(CLT_CODE, 'means.push_back(sum / n);'), sum: lineOf(CLT_CODE, 'for (int i = 0; i < n; i++) sum += draw(source, seed);') },
} as const;

const DISCRETE = new Set<DistId>(['binomial', 'poisson', 'geometric']);
interface Disc { pmf: (k: number) => number; mean: number; variance: number; first: number; last: number; formula: string; cdfNote: string }
function makeDiscrete(id: DistId, v: Readonly<Record<string, string>>): Disc {
  if (id === 'binomial') {
    const n = num(v.n, 'n'), p = num(v.p, 'p');
    need(Number.isInteger(n) && n >= 1 && n <= 100, 'n must be a whole number from 1 to 100'); need(p >= 0 && p <= 1, 'p must be from 0 to 1');
    return { pmf: (k) => binomPmf(k, n, p), mean: n * p, variance: n * p * (1 - p), first: 0, last: n, formula: `P(X = k) = C(${n}, k) · ${fmt(p)}^k · ${fmt(1 - p)}^(${n} − k)`, cdfNote: 'Add the probabilities from 0 up to k.' };
  }
  if (id === 'poisson') {
    const l = num(v.lambda, 'λ');
    need(l > 0 && l <= 50, 'λ must be greater than 0 and at most 50');
    return { pmf: (k) => poissonPmf(k, l), mean: l, variance: l, first: 0, last: Math.min(120, Math.ceil(l + 5 * Math.sqrt(l) + 5)), formula: `P(X = k) = e^(−${fmt(l)}) · ${fmt(l)}^k ÷ k!`, cdfNote: 'Add the probabilities from 0 up to k.' };
  }
  const p = num(v.p, 'p');
  need(p > 0 && p <= 1, 'p must be greater than 0 and at most 1');
  return { pmf: (k) => geomPmf(k, p), mean: 1 / p, variance: (1 - p) / (p * p), first: 1, last: Math.min(60, Math.max(8, Math.ceil(5 / p))), formula: `P(X = k) = ${fmt(1 - p)}^(k − 1) · ${fmt(p)}  (first success on try k)`, cdfNote: 'P(X ≤ k) = 1 − (1 − p)^k.' };
}

export function traceDiscrete(id: 'binomial' | 'poisson' | 'geometric', v: Readonly<Record<string, string>>): VizTrace {
  const d = makeDiscrete(id, v);
  const k = num(v.k, 'k');
  need(Number.isInteger(k) && k >= 0 && k <= 1000, 'k must be a whole number from 0 to 1000');
  const L = LINES[id];
  const ks = Array.from({ length: d.last - d.first + 1 }, (_, i) => d.first + i);
  const probs = ks.map(d.pmf);
  const bars = (hl: number[]): Plot => ({ kind: 'bars', labels: ks.map(String), values: probs, highlight: hl });
  const idx = (kk: number) => kk - d.first;
  const cdf = (kk: number) => ks.filter((x) => x <= kk).reduce((a, x) => a + d.pmf(x), 0) + (kk > d.last ? [...Array(kk - d.last).keys()].reduce((a, i) => a + d.pmf(d.last + 1 + i), 0) : 0);
  const pk = d.pmf(k), cd = cdf(k), ge = 1 - cdf(k - 1);
  const s = new Steps();
  s.add(L.pmf, `${id[0].toUpperCase() + id.slice(1)} distribution`, `${d.formula}. Mean = ${fmt(d.mean)}, variance = ${fmt(d.variance)}, standard deviation = ${fmt(Math.sqrt(d.variance))}. The bars show P(X = k) for each k.`, { plot: bars([]), results: [row('Mean', fmt(d.mean)), row('Variance', fmt(d.variance))] });
  s.add(L.pmf, `P(X = ${k}) = ${fmtP(pk)}`, `Put k = ${k} in the formula: ${d.formula.split('=').slice(1).join('=').trim().replace(/k/g, String(k))} = ${fmtP(pk)}.`, { plot: bars(k >= d.first && k <= d.last ? [idx(k)] : []), results: [row(`P(X = ${k})`, fmtP(pk))] });
  s.add(L.cdf, `P(X ≤ ${k}) = ${fmtP(cd)}`, `${d.cdfNote} P(X ≤ ${k}) = ${fmtP(cd)}. The highlighted bars add up to this.`, { plot: bars(ks.filter((x) => x <= k).map(idx)), results: [row(`P(X ≤ ${k})`, fmtP(cd))] });
  s.add(L.cdf, `P(X ≥ ${k}) = ${fmtP(ge)}`, `"At least k" is the complement of "at most k − 1": P(X ≥ ${k}) = 1 − P(X ≤ ${k - 1}) = ${fmtP(ge)}.`, { plot: bars(ks.filter((x) => x >= k).map(idx)), results: [row(`P(X ≥ ${k})`, fmtP(ge))] });
  return s.finish(`P(X = ${k}) = ${fmtP(pk)}, P(X ≤ ${k}) = ${fmtP(cd)}, P(X ≥ ${k}) = ${fmtP(ge)}; mean ${fmt(d.mean)}, variance ${fmt(d.variance)}`, { pmf: pk, cdf: cd, ge, mean: d.mean, variance: d.variance });
}

interface Cont { pdf: (x: number) => number; cdf: (x: number) => number; q: (p: number) => number; mean: number | null; variance: number | null; xs: number[]; breaks?: boolean; text: string }
function makeContinuous(id: DistId, v: Readonly<Record<string, string>>): Cont {
  switch (id) {
    case 'normal': {
      const mu = num(v.mu, 'μ'), sd = num(v.sigma, 'σ');
      need(sd > 0, 'σ must be greater than 0');
      return { pdf: (x) => normPdf((x - mu) / sd) / sd, cdf: (x) => normCdf((x - mu) / sd), q: (p) => mu + sd * normInv(p), mean: mu, variance: sd * sd, xs: linspace(mu - 4 * sd, mu + 4 * sd, 161), text: `Normal(μ = ${fmt(mu)}, σ = ${fmt(sd)}). Standardise with z = (x − μ) ÷ σ and use the standard normal table.` };
    }
    case 'uniform': {
      const a = num(v.ua, 'a'), b = num(v.ub, 'b');
      need(b > a, 'b must be greater than a');
      const w = b - a;
      return { pdf: (x) => (x >= a && x <= b ? 1 / w : 0), cdf: (x) => (x <= a ? 0 : x >= b ? 1 : (x - a) / w), q: (p) => a + p * w, mean: (a + b) / 2, variance: (w * w) / 12, xs: [a - 0.15 * w, a, a, b, b, b + 0.15 * w], breaks: true, text: `Uniform(${fmt(a)}, ${fmt(b)}): every value between a and b is equally likely, with height 1 ÷ (b − a) = ${fmt(1 / w)}.` };
    }
    case 'exponential': {
      const r = num(v.rate, 'rate λ');
      need(r > 0 && r <= 100, 'The rate must be greater than 0 and at most 100');
      return { pdf: (x) => (x < 0 ? 0 : r * Math.exp(-r * x)), cdf: (x) => (x < 0 ? 0 : 1 - Math.exp(-r * x)), q: (p) => -Math.log(1 - p) / r, mean: 1 / r, variance: 1 / (r * r), xs: linspace(0, 6 / r, 161), text: `Exponential(λ = ${fmt(r)}): the waiting time until the next event. It has no memory: P(X > s + t | X > s) = P(X > t).` };
    }
    case 'tdist': {
      const df = num(v.df, 'degrees of freedom');
      need(Number.isInteger(df) && df >= 1 && df <= 500, 'Degrees of freedom must be a whole number from 1 to 500');
      return { pdf: (x) => tPdf(x, df), cdf: (x) => tCdf(x, df), q: (p) => tInv(p, df), mean: df > 1 ? 0 : null, variance: df > 2 ? df / (df - 2) : null, xs: linspace(-6, 6, 161), text: `Student's t with ${df} degrees of freedom: like the standard normal but with heavier tails, because the standard deviation is estimated. It approaches the normal as df grows.` };
    }
    case 'chisq': {
      const k = num(v.df, 'degrees of freedom');
      need(Number.isInteger(k) && k >= 1 && k <= 200, 'Degrees of freedom must be a whole number from 1 to 200');
      return { pdf: (x) => chi2Pdf(x, k), cdf: (x) => chi2Cdf(x, k), q: (p) => chi2Inv(p, k), mean: k, variance: 2 * k, xs: linspace(k === 1 ? 0.02 : 0, Math.max(8, chi2Inv(0.999, k)), 161), text: `Chi-square with ${k} degrees of freedom: the sum of ${k} squared standard normals. It is always positive and skewed to the right.` };
    }
    default: {
      const d1 = num(v.df1, 'df₁'), d2 = num(v.df2, 'df₂');
      need(Number.isInteger(d1) && d1 >= 1 && d1 <= 200 && Number.isInteger(d2) && d2 >= 1 && d2 <= 200, 'Both degrees of freedom must be whole numbers from 1 to 200');
      return { pdf: (x) => fPdf(x, d1, d2), cdf: (x) => fCdf(x, d1, d2), q: (p) => fInv(p, d1, d2), mean: d2 > 2 ? d2 / (d2 - 2) : null, variance: d2 > 4 ? (2 * d2 * d2 * (d1 + d2 - 2)) / (d1 * (d2 - 2) ** 2 * (d2 - 4)) : null, xs: linspace(d1 === 1 ? 0.05 : 0.001, Math.max(4, Math.min(fInv(0.99, d1, d2), 60)), 161), text: `F with ${d1} and ${d2} degrees of freedom: the ratio of two chi-square variables each divided by its degrees of freedom. Used in ANOVA and for comparing variances.` };
    }
  }
}
const bound = (t: string, what: string): number => {
  const s = t.trim().toLowerCase();
  if (s === 'inf' || s === '+inf' || s === 'infinity') return Infinity;
  if (s === '-inf' || s === '-infinity') return -Infinity;
  return num(t, what);
};
const showB = (x: number) => (x === Infinity ? '∞' : x === -Infinity ? '−∞' : fmt(x));

export function traceContinuous(id: DistId, v: Readonly<Record<string, string>>): VizTrace {
  const c = makeContinuous(id, v);
  const a = bound(v.a, 'a'), b = bound(v.b, 'b');
  need(a < b, 'a must be less than b');
  const qs = v.q.trim() === '' ? null : num(v.q, 'the probability p');
  if (qs !== null) need(qs > 0 && qs < 1, 'p must be strictly between 0 and 1');
  const L = LINES[id as 'normal'];
  const xs = c.xs;
  const ys = xs.map(c.pdf);
  const lo = Math.min(...xs), hi = Math.max(...xs);
  const shadeFrom = Math.max(a, lo), shadeTo = Math.min(b, hi);
  const prob = c.cdf(b) - c.cdf(a);
  const s = new Steps();
  const mv = (x: number | null) => (x === null ? 'undefined' : fmt(x));
  s.add(L.pdf, 'The distribution', `${c.text} Mean ${mv(c.mean)}, variance ${mv(c.variance)}. For a continuous variable a probability is an area under the curve, and P(X = x) is 0 for any single x.`, { plot: { kind: 'curve', xs, ys }, results: [row('Mean', mv(c.mean)), row('Variance', mv(c.variance))] });
  s.add(L.cdf, `P(${showB(a)} < X < ${showB(b)}) = ${fmtP(prob)}`, `The area between ${showB(a)} and ${showB(b)} is F(${showB(b)}) − F(${showB(a)}) = ${fmtP(c.cdf(b))} − ${fmtP(c.cdf(a))} = ${fmtP(prob)}, where F is the cumulative distribution function.`, { plot: { kind: 'curve', xs, ys, shade: shadeFrom < shadeTo ? [{ from: shadeFrom, to: shadeTo }] : [], markers: [...(a > -Infinity && a >= lo && a <= hi ? [{ x: a, label: `a = ${fmt(a)}` }] : []), ...(b < Infinity && b >= lo && b <= hi ? [{ x: b, label: `b = ${fmt(b)}`, tone: 'b' as const }] : [])] }, results: [row('F(a)', fmtP(c.cdf(a))), row('F(b)', fmtP(c.cdf(b))), row('P(a < X < b)', fmtP(prob))] });
  s.add(L.cdf, `Upper tail P(X > ${showB(b)}) = ${fmtP(1 - c.cdf(b))}`, `The area to the right of b is 1 − F(b) = ${fmtP(1 - c.cdf(b))}. The left tail below a is F(a) = ${fmtP(c.cdf(a))}.`, { plot: { kind: 'curve', xs, ys, shade: b < hi ? [{ from: Math.max(b, lo), to: hi }] : [], markers: b >= lo && b <= hi ? [{ x: b, label: `b = ${fmt(b)}`, tone: 'b' }] : [] }, results: [row('P(X > b)', fmtP(1 - c.cdf(b)))] });
  let answer = `P(${showB(a)} < X < ${showB(b)}) = ${fmtP(prob)}; mean ${mv(c.mean)}, variance ${mv(c.variance)}`;
  const values: Record<string, number> = { prob, cdfA: c.cdf(a), cdfB: c.cdf(b) };
  if (qs !== null) {
    const x = c.q(qs);
    values.quantile = x;
    s.add((L as { quantile?: number }).quantile ?? L.cdf, `Quantile: P(X ≤ x) = ${fmt(qs)} at x = ${fmt(x)}`, `The inverse question: which x has area ${fmt(qs)} to its left? Searching F(x) = ${fmt(qs)} gives x = ${fmt(x)} (the ${fmt(qs * 100)}th percentile).`, { plot: { kind: 'curve', xs, ys, shade: x > lo ? [{ from: lo, to: Math.min(x, hi) }] : [], markers: x >= lo && x <= hi ? [{ x, label: `x = ${fmt(x)}`, tone: 'c' }] : [] }, results: [row(`x with P(X ≤ x) = ${fmt(qs)}`, fmt(x))] });
    answer += `; the ${fmt(qs * 100)}th percentile is ${fmt(x)}`;
  }
  return s.finish(answer, values);
}

const clt = { src: ['uniform(0, 1)', 'exponential(1)', 'Bernoulli(0.2)'], mean: [0.5, 1, 0.2], sd: [Math.sqrt(1 / 12), 1, Math.sqrt(0.16)] } as const;
export function sampleMeans(source: number, n: number, trials: number, seed0 = 12345): number[] {
  let seed = seed0 >>> 0;
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 8) / 16777216; };
  const out: number[] = [];
  for (let t = 0; t < trials; t++) {
    let sum = 0;
    for (let i = 0; i < n; i++) { const u = next(); sum += source === 0 ? u : source === 1 ? -Math.log(1 - u) : u < 0.2 ? 1 : 0; }
    out.push(sum / n);
  }
  return out;
}
export function traceClt(sourceName: string, n: number, trials: number): VizTrace {
  const source = ['uniform', 'exponential', 'bernoulli'].indexOf(sourceName.trim().toLowerCase());
  need(source >= 0, 'Source must be uniform, exponential or bernoulli');
  need(Number.isInteger(n) && n >= 1 && n <= 200, 'Sample size must be a whole number from 1 to 200');
  need(Number.isInteger(trials) && trials >= 50 && trials <= 2000, 'Number of samples must be a whole number from 50 to 2000');
  const mu = clt.mean[source], sigma = clt.sd[source];
  const L = LINES.clt;
  const s = new Steps();
  const hist = (means: number[], sd: number) => {
    const bins = 14, lo = Math.min(...means), hi = Math.max(...means), w = (hi - lo || 1) / bins;
    const counts = Array(bins).fill(0);
    for (const m of means) counts[Math.min(bins - 1, Math.floor((m - lo) / w))]++;
    const expected = counts.map((_, i) => trials * (normCdf((lo + (i + 1) * w - mu) / sd) - normCdf((lo + i * w - mu) / sd)));
    return { plot: { kind: 'bars' as const, labels: counts.map((_, i) => fmt(lo + (i + 0.5) * w)), values: counts, extra: expected } };
  };
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const sdev = (v: number[]) => { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)); };
  const one = sampleMeans(source, 1, trials), many = sampleMeans(source, n, trials);
  s.add(L.draw, `The population: ${clt.src[source]}`, `Each draw comes from ${clt.src[source]}, with mean μ = ${fmt(mu)} and standard deviation σ = ${fmt(sigma)}. The bars below show ${trials} single draws (sample size 1): this is the shape of the population itself. The dashed line is a normal curve with the same mean and SD.`, { ...hist(one, sigma), results: [row('Population mean μ', fmt(mu)), row('Population SD σ', fmt(sigma))] });
  s.add(L.sum, `Take ${trials} samples of size ${n}`, `Now draw ${n} values, add them up and divide by ${n} to get one sample mean. Repeat this ${trials} times.`, {});
  const se = sigma / Math.sqrt(n);
  s.add(L.mean, `Histogram of the ${trials} sample means (n = ${n})`, `The central limit theorem says the sample means are approximately normal with mean μ = ${fmt(mu)} and standard deviation σ ÷ √n = ${fmt(sigma)} ÷ √${n} = ${fmt(se)}, whatever the shape of the population. The dashed normal curve with those values fits the bars ${n >= 30 || source === 0 ? 'closely' : 'roughly (a small n is not enough for a skewed population)'}.`, { ...hist(many, se), results: [row('Mean of sample means', fmt(mean(many))), row('SD of sample means', fmt(sdev(many))), row('Theory: σ ÷ √n', fmt(se))] });
  return s.finish(`Sample means of size ${n} from ${clt.src[source]}: mean ${fmt(mean(many))} (μ = ${fmt(mu)}), SD ${fmt(sdev(many))} (σ/√n = ${fmt(se)})`, { meanOfMeans: mean(many), sdOfMeans: sdev(many), se });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<DistId, AlgoInfo>> = {
  binomial: info('Binomial', 'The number of successes in n independent tries, each with success probability p.', 'P(X = k) = C(n, k) pᵏ (1 − p)ⁿ⁻ᵏ. Mean np, variance np(1 − p).', 'Use it when there is a fixed number of independent yes/no trials.', 'Using it when the trials are not independent or p changes.', 'O(k)', 'O(1)', BINOM_CODE),
  poisson: info('Poisson', 'The number of events in a fixed time or space when events happen independently at an average rate λ.', 'P(X = k) = e^(−λ) λᵏ ÷ k!. Mean and variance are both λ.', 'A binomial with large n and small p is close to Poisson with λ = np.', 'Forgetting to scale λ when the time interval changes.', 'O(k)', 'O(1)', POISSON_CODE),
  geometric: info('Geometric', 'The number of tries until the first success.', 'P(X = k) = (1 − p)ᵏ⁻¹ p. Mean 1 ÷ p.', 'P(X > k) = (1 − p)ᵏ: the first k tries all fail.', 'Mixing up "tries until success" with "failures before success" (which starts at 0).', 'O(1)', 'O(1)', GEOM_CODE),
  normal: info('Normal', 'The bell curve, described by a mean μ and a standard deviation σ.', 'z = (x − μ) ÷ σ. About 68%, 95% and 99.7% of values lie within 1, 2 and 3 σ of μ.', 'P(a < X < b) = Φ(z_b) − Φ(z_a).', 'Using the variance instead of the standard deviation when standardising.', 'O(1)', 'O(1)', NORMAL_CODE),
  uniform: info('Uniform', 'Every value between a and b is equally likely.', 'Density 1 ÷ (b − a). Mean (a + b) ÷ 2, variance (b − a)² ÷ 12.', 'Probabilities are just rectangle areas: width ÷ (b − a).', 'Forgetting that the density is 0 outside [a, b].', 'O(1)', 'O(1)', UNIFORM_CODE),
  exponential: info('Exponential', 'The waiting time until the next event in a Poisson process with rate λ.', 'F(x) = 1 − e^(−λx). Mean 1 ÷ λ, variance 1 ÷ λ².', 'P(X > x) = e^(−λx) is the survival function.', 'Using the mean instead of the rate in the formula.', 'O(1)', 'O(1)', EXP_CODE),
  tdist: info("Student's t", 'Like the normal, but with heavier tails; used when σ is estimated from a small sample.', 'df = n − 1 for one sample mean. Symmetric about 0.', 'For df above about 30 it is almost the normal.', 'Using the z table for a small sample with unknown σ.', 'O(1)', 'O(1)', T_CODE),
  chisq: info('Chi-square', 'The sum of squares of k standard normal values; used for variances and for counts in tables.', 'Mean k, variance 2k. Always positive, skewed right.', 'Tests with it are almost always right-tailed.', 'Using a two-tailed rule for a test that only rejects for large values.', 'O(1)', 'O(1)', CHISQ_CODE),
  fdist: info('F distribution', 'The ratio of two scaled chi-square variables; used in ANOVA and for comparing variances.', 'F = (U ÷ d₁) ÷ (V ÷ d₂). Always positive, skewed right.', 'The order of the two degrees of freedom matters.', 'Swapping the numerator and denominator degrees of freedom.', 'O(1)', 'O(1)', F_CODE),
  clt: info('Central limit theorem', 'Averages of many independent draws look normal, whatever the shape of one draw.', 'The mean of samples of size n has mean μ and standard deviation σ ÷ √n.', 'Quadruple n to halve the spread of the sample mean.', 'Thinking the data become normal. It is the sample mean that does.', 'O(n · samples)', 'O(samples)', CLT_CODE),
};

const dFor = (...ids: DistId[]) => ids as readonly string[];
export const CONFIG: PageConfig<DistId> = {
  title: 'Distributions',
  intro: 'Binomial, Poisson, geometric, normal, uniform, exponential, t, chi-square, F and the central limit theorem: probabilities as bars or areas, with the formulas filled in.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'n', label: 'n', hint: 'trials, 1 to 100', initial: '10', for: dFor('binomial') },
    { key: 'p', label: 'p', hint: 'success probability', initial: '0.3', for: dFor('binomial', 'geometric') },
    { key: 'lambda', label: 'λ', hint: 'average count, up to 50', initial: '3', for: dFor('poisson') },
    { key: 'k', label: 'k', hint: 'whole number', initial: '3', for: dFor('binomial', 'poisson', 'geometric') },
    { key: 'mu', label: 'μ', initial: '100', for: dFor('normal') },
    { key: 'sigma', label: 'σ', hint: 'standard deviation', initial: '15', for: dFor('normal') },
    { key: 'ua', label: 'a', initial: '0', for: dFor('uniform') },
    { key: 'ub', label: 'b', initial: '10', for: dFor('uniform') },
    { key: 'rate', label: 'Rate λ', initial: '0.5', for: dFor('exponential') },
    { key: 'df', label: 'Degrees of freedom', initial: '10', for: dFor('tdist', 'chisq') },
    { key: 'df1', label: 'df₁ (numerator)', initial: '5', for: dFor('fdist') },
    { key: 'df2', label: 'df₂ (denominator)', initial: '10', for: dFor('fdist') },
    { key: 'a', label: 'a', hint: 'lower bound, or -inf', initial: '85', for: dFor('normal', 'uniform', 'exponential', 'tdist', 'chisq', 'fdist') },
    { key: 'b', label: 'b', hint: 'upper bound, or inf', initial: '130', for: dFor('normal', 'uniform', 'exponential', 'tdist', 'chisq', 'fdist') },
    { key: 'q', label: 'Percentile p', hint: 'optional, 0 to 1: find x with P(X ≤ x) = p', initial: '0.95', for: dFor('normal', 'uniform', 'exponential', 'tdist', 'chisq', 'fdist') },
    { key: 'source', label: 'Population', hint: 'uniform, exponential or bernoulli', initial: 'exponential', for: dFor('clt') },
    { key: 'size', label: 'Sample size n', hint: '1 to 200', initial: '30', for: dFor('clt') },
    { key: 'trials', label: 'Number of samples', hint: '50 to 2000', initial: '1000', for: dFor('clt') },
  ],
  examples: [
    { label: 'Coin flips', id: 'binomial', patch: { n: '10', p: '0.5', k: '6' } },
    { label: 'Calls per hour', id: 'poisson', patch: { lambda: '4', k: '6' } },
    { label: 'First six', id: 'geometric', patch: { p: '0.1667', k: '4' } },
    { label: 'IQ scores', id: 'normal', patch: { mu: '100', sigma: '15', a: '85', b: '130', q: '0.95' } },
    { label: 'Waiting time', id: 'exponential', patch: { rate: '0.5', a: '1', b: '4', q: '0.5' } },
    { label: 't critical value', id: 'tdist', patch: { df: '10', a: '-inf', b: '2.228', q: '0.975' } },
    { label: 'Chi-square 5%', id: 'chisq', patch: { df: '4', a: '0.5', b: '9.488', q: '0.95' } },
    { label: 'F critical value', id: 'fdist', patch: { df1: '5', df2: '10', a: '0', b: '3.326', q: '0.95' } },
    { label: 'Skewed averages', id: 'clt', patch: { source: 'exponential', size: '30', trials: '1000' } },
  ],
  run(id, v) {
    if (id === 'clt') return traceClt(v.source, num(v.size, 'sample size'), num(v.trials, 'number of samples'));
    if (DISCRETE.has(id)) return traceDiscrete(id as 'binomial', v);
    return traceContinuous(id, v);
  },
};
void gammaP; void betaI; void invert;
