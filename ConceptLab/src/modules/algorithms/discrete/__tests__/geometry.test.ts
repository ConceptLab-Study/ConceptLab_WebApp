import { describe, expect, it } from 'vitest';
import { GEO_METHODS } from '../geometry';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const M = Object.fromEntries(GEO_METHODS.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
type Pt = [number, number];
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const rp = (r: () => number, lim = 8): Pt => [ri(r, -lim, lim), ri(r, -lim, lim)];
const txt = (ps: Pt[]) => ps.map((p) => p.join(' ')).join(' ');
const cr = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const onSeg = (a: Pt, b: Pt, c: Pt) => cr(a, b, c) === 0 && Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1]);

describe('geometry topics against independent models', () => {
  it('segment intersection equals the product-of-signs form', () => {
    const r = rnd(1);
    for (let t = 0; t < 600; t++) {
      const [a, b, c, d] = [rp(r, 4), rp(r, 4), rp(r, 4), rp(r, 4)];
      const s1 = Math.sign(cr(a, b, c)) * Math.sign(cr(a, b, d)), s2 = Math.sign(cr(c, d, a)) * Math.sign(cr(c, d, b));
      let exp: boolean;
      if (cr(a, b, c) === 0 && cr(a, b, d) === 0 && cr(c, d, a) === 0 && cr(c, d, b) === 0) {
        const ax = Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1]) ? 0 : 1;
        exp = Math.max(Math.min(a[ax], b[ax]), Math.min(c[ax], d[ax])) <= Math.min(Math.max(a[ax], b[ax]), Math.max(c[ax], d[ax]));
        if (a[0] === b[0] && a[1] === b[1]) exp = onSeg(c, d, a) || (c[0] === d[0] && c[1] === d[1] && a[0] === c[0] && a[1] === c[1]);
        if (c[0] === d[0] && c[1] === d[1] && !(a[0] === b[0] && a[1] === b[1])) exp = onSeg(a, b, c);
      } else exp = s1 <= 0 && s2 <= 0;
      expect(run('segments', txt([a, b]), txt([c, d])).final[0]).toBe(exp ? '1' : '0');
    }
  });
  it('shoelace equals the trapezoid formula', () => {
    const r = rnd(2);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 3, 8), ps = Array.from({ length: n }, () => rp(r, 10));
      if (new Set(ps.map(String)).size < n) continue;
      let tz = 0; for (let i = 0; i < n; i++) { const a = ps[i], b = ps[(i + 1) % n]; tz += (a[0] - b[0]) * (a[1] + b[1]); }
      const f = run('area', txt(ps)).final;
      expect(Number(f[0])).toBe(tz); expect(Number(f[1])).toBeCloseTo(Math.abs(tz) / 2, 6);
    }
  });
  it('hull corners equal the set of points that are not inside the others', () => {
    const r = rnd(3);
    for (let t = 0; t < 400; t++) {
      const n = ri(r, 3, 10), raw = Array.from({ length: n }, () => rp(r, 5)); const ps = [...new Map(raw.map((p) => [String(p), p])).values()];
      const ext = ps.filter((p, i) => {
        const o = ps.filter((_, j) => j !== i);
        for (let x = 0; x < o.length; x++) for (let y = x; y < o.length; y++) for (let z = y; z < o.length; z++) {
          const [a, b, c] = [o[x], o[y], o[z]];
          if (cr(a, b, c) === 0) { if (onSeg(a, b, p) || onSeg(b, c, p) || onSeg(a, c, p)) return false; continue; }
          const s = [cr(a, b, p), cr(b, c, p), cr(c, a, p)];
          if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) return false;
        }
        return true;
      });
      const f = run('hull', txt(raw)).final;
      const got = f.map((s) => s.split(',').map(Number) as Pt);
      if (ps.length < 3) { expect(got.length).toBe(ps.length); continue; }
      expect(new Set(got.map(String))).toEqual(new Set(ext.map(String)));
      if (got.length >= 3) { let s2 = 0; for (let i = 0; i < got.length; i++) { const a = got[i], b = got[(i + 1) % got.length]; s2 += a[0] * b[1] - b[0] * a[1]; } expect(s2).toBeGreaterThan(0); }
    }
  });
  it('point in polygon equals even-odd with exact crossing x', () => {
    const r = rnd(4);
    for (let t = 0; t < 500; t++) {
      const n = ri(r, 3, 7), ps = Array.from({ length: n }, () => rp(r, 5)), q = rp(r, 5);
      if (new Set(ps.map(String)).size < n) continue;
      let boundary = false, c = 0;
      for (let i = 0; i < n; i++) {
        const a = ps[i], b = ps[(i + 1) % n];
        if (onSeg(a, b, q)) boundary = true;
        if ((a[1] > q[1]) !== (b[1] > q[1])) { const x = a[0] + ((q[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]); if (x > q[0]) c ^= 1; }
      }
      expect(run('pip', txt(ps), q.join(' ')).final[0]).toBe(boundary ? '2' : String(c));
    }
  });
  it('line and distance equal the foot-of-perpendicular distance', () => {
    const r = rnd(5);
    for (let t = 0; t < 300; t++) {
      const a = rp(r, 8), b = rp(r, 8), q = rp(r, 8);
      if (a[0] === b[0] && a[1] === b[1]) continue;
      const f = run('line', a.join(' '), b.join(' '), q.join(' ')).final.map(Number);
      const dx = b[0] - a[0], dy = b[1] - a[1], k = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy);
      expect(f[3]).toBeCloseTo(Math.hypot(q[0] - (a[0] + k * dx), q[1] - (a[1] + k * dy)), 5);
      expect(f[0] * a[0] + f[1] * a[1] + f[2]).toBe(0); expect(f[0] * b[0] + f[1] * b[1] + f[2]).toBe(0);
    }
  });
  it('triangle kinds equal the dot-product test at each corner', () => {
    const r = rnd(6);
    for (let t = 0; t < 400; t++) {
      const [a, b, c] = [rp(r, 6), rp(r, 6), rp(r, 6)];
      const f = run('triangle', a.join(' '), b.join(' '), c.join(' ')).final;
      if (cr(a, b, c) === 0) { expect(f[0]).toBe('degenerate'); continue; }
      const dot = (p: Pt, q: Pt, s: Pt) => (q[0] - p[0]) * (s[0] - p[0]) + (q[1] - p[1]) * (s[1] - p[1]);
      const ds = [dot(a, b, c), dot(b, c, a), dot(c, a, b)];
      const kind = ds.some((v) => v === 0) ? 'right' : ds.some((v) => v < 0) ? 'obtuse' : 'acute';
      const d2 = (p: Pt, q: Pt) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      const iso = d2(a, b) === d2(b, c) || d2(b, c) === d2(c, a) || d2(c, a) === d2(a, b);
      expect(f[0]).toBe(`${kind}-${iso ? 'isosceles' : 'scalene'}`); expect(Number(f[1])).toBe(Math.abs(cr(a, b, c)));
    }
  });
  it('convexity equals the sign test on edge vectors', () => {
    const r = rnd(7);
    for (let t = 0; t < 300; t++) {
      const n = ri(r, 3, 8), ps = Array.from({ length: n }, () => rp(r, 6));
      if (new Set(ps.map(String)).size < n) continue;
      let pos = 0, neg = 0;
      for (let i = 0; i < n; i++) { const e1 = [ps[(i + 1) % n][0] - ps[i][0], ps[(i + 1) % n][1] - ps[i][1]], e2 = [ps[(i + 2) % n][0] - ps[(i + 1) % n][0], ps[(i + 2) % n][1] - ps[(i + 1) % n][1]]; const z = e1[0] * e2[1] - e1[1] * e2[0]; if (z > 0) pos++; if (z < 0) neg++; }
      expect(run('convex', txt(ps)).final[0]).toBe(pos === 0 || neg === 0 ? '1' : '0');
    }
  });
  it("Pick's theorem matches a brute-force count on convex polygons", () => {
    const r = rnd(8);
    for (let t = 0; t < 120; t++) {
      const hull = run('hull', txt(Array.from({ length: ri(r, 3, 7) }, () => rp(r, 6)))).final.map((s) => s.split(',').map(Number) as Pt);
      if (hull.length < 3) continue;
      let boundary = 0, inside = 0;
      for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) {
        const q: Pt = [x, y]; let on = false, allLeft = true;
        for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length]; if (onSeg(a, b, q)) on = true; if (cr(a, b, q) < 0) allLeft = false; }
        if (on) boundary++; else if (allLeft) inside++;
      }
      const f = run('pick', txt(hull)).final.map(Number);
      expect(f[1]).toBe(boundary); expect(f[2]).toBe(inside);
    }
  });
  it('known answers and messages', () => {
    expect(run('area', '0 0 4 0 4 3 0 3').final).toEqual(['24', '12.000000', 'ccw']);
    expect(run('pick', '0 0 4 0 4 3 0 3').final).toEqual(['24', '14', '6']);
    expect(run('line', '0 0', '4 3', '4 0').final).toEqual(['-3', '4', '0', '2.400000']);
    expect(run('hull', '0 0 4 0 4 4 0 4 2 2').final).toEqual(['0,0', '4,0', '4,4', '0,4']);
    expect(run('pip', '0 0 4 0 4 4 0 4', '4 2').final).toEqual(['2']);
    expect(() => run('segments', '0 0 1', '1 1 2 2')).toThrow(/pairs|at least/);
    expect(() => run('line', '1 1', '1 1', '0 0')).toThrow(/same point/);
    expect(() => run('area', '0 0 1 1')).toThrow(/at least/);
    expect(() => run('area', '0 0 99 0 0 5')).toThrow(/-20 to 20|use numbers/);
    expect(() => run('pick', '0 0 1 1 2 2')).toThrow(/one line/);
  });
  for (const m of GEO_METHODS) {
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
