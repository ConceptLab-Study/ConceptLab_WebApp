import { describe, expect, it } from 'vitest';
import { CLOSEST_CODE, CLOSEST_LIMITS, CLOSEST_LINES, bruteClosest, generatePoints, parsePoints, traceClosest } from '../closest';
import { ALGORITHMS, describeDc, traceDc } from '../solver';
import type { Pt } from '../core';

let seed = 12345;
const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
const randomSet = (n: number, range: number): Pt[] => Array.from({ length: n }, () => [rnd(range) / 2, rnd(range) / 2] as Pt);

describe('closest pair', () => {
  it('agrees with brute force on 400 random sets, including ties, duplicates and straight lines', () => {
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(CLOSEST_LIMITS.max - 1);
      const range = [4, 12, 60, 400][rnd(4)];
      const pts = t % 5 === 0 ? Array.from({ length: n }, (): Pt => [rnd(range) / 2, 7]) : randomSet(n, range);
      const tr = traceClosest(pts);
      expect(tr.result.value).toBeCloseTo(bruteClosest(pts), 9);
      expect(tr.result.check).toBe(true);
    }
  });
  it('reports a pair that really is in the input and really has that distance', () => {
    for (let t = 0; t < 60; t++) {
      const pts = randomSet(3 + rnd(30), 200);
      const tr = traceClosest(pts);
      const last = tr.steps[tr.steps.length - 1].state.plot!;
      const [p, q] = last.pair!;
      expect(pts.some((a) => a[0] === p[0] && a[1] === p[1])).toBe(true);
      expect(pts.some((a) => a[0] === q[0] && a[1] === q[1])).toBe(true);
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeCloseTo(tr.result.value, 9);
    }
  });
  it('two identical points give distance 0; two points are solved in one call', () => {
    expect(traceClosest([[1, 1], [1, 1], [5, 5]]).result.value).toBe(0);
    const two = traceClosest([[0, 0], [3, 4]]);
    expect(two.result.value).toBe(5);
    expect(two.result.calls).toBe(1);
  });
  it('the picture and the tree stay consistent while the run is recorded', () => {
    const pts = randomSet(25, 100);
    const tr = traceClosest(pts);
    let prev = 0;
    for (const s of tr.steps) {
      expect(s.state.nodes.length).toBeGreaterThanOrEqual(prev); prev = s.state.nodes.length;
      expect(s.state.nodes.filter((n) => n.status === 'active').length).toBeLessThanOrEqual(1);
      const pl = s.state.plot!;
      expect(pl.pts).toHaveLength(25);
      if (pl.midX !== null && pl.stripHalf !== null) pl.strip.forEach((p) => expect(Math.abs(p[0] - pl.midX!)).toBeLessThan(pl.stripHalf!));
      expect(pl.lo).toBeLessThanOrEqual(pl.hi);
    }
    const end = tr.steps[tr.steps.length - 1];
    expect(end.state.status).toBe('done');
    expect(end.state.nodes.every((n) => n.status === 'done')).toBe(true);
  });
  it('rejects too few, too many and absurd points', () => {
    expect(() => traceClosest([[0, 0]])).toThrow(/at least two/);
    expect(() => traceClosest(randomSet(41, 50))).toThrow(/At most 40/);
    expect(() => traceClosest([[0, 0], [1e9, 0]])).toThrow(/between/);
  });
  it('reads points from text, with or without a leading count', () => {
    expect(parsePoints('1 2\n3 4')).toEqual([[1, 2], [3, 4]]);
    expect(parsePoints('2\n1 2\n3 4')).toEqual([[1, 2], [3, 4]]);
    expect(parsePoints('(1, 2); (3, 4)')).toEqual([[1, 2], [3, 4]]);
    expect(() => parsePoints('5 2 3')).toThrow(/two numbers/);
    expect(() => parsePoints('1 x')).toThrow(/not a number/);
  });
  it('generates repeatable random points of each kind', () => {
    for (const kind of ['uniform', 'clustered', 'collinear'] as const) {
      const a = generatePoints(kind, 20, 3);
      expect(a).toHaveLength(20);
      expect(generatePoints(kind, 20, 3)).toEqual(a);
      expect(generatePoints(kind, 20, 4)).not.toEqual(a);
    }
  });
  it('highlights real lines, uses every named line, and the listing fits a phone', () => {
    const used = new Set<number | undefined>();
    for (let t = 0; t < 20; t++) traceClosest(randomSet(4 + rnd(30), 100)).steps.forEach((s) => used.add(s.line));
    Object.entries(CLOSEST_LINES).forEach(([name, n]) => expect(used.has(n), name).toBe(true));
    used.forEach((n) => { if (n !== undefined) expect(CLOSEST_CODE[n - 1].trim()).not.toBe(''); });
    CLOSEST_CODE.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
    expect(ALGORITHMS.closest.code).toBe(CLOSEST_CODE);
  });
  it('is wired into the shared runner with levels and a description', () => {
    const t = traceDc({ id: 'closest', points: [[0, 0], [3, 4], [10, 10], [11, 10]] });
    expect(t.result.levels![0]).toEqual({ level: 0, calls: 1, base: 0 });
    expect(describeDc('closest', t.result, { id: 'closest', points: [] })).toContain('distance 1');
  });
});
