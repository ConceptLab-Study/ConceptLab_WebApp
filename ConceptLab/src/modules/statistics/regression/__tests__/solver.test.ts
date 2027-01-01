import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE, CONFIG, IDS, LINES, inverse, traceAnova, traceMlr, traceSlr } from '../solver';
import { traceTTest2 } from '../../hypothesis/solver';
import type { VizTrace } from '../../shared/viz';

const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(t * Math.max(1, Math.abs(b)));
const S = (o: Record<string, string>) => ({ x: '1,2,3,4,5', y: '2,4,5,4,5', xnew: '', x1: '', x2: '', ym: '', groups: '', ...o });
let seed = 9;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };

describe('simple regression', () => {
  it('textbook example: y = 2.2 + 0.6x, r = 0.7746, R² = 0.6', () => {
    const r = traceSlr(S({})).result.values;
    close(r.slope, 0.6); close(r.intercept, 2.2); close(r.r, Math.sqrt(0.6)); close(r.r2, 0.6); close(r.sse, 2.4); close(r.sst, 6); close(r.ssr, 3.6);
  });
  it('F equals t squared, SST = SSR + SSE, prediction uses the line', () => {
    const t = traceSlr(S({ xnew: '6' }));
    const r = t.result.values; close(r.F, r.t * r.t); close(r.predicted, 2.2 + 0.6 * 6); close(r.ssr + r.sse, r.sst);
    expect(t.result.answer).toContain('prediction is 5.8');
  });
  it('slope t = 2.1213 gives p = 0.1240 with 3 df', () => { const r = traceSlr(S({})).result.values; close(r.t, 2.12132034, 1e-7); close(r.p, 0.12402706, 1e-6); });
  it('a perfect line has R² = 1 and p = 0', () => {
    const r = traceSlr(S({ y: '3,5,7,9,11' })).result.values;
    close(r.r2, 1); close(r.slope, 2); close(r.intercept, 1); expect(r.p).toBe(0);
  });
  it('residuals always add to 0 (200 random)', () => {
    for (let c = 0; c < 200; c++) {
      const n = 3 + rnd(12), x = Array.from({ length: n }, (_, i) => i + rnd(3) / 2), y = Array.from({ length: n }, () => rnd(100) / 4);
      if (new Set(y).size < 2) continue;
      const t = traceSlr(S({ x: x.join(','), y: y.join(',') }));
      const tab = t.steps[4].state.table!;
      close(tab.rows.reduce((a, r) => a + Number(r[3]), 0), 0, 1e-2);
    }
  });
  it('explains bad input', () => {
    expect(() => traceSlr(S({ y: '1,2' }))).toThrow('pair up'); expect(() => traceSlr(S({ x: '2,2,2,2,2' }))).toThrow('all equal'); expect(() => traceSlr(S({ y: '4,4,4,4,4' }))).toThrow('all equal'); expect(() => traceSlr(S({ x: '1,2' , y: '1,2' }))).toThrow('3 to 60');
  });
});

