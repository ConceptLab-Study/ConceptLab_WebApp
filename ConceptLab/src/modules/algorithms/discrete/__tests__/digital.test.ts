import { describe, expect, it } from 'vitest';
import { NUMBER_SYSTEMS, traceAdd, traceBase, traceGray, traceHamming, traceTwos } from '../number-systems';
import { BOOLEAN, mapLayout, pattern, qmCover, qmPrimes, traceCanon, traceKmap, traceQm } from '../boolean';
import { SEQUENTIAL, nextQ, traceCounter, traceDetector, traceFlipFlop, detectorTable } from '../sequential';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

describe('number systems', () => {
  it('base conversion matches toString(base)', () => {
    const r = rnd(1);
    for (let k = 0; k < 400; k++) {
      const v = ri(r, 0, 4000), from = [2, 8, 10, 16][ri(r, 0, 3)], to = [2, 8, 10, 16][ri(r, 0, 3)];
      expect(traceBase(v.toString(from).toUpperCase(), from, to).result.final).toEqual([v.toString(to).toUpperCase()]);
    }
    expect(() => traceBase('12', 2, 10)).toThrow(/not a digit in base 2/);
    expect(() => traceBase('', 2, 10)).toThrow(/enter a number/);
  });
  it("two's complement matches the bit pattern of the number", () => {
    for (let bits = 3; bits <= 8; bits++) for (let v = -(2 ** (bits - 1)); v < 2 ** (bits - 1); v++) expect(traceTwos(v, bits).result.final).toEqual([((v & ((1 << bits) - 1)) >>> 0).toString(2).padStart(bits, '0')]);
    expect(() => traceTwos(8, 4)).toThrow(/from -8 to 7/);
  });
  it('addition and overflow match the arithmetic', () => {
    for (let bits = 3; bits <= 5; bits++) {
      const lo = -(2 ** (bits - 1)), hi = 2 ** (bits - 1) - 1;
      for (let x = lo; x <= hi; x++) for (let y = lo; y <= hi; y++) {
        const [s, o] = traceAdd(x, y, bits).result.final;
        const sum = x + y, over = sum < lo || sum > hi;
        expect(o, `${x}+${y}/${bits}`).toBe(over ? '1' : '0');
        const wrapped = (((sum % 2 ** bits) + 2 ** bits) % 2 ** bits).toString(2).padStart(bits, '0');
        expect(s).toBe(wrapped);
      }
    }
  });
  it('Gray code changes one bit at a time and is a loop', () => {
    for (let n = 1; n <= 4; n++) {
      const g = traceGray(n).result.final;
      expect(new Set(g).size).toBe(1 << n);
      const d = (a: string, b: string) => [...a].filter((c, i) => c !== b[i]).length;
      for (let i = 0; i < g.length; i++) expect(d(g[i], g[(i + 1) % g.length])).toBe(1);
    }
  });
  it('Hamming finds and repairs any single flipped bit', () => {
    for (let d = 0; d < 16; d++) for (let flip = 0; flip <= 7; flip++) {
      const data = d.toString(2).padStart(4, '0');
      const [sent, recv, syn, out] = traceHamming(data, flip).result.final;
      expect(out).toBe(data); expect(Number(syn)).toBe(flip);
      expect([...sent].filter((c, i) => c !== recv[i]).length).toBe(flip ? 1 : 0);
    }
  });
});

describe('boolean minimisation', () => {
  it('canonical forms list the right rows', () => {
    const r = traceCanon(3, [1, 2, 4, 7]).result;
    expect(r.final[0].split(' + ')).toHaveLength(4);
    expect(r.final[1].match(/\(/g)).toHaveLength(4);
    expect(traceCanon(2, []).result.final).toEqual(['0', '(A + B)(A + B\')(A\' + B)(A\' + B\')']);
    expect(traceCanon(2, [0, 1, 2, 3]).result.final[1]).toBe('1');
  });
  it('Quine–McCluskey gives a correct, prime cover', () => {
    const r = rnd(2);
    for (let k = 0; k < 400; k++) {
      const n = ri(r, 2, 4), all = Array.from({ length: 1 << n }, (_, i) => i);
      const ones: number[] = [], dcs: number[] = [];
      all.forEach((x) => { const t = r(); if (t < 0.4) ones.push(x); else if (t < 0.55) dcs.push(x); });
      const res = traceQm(n, ones, dcs).result.final;
      const imps = res.map((p) => ({ v: parseInt(p.replace(/-/g, '0'), 2), m: parseInt(p.replace(/0/g, '0').replace(/1/g, '0').replace(/-/g, '1'), 2) }));
      const cov = (i: { v: number; m: number }, x: number) => (x & ~i.m) === i.v;
      ones.forEach((x) => expect(imps.some((i) => cov(i, x)), `${n} ${ones}|${dcs}`).toBe(true));
      all.filter((x) => !ones.includes(x) && !dcs.includes(x)).forEach((x) => expect(imps.some((i) => cov(i, x)), `${n} ${ones}|${dcs}`).toBe(false));
      // every picked group is a prime implicant: no bit can be dashed any more
      const ok = new Set([...ones, ...dcs]);
      imps.forEach((i) => { for (let b = 0; b < n; b++) if (!((i.m >> b) & 1)) { const bigger = { v: i.v & ~(1 << b), m: i.m | (1 << b) }; expect(all.filter((x) => cov(bigger, x)).every((x) => ok.has(x))).toBe(false); } });
    }
  });
  it('known example: classic four-variable function', () => {
    const r = traceQm(4, [0, 1, 2, 5, 6, 7, 8, 9, 10, 14], []).result;
    expect(r.final.length).toBeLessThanOrEqual(5);
    expect(qmPrimes([4, 12]).map((p) => pattern(p, 4))).toEqual(['-100']);
    const pr = qmPrimes([0, 1, 2, 3]);
    expect(qmCover(pr, [0, 1, 2, 3]).pick).toHaveLength(1);
    expect(traceQm(3, [4, 5, 6, 7], []).result.answer).toBe('F = A');
    expect(traceQm(2, [], []).result.answer).toBe('F = 0');
    expect(traceQm(2, [0, 1, 2, 3], []).result.answer).toBe('F = 1');
  });
  it('validates the minterms', () => {
    expect(() => traceQm(2, [5], [])).toThrow(/too big/);
    expect(() => traceQm(2, [1], [1])).toThrow(/both lists/);
  });
  it('Karnaugh map: neighbours (including across the edges) differ in one bit, and it agrees with QM', () => {
    for (const n of [2, 3, 4]) {
      const lay = mapLayout(n), rows = 1 << lay.rowBits, cols = 1 << lay.colBits;
      const seen = new Set<number>();
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = lay.cell(r, c); seen.add(x);
        const pop = (v: number) => v.toString(2).split('1').length - 1;
        if (cols > 1) expect(pop(x ^ lay.cell(r, (c + 1) % cols))).toBe(1);
        if (rows > 1 && rows !== 2) expect(pop(x ^ lay.cell((r + 1) % rows, c))).toBe(1);
      }
      expect(seen.size).toBe(1 << n);
    }
    const a = traceKmap(4, [0, 2, 8, 10], []).result;
    expect(a.answer).toBe("F = B'D'");
    expect(traceKmap(4, [4, 8, 10, 11, 12, 15], [9, 14]).result.final).toEqual(traceQm(4, [4, 8, 10, 11, 12, 15], [9, 14]).result.final);
  });
});

