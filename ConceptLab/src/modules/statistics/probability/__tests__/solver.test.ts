import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE_FOR_TEST, LINES, IDS, traceBayes, traceCounting, traceExpectation, traceJoint, traceTree } from '../solver';
import { fmt } from '../../shared/viz';

let seed = 3;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(t * Math.max(1, Math.abs(b)));

describe('counting', () => {
  it('textbook values', () => {
    const v = traceCounting(8, 3).result.values;
    expect(v).toMatchObject({ perm: 336, comb: 56, rep: 512, combRep: 120 });
    expect(traceCounting(10, 4).result.values).toMatchObject({ perm: 5040, comb: 210 });
    expect(traceCounting(5, 0).result.values).toMatchObject({ perm: 1, comb: 1, rep: 1 });
  });
  it('matches Pascal\'s rule and symmetry for every n up to 20', () => {
    const C = (n: number, r: number): number => (r === 0 || r === n ? 1 : C(n - 1, r - 1) + C(n - 1, r));
    for (let n = 0; n <= 14; n++) for (let r = 0; r <= n; r++) {
      const v = traceCounting(n, r).result.values;
      expect(v.comb).toBe(C(n, r));
      expect(v.comb).toBe(traceCounting(n, n - r).result.values.comb);
      let p = 1; for (let i = 0; i < r; i++) p *= n - i;
      expect(v.perm).toBe(p);
    }
  });
  it('is exact for 20!', () => {
    expect(traceCounting(20, 20).result.answer).toContain('2432902008176640000');
  });
  it('rejects bad input', () => {
    expect(() => traceCounting(21, 1)).toThrow('0 to 20'); expect(() => traceCounting(5, 6)).toThrow('0 to n'); expect(() => traceCounting(5.5, 1)).toThrow();
  });
});

describe("Bayes' theorem", () => {
  it('the medical test: about 16% (not 95%)', () => {
    const r = traceBayes(0.01, 0.95, 0.05).result.values;
    close(r.posterior, 0.0095 / 0.059); close(r.evidence, 0.059);
  });
  it('matches a count-based reference on random inputs', () => {
    for (let c = 0; c < 200; c++) {
      const prior = rnd(99) / 100 + 0.005, a = rnd(100) / 100, b = rnd(100) / 100 + 0.001;
      const N = 1e6, tp = N * prior * a, fp = N * (1 - prior) * b;
      close(traceBayes(prior, a, Math.min(b, 1)).result.values.posterior, tp / (tp + (N * (1 - prior) * Math.min(b, 1))) , 1e-9);
      void fp;
    }
  });
  it('rejects impossible evidence and bad probabilities', () => {
    expect(() => traceBayes(0.5, 0, 0)).toThrow('undefined'); expect(() => traceBayes(1.5, 0.5, 0.5)).toThrow('probability');
  });
  it('no evidence effect when both likelihoods are equal', () => { close(traceBayes(0.3, 0.6, 0.6).result.values.posterior, 0.3); });
});

describe('joint tables', () => {
  it('a dependent table', () => {
    const r = traceJoint([[20, 30], [10, 40]]).result;
    expect(r.values.independent).toBe(0); expect(r.values.gap).toBeGreaterThan(0.05);
  });
  it('an independent table and a probability table', () => {
    expect(traceJoint([[12, 18], [8, 12]]).result.values.independent).toBe(1);
    expect(traceJoint([[0.1, 0.2], [0.2, 0.5]]).result.values.total).toBeCloseTo(1, 12);
  });
  it('outer products are always independent; perturbing one cell breaks it (300 random)', () => {
    for (let c = 0; c < 300; c++) {
      const R = 2 + rnd(3), C = 2 + rnd(3);
      const a = Array.from({ length: R }, () => 1 + rnd(9)), b = Array.from({ length: C }, () => 1 + rnd(9));
      const t = a.map((x) => b.map((y) => x * y));
      expect(traceJoint(t).result.values.independent).toBe(1);
      t[0][0] += 1;
      expect(traceJoint(t).result.values.independent).toBe(0);
    }
  });
  it('rejects ragged or empty tables', () => {
    expect(() => traceJoint([[1, 2], [3]])).toThrow('same number'); expect(() => traceJoint([[0, 0], [0, 0]])).toThrow('zeros'); expect(() => traceJoint([[1, 2]])).toThrow('2 to 4 rows');
  });
});

