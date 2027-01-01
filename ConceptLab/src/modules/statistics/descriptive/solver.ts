import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Descriptive statistics: centre (mean, median, mode), spread (range, variance, standard deviation), quartiles and
 * outliers (box plot), shape (z-scores, skewness, kurtosis) and correlation (covariance, Pearson r).
 * Quartiles use the "median of each half" method (the middle value is left out of both halves when n is odd);
 * software packages use other methods and can give slightly different quartiles. Pure TypeScript.
 */
export type StatId = 'center' | 'spread' | 'quartiles' | 'shape' | 'correlation';
export const ALGORITHM_IDS: readonly StatId[] = ['center', 'spread', 'quartiles', 'shape', 'correlation'];
export const LIMITS = { maxValues: 30, maxAbs: 9999 } as const;

export const CENTER_CODE: readonly string[] = [
  'double mean(const vector<double>& v) {',
  '    double sum = 0;',
  '    for (double x : v) sum += x;',
  '    return sum / v.size();',
  '}',
  '',
  'double median(vector<double> v) {',
  '    sort(v.begin(), v.end());',
  '    int n = v.size();',
  '    if (n % 2 == 1) return v[n / 2];',
  '    return (v[n / 2 - 1] + v[n / 2]) / 2;',
  '}',
  '',
  'vector<double> modes(const vector<double>& v) {',
  '    map<double, int> count;',
  '    int best = 0;',
  '    for (double x : v) best = max(best, ++count[x]);',
  '    vector<double> out;',
  '    if (best == 1) return out;      // every value once: no mode',
  '    for (auto& [x, c] : count)',
  '        if (c == best) out.push_back(x);',
  '    return out;',
  '}',
];
export const SPREAD_CODE: readonly string[] = [
  'double variance(const vector<double>& v, bool sample) {',
  '    int n = v.size();',
  '    double mu = 0;',
  '    for (double x : v) mu += x;',
  '    mu /= n;',
  '    double ss = 0;',
  '    for (double x : v) ss += (x - mu) * (x - mu);',
  '    return ss / (sample ? n - 1 : n);',
  '}',
  '',
  'double stddev(const vector<double>& v, bool sample) {',
  '    return sqrt(variance(v, sample));',
  '}',
  '',
  'double dataRange(const vector<double>& v) {',
  '    return *max_element(v.begin(), v.end())',
  '         - *min_element(v.begin(), v.end());',
  '}',
];
export const QUARTILES_CODE: readonly string[] = [
  'double medianOf(const vector<double>& s, int lo, int hi) {',
  '    int n = hi - lo;               // looks at s[lo .. hi-1]',
  '    if (n % 2 == 1) return s[lo + n / 2];',
  '    return (s[lo + n / 2 - 1] + s[lo + n / 2]) / 2;',
  '}',
  '',
  'struct Box { double q1, med, q3, iqr, low, high;',
  '             vector<double> outliers; };',
  '',
  'Box boxPlot(vector<double> v) {',
  '    sort(v.begin(), v.end());',
  '    int n = v.size();',
  '    Box b;',
  '    b.med = medianOf(v, 0, n);',
  '    b.q1 = medianOf(v, 0, n / 2);',
  '    b.q3 = medianOf(v, (n + 1) / 2, n);',
  '    b.iqr = b.q3 - b.q1;',
  '    b.low = b.q1 - 1.5 * b.iqr;',
  '    b.high = b.q3 + 1.5 * b.iqr;',
  '    for (double x : v)',
  '        if (x < b.low || x > b.high) b.outliers.push_back(x);',
  '    return b;',
  '}',
];
export const SHAPE_CODE: readonly string[] = [
  'vector<double> zScores(const vector<double>& v) {',
  '    int n = v.size();',
  '    double mu = 0;',
  '    for (double x : v) mu += x;',
  '    mu /= n;',
  '    double ss = 0;',
  '    for (double x : v) ss += (x - mu) * (x - mu);',
  '    double sd = sqrt(ss / (n - 1));',
  '    vector<double> z;',
  '    for (double x : v) z.push_back((x - mu) / sd);',
  '    return z;',
  '}',
  '',
  'pair<double, double> shape(const vector<double>& v) {',
  '    int n = v.size();',
  '    double mu = 0;',
  '    for (double x : v) mu += x;',
  '    mu /= n;',
  '    double m2 = 0, m3 = 0, m4 = 0;',
  '    for (double x : v) {',
  '        double d = x - mu;',
  '        m2 += d * d;',
  '        m3 += d * d * d;',
  '        m4 += d * d * d * d;',
  '    }',
  '    m2 /= n; m3 /= n; m4 /= n;',
  '    double skew = m3 / pow(m2, 1.5);',
  '    double kurt = m4 / (m2 * m2) - 3;',
  '    return {skew, kurt};',
  '}',
];
export const CORRELATION_CODE: readonly string[] = [
  'struct Corr { double cov, r; };',
  '',
  'Corr correlation(const vector<double>& x,',
  '                 const vector<double>& y) {',
  '    int n = x.size();',
  '    double mx = 0, my = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        mx += x[i];',
  '        my += y[i];',
  '    }',
  '    mx /= n; my /= n;',
  '    double sxy = 0, sxx = 0, syy = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        sxy += (x[i] - mx) * (y[i] - my);',
  '        sxx += (x[i] - mx) * (x[i] - mx);',
  '        syy += (y[i] - my) * (y[i] - my);',
  '    }',
  '    double cov = sxy / (n - 1);',
  '    return {cov, sxy / sqrt(sxx * syy)};',
  '}',
];
export const CODE: Readonly<Record<StatId, readonly string[]>> = { center: CENTER_CODE, spread: SPREAD_CODE, quartiles: QUARTILES_CODE, shape: SHAPE_CODE, correlation: CORRELATION_CODE };

