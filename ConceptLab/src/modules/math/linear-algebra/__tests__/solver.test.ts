import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE_BY_ID, IDS, LINES, eigenvalues3, gramCore, luCore, nullspace, traceDet, traceEigen, traceGauss, traceGram, traceInverse, traceLU, traceMatMul, traceVectors } from '../solver';
import { ONE, Fr, eqMat, identity, matMul, parseFr, parseMatrix, type FMat } from '../frac';

let seed = 11;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const M = (t: string) => parseMatrix(t, 'A');
const randMat = (r: number, c: number): FMat => Array.from({ length: r }, () => Array.from({ length: c }, () => new Fr(rnd(11) - 5)));
const detRec = (m: FMat): Fr => (m.length === 1 ? m[0][0] : m[0].reduce((s, x, j) => s.add(x.mul(detRec(m.slice(1).map((r) => r.filter((_, k) => k !== j)))).mul(new Fr(j % 2 ? -1 : 1))), new Fr(0)));
const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(t * Math.max(1, Math.abs(b)));

describe('exact fractions', () => {
  it('parses integers, decimals and fractions exactly', () => {
    expect(parseFr('0.25').toString()).toBe('1/4'); expect(parseFr('-3/6').toString()).toBe('-1/2'); expect(parseFr('1.5/0.5').toString()).toBe('3'); expect(parseFr('7').toString()).toBe('7');
  });
  it('rejects junk', () => { for (const t of ['abc', '1/0', '1/2/3', '1e5', '', '12345678901234567890']) expect(() => parseFr(t), t).toThrow(RangeError); });
  it('1/3 + 1/3 + 1/3 is exactly 1', () => { const t = new Fr(1, 3); expect(t.add(t).add(t).toString()).toBe('1'); });
  it('validates matrices', () => {
    expect(() => M('1 2\n3')).toThrow(/same number/); expect(() => parseMatrix('1 2 3 4 5 6 7', 'A')).toThrow(/at most 6 columns/); expect(() => M('')).toThrow(/Enter/);
  });
});
describe('gauss', () => {
  it('unique solution (2, 3, -1) of the textbook system', () => {
    const r = traceGauss(M('2 1 -1\n-3 -1 2\n-2 1 2'), M('8\n-11\n-3'));
    expect(r.result.answer).toBe('Unique solution: x1 = 2, x2 = 3, x3 = -1'); expect(r.result.values).toMatchObject({ x1: 2, x2: 3, x3: -1, rank: 3 });
  });
  it('inconsistent and underdetermined systems', () => {
    expect(traceGauss(M('1 1\n2 2'), M('1\n3')).result.answer).toContain('No solution');
    const r = traceGauss(M('1 2 3\n2 4 6\n1 0 1'), M('1\n2\n3')).result;
    expect(r.answer).toContain('Infinitely many'); expect(r.values.free).toBe(1);
  });
  it('random square systems: the answer satisfies A x = b exactly', () => {
    for (let c = 0; c < 60; c++) {
      const n = 2 + rnd(3), A = randMat(n, n), b = randMat(n, 1);
      const det = detRec(A), t = traceGauss(A, b);
      if (det.zero) continue;
      const x = Array.from({ length: n }, (_, i) => t.result.values[`x${i + 1}`]);
      A.forEach((r, i) => close(r.reduce((s, v, j) => s + v.num() * x[j], 0), b[i][0].num(), 1e-9));
    }
  });
  it('rank without b, with a zero column', () => {
    expect(traceGauss(M('1 0 2\n2 0 4'), null).result.values.rank).toBe(1);
    expect(traceGauss(M('1 2\n3 4'), null).result.answer).toContain('invertible');
  });
  it('a 2 × 2 system draws two lines and a crossing point', () => {
    const last = traceGauss(M('1 1\n1 -1'), M('3\n1')).steps.at(-1)!.state.plot as { kind: string; points?: unknown[] };
    expect(last.kind).toBe('fn'); expect(last.points).toHaveLength(1);
  });
  it('rejects a b of the wrong length', () => { expect(() => traceGauss(M('1 2\n3 4'), M('1\n2\n3'))).toThrow(/one per row/); });
});
describe('determinant', () => {
  it('known values', () => {
    expect(traceDet(M('1 2\n3 4')).result.values.det).toBe(-2); expect(traceDet(M('2 0 0\n0 3 0\n0 0 4')).result.values.det).toBe(24);
    expect(traceDet(M('1 2 3\n4 5 6\n7 8 9')).result.values.det).toBe(0); expect(traceDet(M('0 1\n1 0')).result.values.det).toBe(-1);
  });
  it('matches cofactor expansion on random matrices, and det(AB) = det A det B', () => {
    for (let c = 0; c < 80; c++) {
      const n = 2 + rnd(4), A = randMat(n, n), B = randMat(n, n);
      expect(traceDet(A).result.values.det).toBe(detRec(A).num());
      expect(traceDet(matMul(A, B)).result.values.det).toBe(detRec(A).mul(detRec(B)).num());
    }
  });
  it('is not for rectangular matrices', () => { expect(() => traceDet(M('1 2 3\n4 5 6'))).toThrow(/square/); });
});
describe('inverse', () => {
  it('2 × 2 example and singular case', () => {
    expect(traceInverse(M('4 7\n2 6')).result.values.verified).toBe(1);
    expect(traceInverse(M('1 2\n2 4')).result.values.invertible).toBe(0);
  });
  it('random matrices: A × inverse = I exactly, iff det is non-zero', () => {
    for (let c = 0; c < 60; c++) {
      const n = 2 + rnd(4), A = randMat(n, n), r = traceInverse(A).result.values;
      expect(r.invertible).toBe(detRec(A).zero ? 0 : 1);
      if (r.invertible) expect(r.verified).toBe(1);
    }
  });
});
describe('LU', () => {
  it('P A = L U for random matrices including singular ones and swaps', () => {
    for (let c = 0; c < 100; c++) {
      const n = 2 + rnd(4), A = randMat(n, n), { L: Lm, U, perm } = luCore(A);
      const P = perm.map((p) => identity(n)[p]);
      expect(eqMat(matMul(P, A), matMul(Lm, U))).toBe(true);
      Lm.forEach((r, i) => r.forEach((x, j) => { if (j > i) expect(x.zero).toBe(true); }));
      U.forEach((r, i) => r.forEach((x, j) => { if (j < i) expect(x.zero).toBe(true); }));
      expect(traceLU(A).result.values.verified).toBe(1);
    }
  });
});
describe('matrix product', () => {
  it('matches a direct calculation and rejects mismatched sizes', () => {
    const t = traceMatMul(M('1 2\n3 4'), M('5 6\n7 8'));
    expect(t.result.answer).toContain('[19 22 ; 43 50]');
    for (let c = 0; c < 30; c++) { const A = randMat(2 + rnd(3), 3), B = randMat(3, 1 + rnd(3)), r = traceMatMul(A, B).result.values; expect(r.c00).toBe(matMul(A, B)[0][0].num()); }
    expect(() => traceMatMul(M('1 2 3'), M('1 2'))).toThrow(/must be equal/);
  });
  it('A × I = A', () => { const A = randMat(3, 3); expect(eqMat(matMul(A, identity(3)), A)).toBe(true); expect(identity(2)[0][0]).toEqual(ONE); });
});
describe('eigen', () => {
  it('2 × 2 known cases', () => {
    const t = traceEigen(M('3 1\n0 2')).result.values; close(t.l1, 3); close(t.l2, 2);
    const rot = traceEigen(M('0 -1\n1 0')).result; expect(rot.values.im1).toBeCloseTo(1, 12); expect(rot.answer).toContain('i');
  });
  it('3 × 3: trace and determinant are the sum and the product of the eigenvalues, residual is tiny', () => {
    for (let c = 0; c < 200; c++) {
      const A = randMat(3, 3), a = A.map((r) => r.map((x) => x.num())), e = eigenvalues3(a);
      close(e.re.reduce((s, x) => s + x, 0), a[0][0] + a[1][1] + a[2][2], 1e-8);
      // product of the three complex eigenvalues = det
      let pr = [1, 0]; e.re.forEach((re, i) => { pr = [pr[0] * re - pr[1] * e.im[i], pr[0] * e.im[i] + pr[1] * re]; });
      close(pr[0], detRec(A).num(), 1e-6); expect(Math.abs(pr[1])).toBeLessThan(1e-6 * (1 + Math.abs(pr[0])));
      const r = traceEigen(A).result.values.residual; expect(r).toBeLessThan(1e-6);
    }
  });
  it('repeated and defective cases do not crash', () => {
    expect(traceEigen(M('2 0 0\n0 2 0\n0 0 2')).result.answer).toContain('2');
    expect(traceEigen(M('2 1\n0 2')).steps.some((s) => s.explanation.includes('defective'))).toBe(true);
    expect(traceEigen(M('1 2 3\n0 1 4\n0 0 1')).result.values.residual).toBeLessThan(1e-6);
  });
  it('nullspace basis really is in the null space', () => {
    const b = nullspace([[1, 2, 3], [2, 4, 6]]); expect(b).toHaveLength(2);
    b.forEach((v) => { close(v[0] + 2 * v[1] + 3 * v[2], 0, 1e-12); close(Math.hypot(...v), 1, 1e-12); });
  });
  it('only 2 × 2 and 3 × 3', () => { expect(() => traceEigen(M('1 2 3 4\n1 2 3 4\n1 2 3 4\n1 2 3 4'))).toThrow(); });
});
describe('vectors', () => {
  it('3-4-5 triangle numbers', () => {
    const r = traceVectors([3, 4], [4, -1]).result.values;
    close(r.dot, 8); close(r.normU, 5); close(r.angle, (Math.acos(8 / (5 * Math.sqrt(17))) * 180) / Math.PI);
  });
  it('cross product is perpendicular to both and has the area as its length', () => {
    const r = traceVectors([1, 2, 3], [4, 5, 6]).result;
    close(r.values.crossLen, Math.sqrt(54)); expect(r.answer).toContain('(-3, 6, -3)');
  });
  it('perpendicular vectors give 90 degrees; a zero vector is rejected; mixed sizes are rejected', () => {
    close(traceVectors([2, 1], [-1, 2]).result.values.angle, 90, 1e-12);
    expect(() => traceVectors([0, 0], [1, 1])).toThrow(/zero vector/); expect(() => traceVectors([1, 2], [1, 2, 3])).toThrow(/both/);
  });
});
describe('Gram-Schmidt', () => {
  it('random vectors give an orthonormal set that spans the same space', () => {
    for (let c = 0; c < 60; c++) {
      const dim = 2 + rnd(3), k = 2 + rnd(3), v = Array.from({ length: k }, () => Array.from({ length: dim }, () => rnd(9) - 4));
      const { q } = gramCore(v);
      q.forEach((a, i) => q.forEach((b, j) => close(a.reduce((s, x, t) => s + x * b[t], 0), i === j ? 1 : 0, 1e-9)));
      expect(q.length).toBeLessThanOrEqual(Math.min(dim, k));
    }
  });
  it('detects a dependent vector', () => { expect(traceGram([[1, 0, 0], [1, 1, 0], [2, 1, 0]]).result.values.rank).toBe(2); });
  it('rejects bad shapes', () => { expect(() => traceGram([[1, 2]])).toThrow(/2 to 4/); expect(() => traceGram([[1, 2], [1, 2, 3]])).toThrow(/same number/); });
});
describe('listings', () => {
  it('lines exist, are short, and every named line is used', () => {
    const A = M('2 1 -1\n-3 -1 2\n-2 1 2'), swapA = M('0 1 2\n1 2 3\n2 1 1');
    const runs = {
      gauss: [traceGauss(swapA, M('1\n2\n3')), traceGauss(M('1 0 2\n2 0 4'), null)], det: [traceDet(swapA), traceDet(M('1 2\n2 4'))], inverse: [traceInverse(swapA), traceInverse(M('1 2\n2 4')), traceInverse(M('0 1\n1 0'))],
      lu: [traceLU(swapA), traceLU(M('1 2\n2 4'))], matmul: [traceMatMul(A, A)], eigen: [traceEigen(M('3 1\n0 2')), traceEigen(A)],
      vectors: [traceVectors([1, 2, 3], [4, 5, 6])], gramschmidt: [traceGram([[1, 0, 0], [1, 1, 0], [2, 1, 0]])],
    };
    const either = new Set(['vectors.cross', 'eigen.poly', 'eigen.cubic']);
    for (const id of IDS) {
      for (const l of ALGORITHMS[id].code) expect(l.length, l).toBeLessThanOrEqual(66);
      expect(ALGORITHMS[id].code).toBe(CODE_BY_ID[id]);
      const used = new Set(runs[id].flatMap((r) => r.steps.map((s) => s.line)));
      for (const [name, n] of Object.entries(LINES[id])) {
        expect(ALGORITHMS[id].code[n - 1].trim(), name).not.toBe('');
        if (either.has(`${id}.${name}`)) continue;
        expect(used.has(n), `${id}.${name}`).toBe(true);
      }
    }
    // the 2D/3D and 2x2/3x3 variants
    const e3 = new Set(runs.eigen[1].steps.map((s) => s.line));
    expect(e3.has(LINES.eigen.cubic)).toBe(true);
    expect(new Set(runs.eigen[0].steps.map((s) => s.line)).has(LINES.eigen.poly)).toBe(true);
    expect(new Set(runs.vectors[0].steps.map((s) => s.line)).has(LINES.vectors.cross)).toBe(true);
  });
});
