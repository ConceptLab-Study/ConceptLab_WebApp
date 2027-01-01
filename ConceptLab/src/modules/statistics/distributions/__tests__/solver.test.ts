import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE, IDS, LINES, CONFIG, sampleMeans, traceClt, traceContinuous, traceDiscrete } from '../solver';

const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(t * Math.max(1, Math.abs(b)));
const V = (o: Record<string, string>) => ({ n: '10', p: '0.3', lambda: '3', k: '3', mu: '100', sigma: '15', ua: '0', ub: '10', rate: '0.5', df: '10', df1: '5', df2: '10', a: '-inf', b: '1', q: '', source: 'exponential', size: '30', trials: '1000', ...o });

describe('discrete distributions', () => {
  it('binomial: 6 heads in 10 fair flips', () => {
    const r = traceDiscrete('binomial', V({ n: '10', p: '0.5', k: '6' })).result.values;
    close(r.pmf, 210 / 1024); close(r.cdf, 848 / 1024); close(r.ge, 386 / 1024); close(r.mean, 5); close(r.variance, 2.5);
  });
  it('poisson: 6 calls when the mean is 4', () => {
    const r = traceDiscrete('poisson', V({ lambda: '4', k: '6' })).result.values;
    close(r.pmf, Math.exp(-4) * 4 ** 6 / 720); close(r.cdf, 0.8893260, 1e-6); close(r.variance, 4);
  });
  it('geometric: first success on try 4', () => {
    const r = traceDiscrete('geometric', V({ p: '0.2', k: '4' })).result.values;
    close(r.pmf, 0.8 ** 3 * 0.2); close(r.cdf, 1 - 0.8 ** 4); close(r.mean, 5); close(r.variance, 20);
  });
  it('cdf equals a direct sum of the pmf (200 random binomials)', () => {
    let seed = 1;
    const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
    for (let c = 0; c < 200; c++) {
      const n = 1 + rnd(60), p = (1 + rnd(98)) / 100, k = rnd(n + 3);
      let sum = 0; for (let i = 0; i <= Math.min(k, n); i++) { let comb = 1; for (let j = 1; j <= i; j++) comb = (comb * (n - i + j)) / j; sum += comb * p ** i * (1 - p) ** (n - i); }
      close(traceDiscrete('binomial', V({ n: String(n), p: String(p), k: String(k) })).result.values.cdf, sum, 1e-9);
    }
  });
  it('rejects bad parameters', () => {
    expect(() => traceDiscrete('binomial', V({ n: '0' }))).toThrow('1 to 100'); expect(() => traceDiscrete('binomial', V({ p: '1.5' }))).toThrow('0 to 1');
    expect(() => traceDiscrete('poisson', V({ lambda: '0' }))).toThrow('greater than 0'); expect(() => traceDiscrete('geometric', V({ p: '0' }))).toThrow();
    expect(() => traceDiscrete('binomial', V({ k: '2.5' }))).toThrow('whole number');
  });
});

