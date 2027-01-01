import { describe, expect, it } from 'vitest';
import { DP_MORE } from '../dp-more';
import { traceToText } from '../common';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const M = Object.fromEntries(DP_MORE.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const word = (r: () => number, n: number, k = 3) => Array.from({ length: n }, () => 'abcdef'[ri(r, 0, k - 1)]).join('');

describe('more dynamic programming against direct definitions', () => {
  it('coin ways equals counting multisets by brute force', () => {
    const r = rnd(1);
    for (let k = 0; k < 150; k++) {
      const coins = [...new Set(Array.from({ length: ri(r, 1, 4) }, () => ri(r, 1, 8)))]; const amount = ri(r, 1, 15);
      const count = (i: number, rest: number): number => (rest === 0 ? 1 : i === coins.length ? 0 : Array.from({ length: Math.floor(rest / coins[i]) + 1 }, (_, t) => count(i + 1, rest - t * coins[i])).reduce((a, b) => a + b, 0));
      expect(run('ways', coins.join(' '), String(amount)).final).toEqual([String(count(0, amount))]);
    }
  });
  it('one-row knapsack equals trying every subset', () => {
    const r = rnd(2);
    for (let k = 0; k < 150; k++) {
      const n = ri(r, 1, 5); const wt = Array.from({ length: n }, () => ri(r, 1, 10)), val = Array.from({ length: n }, () => ri(r, 1, 50)); const cap = ri(r, 1, 15);
      let best = 0; for (let m = 0; m < 1 << n; m++) { let w = 0, v = 0; for (let i = 0; i < n; i++) if ((m >> i) & 1) { w += wt[i]; v += val[i]; } if (w <= cap) best = Math.max(best, v); }
      expect(run('knap1', wt.join(' '), val.join(' '), String(cap)).final).toEqual([String(best)]);
    }
  });
  it('two-row LCS equals the full-table LCS', () => {
    const r = rnd(3);
    for (let k = 0; k < 150; k++) {
      const a = word(r, ri(r, 1, 8)), b = word(r, ri(r, 1, 8));
      const t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
      expect(run('lcs2', a, b).final).toEqual([String(t[a.length][b.length])]);
    }
  });
  it('palindromic subsequence: result is a palindrome, a subsequence, and as long as the best of all subsets', () => {
    const r = rnd(4);
    for (let k = 0; k < 150; k++) {
      const s = word(r, ri(r, 1, 9)); const res = run('lps', s).final; const p = res[1];
      expect(p).toBe([...p].reverse().join('')); expect(Number(res[0])).toBe(p.length);
      let i = 0; for (const ch of s) if (i < p.length && ch === p[i]) i++; expect(i).toBe(p.length);
      let best = 0; for (let m = 1; m < 1 << s.length; m++) { const t = [...s].filter((_, i2) => (m >> i2) & 1).join(''); if (t === [...t].reverse().join('')) best = Math.max(best, t.length); }
      expect(p.length).toBe(best);
    }
  });
  it('partition agrees with trying every subset, and the groups add up', () => {
    const r = rnd(5);
    for (let k = 0; k < 150; k++) {
      const a = Array.from({ length: ri(r, 1, 6) }, () => ri(r, 1, 8));
      if (a.reduce((x, y) => x + y, 0) > 40) continue;
      const sum = a.reduce((x, y) => x + y, 0);
      let possible = false; if (sum % 2 === 0) for (let m = 0; m < 1 << a.length; m++) if (a.reduce((t, v, i) => t + (((m >> i) & 1) ? v : 0), 0) === sum / 2) possible = true;
      const res = run('partition', a.join(' ')).final;
      expect(res[0] === 'yes').toBe(possible);
      if (possible) expect(res.slice(1).reduce((x, y) => x + Number(y), 0)).toBe(sum / 2);
    }
  });
  it('fast LIS equals the quadratic LIS', () => {
    const r = rnd(6);
    for (let k = 0; k < 150; k++) {
      const a = Array.from({ length: ri(r, 1, 10) }, () => ri(r, -9, 9)); const d = a.map(() => 1);
      for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) if (a[j] < a[i]) d[i] = Math.max(d[i], d[j] + 1);
      expect(run('lisfast', a.join(' ')).final).toEqual([String(Math.max(...d))]);
    }
  });
  it('word break equals a plain recursive search', () => {
    const r = rnd(7);
    for (let k = 0; k < 150; k++) {
      const s = word(r, ri(r, 1, 12), 2); const dict = Array.from({ length: ri(r, 1, 4) }, () => word(r, ri(r, 1, 4), 2));
      const can = (t: string): boolean => t === '' || dict.some((w) => t.startsWith(w) && can(t.slice(w.length)));
      expect(run('wordbreak', s, [...new Set(dict)].join(' ')).final).toEqual([can(s) ? '1' : '0']);
    }
  });
  it('Kadane equals the best of all blocks', () => {
    const r = rnd(8);
    for (let k = 0; k < 150; k++) {
      const a = Array.from({ length: ri(r, 1, 12) }, () => ri(r, -20, 20));
      let best = -Infinity; for (let i = 0; i < a.length; i++) { let t = 0; for (let j = i; j < a.length; j++) { t += a[j]; best = Math.max(best, t); } }
      const res = run('kadane', a.join(' ')).final;
      expect(Number(res[0])).toBe(best);
      expect(a.slice(Number(res[1]), Number(res[2]) + 1).reduce((x, y) => x + y, 0)).toBe(best);
    }
  });
  it('saves a trace as plain text with every step and the answer', () => {
    const m = M.kadane; const t = m.run(['-2 1 -3 4 -1 2 1 -5 4']);
    const text = traceToText(m, ['-2 1 -3 4 -1 2 1 -5 4'], t);
    expect(text).toContain('Maximum subarray (Kadane)');
    expect(text).toContain('Numbers: -2 1 -3 4 -1 2 1 -5 4');
    expect(text).toContain(`${t.steps.length}. ${t.steps.at(-1)!.action}`);
    expect(text).toContain('Answer: Maximum subarray sum 6');
  });
  it('known answers and messages', () => {
    expect(run('ways', '1 2 5', '5').final).toEqual(['4']);
    expect(run('lps', 'bbbab').final).toEqual(['4', 'bbbb']);
    expect(run('kadane', '-2 1 -3 4 -1 2 1 -5 4').final).toEqual(['6', '3', '6']);
    expect(() => run('ways', '1 1', '5')).toThrow(/twice/);
    expect(() => run('knap1', '1 2', '5', '5')).toThrow(/same number/);
    expect(() => run('partition', '20 20 20')).toThrow(/at most 40/);
    expect(() => run('lcs2', 'abc1', 'a')).toThrow(/letters/);
    expect(() => run('wordbreak', 'abc', 'ab1')).toThrow(/letters a to z/);
  });
  for (const m of DP_MORE) {
    it(`${m.id}: lines fit a phone, highlighted lines exist, examples run, ends done`, () => {
      m.code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      for (const ex of m.examples) {
        const tr = m.run(ex.values);
        expect(tr.steps.at(-1)!.state.status).toBe('done');
        for (const s of tr.steps) if (s.line !== undefined) { expect(m.code[s.line - 1]?.trim().length).toBeGreaterThan(1); expect(m.code[s.line - 1].trim()).not.toBe('}'); }
      }
    });
  }
});
