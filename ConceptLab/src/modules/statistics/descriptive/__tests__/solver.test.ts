import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, CODE, LINES, describeStats, fmt, traceCenter, traceCorrelation, traceQuartiles, traceShape, traceSpread } from '../solver';

let seed = 5;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const data = (lo = 3, hi = 30, range = 40) => Array.from({ length: lo + rnd(hi - lo) }, () => rnd(range) - rnd(range) / 2);

/** References written differently from the solver (no sorting tricks shared, plain formulas). */
const refMean = (v: number[]) => v.reduce((a, b) => a + b) / v.length;
const refMedian = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const k = s.length; return k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2; };
const refQuart = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b); const k = s.length; const h = Math.floor(k / 2);
  return { q1: refMedian(s.slice(0, h)), q3: refMedian(s.slice(k - h)), med: refMedian(s) };
};
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9 * Math.max(1, Math.abs(b)));

describe('centre', () => {
  it('exam scores: mean 80, median 85, mode 85', () => {
    const t = traceCenter([72, 85, 90, 85, 60, 78, 95, 85, 70]);
    expect(t.result.values).toMatchObject({ sum: 720, mean: 80, median: 85 });
    expect(t.result.modes).toEqual([85]);
    expect(describeStats('center', t.result)).toBe('Mean 80, median 85, mode 85');
  });
  it('even count averages the middle two; two modes; no mode', () => {
    expect(traceCenter([4, 8, 8, 5, 5, 9]).result.values.median).toBe(6.5);
    expect(traceCenter([4, 8, 8, 5, 5, 9]).result.modes).toEqual([5, 8]);
    expect(traceCenter([1, 2, 3]).result.modes).toEqual([]);
    expect(describeStats('center', traceCenter([1, 2, 3]).result)).toContain('mode none');
  });
  it('a single value works', () => {
    expect(traceCenter([7]).result.values).toMatchObject({ mean: 7, median: 7 });
  });
  it('matches the references on 300 random lists', () => {
    for (let c = 0; c < 300; c++) {
      const v = data(1, 30);
      const r = traceCenter(v).result.values;
      close(r.mean, refMean(v)); close(r.median, refMedian(v));
    }
  });
  it('the picture switches to the sorted list at the sort step and ends done', () => {
    const t = traceCenter([3, 1, 2]);
    expect(t.steps[0].state.values).toEqual([3, 1, 2]);
    expect(t.steps[t.steps.length - 1].state.values).toEqual([1, 2, 3]);
    expect(t.steps.filter((s) => s.state.status === 'done')).toHaveLength(1);
  });
});

describe('spread', () => {
  it('the classic data set: mean 5, population variance 4, SD 2', () => {
    const r = traceSpread([2, 4, 4, 4, 5, 5, 7, 9]).result.values;
    expect(r).toMatchObject({ mean: 5, populationVariance: 4, populationSd: 2, range: 7 });
    close(r.sampleVariance, 32 / 7);
  });
  it('matches the reference on 300 random lists', () => {
    for (let c = 0; c < 300; c++) {
      const v = data(2, 30);
      const m = refMean(v);
      const ss = v.map((x) => (x - m) ** 2).reduce((a, b) => a + b);
      const r = traceSpread(v).result.values;
      close(r.sampleVariance, ss / (v.length - 1)); close(r.populationSd, Math.sqrt(ss / v.length)); close(r.range, Math.max(...v) - Math.min(...v));
    }
  });
  it('needs at least two values', () => { expect(() => traceSpread([5])).toThrow('at least 2'); });
});

describe('quartiles', () => {
  it('finds Q1, Q3, the fences and the outlier 40', () => {
    const t = traceQuartiles([12, 15, 14, 10, 8, 12, 14, 13, 40]);
    expect(t.result.values).toMatchObject({ q1: 11, median: 13, q3: 14.5, iqr: 3.5, lowerFence: 5.75, upperFence: 19.75, outlierCount: 1 });
    expect(t.result.modes).toEqual([40]);
    const box = t.steps[t.steps.length - 1].state.box!;
    expect(box.whiskerHigh).toBe(15);
    expect(box.outliers).toEqual([40]);
  });
  it('even n splits into equal halves; odd n leaves the middle out', () => {
    expect(traceQuartiles([1, 2, 3, 4]).result.values).toMatchObject({ q1: 1.5, median: 2.5, q3: 3.5 });
    expect(traceQuartiles([1, 2, 3, 4, 5]).result.values).toMatchObject({ q1: 1.5, median: 3, q3: 4.5 });
  });
  it('matches the reference on 400 random lists', () => {
    for (let c = 0; c < 400; c++) {
      const v = data(4, 30);
      const r = traceQuartiles(v).result.values;
      const q = refQuart(v);
      close(r.q1, q.q1); close(r.q3, q.q3); close(r.median, q.med);
      const out = v.filter((x) => x < q.q1 - 1.5 * (q.q3 - q.q1) || x > q.q3 + 1.5 * (q.q3 - q.q1));
      expect(r.outlierCount).toBe(out.length);
    }
  });
  it('no outliers means whiskers reach the extremes', () => {
    const box = traceQuartiles([1, 2, 3, 4, 5, 6]).steps.at(-1)!.state.box!;
    expect([box.whiskerLow, box.whiskerHigh, box.outliers.length]).toEqual([1, 6, 0]);
  });
  it('needs at least four values', () => { expect(() => traceQuartiles([1, 2, 3])).toThrow('at least 4'); });
});