describe('two predictors', () => {
  const M = (o: Record<string, string>) => S({ x1: '1,2,3,4,5,6', x2: '2,1,5,3,6,4', ym: '', ...o });
  it('recovers an exact model y = 1 + 2x₁ + 3x₂', () => {
    const x1 = [1, 2, 3, 4, 5, 6], x2 = [2, 1, 5, 3, 6, 4], y = x1.map((a, i) => 1 + 2 * a + 3 * x2[i]);
    const r = traceMlr(M({ ym: y.join(',') })).result.values;
    close(r.b0, 1, 1e-8); close(r.b1, 2, 1e-8); close(r.b2, 3, 1e-8); close(r.r2, 1, 1e-8);
  });
  it('inverse times the matrix is the identity (200 random)', () => {
    for (let c = 0; c < 200; c++) {
      const m = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => rnd(20) - 10 + (c % 3)));
      let inv: number[][];
      try { inv = inverse(m); } catch { continue; }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += m[i][k] * inv[k][j]; expect(Math.abs(s - (i === j ? 1 : 0)), `${JSON.stringify(m)}`).toBeLessThan(1e-6); }
    }
  });
  it('least-squares residuals are orthogonal to every column; R² and adjusted R² behave (100 random)', () => {
    for (let c = 0; c < 100; c++) {
      const n = 5 + rnd(10), x1 = Array.from({ length: n }, () => rnd(40)), x2 = Array.from({ length: n }, () => rnd(40)), y = Array.from({ length: n }, (_, i) => x1[i] * 0.5 + x2[i] * 0.2 + rnd(30));
      let t: VizTrace;
      try { t = traceMlr(M({ x1: x1.join(','), x2: x2.join(','), ym: y.join(',') })); } catch { continue; }
      const r = t.result.values, e = y.map((yi, i) => yi - (r.b0 + r.b1 * x1[i] + r.b2 * x2[i]));
      close(e.reduce((a, b) => a + b, 0), 0, 1e-6); close(e.reduce((a, b, i) => a + b * x1[i], 0), 0, 1e-5); close(e.reduce((a, b, i) => a + b * x2[i], 0), 0, 1e-5);
      expect(r.adj).toBeLessThanOrEqual(r.r2 + 1e-12);
    }
  });
  it('explains collinear predictors and bad sizes', () => {
    expect(() => traceMlr(M({ x2: '2,4,6,8,10,12', ym: '1,5,3,8,9,2' }))).toThrow('perfectly related'); expect(() => traceMlr(M({ ym: '1,2,3' }))).toThrow('same length'); expect(() => traceMlr(M({ x1: '1,2,3,4', x2: '4,3,1,2', ym: '1,2,3,4' }))).toThrow('5 to 60');
  });
});

describe('ANOVA', () => {
  const A = (groups: string) => S({ groups });
  it('known example: F = 15.6667 style check by hand', () => {
    const r = traceAnova(A('1: 3, 4, 5\n2: 6, 7, 8\n3: 9, 10, 11')).result.values;
    close(r.ssb, 54); close(r.ssw, 6); close(r.F, 27); expect(r.df1).toBe(2); expect(r.df2).toBe(6); close(r.p, 0.000999, 2e-2);
  });
  it('two groups: F equals the pooled t statistic squared', () => {
    const a = [4, 5, 6, 7, 9], b = [8, 9, 11, 12, 10, 13];
    const F = traceAnova(A(`${a.join(',')}\n${b.join(',')}`)).result.values.F;
    const t = traceTTest2({ data: a.join(','), data2: b.join(','), mean: '', sd: '', n: '', mean2: '', sd2: '', n2: '', equalvar: 'yes', tail: 'two', alpha: '0.05', mu0: '0' } as never).result.values;
    close(F, t.stat * t.stat, 1e-8);
  });
  it('SST = SSB + SSW and equal means give F = 0 (100 random)', () => {
    for (let c = 0; c < 100; c++) {
      const k = 2 + rnd(4), g = Array.from({ length: k }, () => Array.from({ length: 2 + rnd(6) }, () => rnd(50)).join(','));
      const r = traceAnova(A(g.join('\n'))).result.values;
      const all = g.flatMap((l) => l.split(',').map(Number)), m = all.reduce((a, b) => a + b, 0) / all.length;
      close(all.reduce((a, x) => a + (x - m) ** 2, 0), r.ssb + r.ssw, 1e-9);
    }
    expect(traceAnova(A('1,3\n2,2')).result.values.F).toBe(0);
  });
  it('explains bad input', () => {
    expect(() => traceAnova(A('1,2,3'))).toThrow('2 to 8 groups'); expect(() => traceAnova(A('1,2\n3'))).toThrow('at least 2'); expect(() => traceAnova(A('2,2\n2,2'))).toThrow('equal');
  });
});

describe('listings and examples', () => {
  it('lines exist, are short and every named line is used', () => {
    const runs: Record<string, VizTrace> = { slr: traceSlr(S({ xnew: '6' })), mlr: traceMlr(S({ x1: '1,2,3,4,5,6', x2: '2,1,5,3,6,4', ym: '3,1,6,2,9,7' })), anova: traceAnova(S({ groups: '1,2,3\n4,5,7' })) };
    for (const id of IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length, `${id}: ${l}`).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) { expect(CODE[id][n - 1].trim(), `${id}.${name}`).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('every example runs', () => {
    for (const e of CONFIG.examples) expect(() => CONFIG.run(e.id, { ...Object.fromEntries(CONFIG.fields.map((f) => [f.key, f.initial])), ...e.patch }), e.label).not.toThrow();
  });
});
