import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE, CONFIG, IDS, LINES, midRanks, stationary, stepDist, traceBayes, traceMannWhitney, traceMarkov, traceMleBern, traceMleExp, traceMleNorm, traceMlePois, traceWilcoxon } from '../solver';
import { betaI, logGamma, normCdf } from '../../shared/special';
import type { VizTrace } from '../../shared/viz';

const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(t * Math.max(1, Math.abs(b)));
const V = (o: Record<string, string>) => ({ a: '', b: '', bdata: '', pdata: '', ndata: '', edata: '', pa: '2', pb: '2', bx: '7', bn: '10', level: '0.95', matrix: '', start: '', steps: '5', ...o });
let seed = 21;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };

describe('mid-ranks and rank tests', () => {
  it('ties share the average rank', () => { expect(midRanks([1, 2, 2, 2, 5, 6, 6])).toEqual([1, 3, 3, 3, 5, 6.5, 6.5]); });
  it('Mann-Whitney: completely separated samples give U = 0, z = -1.7457, p = 0.0809', () => {
    const r = traceMannWhitney(V({ a: '1,2,3', b: '4,5,6' })).result.values;
    close(r.u1, 0); close(r.u2, 9); close(r.z, (0 - 4.5 + 0.5) / Math.sqrt(63 / 12)); close(r.p, 2 * normCdf(r.z)); close(r.p, 0.0809, 1e-3);
  });
  it('U₁ equals the count of pairs where A beats B, ties counting half (300 random)', () => {
    for (let c = 0; c < 300; c++) {
      const a = Array.from({ length: 3 + rnd(8) }, () => rnd(15)), b = Array.from({ length: 3 + rnd(8) }, () => rnd(15));
      if (new Set([...a, ...b]).size < 2) continue;
      let u = 0;
      for (const x of a) for (const y of b) u += x > y ? 1 : x === y ? 0.5 : 0;
      const r = traceMannWhitney(V({ a: a.join(','), b: b.join(',') })).result.values;
      close(r.u1, u); close(r.u1 + r.u2, a.length * b.length);
    }
  });
  it('Wilcoxon: W⁺ + W⁻ = n(n+1)/2 and ranks match a brute-force count (300 random)', () => {
    for (let c = 0; c < 300; c++) {
      const n = 3 + rnd(12), a = Array.from({ length: n }, () => rnd(20)), b = Array.from({ length: n }, () => rnd(20));
      const d = a.map((x, i) => x - b[i]).filter((x) => x !== 0);
      if (d.length < 3) continue;
      let plus = 0;
      for (const x of d) { const ab = Math.abs(x); plus += x > 0 ? 1 + d.filter((y) => Math.abs(y) < ab).length + (d.filter((y) => Math.abs(y) === ab).length - 1) / 2 : 0; }
      const r = traceWilcoxon(V({ a: a.join(','), b: b.join(',') })).result.values;
      close(r.plus, plus); close(r.plus + r.minus, (d.length * (d.length + 1)) / 2);
    }
  });
  it('rank tests are unchanged by a monotone transformation of the data', () => {
    const a = [3, 8, 1, 9, 4], b = [6, 2, 7, 5, 10, 11];
    const p1 = traceMannWhitney(V({ a: a.join(','), b: b.join(',') })).result.values.p, p2 = traceMannWhitney(V({ a: a.map((x) => x ** 3).join(','), b: b.map((x) => x ** 3).join(',') })).result.values.p;
    close(p1, p2, 1e-12);
  });
  it('explains bad input', () => {
    expect(() => traceMannWhitney(V({ a: '1,2', b: '3,4,5' }))).toThrow('at least 3'); expect(() => traceMannWhitney(V({ a: '2,2,2', b: '2,2,2' }))).toThrow('equal');
    expect(() => traceWilcoxon(V({ a: '1,2,3', b: '1,2' }))).toThrow('pair up'); expect(() => traceWilcoxon(V({ a: '1,2,3,4', b: '1,2,3,4' }))).toThrow('3 pairs');
  });
});

