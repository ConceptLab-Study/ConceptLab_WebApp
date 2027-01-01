import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, CODE, LINES, describeXlat, tracePaging, traceSegmentation, type Segment } from '../solver';

let seed = 7;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };

/** Independent references written differently from the solver. */
const refPage = (a: number, size: number, table: (number | null)[]): number | null => {
  const p = (a - (a % size)) / size;
  const f = table[p];
  return f === undefined || f === null ? null : f * size + (a % size);
};
const refSeg = (seg: number, off: number, segs: Segment[]): number | null => (segs[seg] && off < segs[seg].limit ? segs[seg].base + off : null);

describe('paging', () => {
  it('translates the textbook addresses', () => {
    const t = tracePaging('paging', 64, [5, 2, 7, 0], [10, 70, 130, 255]);
    expect(t.result.outputs).toEqual([330, 134, 450, 63]);
    expect(t.result.faults).toBe(0);
  });
  it('reports invalid and out-of-range pages as faults', () => {
    const t = tracePaging('paging', 64, [5, null, 7, 0], [70, 130, 400]);
    expect(t.result.outputs).toEqual([null, 450, null]);
    expect(t.result.faults).toBe(2);
    expect(describeXlat('paging', t.result)).toBe('1 of 3 translated, 2 page faults');
  });
  it('matches the reference on 600 random cases, with and without a TLB', () => {
    for (let c = 0; c < 600; c++) {
      const size = 2 ** (1 + rnd(10));
      const table = Array.from({ length: 1 + rnd(8) }, () => (rnd(4) === 0 ? null : rnd(64)));
      const addrs = Array.from({ length: 1 + rnd(10) }, () => rnd(rnd(2) ? 10000 : size * table.length));
      const want = addrs.map((a) => refPage(a, size, table));
      expect(tracePaging('paging', size, table, addrs).result.outputs).toEqual(want);
      expect(tracePaging('tlb', size, table, addrs, 1 + rnd(4)).result.outputs).toEqual(want);
    }
  });
  it('every step names a line of the listing and the last step is marked done', () => {
    const t = tracePaging('paging', 64, [5, null], [10, 70, 900]);
    for (const s of t.steps) expect(s.line).toBeGreaterThanOrEqual(1);
    expect(t.steps[t.steps.length - 1].state.status).toBe('done');
    expect(t.steps.filter((s) => s.state.status === 'done')).toHaveLength(1);
  });
  it('rejects bad input with clear messages', () => {
    expect(() => tracePaging('paging', 100, [1], [1])).toThrow('power of 2');
    expect(() => tracePaging('paging', 64, [], [1])).toThrow('1 to 8');
    expect(() => tracePaging('paging', 64, [64], [1])).toThrow('Frame numbers');
    expect(() => tracePaging('paging', 64, [1], [])).toThrow('1 to 10');
    expect(() => tracePaging('paging', 64, [1], [-1])).toThrow('Addresses');
    expect(() => tracePaging('tlb', 64, [1], [1], 5)).toThrow('TLB');
  });
});