const ln = (code: readonly string[], text: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(text) && ++seen === nth) return i + 1;
  throw new Error(`line "${text}" not found`);
};
export const LINES = {
  center: {
    sum: ln(CENTER_CODE, 'for (double x : v) sum += x;'), mean: ln(CENTER_CODE, 'return sum / v.size();'), sort: ln(CENTER_CODE, 'sort(v.begin(), v.end());'),
    odd: ln(CENTER_CODE, 'if (n % 2 == 1) return v[n / 2];'), even: ln(CENTER_CODE, 'return (v[n / 2 - 1] + v[n / 2]) / 2;'),
    count: ln(CENTER_CODE, 'best = max(best, ++count[x]);'), none: ln(CENTER_CODE, 'if (best == 1) return out;'), pick: ln(CENTER_CODE, 'if (c == best) out.push_back(x);'),
  },
  spread: {
    mean: ln(SPREAD_CODE, 'mu /= n;'), squares: ln(SPREAD_CODE, 'ss += (x - mu) * (x - mu);'), variance: ln(SPREAD_CODE, 'return ss / (sample ? n - 1 : n);'),
    sd: ln(SPREAD_CODE, 'return sqrt(variance(v, sample));'), range: ln(SPREAD_CODE, '- *min_element(v.begin(), v.end());'),
  },
  quartiles: {
    sort: ln(QUARTILES_CODE, 'sort(v.begin(), v.end());'), med: ln(QUARTILES_CODE, 'b.med = medianOf(v, 0, n);'), q1: ln(QUARTILES_CODE, 'b.q1 = medianOf(v, 0, n / 2);'),
    q3: ln(QUARTILES_CODE, 'b.q3 = medianOf(v, (n + 1) / 2, n);'), iqr: ln(QUARTILES_CODE, 'b.iqr = b.q3 - b.q1;'), low: ln(QUARTILES_CODE, 'b.low = b.q1 - 1.5 * b.iqr;'),
    high: ln(QUARTILES_CODE, 'b.high = b.q3 + 1.5 * b.iqr;'), outliers: ln(QUARTILES_CODE, 'if (x < b.low || x > b.high) b.outliers.push_back(x);'),
  },
  shape: {
    mean: ln(SHAPE_CODE, 'mu /= n;'), sd: ln(SHAPE_CODE, 'double sd = sqrt(ss / (n - 1));'), z: ln(SHAPE_CODE, 'z.push_back((x - mu) / sd);'),
    moments: ln(SHAPE_CODE, 'm3 += d * d * d;'), skew: ln(SHAPE_CODE, 'double skew = m3 / pow(m2, 1.5);'), kurt: ln(SHAPE_CODE, 'double kurt = m4 / (m2 * m2) - 3;'),
  },
  correlation: {
    means: ln(CORRELATION_CODE, 'mx /= n; my /= n;'), sums: ln(CORRELATION_CODE, 'sxy += (x[i] - mx) * (y[i] - my);'), cov: ln(CORRELATION_CODE, 'double cov = sxy / (n - 1);'),
    r: ln(CORRELATION_CODE, 'return {cov, sxy / sqrt(sxx * syy)};'),
  },
} as const;