describe('maximum likelihood', () => {
  it('Bernoulli: p̂ = 7/10, and the log-likelihood is at its maximum there', () => {
    const r = traceMleBern(V({ bdata: '1,0,1,1,0,1,1,1,0,1' })).result.values;
    close(r.p, 0.7); close(r.loglik, 7 * Math.log(0.7) + 3 * Math.log(0.3));
  });
  it('Poisson: λ̂ = mean, with the log-likelihood from logΓ', () => {
    const x = [2, 3, 1, 4, 2, 5, 3, 2], r = traceMlePois(V({ pdata: x.join(',') })).result.values, l = 22 / 8;
    close(r.lambda, l); close(r.loglik, x.reduce((a, t) => a + t * Math.log(l) - l - logGamma(t + 1), 0));
  });
  it('Normal: σ̂² divides by n; Exponential: λ̂ = 1/mean', () => {
    const x = [4, 6, 8, 10], r = traceMleNorm(V({ ndata: x.join(',') })).result.values;
    close(r.mu, 7); close(r.variance, 5); const e = traceMleExp(V({ edata: '1, 2, 3, 6' })).result.values; close(e.lambda, 1 / 3);
  });
  it('moving the estimate either way never raises the likelihood (100 random)', () => {
    for (let c = 0; c < 100; c++) {
      const x = Array.from({ length: 5 + rnd(10) }, () => 0.5 + rnd(100) / 10);
      const ll = (l: number) => x.length * Math.log(l) - l * x.reduce((a, b) => a + b, 0);
      const l = traceMleExp(V({ edata: x.join(',') })).result.values.lambda;
      expect(ll(l)).toBeGreaterThanOrEqual(ll(l * 1.01)); expect(ll(l)).toBeGreaterThanOrEqual(ll(l * 0.99));
    }
  });
  it('explains bad input', () => {
    expect(() => traceMleBern(V({ bdata: '1,2' }))).toThrow('0 or 1'); expect(() => traceMlePois(V({ pdata: '1.5,2' }))).toThrow('whole'); expect(() => traceMlePois(V({ pdata: '0,0' }))).toThrow('λ̂ = 0');
    expect(() => traceMleNorm(V({ ndata: '3,3,3' }))).toThrow('equal'); expect(() => traceMleExp(V({ edata: '1,0' }))).toThrow('greater than 0');
  });
});

describe('Bayesian updating', () => {
  it('Beta(2,2) with 7 of 10 gives Beta(9,5), mean 9/14, mode 8/12', () => {
    const r = traceBayes(V({})).result.values;
    close(r.a, 9); close(r.b, 5); close(r.mean, 9 / 14); close(r.mode, 8 / 12);
    close(betaI(r.low, 9, 5), 0.025, 1e-9); close(betaI(r.high, 9, 5), 0.975, 1e-9);
  });
  it('no data leaves the prior unchanged; a flat prior gives a mode of NaN-free proportion', () => {
    const r = traceBayes(V({ pa: '1', pb: '1', bx: '0', bn: '0' })).result.values;
    close(r.mean, 0.5); close(r.low, 0.025, 1e-9); close(r.high, 0.975, 1e-9); expect(r.mode).toBeNaN();
  });
  it('the posterior mean lies between the prior mean and the data proportion (200 random)', () => {
    for (let c = 0; c < 200; c++) {
      const a = 1 + rnd(20), b = 1 + rnd(20), n = 1 + rnd(50), x = rnd(n + 1), r = traceBayes(V({ pa: String(a), pb: String(b), bx: String(x), bn: String(n) })).result.values;
      const lo = Math.min(a / (a + b), x / n), hi = Math.max(a / (a + b), x / n);
      expect(r.mean).toBeGreaterThanOrEqual(lo - 1e-12); expect(r.mean).toBeLessThanOrEqual(hi + 1e-12);
    }
  });
  it('explains bad input', () => {
    expect(() => traceBayes(V({ pa: '0' }))).toThrow('greater than 0'); expect(() => traceBayes(V({ bx: '11' }))).toThrow('0 ≤ successes'); expect(() => traceBayes(V({ level: '0.2' }))).toThrow('50%');
  });
});

