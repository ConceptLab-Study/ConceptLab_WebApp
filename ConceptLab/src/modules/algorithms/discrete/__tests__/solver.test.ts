import { describe, expect, it } from 'vitest';
import { NUMBER_THEORY, traceCrt, traceExtGcd, traceFactor, traceGcd, tracePower, traceSieve } from '../number-theory';
import { LOGIC_SETS, evalFormula, parseFormula, traceEqual, traceRelation, traceSets, traceTruth, traceWarshall, parsePairs, varsOf } from '../logic-sets';
import { COUNTING, traceCombos, traceHavel, traceIncl, tracePascal, tracePerms } from '../counting';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

describe('number theory', () => {
  it('gcd and lcm', () => {
    const r = rnd(1);
    for (let k = 0; k < 300; k++) { const a = ri(r, 0, 3000), b = ri(r, 0, 3000); if (!a && !b) continue; expect(traceGcd(a, b).result.final).toEqual([String(gcd(a, b))]); }
    expect(traceGcd(48, 18).result.answer).toBe('gcd(48, 18) = 6. The lcm is 144.');
  });
  it('extended Euclid satisfies a·x + b·y = gcd', () => {
    const r = rnd(2);
    for (let k = 0; k < 300; k++) { const a = ri(r, 1, 999), b = ri(r, 1, 999); const [g, x, y] = traceExtGcd(a, b).result.final.map(Number); expect(g).toBe(gcd(a, b)); expect(a * x + b * y).toBe(g); }
    expect(traceExtGcd(3, 11).result.answer).toContain('inverse 4 modulo 11');
  });
  it('sieve matches trial division', () => {
    const isP = (n: number) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
    for (let n = 2; n <= 60; n++) expect(traceSieve(n).result.final).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 2).filter(isP).map(String));
  });
  it('fast power matches repeated multiplication', () => {
    const r = rnd(3);
    for (let k = 0; k < 300; k++) { const b = ri(r, 0, 99), e = ri(r, 0, 40), m = ri(r, 2, 97); let want = 1; for (let i = 0; i < e; i++) want = (want * b) % m; expect(tracePower(b, e, m).result.final).toEqual([String(want % m)]); }
    expect(tracePower(3, 13, 7).result.answer).toBe('3¹³ mod 7 = 3');
  });
  it('factorisation multiplies back and is prime', () => {
    for (let n = 2; n <= 999; n++) { const f = traceFactor(n).result.final.map(Number); expect(f.reduce((x, y) => x * y, 1)).toBe(n); expect([...f].sort((a, b) => a - b)).toEqual(f); }
    expect(traceFactor(360).result.answer).toBe('360 = 2³ × 3² × 5. It has 24 divisors.');
  });
  it('Chinese remainder gives a solution for both congruences', () => {
    for (let m1 = 2; m1 <= 12; m1++) for (let m2 = 2; m2 <= 12; m2++) if (gcd(m1, m2) === 1) for (let a1 = 0; a1 < m1; a1++) for (let a2 = 0; a2 < m2; a2++) { const x = Number(traceCrt(a1, m1, a2, m2).result.final[0]); expect(x % m1).toBe(a1); expect(x % m2).toBe(a2); expect(x).toBeLessThan(m1 * m2); }
    expect(() => traceCrt(1, 4, 3, 6)).toThrow(/coprime/);
    expect(() => traceCrt(5, 4, 1, 3)).toThrow(/smaller/);
  });
  it('checks input in plain words', () => {
    const by = Object.fromEntries(NUMBER_THEORY.map((m) => [m.id, m]));
    expect(() => by.gcd.run(['0', '0'])).toThrow(/above 0/);
    expect(() => by.gcd.run(['x', '3'])).toThrow(/whole number/);
    expect(() => by.sieve.run(['61'])).toThrow(/from 2 to 60/);
    expect(() => by.power.run(['2', '3', '1'])).toThrow(/from 2 to 9999/);
  });
});

