import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, LINES, MAX_CYLINDERS, MAX_REQUESTS, parseRequests, traceDisk, type DiskId, type Direction } from '../solver';
import * as S from '../solver';

const Q = [98, 183, 37, 122, 14, 124, 65, 67];
const run = (id: DiskId, q = Q, head = 53, size = 200, direction: Direction = 'up', countJump = true) => traceDisk(id, q, head, size, { direction, countJump }).result;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('textbook results (queue 98 183 37 122 14 124 65 67, head 53, 200 cylinders)', () => {
  it('FCFS 640 and SSTF 236', () => {
    expect(run('fcfs').total).toBe(640);
    expect(run('fcfs').order).toEqual(Q);
    expect(run('sstf').total).toBe(236);
    expect(run('sstf').order).toEqual([65, 67, 37, 14, 98, 122, 124, 183]);
  });
  it('SCAN: 331 going up, 236 going down', () => {
    expect(run('scan').total).toBe(331);
    expect(run('scan').order).toEqual([65, 67, 98, 122, 124, 183, 37, 14]);
    expect(run('scan', Q, 53, 200, 'down').total).toBe(236);
    expect(run('scan', Q, 53, 200, 'down').order).toEqual([37, 14, 65, 67, 98, 122, 124, 183]);
  });
  it('C-SCAN: 382 up, 183 without the jump; 386 down, 187 without', () => {
    expect(run('cscan').total).toBe(382);
    expect(run('cscan', Q, 53, 200, 'up', false).total).toBe(183);
    expect(run('cscan', Q, 53, 200, 'down').total).toBe(386);
    expect(run('cscan', Q, 53, 200, 'down', false).total).toBe(187);
    expect(run('cscan').order).toEqual([65, 67, 98, 122, 124, 183, 14, 37]);
  });
  it('LOOK: 299 up, 208 down. C-LOOK: 322 up (153 without), 326 down (157 without)', () => {
    expect(run('look').total).toBe(299);
    expect(run('look', Q, 53, 200, 'down').total).toBe(208);
    expect(run('clook').total).toBe(322);
    expect(run('clook', Q, 53, 200, 'up', false).total).toBe(153);
    expect(run('clook', Q, 53, 200, 'down').total).toBe(326);
    expect(run('clook', Q, 53, 200, 'down', false).total).toBe(157);
  });
});

/** Independent distance calculation from the sequence of stops, written from the conventions only. */
function reference(id: DiskId, q: number[], head: number, size: number, dir: Direction, countJump: boolean): { total: number; order: number[] } {
  const up = dir === 'up';
  if (id === 'fcfs') { let h = head, t = 0; q.forEach((r) => { t += Math.abs(r - h); h = r; }); return { total: t, order: [...q] }; }
  if (id === 'sstf') {
    const rest = [...q]; let h = head, t = 0; const order: number[] = [];
    while (rest.length) { let b = 0; rest.forEach((r, i) => { if (Math.abs(r - h) < Math.abs(rest[b] - h)) b = i; }); t += Math.abs(rest[b] - h); h = rest[b]; order.push(rest.splice(b, 1)[0]); }
    return { total: t, order };
  }
  const s = [...q].sort((a, b) => a - b);
  const ahead = s.filter((r) => (up ? r >= head : r <= head));
  const behind = s.filter((r) => (up ? r < head : r > head));
  const first = up ? ahead : [...ahead].reverse();
  const behindOrder = id === 'scan' || id === 'look' ? (up ? [...behind].reverse() : behind) : (up ? behind : [...behind].reverse());
  const order = [...first, ...behindOrder];
  const end = up ? size - 1 : 0, other = up ? 0 : size - 1;
  const edge = id === 'scan' || id === 'cscan';
  let total = 0;
  let h = head;
  for (const r of first) { total += Math.abs(r - h); h = r; }
  if (edge) { total += Math.abs(end - h); h = end; }
  if (behind.length > 0) {
    if (id === 'scan' || id === 'look') {
      for (const r of behindOrder) { total += Math.abs(r - h); h = r; }
    } else {
      const target = id === 'cscan' ? other : behindOrder[0];
      if (countJump) total += Math.abs(target - h);
      h = target;
      for (const r of behindOrder) { total += Math.abs(r - h); h = r; }
    }
  }
  return { total, order };
}

describe('against an independent calculation (2400 random cases)', () => {
  it.each(ALGORITHM_IDS)('%s', (id) => {
    const r = rng(40 + id.length * 7);
    for (let i = 0; i < 400; i++) {
      const size = 2 + Math.floor(r() * 60);
      const q = Array.from({ length: 1 + Math.floor(r() * 10) }, () => Math.floor(r() * size));
      const head = Math.floor(r() * size);
      const dir: Direction = r() < 0.5 ? 'up' : 'down';
      const cj = r() < 0.5;
      const got = run(id, q, head, size, dir, cj);
      const want = reference(id, q, head, size, dir, cj);
      expect(got.total, JSON.stringify([id, q, head, size, dir, cj])).toBe(want.total);
      expect(got.order, JSON.stringify([id, q, head, size, dir, cj])).toEqual(want.order);
    }
  });
});

