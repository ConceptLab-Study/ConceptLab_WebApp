import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE, CONFIG, IDS, LINES, traceGof, traceIndep, tracePaired, tracePower, traceProp, traceTTest1, traceTTest2, traceZTest } from '../solver';
import type { VizTrace } from '../../shared/viz';
import { normCdf, tCdf, chi2Cdf } from '../../shared/special';

const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(t * Math.max(1, Math.abs(b)));
const V = (o: Record<string, string>) => ({ data: '', data2: '', mean: '103', sd: '12', n: '36', mean2: '98', sd2: '15', n2: '40', equalvar: 'no', mu0: '100', mu1: '105', sigma: '12', succ: '58', trials: '100', p0: '0.5', observed: '18, 22, 16, 14, 12, 18', expected: '', table: '30 20\n20 30', tail: 'two', alpha: '0.05', ...o });
let seed = 4;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };

describe('z and proportion tests', () => {
  it('z test: z = 1.5 and p = 0.1336 (two-tailed), not rejected', () => {
    const r = traceZTest(V({})).result.values;
    close(r.stat, 1.5); close(r.p, 2 * (1 - normCdf(1.5))); expect(r.reject).toBe(0);
  });
  it('one-tailed p-values and the decision follow the tail', () => {
    close(traceZTest(V({ tail: 'right' })).result.values.p, 1 - normCdf(1.5)); close(traceZTest(V({ tail: 'left' })).result.values.p, normCdf(1.5));
    expect(traceZTest(V({ tail: 'right' })).result.values.reject).toBe(1 - 1 + (1 - normCdf(1.5) < 0.05 ? 1 : 0));
  });
  it('proportion: 58 of 100 against 0.5 gives z = 1.6', () => {
    const r = traceProp(V({})).result.values;
    close(r.stat, 1.6, 1e-9); close(r.p, 2 * (1 - normCdf(1.6))); expect(r.reject).toBe(0);
    expect(traceProp(V({ succ: '65' })).result.values.reject).toBe(1);
  });
  it('rejecting by p-value always agrees with rejecting by critical value (300 random)', () => {
    for (let c = 0; c < 300; c++) {
      const tails = ['two', 'left', 'right'] as const, tl = tails[rnd(3)], a = [0.01, 0.05, 0.1][rnd(3)];
      const r = traceZTest(V({ mean: String(90 + rnd(200) / 10), n: String(5 + rnd(100)), tail: tl, alpha: String(a) })).result.values;
      const z = r.stat, crit = r.crit;
      const byCrit = tl === 'two' ? Math.abs(z) > crit : tl === 'right' ? z > crit : z < crit;
      expect(r.reject === 1, `z=${z} crit=${crit} tail=${tl}`).toBe(byCrit);
    }
  });
});

describe('t tests', () => {
  it('one-sample t from raw data', () => {
    const d = [102, 98, 110, 105, 99, 107, 111, 104], m = d.reduce((a, b) => a + b) / 8, s = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / 7);
    const r = traceTTest1(V({ data: d.join(', '), tail: 'right' })).result.values, t = (m - 100) / (s / Math.sqrt(8));
    close(r.stat, t); close(r.df, 7); close(r.p, 1 - tCdf(t, 7));
  });
  it('known table value: t = 2.5 with df = 10 has a two-tailed p of 0.0314', () => { close(2 * (1 - tCdf(2.5, 10)), 0.031404, 1e-4); });
  it('Welch and pooled tests', () => {
    const w = traceTTest2(V({})).result.values, v1 = 144 / 36, v2 = 225 / 40;
    close(w.stat, 5 / Math.sqrt(v1 + v2)); close(w.df, (v1 + v2) ** 2 / (v1 * v1 / 35 + v2 * v2 / 39));
    const p = traceTTest2(V({ equalvar: 'yes' })).result.values, sp2 = (35 * 144 + 39 * 225) / 74;
    close(p.stat, 5 / Math.sqrt(sp2 * (1 / 36 + 1 / 40))); close(p.df, 74);
  });
  it('paired t equals a one-sample t on the differences', () => {
    const a = [82, 75, 90, 68, 77, 85, 71, 80], b = [78, 72, 85, 70, 70, 80, 69, 74];
    const r = tracePaired(V({ data: a.join(','), data2: b.join(','), tail: 'right' })).result.values;
    const d = a.map((x, i) => x - b[i]);
    close(r.stat, traceTTest1(V({ data: d.join(','), mu0: '0', tail: 'right' })).result.values.stat); close(r.df, 7);
  });
  it('rejects mismatched pairs and constant differences', () => {
    expect(() => tracePaired(V({ data: '1,2,3', data2: '1,2' }))).toThrow('pair up'); expect(() => tracePaired(V({ data: '5,6,7', data2: '4,5,6' }))).toThrow('t is undefined');
  });
});