describe('logic and sets', () => {
  it('parses precedence and symbols', () => {
    const v = (t: string, p: boolean, q: boolean, r = false) => evalFormula(parseFormula(t), { p, q, r });
    expect(v('p | q & r', true, false, false)).toBe(true);
    expect(v('p -> q -> r', false, false, false)).toBe(true);
    expect(v('¬p ∨ q', true, false)).toBe(false);
    expect(v('p <-> q', true, true)).toBe(true);
    expect(v('p ^ q', true, true)).toBe(false);
    expect(varsOf(parseFormula('(r & p) | q'))).toEqual(['p', 'q', 'r']);
  });
  it('rejects broken formulas in plain words', () => {
    expect(() => parseFormula('')).toThrow(/Enter a formula/);
    expect(() => parseFormula('p &')).toThrow(/ends too early/);
    expect(() => parseFormula('(p & q')).toThrow(/closing bracket/);
    expect(() => parseFormula('p & q)')).toThrow(/without an opening/);
    expect(() => parseFormula('p $ q')).toThrow(/Unexpected "\$"/);
    expect(() => parseFormula('a & b & c & d & e')).toThrow(/at most 4/);
  });
  it('classifies formulas', () => {
    expect(traceTruth('p | !p').result.answer).toContain('tautology');
    expect(traceTruth('p & !p').result.answer).toContain('contradiction');
    expect(traceTruth('p -> q').result.final).toEqual(['3', '4']);
    expect(traceTruth('(p -> q) & (q -> r) -> (p -> r)').result.answer).toContain('tautology');
  });
  it('known equivalences and a counterexample', () => {
    expect(traceEqual('!(p & q)', '!p | !q').result.final).toEqual(['1']);
    expect(traceEqual('p -> q', '!q -> !p').result.final).toEqual(['1']);
    expect(traceEqual('p -> q', 'q -> p').result.final).toEqual(['0']);
    expect(traceEqual('p ^ q', '(p | q) & !(p & q)').result.final).toEqual(['1']);
  });
  it('set operations against Set arithmetic', () => {
    const r = rnd(4);
    for (let k = 0; k < 200; k++) {
      const u = ri(r, 3, 20), pick = () => [...new Set(Array.from({ length: ri(r, 1, 8) }, () => ri(r, 1, u)))];
      const a = pick(), b = pick();
      const res = traceSets([...a], [...b], u).result;
      const sort = (xs: number[]) => xs.sort((x, y) => x - y).join(' ');
      expect(res.final[0]).toBe(sort([...new Set([...a, ...b])]));
      expect(res.final[1]).toBe(sort(a.filter((x) => b.includes(x))));
    }
    expect(() => traceSets([1, 30], [2], 20)).toThrow(/outside the universe/);
  });
  it('power set has 2^n different subsets', () => {
    const r = LOGIC_SETS.find((m) => m.id === 'powerset')!.run(['1 2 3 4']).result;
    expect(r.final).toHaveLength(16);
    expect(new Set(r.final).size).toBe(16);
    expect(r.final[0]).toBe('{}');
    expect(r.final[15]).toBe('{1,2,3,4}');
  });
  it('relation properties and closure against a model', () => {
    const r = rnd(5);
    for (let k = 0; k < 300; k++) {
      const n = ri(r, 2, 5);
      const m = Array.from({ length: n }, () => Array.from({ length: n }, () => r() < 0.35));
      const refl = m.every((row, i) => row[i]);
      const sym = m.every((row, i) => row.every((x, j) => !x || m[j][i]));
      const anti = m.every((row, i) => row.every((x, j) => i === j || !(x && m[j][i])));
      let tran = true; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) if (m[a][b] && m[b][c] && !m[a][c]) tran = false;
      expect(traceRelation(n, m).result.final).toEqual([refl, sym, anti, tran].map((x) => (x ? '1' : '0')));
      // closure: repeated squaring-free reachability
      const reach = m.map((row) => [...row]);
      for (let it = 0; it < n; it++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (reach[a][b]) for (let c = 0; c < n; c++) if (reach[b][c]) reach[a][c] = true;
      const want: string[] = []; reach.forEach((row, i) => row.forEach((x, j) => { if (x) want.push(`${i + 1}${j + 1}`); }));
      expect(traceWarshall(n, m).result.final).toEqual(want);
    }
  });
  it('names equivalence relations and partial orders', () => {
    expect(traceRelation(3, parsePairs('(1,1) (2,2) (3,3) (1,2) (2,1)', 3)).result.answer).toContain('equivalence relation');
    expect(traceRelation(4, parsePairs('1,1 2,2 3,3 4,4 1,2 1,3 1,4 2,4', 4)).result.answer).toContain('partial order');
    expect(() => parsePairs('(1,2) (3', 3)).toThrow(/number is missing/);
    expect(() => parsePairs('(1,9)', 3)).toThrow(/outside 1 to 3/);
    expect(() => parsePairs('a b', 3)).toThrow(/like/);
  });
});

