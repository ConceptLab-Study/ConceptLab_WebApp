import { describe, expect, it } from 'vitest';
import { ML_METHODS } from '../ai-ml';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const M = Object.fromEntries(ML_METHODS.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
const letters = (r: () => number, n: number) => Array.from({ length: n }, () => 'AB'[ri(r, 0, 1)]).join('');

describe('machine-learning topics against independent models', () => {
  it('gradient descent matches the sums form of the same update, and the loss falls with a small rate', () => {
    const r = rnd(1);
    for (let k = 0; k < 200; k++) {
      const n = ri(r, 1, 8), x = Array.from({ length: n }, () => ri(r, -5, 5)), y = Array.from({ length: n }, () => ri(r, -10, 10)), lr = 0.001 * ri(r, 1, 20), steps = ri(r, 1, 20);
      const sx = x.reduce((a, b) => a + b, 0), sy = y.reduce((a, b) => a + b, 0), sxx = x.reduce((a, b) => a + b * b, 0), sxy = x.reduce((a, b, i) => a + b * y[i], 0);
      let w = 0, b = 0; for (let s = 0; s < steps; s++) { const dw = (2 * (w * sxx + b * sx - sxy)) / n, db = (2 * (w * sx + b * n - sy)) / n; w -= lr * dw; b -= lr * db; }
      const got = run('gd', x.join(' '), y.join(' '), String(lr), String(steps)).final.map(Number);
      expect(Math.abs(got[0] - w)).toBeLessThan(1e-5); expect(Math.abs(got[1] - b)).toBeLessThan(1e-5);
      const lossOf = (ww: number, bb: number) => x.reduce((a, xi, i) => a + (ww * xi + bb - y[i]) ** 2, 0) / n;
      expect(lossOf(got[0], got[1])).toBeLessThanOrEqual(lossOf(0, 0) + 1e-9);
    }
  });
  it('k-means: every point sits with its nearest final centre and every centre is its group mean', () => {
    const r = rnd(2);
    for (let k = 0; k < 200; k++) {
      const n = ri(r, 3, 10), kk = ri(r, 2, Math.min(3, n)), x = Array.from({ length: n }, () => ri(r, 0, 20)), y = Array.from({ length: n }, () => ri(r, 0, 20));
      const f = run('kmeans', x.join(' '), y.join(' '), String(kk)).final;
      const lab = f.slice(0, n).map(Number), cx = f.slice(n, n + kk).map(Number), cy = f.slice(n + kk).map(Number);
      for (let i = 0; i < n; i++) { const d = cx.map((c, j) => (x[i] - c) ** 2 + (y[i] - cy[j]) ** 2); expect(d[lab[i]]).toBeLessThanOrEqual(Math.min(...d) + 1e-5); }
      for (let c = 0; c < kk; c++) { const m = lab.map((l, i) => (l === c ? i : -1)).filter((i) => i >= 0); if (m.length) { expect(Math.abs(cx[c] - m.reduce((a, i) => a + x[i], 0) / m.length)).toBeLessThan(1e-5); expect(Math.abs(cy[c] - m.reduce((a, i) => a + y[i], 0) / m.length)).toBeLessThan(1e-5); } }
    }
  });
  it('k-nearest neighbours equals a plain sort and vote', () => {
    const r = rnd(3);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 1, 8), x = Array.from({ length: n }, () => ri(r, 0, 20)), y = Array.from({ length: n }, () => ri(r, 0, 20)), lab = letters(r, n), q = [ri(r, 0, 20), ri(r, 0, 20)], k = ri(r, 1, Math.min(5, n));
      const order = x.map((_, i) => i).sort((a, b) => (x[a] - q[0]) ** 2 + (y[a] - q[1]) ** 2 - ((x[b] - q[0]) ** 2 + (y[b] - q[1]) ** 2) || a - b);
      const a = order.slice(0, k).filter((i) => lab[i] === 'A').length, b = k - a;
      const exp = a > b ? 'A' : b > a ? 'B' : lab[order[0]];
      expect(run('knn', x.join(' '), y.join(' '), lab, q.join(' '), String(k)).final).toEqual([exp]);
    }
  });
  it('perceptron: when it stops, every point is on the right side; XOR never stops', () => {
    const r = rnd(4);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 1, 6), x1 = Array.from({ length: n }, () => ri(r, -5, 5)), x2 = Array.from({ length: n }, () => ri(r, -5, 5)), y = Array.from({ length: n }, () => (r() < 0.5 ? -1 : 1));
      const f = run('perceptron', x1.join(' '), x2.join(' '), y.join(' '), '10').final.map(Number);
      if (f[0] > 0) x1.forEach((a, i) => expect(y[i] * (f[1] * a + f[2] * x2[i] + f[3])).toBeGreaterThan(0));
      else expect(f[0]).toBe(-1);
    }
    expect(run('perceptron', '0 0 1 1', '0 1 0 1', '-1 1 1 -1', '6').final[0]).toBe('-1');
    expect(run('perceptron', '0 0 1 1', '0 1 0 1', '-1 -1 -1 1', '10').final).toEqual(['9', '3', '2', '-4']);
  });
  it('best split has the lowest weighted Gini over every cut (checked with the 2pq form)', () => {
    const r = rnd(5);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 2, 10), v = Array.from({ length: n }, () => ri(r, 0, 30)), lab = letters(r, n);
      if (new Set(v).size < 2) continue;
      const sorted = [...new Set(v)].sort((a, b) => a - b); let best = Infinity;
      const g = (a: number, b: number) => (a + b ? (2 * a * b) / (a + b) ** 2 : 0);
      for (let i = 0; i + 1 < sorted.length; i++) {
        const th = (sorted[i] + sorted[i + 1]) / 2; let la = 0, lb = 0, ra = 0, rb = 0;
        v.forEach((x, j) => { if (x <= th) { if (lab[j] === 'A') la++; else lb++; } else if (lab[j] === 'A') ra++; else rb++; });
        best = Math.min(best, ((la + lb) * g(la, lb) + (ra + rb) * g(ra, rb)) / n);
      }
      const f = run('gini', v.join(' '), lab).final.map(Number);
      expect(Math.abs(f[1] - best)).toBeLessThan(1e-5);
      expect(sorted.some((s, i) => i + 1 < sorted.length && (s + sorted[i + 1]) / 2 === f[0])).toBe(true);
    }
  });
  it('naive Bayes equals the same calculation with exact fractions', () => {
    const r = rnd(6);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 1, 10), f1 = Array.from({ length: n }, () => ri(r, 0, 1)), f2 = Array.from({ length: n }, () => ri(r, 0, 1)), cls = letters(r, n), q = [ri(r, 0, 1), ri(r, 0, 1)];
      const s = ['A', 'B'].map((c) => { const idx = [...cls].map((ch, i) => (ch === c ? i : -1)).filter((i) => i >= 0); const nc = idx.length; return (nc / n) * ((idx.filter((i) => f1[i] === q[0]).length + 1) / (nc + 2)) * ((idx.filter((i) => f2[i] === q[1]).length + 1) / (nc + 2)); });
      const tot = s[0] + s[1]; const f = run('bayes', f1.join(' '), f2.join(' '), cls, q.join(' ')).final;
      expect(Math.abs(Number(f[1]) - s[0] / tot)).toBeLessThan(1e-6); expect(Math.abs(Number(f[2]) - s[1] / tot)).toBeLessThan(1e-6);
      expect(Number(f[1]) + Number(f[2])).toBeCloseTo(1, 5);
    }
  });
  it('confusion-matrix scores equal direct counting', () => {
    const r = rnd(7);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 1, 14), a = Array.from({ length: n }, () => ri(r, 0, 1)), p = Array.from({ length: n }, () => ri(r, 0, 1));
      const c = (fa: number, fp: number) => a.filter((x, i) => x === fa && p[i] === fp).length;
      const tp = c(1, 1), fp = c(0, 1), fn = c(1, 0), tn = c(0, 0);
      const f = run('cm', a.join(' '), p.join(' ')).final;
      expect(f.slice(0, 4).map(Number)).toEqual([tp, fp, fn, tn]);
      expect(Number(f[4])).toBeCloseTo((tp + tn) / n, 5);
      const pr = tp + fp ? tp / (tp + fp) : 0, re = tp + fn ? tp / (tp + fn) : 0;
      expect(Number(f[5])).toBeCloseTo(pr, 5); expect(Number(f[6])).toBeCloseTo(re, 5); expect(Number(f[7])).toBeCloseTo(pr + re ? (2 * pr * re) / (pr + re) : 0, 5);
    }
  });
  it('logistic regression: the first step is the textbook gradient at p = 0.5, and the loss falls', () => {
    const r = rnd(8);
    for (let t = 0; t < 200; t++) {
      const n = ri(r, 1, 8), x = Array.from({ length: n }, () => ri(r, -6, 6)), y = Array.from({ length: n }, () => ri(r, 0, 1)), lr = 0.1 * ri(r, 1, 10);
      const f1 = run('logistic', x.join(' '), y.join(' '), String(lr), '1').final.map(Number);
      expect(Math.abs(f1[0] + (lr * x.reduce((a, xi, i) => a + (0.5 - y[i]) * xi, 0)) / n)).toBeLessThan(1e-5);
      expect(Math.abs(f1[1] + (lr * y.reduce((a, yi) => a + (0.5 - yi), 0)) / n)).toBeLessThan(1e-5);
      const f = run('logistic', x.join(' '), y.join(' '), '0.1', '15').final.map(Number);
      const loss = (w: number, b: number) => -x.reduce((a, xi, i) => { const p = 1 / (1 + Math.exp(-(w * xi + b))); return a + Math.log(y[i] ? p : 1 - p); }, 0) / n;
      expect(loss(f[0], f[1])).toBeLessThanOrEqual(loss(0, 0) + 1e-9);
    }
  });
  it('known answers and messages', () => {
    expect(run('gd', '1 2 3 4', '2 4 6 8', '0.05', '1').final).toEqual(['1.500000', '0.500000']);
    expect(run('gini', '1 2 3 7 8 9', 'AAABBB').final).toEqual(['5.000000', '0.000000']);
    expect(run('cm', '1 1 0 0 1 0 1 0', '1 0 0 1 1 0 1 0').final.slice(0, 4)).toEqual(['3', '1', '1', '3']);
    expect(() => run('gd', '1 2 3', '2 4 6', '0.5', '20')).toThrow(/smaller learning rate/);
    expect(() => run('gd', '1 2', '2', '0.1', '5')).toThrow(/same number/);
    expect(() => run('knn', '1 2', '1 2', 'AB', '1 1', '3')).toThrow(/larger than/);
    expect(() => run('knn', '1 2', '1 2', 'AC', '1 1', '1')).toThrow(/A and B/);
    expect(() => run('kmeans', '1', '1', '2')).toThrow(/at least 2 points/);
    expect(() => run('gini', '4 4 4', 'AAB')).toThrow(/nothing to split/);
    expect(() => run('perceptron', '1 2', '1 2', '1 0', '5')).toThrow(/1 or -1/);
    expect(() => run('gd', 'a', '1', '0.1', '5')).toThrow(/not a number/);
  });
  for (const m of ML_METHODS) {
    it(`${m.id}: lines fit a phone, highlighted lines exist, examples run, ends done`, () => {
      m.code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      for (const ex of m.examples) {
        let tr; try { tr = m.run(ex.values); } catch (e) { expect(ex.label).toBe('Too big a rate'); expect((e as Error).message).toMatch(/smaller learning rate/); continue; }
        expect(tr.steps.at(-1)!.state.status).toBe('done');
        for (const s of tr.steps) if (s.line !== undefined) { expect(m.code[s.line - 1]?.trim().length).toBeGreaterThan(1); expect(m.code[s.line - 1].trim()).not.toBe('}'); }
      }
    });
  }
});