describe('continuous distributions', () => {
  it('normal: IQ between 85 and 130 and the 95th percentile', () => {
    const r = traceContinuous('normal', V({ a: '85', b: '130', q: '0.95' })).result.values;
    close(r.prob, 0.9772498680518208 - 0.15865525393145707, 1e-12); close(r.quantile, 100 + 15 * 1.6448536269514722, 1e-8);
  });
  it('uniform and exponential closed forms', () => {
    close(traceContinuous('uniform', V({ a: '2', b: '5' })).result.values.prob, 0.3 + 0.0, 1);
    close(traceContinuous('uniform', V({ ua: '0', ub: '10', a: '2', b: '5' })).result.values.prob, 0.3);
    close(traceContinuous('exponential', V({ rate: '0.5', a: '1', b: '4', q: '0.5' })).result.values.prob, Math.exp(-0.5) - Math.exp(-2));
    close(traceContinuous('exponential', V({ rate: '0.5', a: '1', b: '4', q: '0.5' })).result.values.quantile, Math.log(2) / 0.5, 1e-8);
  });
  it('critical values from the tables come back out', () => {
    close(traceContinuous('tdist', V({ df: '10', a: '-inf', b: '2.228', q: '0.975' })).result.values.quantile, 2.2281388519649385, 1e-8);
    close(traceContinuous('chisq', V({ df: '4', a: '0.5', b: '9.488', q: '0.95' })).result.values.quantile, 9.487729036781154, 1e-8);
    close(traceContinuous('fdist', V({ df1: '5', df2: '10', a: '0', b: '3.326', q: '0.95' })).result.values.quantile, 3.325834530413123, 1e-8);
  });
  it('t, chi-square and F report mean and variance, or "undefined"', () => {
    expect(traceContinuous('tdist', V({ df: '2', a: '-1', b: '1' })).steps[0].state.results[1].value).toBe('undefined');
    close(traceContinuous('chisq', V({ df: '6', a: '0', b: '3' })).result.values.prob, 0.1912, 1e-3);
    expect(traceContinuous('fdist', V({ df1: '3', df2: '8', a: '0', b: '1' })).steps[0].state.results[0].value).toBe('1.3333');
  });
  it('total probability over -inf..inf is 1 for every continuous family', () => {
    for (const id of ['normal', 'uniform', 'exponential', 'tdist', 'chisq', 'fdist'] as const) {
      const all = traceContinuous(id, V({ a: '-inf', b: 'inf', ua: '0', ub: '10' })).result.values.prob;
      close(all, 1, 1e-12);
    }
  });
  it('shaded steps exist, and bad input is explained', () => {
    const t = traceContinuous('normal', V({ a: '85', b: '130' }));
    expect(t.steps[1].state.plot).toMatchObject({ kind: 'curve' });
    expect(() => traceContinuous('normal', V({ sigma: '0' }))).toThrow('greater than 0');
    expect(() => traceContinuous('normal', V({ a: '5', b: '1' }))).toThrow('less than b');
    expect(() => traceContinuous('normal', V({ a: '0', b: '1', q: '1' }))).toThrow('strictly');
    expect(() => traceContinuous('tdist', V({ df: '0' }))).toThrow('1 to 500');
    expect(() => traceContinuous('exponential', V({ a: 'x' }))).toThrow('a must be a number');
  });
});

describe('central limit theorem', () => {
  it('is deterministic and the mean of means is near mu, the SD near sigma/sqrt(n)', () => {
    expect(sampleMeans(1, 30, 50)).toEqual(sampleMeans(1, 30, 50));
    const t = traceClt('exponential', 30, 2000);
    expect(Math.abs(t.result.values.meanOfMeans - 1)).toBeLessThan(0.03);
    expect(Math.abs(t.result.values.sdOfMeans - 1 / Math.sqrt(30))).toBeLessThan(0.02);
    for (const src of ['uniform', 'bernoulli']) expect(traceClt(src, 25, 1000).steps).toHaveLength(3);
  });
  it('rejects bad input', () => {
    expect(() => traceClt('cauchy', 5, 100)).toThrow('Source'); expect(() => traceClt('uniform', 0, 100)).toThrow('1 to 200'); expect(() => traceClt('uniform', 5, 10)).toThrow('50 to 2000');
  });
});

describe('listings and configuration', () => {
  it('lines exist, are short, and every named line is used by some step', () => {
    for (const id of IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length, `${id}: ${l}`).toBeLessThanOrEqual(66);
      const t = id === 'clt' ? traceClt('uniform', 5, 60) : ['binomial', 'poisson', 'geometric'].includes(id) ? traceDiscrete(id as 'binomial', V({})) : traceContinuous(id, V({ a: '0.5', b: '3', q: '0.5' }));
      const used = new Set(t.steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) { expect(CODE[id][n - 1].trim(), `${id}.${name}`).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('every example runs without error', () => {
    for (const e of CONFIG.examples) {
      const values = Object.fromEntries(CONFIG.fields.map((f) => [f.key, f.initial]));
      expect(() => CONFIG.run(e.id, { ...values, ...e.patch }), e.label).not.toThrow();
    }
  });
});