export interface Mark { label: string; value: number; tone: 'mean' | 'median' | 'q' | 'fence' | 'sd'; axis?: 'x' | 'y' }
export interface BoxInfo { min: number; q1: number; med: number; q3: number; max: number; low: number; high: number; whiskerLow: number; whiskerHigh: number; outliers: readonly number[] }
export interface StatState {
  kind: StatId;
  values: readonly number[];
  y: readonly number[] | null;
  active: readonly number[];
  marks: readonly Mark[];
  box: BoxInfo | null;
  table: { headers: readonly string[]; rows: readonly (readonly string[])[] } | null;
  results: readonly { label: string; value: string }[];
  status: 'running' | 'done';
}
/** Named numbers for tests and the answer line. NaN never appears: undefined answers are simply missing. */
export interface StatResult { n: number; values: Readonly<Record<string, number>>; modes: readonly number[] }

export const fmt = (x: number): string => {
  if (!Number.isFinite(x)) return String(x);
  const s = (Math.round(x * 1e4) / 1e4).toString();
  return s === '-0' ? '0' : s;
};
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);

export function checkData(values: readonly number[], what = 'values', min = 1): void {
  if (values.length < min) throw new Error(`Enter at least ${min} ${what}`);
  if (values.length > LIMITS.maxValues) throw new RangeError(`At most ${LIMITS.maxValues} ${what}`);
  if (values.some((v) => !Number.isFinite(v) || Math.abs(v) > LIMITS.maxAbs)) throw new RangeError(`All numbers must be between -${LIMITS.maxAbs} and ${LIMITS.maxAbs}`);
}

type Builder = { steps: ExecutionStep<StatState>[]; snap: (line: number | undefined, action: string, explanation: string, patch?: Partial<StatState>, status?: 'running' | 'done') => void };
function builder(kind: StatId, values: readonly number[], y: readonly number[] | null = null): Builder {
  const steps: ExecutionStep<StatState>[] = [];
  const results: { label: string; value: string }[] = [];
  let carry: Partial<StatState> = {};
  return {
    steps,
    snap(line, action, explanation, patch = {}, status = 'running') {
      // results accumulate: a patch's `results` rows are appended; marks, box, table and values persist until replaced
      if (patch.results) results.push(...patch.results);
      carry = { ...carry, ...patch };
      steps.push({ line, action, explanation, state: { kind, values: [...values], y, active: [], marks: [], box: null, table: null, ...carry, results: results.map((r) => ({ ...r })), status } as StatState });
      if (patch.active) carry = { ...carry, active: [] };
    },
  };
}

