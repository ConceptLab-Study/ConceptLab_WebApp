import { describe, expect, it } from 'vitest';
import { METHODS, METHOD_IDS, checkRotated, packDays, traceMethod, traceShip } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const sortedList = (r: () => number, n: number, hi = 40) => Array.from({ length: n }, () => Math.floor(r() * hi)).sort((a, b) => a - b);
const lastLine = (id: Parameters<typeof traceMethod>[0], v: number[], t: number) => traceMethod(id, v, t);

describe('search methods against brute force', () => {
  it.each(['jump', 'interpolation', 'exponential'] as const)('%s finds a copy exactly when the target is present', (id) => {
    const r = rnd(5);
    for (let k = 0; k < 400; k++) {
      const v = sortedList(r, Math.floor(r() * 14));
      const t = Math.floor(r() * 44) - 2;
      const out = lastLine(id, v, t).result;
      expect(out.found, `${id} ${v} ${t}`).toBe(v.includes(t));
      if (out.found) expect(v[out.index!]).toBe(t);
    }
  });
  it('jump search returns the first copy', () => {
    const r = rnd(9);
    for (let k = 0; k < 300; k++) { const v = sortedList(r, 12, 8); const t = Math.floor(r() * 8); const o = traceMethod('jump', v, t).result; if (v.includes(t)) expect(o.index).toBe(v.indexOf(t)); }
  });
  it('first and last occurrence match indexOf and lastIndexOf, and say where a missing value would go', () => {
    const r = rnd(11);
    for (let k = 0; k < 500; k++) {
      const v = sortedList(r, Math.floor(r() * 15), 8);
      const t = Math.floor(r() * 10) - 1;
      expect(traceMethod('first', v, t).result.index).toBe(v.indexOf(t) === -1 ? null : v.indexOf(t));
      expect(traceMethod('last', v, t).result.index).toBe(v.lastIndexOf(t) === -1 ? null : v.lastIndexOf(t));
      if (!v.includes(t)) expect(traceMethod('first', v, t).result.answer).toContain(`index ${v.filter((x) => x < t).length}`);
    }
  });
  it('rotated search works on every rotation of random distinct lists', () => {
    const r = rnd(13);
    for (let k = 0; k < 400; k++) {
      const n = Math.floor(r() * 12);
      const base = Array.from(new Set(sortedList(r, n, 60)));
      const cut = base.length ? Math.floor(r() * base.length) : 0;
      const v = [...base.slice(cut), ...base.slice(0, cut)];
      for (const t of [...v, -5, 100, 31]) {
        const o = traceMethod('rotated', v, t).result;
        expect(o.found, `${v} ${t}`).toBe(v.includes(t));
        if (o.found) expect(v[o.index!]).toBe(t);
      }
    }
  });
  it('search on the answer matches a brute-force scan of every capacity', () => {
    const r = rnd(17);
    for (let k = 0; k < 300; k++) {
      const w = Array.from({ length: 1 + Math.floor(r() * 9) }, () => 1 + Math.floor(r() * 20));
      const days = 1 + Math.floor(r() * w.length);
      let best = Math.max(...w);
      while (packDays(w, best).slice(-1)[0] > days) best++;
      const t = traceShip(w, days);
      expect(t.result.answer).toContain(`Smallest capacity: ${best}`);
    }
  });
});

describe('search methods: behaviour and input checks', () => {
  it('interpolation finds an evenly spread list in one look and is slow on a skewed one', () => {
    const even = Array.from({ length: 20 }, (_, i) => i * 10);
    expect(traceMethod('interpolation', even, 130).result.comparisons).toBe(1);
    const skew = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1000000];
    expect(traceMethod('interpolation', skew, 9).result.comparisons).toBeGreaterThan(3);
  });
  it('interpolation needs whole numbers; others take decimals', () => {
    expect(() => traceMethod('interpolation', [1.5, 2], 2)).toThrow(/whole numbers/);
    expect(traceMethod('jump', [1.5, 2.5, 3.5], 2.5).result.index).toBe(1);
    expect(traceMethod('exponential', [0.5, 1.5, 2.5], 2.5).result.index).toBe(2);
  });
  it('every method that needs a sorted list says so', () => {
    for (const id of ['jump', 'interpolation', 'exponential', 'first', 'last'] as const) expect(() => traceMethod(id, [3, 1, 2], 1), id).toThrow(/must be sorted/);
  });
  it('rotated input is validated', () => {
    expect(() => checkRotated([6, 7, 9, 1, 3, 4])).not.toThrow();
    expect(() => checkRotated([1, 2, 3])).not.toThrow();
    expect(() => checkRotated([3, 1, 2, 0])).toThrow(/turned around once/);
    expect(() => checkRotated([5, 6, 7, 8, 4, 9])).toThrow(/turned around once/);
    expect(() => checkRotated([2, 2, 1])).toThrow(/different/);
  });
  it('ship input is validated', () => {
    expect(() => traceShip([], 1)).toThrow();
    expect(() => traceShip([5, 0], 1)).toThrow(/weight/);
    expect(() => traceShip([5, 5], 3)).toThrow(/days/);
    expect(traceShip([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5).result.answer).toContain('Smallest capacity: 15');
  });
  it('every step highlights a real, meaningful line of its listing and the last step is final', () => {
    const lists = [[], [4], [1, 3, 5, 7, 9, 11, 13, 15, 17], [2, 2, 2, 5, 5, 8], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]];
    for (const id of METHOD_IDS) {
      const m = METHODS[id];
      const cases: [number[], number][] = id === 'answer' ? [[[7, 2, 5, 10, 8], 2], [[1, 2, 3], 1], [[9], 1]] : id === 'rotated' ? [[[6, 7, 9, 1, 3, 4], 9], [[6, 7, 9, 1, 3, 4], 2], [[6, 7, 9, 1, 3, 4], 4], [[3, 4, 5, 1, 2], 1], [[], 1], [[8], 8]] : lists.flatMap((l) => [l[0] ?? 0, l[l.length - 1] ?? 0, 6, 100, -1, 5].map((t): [number[], number] => [l, t]));
      for (const [v, t] of cases) {
        const tr = traceMethod(id, v, t);
        expect(tr.steps.length).toBeGreaterThan(0);
        for (const s of tr.steps) {
          const text = m.code[(s.line ?? 0) - 1]?.trim() ?? '';
          expect(text, `${id} line ${s.line}`).not.toBe('');
          expect(text, `${id} line ${s.line}`).not.toMatch(/^[{}]+$/);
          expect(m.code[(s.line ?? 1) - 1].length).toBeLessThanOrEqual(66);
        }
        const last = tr.steps[tr.steps.length - 1].state.status;
        expect(['found', 'not-found', 'done']).toContain(last);
      }
    }
  });
  it('all listings fit a phone', () => { for (const id of METHOD_IDS) for (const l of METHODS[id].code) expect(l.length, l).toBeLessThanOrEqual(66); });
});