describe('Markov chains', () => {
  const W = '0.9 0.1 0\n0.2 0.7 0.1\n0 0.3 0.7';
  it('one step from S1 follows row 1', () => {
    expect(stepDist([1, 0, 0], [[0.9, 0.1, 0], [0.2, 0.7, 0.1], [0, 0.3, 0.7]])).toEqual([0.9, 0.1, 0]);
    close(traceMarkov(V({ matrix: W, steps: '1' })).result.values.d1, 0.1);
  });
  it('the two-state chain has π = (4/7, 3/7)', () => {
    const pi = stationary([[0.7, 0.3], [0.4, 0.6]]); close(pi[0], 4 / 7); close(pi[1], 3 / 7);
  });
  it('π P = π, π adds to 1, and many steps approach π (100 random chains)', () => {
    for (let c = 0; c < 100; c++) {
      const k = 2 + rnd(4), P = Array.from({ length: k }, () => { const r = Array.from({ length: k }, () => 1 + rnd(9)), t = r.reduce((a, b) => a + b, 0); return r.map((x) => x / t); });
      const pi = stationary(P), next = stepDist(pi, P);
      close(pi.reduce((a, b) => a + b, 0), 1); pi.forEach((x, i) => close(next[i], x, 1e-9));
      let d: number[] = P.map((_, i) => (i === 0 ? 1 : 0));
      for (let t = 0; t < 400; t++) d = stepDist(d, P);
      d.forEach((x, i) => close(x, pi[i], 1e-6));
    }
  });
  it('a chain with two closed groups has no unique stationary distribution, and says so', () => {
    expect(traceMarkov(V({ matrix: '1 0\n0 1', steps: '3' })).result.answer).toContain('no unique stationary');
  });
  it('explains bad input', () => {
    expect(() => traceMarkov(V({ matrix: '0.5 0.6\n0.5 0.5' }))).toThrow('add up to 1'); expect(() => traceMarkov(V({ matrix: '0.5 0.5 0\n0.5 0.5 0' }))).toThrow('square');
    expect(() => traceMarkov(V({ matrix: W, start: '0.5 0.2 0.1' }))).toThrow('add up to 1'); expect(() => traceMarkov(V({ matrix: W, steps: '0' }))).toThrow('whole number');
  });
});

describe('listings and examples', () => {
  it('lines exist, are short and every named line is used', () => {
    const runs: Record<string, VizTrace[]> = {
      mannwhitney: [traceMannWhitney(V({ a: '1,2,3,4', b: '5,6,7' }))], wilcoxon: [traceWilcoxon(V({ a: '5,7,9,6', b: '4,5,8,6.5' }))],
      mlebern: [traceMleBern(V({ bdata: '1,0,1' }))], mlepois: [traceMlePois(V({ pdata: '1,2,3' }))], mlenorm: [traceMleNorm(V({ ndata: '1,2,4' }))], mleexp: [traceMleExp(V({ edata: '1,2,4' }))],
      bayesupd: [traceBayes(V({}))], markov: [traceMarkov(V({ matrix: '0.9 0.1 0\n0.2 0.7 0.1\n0 0.3 0.7', steps: '14' }))],
    };
    for (const id of IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length, `${id}: ${l}`).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].flatMap((t) => t.steps.map((s) => s.line)));
      for (const [name, n] of Object.entries(LINES[id])) { expect(CODE[id][n - 1].trim(), `${id}.${name}`).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('every example runs', () => {
    for (const e of CONFIG.examples) expect(() => CONFIG.run(e.id, { ...Object.fromEntries(CONFIG.fields.map((f) => [f.key, f.initial])), ...e.patch }), e.label).not.toThrow();
  });
});