describe('chi-square tests and power', () => {
  it('goodness of fit for the die: χ² = 3.68, df = 5', () => {
    const r = traceGof(V({})).result.values;
    close(r.stat, ((18 - 100 / 6) ** 2 + (22 - 100 / 6) ** 2 + (16 - 100 / 6) ** 2 + (14 - 100 / 6) ** 2 + (12 - 100 / 6) ** 2 + (18 - 100 / 6) ** 2) / (100 / 6)); close(r.df, 5); close(r.p, 1 - chi2Cdf(r.stat, 5));
    close(traceGof(V({ expected: '0.2, 0.2, 0.2, 0.2, 0.1, 0.1', observed: '22, 18, 21, 19, 8, 12' })).result.values.df, 5);
  });
  it('independence: χ² = 4 with df = 1 and p = 0.0455', () => {
    const r = traceIndep(V({})).result.values;
    close(r.stat, 4); close(r.df, 1); close(r.p, 0.0455002638963584, 1e-9); expect(r.reject).toBe(1);
    expect(traceIndep(V({ table: '25 25\n25 25' })).result.values.stat).toBe(0);
  });
  it('power: 0.7054 for δ = 2.5, grows with n and with α', () => {
    const r = tracePower(V({})).result.values;
    close(r.power, normCdf(-1.959963984540054 + 2.5) + normCdf(-1.959963984540054 - 2.5)); close(r.beta, 1 - r.power);
    expect(tracePower(V({ n: '100' })).result.values.power).toBeGreaterThan(r.power); expect(tracePower(V({ alpha: '0.1' })).result.values.power).toBeGreaterThan(r.power);
    close(tracePower(V({ mu1: '100' })).result.values.power, 0.05, 1e-9);
  });
  it('rejects bad input', () => {
    expect(() => traceGof(V({ expected: '1, 2' }))).toThrow('observed counts'); expect(() => traceGof(V({ expected: '10, 10, 10, 10, 10, 10' }))).toThrow('add up'); expect(() => traceIndep(V({ table: '1 2\n3' }))).toThrow('same number');
    expect(() => traceZTest(V({ alpha: '0.7' }))).toThrow('α'); expect(() => traceZTest(V({ tail: 'both' }))).toThrow('Tail'); expect(() => traceProp(V({ p0: '1' }))).toThrow('strictly');
  });
});

describe('listings and examples', () => {
  it('lines exist, are short and every named line is used', () => {
    const runs = { ztest: traceZTest(V({})), ttest1: traceTTest1(V({})), ttest2: [traceTTest2(V({})), traceTTest2(V({ equalvar: 'yes' }))] as VizTrace[], paired: tracePaired(V({ data: '5,7,9,6', data2: '4,5,8,6.5' })), prop: traceProp(V({})), gof: traceGof(V({})), indep: traceIndep(V({})), power: tracePower(V({})) } as const;
    for (const id of IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length, `${id}: ${l}`).toBeLessThanOrEqual(66);
      const r = runs[id] as unknown as VizTrace | VizTrace[]; const steps = (Array.isArray(r) ? r : [r]).flatMap((t) => t.steps);
      const used = new Set(steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) { expect(CODE[id][n - 1].trim(), `${id}.${name}`).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('every example runs', () => {
    for (const e of CONFIG.examples) expect(() => CONFIG.run(e.id, { ...Object.fromEntries(CONFIG.fields.map((f) => [f.key, f.initial])), ...e.patch }), e.label).not.toThrow();
  });
});