export function traceCenter(values: readonly number[]): ExecutionTrace<StatState, StatResult> {
  checkData(values);
  const L = LINES.center;
  const n = values.length;
  const b = builder('center', values);
  const total = sum(values);
  const mean = total / n;
  b.snap(L.sum, `Add up the ${n} values`, `Sum = ${values.map(fmt).join(' + ')} = ${fmt(total)}.`, { results: [{ label: 'Sum', value: fmt(total) }] });
  b.snap(L.mean, `Mean = ${fmt(total)} ÷ ${n} = ${fmt(mean)}`, `The mean is the sum divided by how many values there are: ${fmt(total)} ÷ ${n} = ${fmt(mean)}. It is the balance point of the data, and it is pulled towards extreme values.`, { marks: [{ label: 'mean', value: mean, tone: 'mean' }], results: [{ label: 'Mean', value: fmt(mean) }] });
  const sorted = [...values].sort((a, c) => a - c);
  const sb = builder('center', sorted);
  // continue with the sorted list: rebuild the builder so the picture shows the sorted order from here on
  const first = b.steps;
  const carryMarks: Mark[] = [{ label: 'mean', value: mean, tone: 'mean' }];
  const baseResults = [{ label: 'Sum', value: fmt(total) }, { label: 'Mean', value: fmt(mean) }];
  const mid = Math.floor(n / 2);
  const median = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  sb.snap(L.sort, 'Sort the values', `The median needs the values in order: ${sorted.map(fmt).join(', ')}.`, { marks: carryMarks, results: baseResults });
  sb.snap(n % 2 === 1 ? L.odd : L.even, `Median = ${fmt(median)}`,
    n % 2 === 1 ? `There are ${n} values (odd), so the median is the middle one, number ${mid + 1}: ${fmt(median)}.` : `There are ${n} values (even), so the median is the average of the two middle ones, numbers ${mid} and ${mid + 1}: (${fmt(sorted[mid - 1])} + ${fmt(sorted[mid])}) ÷ 2 = ${fmt(median)}.`,
    { active: n % 2 === 1 ? [mid] : [mid - 1, mid], marks: [...carryMarks, { label: 'median', value: median, tone: 'median' }], results: [{ label: 'Median', value: fmt(median) }] });
  const count = new Map<number, number>();
  for (const x of sorted) count.set(x, (count.get(x) ?? 0) + 1);
  const best = Math.max(...count.values());
  const modes = best === 1 ? [] : [...count.entries()].filter(([, c]) => c === best).map(([x]) => x);
  sb.snap(L.count, `Count each value: the most frequent appears ${best} time${best === 1 ? '' : 's'}`, `Count how often each value occurs. The highest count is ${best}.`, { active: sorted.map((x, i) => (modes.includes(x) ? i : -1)).filter((i) => i >= 0) });
  if (modes.length === 0) sb.snap(L.none, 'No mode', 'Every value appears only once, so there is no mode.', { results: [{ label: 'Mode', value: 'none' }] }, 'done');
  else sb.snap(L.pick, `Mode = ${modes.map(fmt).join(', ')}`, `${modes.length === 1 ? 'The value' : 'The values'} ${modes.map(fmt).join(', ')} appear${modes.length === 1 ? 's' : ''} ${best} times, the most. ${modes.length > 1 ? 'With several, the data is multimodal.' : ''}`, { active: sorted.map((x, i) => (modes.includes(x) ? i : -1)).filter((i) => i >= 0), results: [{ label: 'Mode', value: modes.map(fmt).join(', ') }] }, 'done');
  return { steps: [...first, ...sb.steps], result: { n, values: { sum: total, mean, median }, modes } };
}

export function traceSpread(values: readonly number[]): ExecutionTrace<StatState, StatResult> {
  checkData(values, 'values', 2);
  const L = LINES.spread;
  const n = values.length;
  const mean = sum(values) / n;
  const dev = values.map((x) => x - mean);
  const sq = dev.map((d) => d * d);
  const ss = sum(sq);
  const varS = ss / (n - 1), varP = ss / n;
  const sdS = Math.sqrt(varS), sdP = Math.sqrt(varP);
  const range = Math.max(...values) - Math.min(...values);
  const b = builder('spread', values);
  const mk: Mark = { label: 'mean', value: mean, tone: 'mean' };
  b.snap(L.mean, `Mean = ${fmt(mean)}`, `Spread is measured around the mean, so find it first: ${fmt(sum(values))} ÷ ${n} = ${fmt(mean)}.`, { marks: [mk], results: [{ label: 'Mean', value: fmt(mean) }] });
  b.snap(L.squares, 'Squared distances from the mean', `For each value find x − mean and square it. Squaring stops negative and positive distances from cancelling out. The squares add up to ${fmt(ss)}.`, { table: { headers: ['x', 'x − mean', '(x − mean)²'], rows: values.map((x, i) => [fmt(x), fmt(dev[i]), fmt(sq[i])]) }, results: [{ label: 'Sum of squares', value: fmt(ss) }] });
  b.snap(L.variance, `Sample variance s² = ${fmt(ss)} ÷ ${n - 1} = ${fmt(varS)}`, `A sample variance divides by n − 1 = ${n - 1} (not n), because the mean was estimated from the same data. ${fmt(ss)} ÷ ${n - 1} = ${fmt(varS)}.`, { results: [{ label: 'Sample variance s²', value: fmt(varS) }] });
  b.snap(L.variance, `Population variance σ² = ${fmt(ss)} ÷ ${n} = ${fmt(varP)}`, `If the data is the whole population (not a sample), divide by n = ${n}: ${fmt(ss)} ÷ ${n} = ${fmt(varP)}.`, { results: [{ label: 'Population variance σ²', value: fmt(varP) }] });
  b.snap(L.sd, `Standard deviation s = ${fmt(sdS)}`, `The standard deviation is the square root of the variance, so it is in the same units as the data. Sample: √${fmt(varS)} = ${fmt(sdS)}. Population: √${fmt(varP)} = ${fmt(sdP)}. Typical values lie about one standard deviation from the mean.`,
    { marks: [mk, { label: '−s', value: mean - sdS, tone: 'sd' }, { label: '+s', value: mean + sdS, tone: 'sd' }], results: [{ label: 'Sample SD s', value: fmt(sdS) }, { label: 'Population SD σ', value: fmt(sdP) }] });
  b.snap(L.range, `Range = ${fmt(range)}`, `Range = largest − smallest = ${fmt(Math.max(...values))} − ${fmt(Math.min(...values))} = ${fmt(range)}. It uses only two values, so one outlier changes it a lot.`, { results: [{ label: 'Range', value: fmt(range) }] }, 'done');
  return { steps: b.steps, result: { n, values: { mean, range, sampleVariance: varS, populationVariance: varP, sampleSd: sdS, populationSd: sdP }, modes: [] } };
}