describe('sequential logic', () => {
  it('flip-flop rules', () => {
    expect(nextQ('D', 0, 1, 0)).toBe(1);
    expect(nextQ('T', 1, 1, 0)).toBe(0);
    expect(nextQ('T', 1, 0, 0)).toBe(1);
    const jk: [number, number, number][] = [[0, 0, 1], [0, 1, 0], [1, 0, 1], [1, 1, 0]];
    jk.forEach(([j, k, q]) => expect(nextQ('JK', 1, j, k)).toBe(q));
    expect(nextQ('SR', 0, 1, 0)).toBe(1);
    expect(nextQ('SR', 1, 0, 1)).toBe(0);
    expect(nextQ('SR', 1, 0, 0)).toBe(1);
    expect(traceFlipFlop('T', 0, [[1, 0], [1, 0], [0, 0], [1, 0]]).result.final).toEqual(['1001']);
  });
  it('counters follow modular arithmetic', () => {
    expect(traceCounter(3, 8, true, 6, 4).result.final).toEqual(['6', '7', '0', '1', '2']);
    expect(traceCounter(3, 8, false, 1, 3).result.final).toEqual(['1', '0', '7', '6']);
    expect(traceCounter(4, 10, true, 8, 3).result.final).toEqual(['8', '9', '0', '1']);
    expect(() => traceCounter(2, 5, true, 0, 3)).toThrow(/from 2 to 4/);
    expect(() => traceCounter(3, 5, true, 5, 3)).toThrow(/from 0 to 4/);
  });
  it('sequence detector marks every (overlapping) occurrence', () => {
    const r = rnd(3);
    for (let k = 0; k < 400; k++) {
      const p = Array.from({ length: ri(r, 2, 4) }, () => ri(r, 0, 1)).join('');
      const inp = Array.from({ length: ri(r, 1, 16) }, () => ri(r, 0, 1)).join('');
      const want = [...inp].map((_, i) => (i + 1 >= p.length && inp.slice(i + 1 - p.length, i + 1) === p ? '1' : '0')).join('');
      expect(traceDetector(p, inp).result.final).toEqual([want]);
    }
    expect(detectorTable('101')[3]).toEqual([2, 1]);
  });
});

describe('every digital logic method', () => {
  const all = [...NUMBER_SYSTEMS, ...BOOLEAN, ...SEQUENTIAL];
  it('has short real code lines and ends on a done step for every example', () => {
    for (const m of all) {
      for (const l of m.code) expect(l.length, `${m.id}: ${l}`).toBeLessThanOrEqual(66);
      for (const ex of m.examples) {
        const t = m.run(ex.values);
        for (const s of t.steps) if (s.line !== undefined) {
          const text = m.code[s.line - 1]?.trim() ?? '';
          expect(text, `${m.id} ${ex.label} line ${s.line}`).not.toBe('');
          expect(text, `${m.id} line ${s.line}`).not.toMatch(/^[{}};]+$/);
        }
        expect(t.steps[t.steps.length - 1].state.status, `${m.id} ${ex.label}`).toBe('done');
      }
    }
  });
  it('plain messages for bad input', () => {
    const by = Object.fromEntries(all.map((m) => [m.id, m]));
    expect(() => by.base.run(['1', '3', '10'])).toThrow(/choose 2, 8, 10 or 16/);
    expect(() => by.hamming.run(['101', '0'])).toThrow(/4 bits/);
    expect(() => by.flipflop.run(['XX', '0', '1'])).toThrow(/D, T, JK or SR/);
    expect(() => by.flipflop.run(['SR', '0', '11'])).toThrow(/not allowed/);
    expect(() => by.counter.run(['3', 'sideways', '8', '0', '5'])).toThrow(/up or down/);
    expect(() => by.detector.run(['1', '1 0'])).toThrow(/2 to 4 bits/);
    expect(() => by.qm.run(['5', '1', ''])).toThrow(/from 2 to 4/);
  });
});