describe('properties', () => {
  it('every request is served exactly once and the path distance equals the total', () => {
    const r = rng(5);
    for (const id of ALGORITHM_IDS) for (let i = 0; i < 100; i++) {
      const size = 5 + Math.floor(r() * 50);
      const q = Array.from({ length: 1 + Math.floor(r() * 8) }, () => Math.floor(r() * size));
      const head = Math.floor(r() * size);
      const res = run(id, q, head, size, r() < 0.5 ? 'up' : 'down', true);
      expect([...res.order].sort((a, b) => a - b)).toEqual([...q].sort((a, b) => a - b));
      expect(res.path[0]).toBe(head);
      let d = 0;
      for (let k = 1; k < res.path.length; k++) d += Math.abs(res.path[k] - res.path[k - 1]);
      expect(d).toBe(res.total);
    }
  });
  it('the last step reports the same total as the result and each step has its own snapshot', () => {
    const t = traceDisk('scan', Q, 53, 200);
    expect(t.steps.at(-1)!.state).toMatchObject({ total: t.result.total, status: 'done', pending: [] });
    const paths = t.steps.map((s) => s.state.path);
    expect(new Set(paths).size).toBe(paths.length);
  });
  it('SCAN goes to the disk end and LOOK does not', () => {
    expect(run('scan').path).toContain(199);
    expect(run('look').path).not.toContain(199);
  });
  it('SCAN still travels to the disk end when nothing waits on the other side', () => {
    expect(run('scan', [60, 70], 53, 200).path).toEqual([53, 60, 70, 199]);
  });
  it('C-SCAN only jumps when requests remain on the other side', () => {
    expect(run('cscan', [60, 70], 53, 200).path).toEqual([53, 60, 70, 199]);
    expect(run('cscan', [60, 70], 53, 200).total).toBe(146);
  });
  it('a request at the head position costs nothing and is served first', () => {
    const r = run('fcfs', [53, 60], 53, 100);
    expect(r.total).toBe(7);
    expect(run('scan', [53, 60], 53, 100).order).toEqual([53, 60]);
    expect(run('scan', [53, 60], 53, 100, 'down').order).toEqual([53, 60]);
  });
  it('a single cylinder disk of size 2 works', () => {
    expect(run('cscan', [0, 1], 0, 2).total).toBe(1);
  });
  it('marks an uncounted jump', () => {
    const t = traceDisk('cscan', Q, 53, 200, { countJump: false });
    expect(t.steps.some((s) => s.state.uncounted)).toBe(true);
    expect(traceDisk('cscan', Q, 53, 200, { countJump: true }).steps.some((s) => s.state.uncounted)).toBe(false);
  });
});

describe('input', () => {
  it('parses requests', () => {
    expect(parseRequests('98 183, 37;14', 200)).toEqual([98, 183, 37, 14]);
  });
  it('rejects bad input with a reason', () => {
    expect(() => parseRequests('', 200)).toThrow(/at least one request/);
    expect(() => parseRequests('5 x', 200)).toThrow(/"x" is not a valid cylinder/);
    expect(() => parseRequests('200', 200)).toThrow(/0 to 199/);
    expect(() => parseRequests('-1', 200)).toThrow(/not a valid cylinder/);
    expect(() => parseRequests('1.5', 200)).toThrow(/not a valid cylinder/);
    expect(() => parseRequests(Array(MAX_REQUESTS + 1).fill('1').join(' '), 200)).toThrow(RangeError);
  });
  it('rejects a bad head or disk size', () => {
    expect(() => traceDisk('fcfs', [1], 200, 200)).toThrow();
    expect(() => traceDisk('fcfs', [1], -1, 200)).toThrow();
    expect(() => traceDisk('fcfs', [1], 0, MAX_CYLINDERS + 1)).toThrow();
    expect(() => traceDisk('fcfs', [1], 0, 1)).toThrow();
    expect(() => traceDisk('fcfs', [], 0, 10)).toThrow();
  });
});

describe('registry and listings', () => {
  it('highlights meaningful lines and uses every named line', () => {
    const code: Record<DiskId, readonly string[]> = { fcfs: S.FCFS_CODE, sstf: S.SSTF_CODE, scan: S.SCAN_CODE, cscan: S.CSCAN_CODE, look: S.LOOK_CODE, clook: S.CLOOK_CODE };
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const dir of ['up', 'down'] as const) for (const cj of [true, false]) for (const q of [Q, [60, 70], [10, 20], [53]]) {
        for (const s of traceDisk(id, q, 53, 200, { direction: dir, countJump: cj }).steps) if (s.line !== undefined) seen.add(s.line);
      }
      for (const n of seen) {
        expect(n).toBeLessThanOrEqual(code[id].length);
        expect(code[id][n - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*|)$/);
      }
      for (const [name, line] of Object.entries(LINES[id])) expect(seen.has(line), `${id} ${name}`).toBe(true);
    }
  });
});