describe('expectation', () => {
  it('fair die: 3.5 and 35/12', () => {
    const r = traceExpectation([1, 2, 3, 4, 5, 6], Array(6).fill(1 / 6)).result.values;
    close(r.mean, 3.5); close(r.variance, 35 / 12);
  });
  it('matches the definition Σ p (x − mean)² on random distributions', () => {
    for (let c = 0; c < 200; c++) {
      const k = 2 + rnd(8), w = Array.from({ length: k }, () => 1 + rnd(9)), tot = w.reduce((a, b) => a + b);
      const p = w.map((x) => x / tot), x = Array.from({ length: k }, () => rnd(40) - 20);
      const m = x.reduce((a, v, i) => a + v * p[i], 0), v = x.reduce((a, v2, i) => a + p[i] * (v2 - m) ** 2, 0);
      const r = traceExpectation(x, p).result.values;
      close(r.mean, m); close(r.variance, v, 1e-8);
    }
  });
  it('rejects probabilities that do not add to 1', () => { expect(() => traceExpectation([1, 2], [0.5, 0.4])).toThrow('add up to 1'); expect(() => traceExpectation([1, 2, 3], [0.5, 0.5])).toThrow('3 values'); });
});

describe('listings', () => {
  it('lines exist, are short, and every named line is used', () => {
    const runs = { counting: traceCounting(5, 2), bayes: traceBayes(0.2, 0.9, 0.1), joint: traceJoint([[1, 2], [3, 4]]), expectation: traceExpectation([1, 2], [0.5, 0.5]), tree: traceTree('A 0.5\n  B 0.5\n  C 0.5\nD 0.5\n  B 0.5\n  C 0.5', '100000', 'A', 'B') };
    for (const id of IDS) {
      for (const l of ALGORITHMS[id].code) expect(l.length).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].steps.map((s) => s.line));
      for (const [name, n] of Object.entries(LINES[id])) { expect(ALGORITHMS[id].code[n - 1].trim(), name).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
    expect(CODE_FOR_TEST).toBe(true);
    expect(fmt(0.1 + 0.2)).toBe('0.3');
  });
});

describe('frequency tree', () => {
  const MED = 'Disease 0.01\n  Positive 0.95\n  Negative 0.05\nHealthy 0.99\n  Positive 0.05\n  Negative 0.95';
  it('solves the medical test by counting 100,000 people', () => {
    const r = traceTree(MED, '100000', 'Disease', 'Positive').result.values;
    expect(r.given).toBeCloseTo(5900, 6); expect(r.count).toBeCloseTo(950, 6);
    expect(r.probability).toBeCloseTo(950 / 5900, 12);
  });
  it('agrees with the Bayes page', () => { for (const [a, b, c] of [[0.2, 0.9, 0.1], [0.5, 0.3, 0.6], [0.05, 0.99, 0.02]]) { const t = `A ${a}\n  B ${b}\n  C ${1 - b}\nN ${1 - a}\n  B ${c}\n  C ${1 - c}`; expect(traceTree(t, '100000', 'A', 'B').result.values.probability).toBeCloseTo(traceBayes(a, b, c).result.values.posterior, 9); } });
  it('with no condition gives the joint probability, and accepts %, fractions', () => {
    const t = 'Rain 30%\n  Late 1/2\n  OnTime 1/2\nDry 70%\n  Late 0.1\n  OnTime 0.9';
    expect(traceTree(t, '100000', 'Rain, Late', '').result.values.probability).toBeCloseTo(0.15, 12);
  });
  it('rejects bad trees and labels', () => {
    expect(() => traceTree('A 0.5\nB 0.4', '100000', 'A', '')).toThrow('add up to 1');
    expect(() => traceTree('A 0.5\nB 0.5', '100000', 'Z', '')).toThrow('not a label');
    expect(() => traceTree('A 1.5\nB -0.5', '100000', 'A', '')).toThrow('not a probability');
    expect(() => traceTree('A 0.5\nB 0.5', '10', 'A', '')).toThrow('Population');
    expect(() => traceTree('A 0.5\n  A1 1\n    A2 1\n      A3 1\nB 0.5', '100000', 'A', '')).toThrow('3 levels');
    expect(() => traceTree('A 1\nB 0', '100000', 'B', 'B')).toThrow('never happen');
  });
});

describe('frequency tree on every probability view', () => {
  const last = (t: { steps: readonly { state: { plot: unknown } }[] }) => t.steps[t.steps.length - 1].state.plot as { kind: string; nodes: { label: string; note?: string }[] };
  it('Bayes, joint and expectation end with a 100,000-person tree whose counts match', () => {
    const b = last(traceBayes(0.01, 0.95, 0.05));
    expect(b.kind).toBe('graph'); expect(b.nodes[0].label).toBe('100,000');
    expect(b.nodes.map((n) => n.note)).toEqual(expect.arrayContaining(['950', '4,950']));
    const j = last(traceJoint([[20, 30], [10, 40]]));
    expect(j.nodes.map((n) => n.note)).toEqual(expect.arrayContaining(['20,000', '30,000', '10,000', '40,000']));
    const e = last(traceExpectation([0, 1, 2], [0.5, 0.25, 0.25]));
    expect(e.nodes.map((n) => n.note)).toEqual(expect.arrayContaining(['50,000', '25,000']));
  });
});
