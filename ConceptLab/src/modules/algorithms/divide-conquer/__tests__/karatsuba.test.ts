import { describe, expect, it } from 'vitest';
import { KARATSUBA_CODE, KARATSUBA_LINES, karatsubaLevels, traceKaratsuba } from '../karatsuba';
import { ALGORITHMS, describeDc, traceDc } from '../solver';

let seed = 99;
const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const big = () => { const d = 1 + rnd(9); let t = ''; for (let i = 0; i < d; i++) t += rnd(10); return Number(t); };

describe('karatsuba', () => {
  it('matches ordinary multiplication on 600 random pairs, every cutoff and level setting', () => {
    for (let t = 0; t < 600; t++) {
      const x = big(); const y = big();
      const tr = traceKaratsuba(x, y, [1, 2, 4][rnd(3)], [2, 3, 4][rnd(3)]);
      expect(tr.result.shown).toBe(`${x} × ${y} = ${BigInt(x) * BigInt(y)}`);
      expect(tr.result.check).toBe(true);
    }
  });
  it('handles zeros, ones and the largest allowed numbers', () => {
    expect(traceKaratsuba(0, 12345, 1, 3).result.shown).toBe('0 × 12345 = 0');
    expect(traceKaratsuba(1, 1, 1, 3).result.shown).toBe('1 × 1 = 1');
    expect(traceKaratsuba(999999999, 999999999, 1, 4).result.shown).toBe('999999999 × 999999999 = 999999998000000001');
    expect(traceKaratsuba(100200300, 400500, 1, 3).result.check).toBe(true);
  });
  it('draws at most the chosen number of levels, and the tree only grows', () => {
    const tr = traceKaratsuba(987654321, 123456789, 1, 2);
    const final = tr.steps[tr.steps.length - 1].state.nodes;
    const depthOf = (i: number): number => (final[i].parent < 0 ? 0 : 1 + depthOf(final[i].parent));
    expect(Math.max(...final.map((_, i) => depthOf(i)))).toBeLessThanOrEqual(2);
    let prev = 0;
    for (const s of tr.steps) { expect(s.state.nodes.length).toBeGreaterThanOrEqual(prev); prev = s.state.nodes.length; expect(s.state.nodes.filter((n) => n.status === 'active').length).toBeLessThanOrEqual(1); }
    expect(final.every((n) => n.status === 'done')).toBe(true);
  });
  it('counts three calls per split on every level', () => {
    const rows = karatsubaLevels(123456789n, 987654321n, 1);
    expect(rows[0]).toMatchObject({ level: 0, calls: 1 });
    rows.forEach((r, i) => { if (i > 0) expect(r.calls).toBeLessThanOrEqual(3 * rows[i - 1].calls); expect(r.base).toBeLessThanOrEqual(r.calls); });
    expect(rows[rows.length - 1].base).toBe(rows[rows.length - 1].calls);
    expect(traceKaratsuba(123456789, 987654321, 1, 3).result.levels).toEqual(rows);
  });
  it('the calculation text names the numbers and the check', () => {
    const tr = traceKaratsuba(1234, 5678, 1, 3);
    expect(tr.steps[0].state.calc).toContain('x = 1234');
    expect(tr.steps[0].state.calc).toContain('a = 12');
    expect(tr.steps[tr.steps.length - 1].state.calc).toContain('MATCH');
    expect(tr.steps.some((s) => s.state.calc.includes('ad + bc = (a+b)(c+d) - ac - bd'))).toBe(true);
  });
  it('rejects negative, fractional, 10-digit numbers and bad settings', () => {
    expect(() => traceKaratsuba(-5, 3, 1, 3)).toThrow(/whole numbers/);
    expect(() => traceKaratsuba(1.5, 3, 1, 3)).toThrow(/whole numbers/);
    expect(() => traceKaratsuba(1234567890, 3, 1, 3)).toThrow(/at most 9 digits/);
    expect(() => traceKaratsuba(12, 3, 3, 3)).toThrow(/1, 2 or 4/);
    expect(() => traceKaratsuba(12, 3, 1, 9)).toThrow(/2, 3 or 4/);
  });
  it('highlights real lines, uses every named line, and the listing fits a phone', () => {
    const used = new Set<number | undefined>();
    for (const [x, y] of [[1234, 5678], [987654321, 123456789], [5, 123456789]]) traceKaratsuba(x, y, 1, 2).steps.forEach((s) => used.add(s.line));
    Object.entries(KARATSUBA_LINES).forEach(([name, n]) => expect(used.has(n), name).toBe(true));
    used.forEach((n) => { if (n !== undefined) expect(KARATSUBA_CODE[n - 1].trim()).not.toBe(''); });
    KARATSUBA_CODE.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
    expect(ALGORITHMS.karatsuba.code).toBe(KARATSUBA_CODE);
  });
  it('is wired into the shared runner', () => {
    const t = traceDc({ id: 'karatsuba', x: 1234, y: 5678, cutoff: 1, shown: 3 });
    expect(describeDc('karatsuba', t.result, { id: 'karatsuba', x: 1234, y: 5678, cutoff: 1, shown: 3 })).toBe('1234 × 5678 = 7006652');
  });
});