describe('TLB', () => {
  /** FIFO TLB written as a plain list of pages. */
  const refTlb = (size: number, table: (number | null)[], pages: number[], cap: number) => {
    const held: number[] = []; let hits = 0, misses = 0;
    for (const p of pages) {
      if (held.includes(p)) { hits++; continue; }
      misses++;
      if (table[p] === undefined || table[p] === null) continue;
      if (held.length === cap) held.shift();
      held.push(p);
    }
    return { hits, misses, held, size };
  };
  it('counts hits and misses, evicting the oldest entry', () => {
    const t = tracePaging('tlb', 64, [5, 2, 7, 0], [10, 20, 70, 30, 130, 75, 10], 2);
    expect(t.result.hits).toBe(3);
    expect(t.result.misses).toBe(4);
    const end = t.steps[t.steps.length - 1].state.tlb;
    expect(end.map((e) => e.page)).toEqual([2, 0]);
  });
  it('matches the reference hit and miss counts on 500 random cases', () => {
    for (let c = 0; c < 500; c++) {
      const size = 16;
      const table = Array.from({ length: 1 + rnd(6) }, () => (rnd(5) === 0 ? null : rnd(30)));
      const addrs = Array.from({ length: 1 + rnd(10) }, () => rnd(size * (table.length + 1)));
      const cap = 1 + rnd(4);
      const r = refTlb(size, table, addrs.map((a) => Math.floor(a / size)), cap);
      const t = tracePaging('tlb', size, table, addrs, cap);
      expect([t.result.hits, t.result.misses]).toEqual([r.hits, r.misses]);
      expect(t.steps[t.steps.length - 1].state.tlb.map((e) => e.page)).toEqual(r.held);
    }
  });
  it('never stores a faulting page', () => {
    const t = tracePaging('tlb', 64, [null, 3], [5, 5, 70], 2);
    expect(t.result.faults).toBe(2);
    expect(t.steps[t.steps.length - 1].state.tlb.map((e) => e.page)).toEqual([1]);
  });
});

describe('segmentation', () => {
  const book = [{ base: 1400, limit: 1000 }, { base: 6300, limit: 400 }, { base: 4300, limit: 400 }, { base: 3200, limit: 1100 }, { base: 4700, limit: 1000 }];
  it('translates the textbook references and traps the bad ones', () => {
    const t = traceSegmentation(book, [{ seg: 0, offset: 53 }, { seg: 1, offset: 852 }, { seg: 2, offset: 300 }, { seg: 3, offset: 1099 }, { seg: 3, offset: 1100 }, { seg: 7, offset: 0 }]);
    expect(t.result.outputs).toEqual([1453, null, 4600, 4299, null, null]);
    expect(describeXlat('segmentation', t.result)).toBe('3 of 6 translated, 3 segmentation faults');
  });
  it('offset equal to the limit is a fault', () => {
    expect(traceSegmentation([{ base: 1000, limit: 200 }], [{ seg: 0, offset: 199 }, { seg: 0, offset: 200 }]).result.outputs).toEqual([1199, null]);
  });
  it('matches the reference on 400 random cases', () => {
    for (let c = 0; c < 400; c++) {
      const segs = Array.from({ length: 1 + rnd(6) }, () => ({ base: rnd(9000), limit: 1 + rnd(500) }));
      const refs = Array.from({ length: 1 + rnd(10) }, () => ({ seg: rnd(8), offset: rnd(600) }));
      expect(traceSegmentation(segs, refs).result.outputs).toEqual(refs.map((r) => refSeg(r.seg, r.offset, segs)));
    }
  });
  it('rejects bad input', () => {
    expect(() => traceSegmentation([], [{ seg: 0, offset: 0 }])).toThrow('1 to 6');
    expect(() => traceSegmentation([{ base: 0, limit: 0 }], [{ seg: 0, offset: 0 }])).toThrow('limit');
    expect(() => traceSegmentation([{ base: 0, limit: 5 }], [])).toThrow('1 to 10');
  });
});

describe('listings', () => {
  it('are short, non-blank where code is, and every named line exists', () => {
    for (const id of ALGORITHM_IDS) {
      const code = CODE[id];
      expect(ALGORITHMS[id].code).toBe(code);
      for (const l of code) expect(l.length).toBeLessThanOrEqual(66);
    }
    for (const group of Object.values(LINES)) for (const n of Object.values(group)) {
      expect(Number.isInteger(n) && n >= 1).toBe(true);
    }
    for (const [id, group] of [['paging', LINES.paging], ['tlb', LINES.tlb], ['segmentation', LINES.segmentation]] as const) {
      for (const n of Object.values(group)) expect(CODE[id][n - 1].trim()).not.toBe('');
    }
  });
});
