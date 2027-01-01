import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE, CONFIG, IDS, LINES, summary, traceCiProp, traceCiVar, traceCit, traceCiz, traceSampleSize } from '../solver';
import { normInv, tInv, chi2Inv } from '../../shared/special';

const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(t * Math.max(1, Math.abs(b)));
const V = (o: Record<string, string>) => ({ data: '', mean: '52', sd: '8', sigma: '8', n: '36', succ: '56', trials: '200', margin: '3', pmargin: '0.03', pguess: '', conf: '0.95', ...o });

describe('mean intervals', () => {
  it('z interval: 52 ± 1.96 × 8 ÷ 6', () => {
    const r = traceCiz(V({})).result.values;
    close(r.margin, 1.959963984540054 * 8 / 6); close(r.low, 52 - r.margin); close(r.high, 52 + r.margin);
  });
  it('t interval from raw data matches the formula; confidence can be written as 95', () => {
    const d = [12.1, 11.8, 12.6, 12.0, 11.5, 12.3, 12.8, 11.9];
    const m = d.reduce((a, b) => a + b) / 8, s = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / 7);
    const r = traceCit(V({ data: d.join(', '), conf: '95' })).result.values;
    close(r.margin, tInv(0.975, 7) * s / Math.sqrt(8)); close(r.low, m - r.margin);
  });
  it('a higher confidence level gives a wider interval; a larger n a narrower one (100 random)', () => {
    let seed = 2;
    const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
    for (let c = 0; c < 100; c++) {
      const n = 5 + rnd(100), sd = 1 + rnd(20);
      const a = traceCit(V({ n: String(n), sd: String(sd), conf: '0.90' })).result.values.margin;
      const b = traceCit(V({ n: String(n), sd: String(sd), conf: '0.99' })).result.values.margin;
      const c2 = traceCit(V({ n: String(n * 4), sd: String(sd), conf: '0.90' })).result.values.margin;
      expect(b).toBeGreaterThan(a); expect(c2).toBeLessThan(a);
    }
  });
  it('rejects bad input', () => {
    expect(() => traceCiz(V({ sigma: '0' }))).toThrow('greater than 0'); expect(() => traceCiz(V({ conf: '0.3' }))).toThrow('50%'); expect(() => traceCit(V({ n: '1' }))).toThrow('2 to 100000');
    expect(() => traceCit(V({ data: '5, 5, 5' }))).toThrow('SD is 0'); expect(() => summary(V({ data: '1, x' }))).toThrow('not a number');
  });
});

describe('proportion, variance and sample size', () => {
  it('Wald and Wilson for 56 of 200', () => {
    const r = traceCiProp(V({})).result.values, z = normInv(0.975), p = 0.28;
    close(r.waldLow, p - z * Math.sqrt(p * 0.72 / 200));
    const centre = (p + z * z / 400) / (1 + z * z / 200), half = z * Math.sqrt(p * 0.72 / 200 + z * z / (4 * 200 * 200)) / (1 + z * z / 200);
    close(r.wilsonLow, centre - half); close(r.wilsonHigh, centre + half);
  });
  it('Wilson stays inside 0 and 1 where Wald does not', () => {
    const r = traceCiProp(V({ succ: '2', trials: '40' })).result.values;
    expect(r.wilsonLow).toBeGreaterThan(0); expect(r.waldLow).toBeGreaterThan(-0.05);
    const z = traceCiProp(V({ succ: '0', trials: '20' })).result.values;
    expect(z.wilsonHigh).toBeGreaterThan(0.1); expect(z.waldHigh).toBe(0);
  });
  it('variance interval uses the right chi-square values', () => {
    const r = traceCiVar(V({ sd: '4.2', n: '20' })).result.values;
    close(r.low, 19 * 4.2 * 4.2 / chi2Inv(0.975, 19)); close(r.high, 19 * 4.2 * 4.2 / chi2Inv(0.025, 19)); expect(r.low).toBeLessThan(4.2 * 4.2); expect(r.high).toBeGreaterThan(4.2 * 4.2);
  });
  it('sample size rounds up: σ = 15, E = 3 needs 97; p = 0.5, E = 0.03 needs 1068', () => {
    const r = traceSampleSize(V({ sigma: '15' })).result.values;
    expect(r.meanN).toBe(97); expect(r.propN).toBe(1068);
    expect(traceSampleSize(V({ sigma: '' })).result.values.meanN).toBeUndefined();
    expect(traceSampleSize(V({ sigma: '', pguess: '0.1' })).result.values.propN).toBe(385);
  });
  it('rejects bad input', () => {
    expect(() => traceCiProp(V({ succ: '300' }))).toThrow('0 ≤ successes'); expect(() => traceSampleSize(V({ pmargin: '0' }))).toThrow('between 0 and 1');
    expect(() => traceCiVar(V({ sd: '0' }))).toThrow('greater than 0');
  });
});

describe('listings and examples', () => {
  it('lines exist, are short and every named line is used', () => {
    const runs = { ciz: traceCiz(V({})), cit: traceCit(V({})), ciprop: traceCiProp(V({})), civar: traceCiVar(V({})), samplesize: traceSampleSize(V({ sigma: '15' })) };
    for (const id of IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length, l).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) { expect(CODE[id][n - 1].trim(), `${id}.${name}`).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('every example runs', () => {
    for (const e of CONFIG.examples) expect(() => CONFIG.run(e.id, { ...Object.fromEntries(CONFIG.fields.map((f) => [f.key, f.initial])), ...e.patch }), e.label).not.toThrow();
  });
});