const halfMedian = (s: readonly number[], lo: number, hi: number) => {
  const k = hi - lo;
  return k % 2 === 1 ? s[lo + (k - 1) / 2] : (s[lo + k / 2 - 1] + s[lo + k / 2]) / 2;
};
export function traceQuartiles(values: readonly number[]): ExecutionTrace<StatState, StatResult> {
  checkData(values, 'values', 4);
  const L = LINES.quartiles;
  const s = [...values].sort((a, c) => a - c);
  const n = s.length;
  const med = halfMedian(s, 0, n), q1 = halfMedian(s, 0, Math.floor(n / 2)), q3 = halfMedian(s, Math.floor((n + 1) / 2), n);
  const iqr = q3 - q1, low = q1 - 1.5 * iqr, high = q3 + 1.5 * iqr;
  const outliers = s.filter((x) => x < low || x > high);
  const inside = s.filter((x) => x >= low && x <= high);
  const b = builder('quartiles', s);
  const q = (label: string, value: number, tone: Mark['tone'] = 'q'): Mark => ({ label, value, tone });
  const box = (partial: boolean): BoxInfo => ({ min: s[0], q1, med, q3, max: s[n - 1], low, high, whiskerLow: inside[0], whiskerHigh: inside[inside.length - 1], outliers: partial ? outliers : [] });
  b.snap(L.sort, 'Sort the values', `Quartiles cut the sorted data into four equal parts: ${s.map(fmt).join(', ')}.`, { results: [{ label: 'n', value: String(n) }] });
  b.snap(L.med, `Median Q2 = ${fmt(med)}`, `The middle of all ${n} values is ${fmt(med)}. It splits the data into a lower half and an upper half.`, { marks: [q('Q2', med, 'median')], active: n % 2 ? [(n - 1) / 2] : [n / 2 - 1, n / 2], results: [{ label: 'Median Q2', value: fmt(med) }] });
  const lowerHalf = s.slice(0, Math.floor(n / 2)), upperHalf = s.slice(Math.floor((n + 1) / 2));
  b.snap(L.q1, `Q1 = ${fmt(q1)}`, `Q1 is the median of the lower half (${lowerHalf.map(fmt).join(', ')})${n % 2 ? ', leaving out the overall median' : ''}: ${fmt(q1)}.`, { marks: [q('Q1', q1), q('Q2', med, 'median')], active: lowerHalf.map((_, i) => i), results: [{ label: 'Q1', value: fmt(q1) }] });
  b.snap(L.q3, `Q3 = ${fmt(q3)}`, `Q3 is the median of the upper half (${upperHalf.map(fmt).join(', ')}): ${fmt(q3)}.`, { marks: [q('Q1', q1), q('Q2', med, 'median'), q('Q3', q3)], active: upperHalf.map((_, i) => n - upperHalf.length + i), results: [{ label: 'Q3', value: fmt(q3) }] });
  b.snap(L.iqr, `IQR = ${fmt(q3)} − ${fmt(q1)} = ${fmt(iqr)}`, `The interquartile range is the width of the middle half of the data: Q3 − Q1 = ${fmt(iqr)}. Unlike the range, outliers barely affect it.`, { box: box(false), results: [{ label: 'IQR', value: fmt(iqr) }] });
  b.snap(L.low, `Lower fence = ${fmt(low)}`, `Lower fence = Q1 − 1.5 × IQR = ${fmt(q1)} − ${fmt(1.5 * iqr)} = ${fmt(low)}. Values below it are outliers.`, { marks: [q('lower fence', low, 'fence'), q('Q1', q1), q('Q2', med, 'median'), q('Q3', q3)], results: [{ label: 'Lower fence', value: fmt(low) }] });
  b.snap(L.high, `Upper fence = ${fmt(high)}`, `Upper fence = Q3 + 1.5 × IQR = ${fmt(q3)} + ${fmt(1.5 * iqr)} = ${fmt(high)}. Values above it are outliers.`, { marks: [q('lower fence', low, 'fence'), q('Q1', q1), q('Q2', med, 'median'), q('Q3', q3), q('upper fence', high, 'fence')], results: [{ label: 'Upper fence', value: fmt(high) }] });
  b.snap(L.outliers, outliers.length ? `Outliers: ${outliers.map(fmt).join(', ')}` : 'No outliers', outliers.length ? `${outliers.map(fmt).join(', ')} ${outliers.length === 1 ? 'lies' : 'lie'} outside the fences, so ${outliers.length === 1 ? 'it is' : 'they are'} drawn as separate dots. The whiskers stop at the most extreme values that are still inside: ${fmt(inside[0])} and ${fmt(inside[inside.length - 1])}.` : `Every value is between the fences, so there are no outliers. The whiskers reach the smallest and largest values: ${fmt(s[0])} and ${fmt(s[n - 1])}.`,
    { box: box(true), active: s.map((x, i) => (outliers.includes(x) ? i : -1)).filter((i) => i >= 0), results: [{ label: 'Outliers', value: outliers.length ? outliers.map(fmt).join(', ') : 'none' }] }, 'done');
  return { steps: b.steps, result: { n, values: { q1, median: med, q3, iqr, lowerFence: low, upperFence: high, outlierCount: outliers.length }, modes: outliers } };
}