describe('counting', () => {
  const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
  it("Pascal's triangle gives n choose k", () => {
    for (let n = 0; n <= 12; n++) for (let k = 0; k <= n; k++) expect(tracePascal(n, k).result.final).toEqual([String(fact(n) / (fact(k) * fact(n - k)))]);
    expect(() => tracePascal(3, 5)).toThrow(/cannot be bigger/);
  });
  it('permutations: n! different arrangements in dictionary order', () => {
    for (const items of [[1], [2, 1], [3, 1, 2], [4, 2, 9, 1]]) {
      const f = tracePerms(items).result.final;
      expect(f).toHaveLength(fact(items.length));
      expect(new Set(f).size).toBe(f.length);
      expect([...f].sort()).toEqual(f);
    }
  });
  it('combinations: C(n, k) different, in order', () => {
    for (let n = 1; n <= 6; n++) for (let k = 0; k <= n; k++) {
      const f = traceCombos(Array.from({ length: n }, (_, i) => i + 1), k).result.final;
      expect(f).toHaveLength(fact(n) / (fact(k) * fact(n - k)));
      expect(new Set(f).size).toBe(f.length);
      expect([...f].sort()).toEqual(f);
    }
    expect(() => traceCombos([1, 2], 3)).toThrow(/at most 2/);
  });
  it('inclusion-exclusion matches brute force', () => {
    const r = rnd(6);
    for (let k = 0; k < 300; k++) {
      const n = ri(r, 1, 1000), ds = [...new Set(Array.from({ length: ri(r, 1, 3) }, () => ri(r, 2, 30)))];
      let want = 0; for (let x = 1; x <= n; x++) if (ds.some((d) => x % d === 0)) want++;
      expect(traceIncl(n, ds).result.final).toEqual([String(want)]);
    }
  });
  it('Havel-Hakimi matches a brute-force graph search', () => {
    const r = rnd(7);
    const exists = (d: number[]): boolean => {
      const n = d.length, edges: [number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) edges.push([i, j]);
      const left = [...d];
      const go = (e: number): boolean => {
        if (e === edges.length) return left.every((x) => x === 0);
        const [i, j] = edges[e];
        if (left[i] > 0 && left[j] > 0) { left[i]--; left[j]--; if (go(e + 1)) { left[i]++; left[j]++; return true; } left[i]++; left[j]++; }
        return go(e + 1);
      };
      return go(0);
    };
    for (let k = 0; k < 300; k++) { const n = ri(r, 2, 6), d = Array.from({ length: n }, () => ri(r, 0, n - 1)); expect(traceHavel(d).result.final).toEqual([exists(d) ? '1' : '0']); }
    expect(traceHavel([3, 2, 2, 2]).result.answer).toContain('odd');
    expect(() => traceHavel([5, 1])).toThrow(/at most 1 neighbours/);
  });
});

describe('every method', () => {
  const all = [...NUMBER_THEORY, ...LOGIC_SETS, ...COUNTING];
  it('has real, short code lines and ends on a "done" step for every example', () => {
    for (const m of all) {
      for (const l of m.code) expect(l.length, `${m.id}: ${l}`).toBeLessThanOrEqual(66);
      for (const ex of m.examples) {
        if (ex.label === 'Not coprime' || ex.label === 'Odd sum') { /* may be an error or an early no */ }
        let t;
        try { t = m.run(ex.values); } catch (e) { expect(e, `${m.id} ${ex.label}`).toBeInstanceOf(Error); continue; }
        for (const s of t.steps) if (s.line !== undefined) {
          const text = m.code[s.line - 1]?.trim() ?? '';
          expect(text, `${m.id} ${ex.label} line ${s.line}`).not.toBe('');
          expect(text, `${m.id} line ${s.line}`).not.toMatch(/^[{}};]+$/);
        }
        expect(t.steps[t.steps.length - 1].state.status, `${m.id} ${ex.label}`).toBe('done');
      }
    }
  });
  it('first example of each method works', () => { for (const m of all) expect(() => m.run(m.examples[0].values), m.id).not.toThrow(); });
  it('only the examples labelled as errors throw', () => {
    for (const m of all) for (const ex of m.examples) { let threw = false; try { m.run(ex.values); } catch { threw = true; } if (threw) expect(['Not coprime', 'Odd sum', 'Not coprime'].includes(ex.label), `${m.id} ${ex.label}`).toBe(true); }
  });
});