describe('shape', () => {
  it('a symmetric list has skewness 0, z-scores sum to 0 and a right tail is positive', () => {
    const sym = traceShape([1, 2, 3, 4, 5]).result.values;
    expect(Math.abs(sym.skewness)).toBeLessThan(1e-12);
    const zs = Object.entries(sym).filter(([k]) => /^z\d/.test(k)).map(([, v]) => v);
    expect(Math.abs(zs.reduce((a, b) => a + b))).toBeLessThan(1e-12);
    expect(traceShape([1, 2, 2, 3, 3, 3, 4, 5, 9, 15]).result.values.skewness).toBeGreaterThan(1);
  });
  it('matches the reference on 300 random lists', () => {
    for (let c = 0; c < 300; c++) {
      const v = data(3, 30);
      if (new Set(v).size < 2) continue;
      const n = v.length, m = refMean(v);
      const m2 = v.reduce((a, x) => a + (x - m) ** 2, 0) / n, m3 = v.reduce((a, x) => a + (x - m) ** 3, 0) / n, m4 = v.reduce((a, x) => a + (x - m) ** 4, 0) / n;
      const sd = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
      const r = traceShape(v).result.values;
      close(r.skewness, m3 / m2 ** 1.5); close(r.kurtosis, m4 / m2 ** 2 - 3); close(r.sd, sd); close(r.z0, (v[0] - m) / sd);
    }
  });
  it('rejects constant data', () => { expect(() => traceShape([4, 4, 4])).toThrow('All values are equal'); });
});

describe('correlation', () => {
  it('a perfect line gives r = 1 and a falling line −1', () => {
    close(traceCorrelation([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]).result.values.r, 1);
    close(traceCorrelation([1, 2, 3, 4, 5], [9, 7, 5, 3, 1]).result.values.r, -1);
  });
  it('matches the reference on 300 random pairs and r stays in [−1, 1]', () => {
    for (let c = 0; c < 300; c++) {
      const x = data(3, 30), y = x.map(() => rnd(30) - 10);
      if (new Set(x).size < 2 || new Set(y).size < 2) continue;
      const mx = refMean(x), my = refMean(y);
      const sxy = x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0);
      const sxx = x.reduce((a, v) => a + (v - mx) ** 2, 0), syy = y.reduce((a, v) => a + (v - my) ** 2, 0);
      const r = traceCorrelation(x, y).result.values;
      close(r.r, sxy / Math.sqrt(sxx * syy)); close(r.covariance, sxy / (x.length - 1));
      expect(Math.abs(r.r)).toBeLessThanOrEqual(1 + 1e-12);
    }
  });
  it('rejects unequal lengths and constant columns', () => {
    expect(() => traceCorrelation([1, 2, 3], [1, 2, 3, 4])).toThrow('pair up');
    expect(() => traceCorrelation([1, 2, 3], [4, 4, 4])).toThrow('no variation');
  });
});

describe('formatting, limits and listings', () => {
  it('fmt trims to 4 decimals and never shows -0', () => {
    expect(fmt(1 / 3)).toBe('0.3333'); expect(fmt(2)).toBe('2'); expect(fmt(-0.00001)).toBe('0'); expect(fmt(12.5)).toBe('12.5');
  });
  it('rejects too many or non-finite values', () => {
    expect(() => traceCenter(Array(31).fill(1))).toThrow('At most 30');
    expect(() => traceCenter([1, 99999])).toThrow('between');
    expect(() => traceCenter([])).toThrow('at least 1');
  });
  it('lines exist, listings are short, and every named line is used by some step', () => {
    const runs = {
      center: traceCenter([1, 2, 2, 3]), spread: traceSpread([1, 2, 3, 4]), quartiles: traceQuartiles([1, 2, 3, 4, 5, 6]), shape: traceShape([1, 2, 3, 9]), correlation: traceCorrelation([1, 2, 3], [1, 3, 2]),
    } as const;
    const nomode = traceCenter([1, 2, 3]);
    const odd = traceCenter([1, 2, 3]);
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length).toBeLessThanOrEqual(66);
      const used = new Set([...runs[id].steps, ...(id === 'center' ? [...nomode.steps, ...odd.steps] : [])].map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) {
        expect(CODE[id][n - 1].trim(), name).not.toBe('');
        expect(used.has(n), `${id}.${name}`).toBe(true);
      }
    }
  });
});