export function traceShape(values: readonly number[]): ExecutionTrace<StatState, StatResult> {
  checkData(values, 'values', 3);
  const L = LINES.shape;
  const n = values.length;
  const mean = sum(values) / n;
  const ss = sum(values.map((x) => (x - mean) ** 2));
  const sd = Math.sqrt(ss / (n - 1));
  if (sd === 0) throw new Error('All values are equal, so the standard deviation is 0 and z-scores, skewness and kurtosis are undefined');
  const z = values.map((x) => (x - mean) / sd);
  const m2 = ss / n, m3 = sum(values.map((x) => (x - mean) ** 3)) / n, m4 = sum(values.map((x) => (x - mean) ** 4)) / n;
  const skew = m3 / m2 ** 1.5, kurt = m4 / (m2 * m2) - 3;
  const b = builder('shape', values);
  const mk: Mark = { label: 'mean', value: mean, tone: 'mean' };
  b.snap(L.mean, `Mean = ${fmt(mean)}`, `A z-score says how many standard deviations a value is from the mean, so start with the mean: ${fmt(mean)}.`, { marks: [mk], results: [{ label: 'Mean', value: fmt(mean) }] });
  b.snap(L.sd, `Standard deviation s = ${fmt(sd)}`, `s = √(sum of squares ÷ (n − 1)) = √(${fmt(ss)} ÷ ${n - 1}) = ${fmt(sd)}.`, { marks: [mk, { label: '−s', value: mean - sd, tone: 'sd' }, { label: '+s', value: mean + sd, tone: 'sd' }], results: [{ label: 's', value: fmt(sd) }] });
  const far = z.map((v, i) => (Math.abs(v) > 2 ? i : -1)).filter((i) => i >= 0);
  b.snap(L.z, 'z-scores: z = (x − mean) ÷ s', `Each z-score is the distance from the mean measured in standard deviations. Positive means above the mean, negative below. ${far.length ? `Values with |z| above 2 are unusual: ${far.map((i) => fmt(values[i])).join(', ')}.` : 'No value is more than 2 standard deviations away.'}`, { table: { headers: ['x', 'z'], rows: values.map((x, i) => [fmt(x), fmt(z[i])]) }, active: far });
  b.snap(L.moments, 'Average powers of the distances', `Skewness and kurtosis use the average of the 2nd, 3rd and 4th powers of (x − mean), using n (not n − 1): m₂ = ${fmt(m2)}, m₃ = ${fmt(m3)}, m₄ = ${fmt(m4)}.`, { results: [{ label: 'm₂', value: fmt(m2) }, { label: 'm₃', value: fmt(m3) }, { label: 'm₄', value: fmt(m4) }] });
  b.snap(L.skew, `Skewness = ${fmt(skew)}`, `Skewness = m₃ ÷ m₂^1.5 = ${fmt(skew)}. ${Math.abs(skew) < 0.5 ? 'Close to 0: roughly symmetric.' : skew > 0 ? 'Positive: a longer tail on the right (a few large values).' : 'Negative: a longer tail on the left (a few small values).'}`, { results: [{ label: 'Skewness', value: fmt(skew) }] });
  b.snap(L.kurt, `Excess kurtosis = ${fmt(kurt)}`, `Excess kurtosis = m₄ ÷ m₂² − 3 = ${fmt(kurt)}. A normal distribution gives 0. ${kurt > 0.5 ? 'Positive: heavier tails and more extreme values than normal.' : kurt < -0.5 ? 'Negative: lighter tails, values spread more evenly.' : 'Close to 0: tails like a normal distribution.'}`, { results: [{ label: 'Excess kurtosis', value: fmt(kurt) }] }, 'done');
  return { steps: b.steps, result: { n, values: { mean, sd, skewness: skew, kurtosis: kurt, ...Object.fromEntries(z.map((v, i) => [`z${i}`, v])) }, modes: [] } };
}

