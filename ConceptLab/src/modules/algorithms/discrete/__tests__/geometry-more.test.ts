import { describe, expect, it } from 'vitest';
import { GEO2_METHODS } from '../geometry-more';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const M = Object.fromEntries(GEO2_METHODS.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
type Pt = [number, number];
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const rp = (r: () => number, lim = 8): Pt => [ri(r, -lim, lim), ri(r, -lim, lim)];
const txt = (ps: Pt[]) => ps.map((p) => p.join(' ')).join(' ');
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('more geometry against independent models', () => {
  it('closest and farthest pair equal sorted-distance extremes', () => {
    const r = rnd(1);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 2, 8), ps = [...new Map(Array.from({ length: n }, () => rp(r, 10)).map((p) => [String(p), p])).values()];
      if (ps.length < 2) continue;
      const all: number[] = []; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) all.push(dist(ps[i], ps[j]));
      all.sort((a, b) => a - b);
      expect(Number(run('closest', txt(ps)).final[3])).toBeCloseTo(all[0], 5);
      expect(Number(run('farthest', txt(ps)).final[3])).toBeCloseTo(all[all.length - 1], 5);
      const f = run('closest', txt(ps)).final.map(Number); expect(dist(ps[f[1]], ps[f[2]])).toBeCloseTo(all[0], 5);
    }
  });
  it('circumcircle is equidistant from the three points', () => {
    const r = rnd(2);
    for (let t = 0; t < 400; t++) {
      const [a, b, c] = [rp(r), rp(r), rp(r)];
      const f = run('circum', a.join(' '), b.join(' '), c.join(' ')).final;
      if (f[0] === 'none') { expect((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])).toBe(0); continue; }
      const [cx, cy, rr] = f.map(Number);
      [a, b, c].forEach((p) => expect(dist(p, [cx, cy])).toBeCloseTo(rr, 4));
    }
  });
  it('two circles equal the comparison of real distances (with exact ties)', () => {
    const r = rnd(3);
    for (let t = 0; t < 500; t++) {
      const a = rp(r, 6), b = rp(r, 6), r1 = ri(r, 1, 8), r2 = ri(r, 1, 8);
      const d = dist(a, b), dd = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, eq = (x: number, y: number) => Math.abs(x - y) < 1e-9;
      const exp = dd === 0 && r1 === r2 ? 5 : eq(d, r1 + r2) ? 1 : d > r1 + r2 ? 0 : eq(d, Math.abs(r1 - r2)) ? 3 : d < Math.abs(r1 - r2) ? 4 : 2;
      expect(run('twocircles', a.join(' '), String(r1), b.join(' '), String(r2)).final[0]).toBe(String(exp));
    }
  });
  it('centroid equals the triangle-fan weighted average', () => {
    const r = rnd(4);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 3, 8), ps = Array.from({ length: n }, () => rp(r, 8));
      if (new Set(ps.map(String)).size < n) continue;
      let A = 0, sx = 0, sy = 0;
      for (let i = 1; i + 1 < n; i++) { const a = ps[0], b = ps[i], c = ps[i + 1]; const ar = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; A += ar; sx += (ar * (a[0] + b[0] + c[0])) / 3; sy += (ar * (a[1] + b[1] + c[1])) / 3; }
      const f = run('centroid', txt(ps)).final;
      if (A === 0) { expect(f[0]).toBe('none'); continue; }
      expect(Number(f[0])).toBeCloseTo(sx / A, 5); expect(Number(f[1])).toBeCloseTo(sy / A, 5);
    }
  });
  it('line sweep equals checking every horizontal-vertical pair', () => {
    const r = rnd(5);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 2, 7), segs: number[][] = [];
      for (let i = 0; i < n; i++) { const a = ri(r, -6, 6), b = ri(r, -6, 6), c = ri(r, -6, 6); segs.push(r() < 0.5 ? [a, c, b, c] : [c, a, c, b]); }
      let exp = 0;
      for (const h of segs) for (const v of segs) {
        if (h[1] !== h[3]) continue; if (v[0] !== v[2] || v[1] === v[3]) continue;
        if (Math.min(h[0], h[2]) <= v[0] && v[0] <= Math.max(h[0], h[2]) && Math.min(v[1], v[3]) <= h[1] && h[1] <= Math.max(v[1], v[3])) exp++;
      }
      expect(Number(run('sweep', segs.flat().join(' ')).final[0])).toBe(exp);
    }
  });
  it('known answers and messages', () => {
    expect(run('circum', '0 0', '4 0', '0 3').final).toEqual(['2.000000', '1.500000', '2.500000']);
    expect(run('twocircles', '0 0', '5', '6 0', '3').final).toEqual(['2']);
    expect(run('centroid', '0 0 6 0 0 6').final).toEqual(['2.000000', '2.000000']);
    expect(run('sweep', '0 1 6 1 0 4 6 4 2 -1 2 6 4 0 4 5').final).toEqual(['4']);
    expect(() => run('sweep', '0 0 3 3 1 1 2 1')).toThrow(/horizontal or vertical/);
    expect(() => run('closest', '1 1')).toThrow(/at least/);
    expect(() => run('closest', '1 1 1 1')).toThrow(/same/);
    expect(() => run('twocircles', '0 0', '0', '1 1', '2')).toThrow(/use numbers from 1 to 15/);
  });
  for (const m of GEO2_METHODS) {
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