export function traceCorrelation(x: readonly number[], y: readonly number[]): ExecutionTrace<StatState, StatResult> {
  checkData(x, 'x values', 3);
  checkData(y, 'y values', 3);
  if (x.length !== y.length) throw new Error(`X has ${x.length} values but Y has ${y.length}: they must pair up`);
  const L = LINES.correlation;
  const n = x.length;
  const mx = sum(x) / n, my = sum(y) / n;
  const dx = x.map((v) => v - mx), dy = y.map((v) => v - my);
  const sxy = sum(dx.map((d, i) => d * dy[i])), sxx = sum(dx.map((d) => d * d)), syy = sum(dy.map((d) => d * d));
  if (sxx === 0 || syy === 0) throw new Error('X (or Y) has no variation: all its values are equal, so the correlation is undefined');
  const cov = sxy / (n - 1), r = sxy / Math.sqrt(sxx * syy);
  const b = builder('correlation', x, y);
  const mxm: Mark = { label: 'mean x', value: mx, tone: 'mean', axis: 'x' }, mym: Mark = { label: 'mean y', value: my, tone: 'median', axis: 'y' };
  b.snap(L.means, `Means: x̄ = ${fmt(mx)}, ȳ = ${fmt(my)}`, `The two dashed lines cross at the mean point (${fmt(mx)}, ${fmt(my)}). Points above-right or below-left of it push the correlation up; points above-left or below-right push it down.`, { marks: [mxm, mym], results: [{ label: 'Mean of x', value: fmt(mx) }, { label: 'Mean of y', value: fmt(my) }] });
  b.snap(L.sums, 'Multiply the distances from each mean', `For each pair, multiply (x − x̄) by (y − ȳ). Positive products come from points on the same side of both means. The products add up to Sxy = ${fmt(sxy)}; also Sxx = ${fmt(sxx)} and Syy = ${fmt(syy)}.`,
    { table: { headers: ['x', 'y', 'x − x̄', 'y − ȳ', 'product'], rows: x.map((v, i) => [fmt(v), fmt(y[i]), fmt(dx[i]), fmt(dy[i]), fmt(dx[i] * dy[i])]) }, results: [{ label: 'Sxy', value: fmt(sxy) }, { label: 'Sxx', value: fmt(sxx) }, { label: 'Syy', value: fmt(syy) }] });
  b.snap(L.cov, `Covariance = ${fmt(sxy)} ÷ ${n - 1} = ${fmt(cov)}`, `Covariance is Sxy ÷ (n − 1) = ${fmt(cov)}. Its sign shows the direction of the relationship, but its size depends on the units, so it is hard to judge.`, { results: [{ label: 'Covariance', value: fmt(cov) }] });
  const strength = Math.abs(r) >= 0.9 ? 'very strong' : Math.abs(r) >= 0.7 ? 'strong' : Math.abs(r) >= 0.4 ? 'moderate' : Math.abs(r) >= 0.1 ? 'weak' : 'almost no';
  b.snap(L.r, `Pearson r = ${fmt(r)}`, `r = Sxy ÷ √(Sxx × Syy) = ${fmt(sxy)} ÷ √(${fmt(sxx)} × ${fmt(syy)}) = ${fmt(r)}. This is a ${strength} ${r < 0 ? 'negative' : 'positive'} linear relationship. r is always between −1 and 1, and r² = ${fmt(r * r)} of the variation in y is explained by a straight line in x. Correlation does not prove one causes the other.`, { results: [{ label: 'Pearson r', value: fmt(r) }, { label: 'r²', value: fmt(r * r) }] }, 'done');
  return { steps: b.steps, result: { n, values: { meanX: mx, meanY: my, covariance: cov, r }, modes: [] } };
}

export function describeStats(id: StatId, r: StatResult): string {
  const v = r.values;
  switch (id) {
    case 'center': return `Mean ${fmt(v.mean)}, median ${fmt(v.median)}, mode ${r.modes.length ? r.modes.map(fmt).join(', ') : 'none'}`;
    case 'spread': return `Sample SD ${fmt(v.sampleSd)} (variance ${fmt(v.sampleVariance)}), population SD ${fmt(v.populationSd)}, range ${fmt(v.range)}`;
    case 'quartiles': return `Q1 ${fmt(v.q1)}, median ${fmt(v.median)}, Q3 ${fmt(v.q3)}, IQR ${fmt(v.iqr)}. ${r.modes.length ? `Outliers: ${r.modes.map(fmt).join(', ')}` : 'No outliers'}`;
    case 'shape': return `Skewness ${fmt(v.skewness)}, excess kurtosis ${fmt(v.kurtosis)}, mean ${fmt(v.mean)}, s ${fmt(v.sd)}`;
    case 'correlation': return `Pearson r = ${fmt(v.r)}, covariance ${fmt(v.covariance)}`;
  }
}

export interface AlgorithmInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export const ALGORITHMS: Readonly<Record<StatId, AlgorithmInfo>> = {
  center: {
    name: 'Mean, median, mode', summary: 'Three ways to say where the middle of the data is.',
    rule: 'Mean = sum ÷ n. Median = middle of the sorted list (average of the two middle values if n is even). Mode = most frequent value.',
    shortcut: 'If the mean is far from the median, the data is skewed or has outliers.',
    mistake: 'Taking the middle of the unsorted list as the median.', time: 'O(n log n)', space: 'O(n)', code: CENTER_CODE,
  },
  spread: {
    name: 'Variance and standard deviation', summary: 'How far the values typically are from the mean.',
    rule: 's² = Σ(x − mean)² ÷ (n − 1) for a sample, σ² = Σ(x − mean)² ÷ n for a population. SD is the square root.',
    shortcut: 'About 68% of normal data lies within one SD of the mean, 95% within two.',
    mistake: 'Dividing by n for a sample, or forgetting to take the square root for the SD.', time: 'O(n)', space: 'O(1)', code: SPREAD_CODE,
  },
  quartiles: {
    name: 'Quartiles, IQR and outliers', summary: 'Cut the sorted data into four parts and flag values that sit far outside.',
    rule: 'Q2 = median. Q1 = median of the lower half, Q3 = median of the upper half. IQR = Q3 − Q1. Outliers are below Q1 − 1.5·IQR or above Q3 + 1.5·IQR.',
    shortcut: 'The box is Q1 to Q3 and holds the middle 50% of the data.',
    mistake: 'Using different quartile rules than your course: calculators and software differ slightly. This page uses the median-of-halves method.', time: 'O(n log n)', space: 'O(n)', code: QUARTILES_CODE,
  },
  shape: {
    name: 'z-scores, skewness, kurtosis', summary: 'Compare values to the mean in standard deviations, and describe the shape of the data.',
    rule: 'z = (x − mean) ÷ s. Skewness = m₃ ÷ m₂^1.5. Excess kurtosis = m₄ ÷ m₂² − 3, where mₖ = average of (x − mean)^k.',
    shortcut: '|z| above 2 is unusual, above 3 is rare.',
    mistake: 'Mixing the n and n − 1 formulas: here z-scores use the sample s, the moments use n.', time: 'O(n)', space: 'O(n)', code: SHAPE_CODE,
  },
  correlation: {
    name: 'Covariance and correlation', summary: 'Do two variables rise and fall together?',
    rule: 'cov = Σ(x − x̄)(y − ȳ) ÷ (n − 1). r = Σ(x − x̄)(y − ȳ) ÷ √(Σ(x − x̄)² · Σ(y − ȳ)²).',
    shortcut: 'r = 1 is a perfect rising line, −1 a perfect falling line, 0 no straight-line relationship.',
    mistake: 'Reading a high r as proof that x causes y, or ignoring curved relationships that r misses.', time: 'O(n)', space: 'O(1)', code: CORRELATION_CODE,
  },
};
