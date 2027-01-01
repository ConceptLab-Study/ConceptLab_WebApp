import { describe, expect, it } from 'vitest';
import * as S from '../solver';
import { ALGORITHMS, ALGORITHM_IDS, LINES, MAX_BLOCKS, MAX_PROCESSES, MAX_SIZE, describeAllocation, parseSizes, traceAllocation, type FitId } from '../solver';

const B = [100, 500, 200, 300, 600];
const P = [212, 417, 112, 426];
const where = (id: FitId, b = B, p = P) => traceAllocation(id, b, p).result.where.map((w) => (w === null ? -1 : w));

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function reference(id: FitId, blocks: number[], procs: number[]): number[] {
  const free = [...blocks];
  return procs.map((p) => {
    let pick = -1;
    for (let i = 0; i < free.length; i++) {
      if (free[i] < p) continue;
      if (id === 'first') { pick = i; break; }
      if (pick === -1 || (id === 'best' ? free[i] < free[pick] : free[i] > free[pick])) pick = i;
    }
    if (pick !== -1) free[pick] -= p;
    return pick;
  });
}

describe('textbook results (blocks 100 500 200 300 600, processes 212 417 112 426)', () => {
  it('first fit', () => expect(where('first')).toEqual([1, 4, 1, -1]));
  it('best fit', () => expect(where('best')).toEqual([3, 1, 2, 4]));
  it('worst fit', () => expect(where('worst')).toEqual([4, 1, 4, -1]));
  it('reports free space and the largest hole at the end', () => {
    const r = traceAllocation('first', B, P).result;
    expect(r.placed).toBe(3);
    expect(r.unplaced).toEqual([3]);
    expect(r.freeTotal).toBe(1700 - 212 - 417 - 112);
    expect(r.largestHole).toBe(300);
    expect(traceAllocation('best', B, P).result.unplaced).toEqual([]);
  });
});

describe('against an independent version (1500 random cases)', () => {
  it.each(ALGORITHM_IDS)('%s', (id) => {
    const r = rng(9 + id.length);
    for (let i = 0; i < 500; i++) {
      const b = Array.from({ length: 1 + Math.floor(r() * 8) }, () => 1 + Math.floor(r() * 50));
      const p = Array.from({ length: 1 + Math.floor(r() * 8) }, () => 1 + Math.floor(r() * 30));
      expect(where(id, b, p), JSON.stringify([b, p])).toEqual(reference(id, b, p));
    }
  });
});

describe('properties', () => {
  it('blocks split: placed sizes plus free space equal the block size, and nothing is overfilled', () => {
    const r = rng(2);
    for (const id of ALGORITHM_IDS) for (let i = 0; i < 100; i++) {
      const b = Array.from({ length: 1 + Math.floor(r() * 6) }, () => 1 + Math.floor(r() * 40));
      const p = Array.from({ length: 1 + Math.floor(r() * 6) }, () => 1 + Math.floor(r() * 25));
      const last = traceAllocation(id, b, p).steps.at(-1)!.state;
      last.blocks.forEach((blk, k) => {
        expect(blk.free).toBeGreaterThanOrEqual(0);
        expect(blk.free + blk.allocations.reduce((s, a) => s + a.size, 0)).toBe(b[k]);
      });
    }
  });
  it('a block can hold several processes', () => {
    expect(where('first', [100], [30, 30, 30, 30])).toEqual([0, 0, 0, -1]);
  });
  it('ties go to the first block', () => {
    expect(where('best', [50, 50], [10])).toEqual([0]);
    expect(where('worst', [50, 50], [10])).toEqual([0]);
  });
  it('an exact fit uses the block up completely', () => {
    const last = traceAllocation('best', [10, 20], [20]).steps.at(-1)!.state;
    expect(last.blocks[1].free).toBe(0);
  });
  it('shows the famous case where best fit succeeds and first fit fails, and the reverse', () => {
    expect(where('first', [10, 20], [10, 20])).toEqual([0, 1]);
    expect(where('first', [20, 10], [10, 20])).toEqual([0, -1]);
    expect(where('best', [20, 10], [10, 20])).toEqual([1, 0]);
  });
  it('each step has its own snapshot and the last one is done', () => {
    const t = traceAllocation('best', B, P);
    const blocks = t.steps.map((s) => s.state.blocks);
    expect(new Set(blocks).size).toBe(blocks.length);
    expect(t.steps.at(-1)!.state.status).toBe('done');
    expect(t.steps[0].state.status).toBe('running');
  });
  it('explains an unplaced process', () => {
    const s = traceAllocation('first', B, P).steps.find((x) => x.state.verdict === 'none')!;
    expect(s.explanation.toLowerCase()).toContain('no block');
  });
});

describe('input', () => {
  it('parses sizes', () => expect(parseSizes('block size', '100, 500 200;300', MAX_BLOCKS + 5)).toEqual([100, 500, 200, 300]));
  it('rejects bad sizes', () => {
    expect(() => parseSizes('block size', '', 10)).toThrow(/at least one block size/);
    expect(() => parseSizes('block size', '5 x', 10)).toThrow(/"x" is not a valid block size/);
    expect(() => parseSizes('block size', '0', 10)).toThrow(/not a valid/);
    expect(() => parseSizes('block size', '2.5', 10)).toThrow(/not a valid/);
    expect(() => parseSizes('block size', String(MAX_SIZE + 1), 10)).toThrow(/not a valid/);
    expect(() => parseSizes('process size', Array(MAX_PROCESSES + 1).fill('1').join(' '), MAX_PROCESSES)).toThrow(RangeError);
    expect(() => traceAllocation('first', [], [1])).toThrow();
    expect(() => traceAllocation('first', [1], [])).toThrow();
  });
  it('words the answer', () => {
    expect(describeAllocation(traceAllocation('best', B, P).result, P)).toBe('All 4 processes placed');
    expect(describeAllocation(traceAllocation('first', B, P).result, P)).toBe('3 of 4 placed. P4 could not be placed');
  });
});

describe('registry and listings', () => {
  it('highlights meaningful lines and uses every named line', () => {
    const code: Record<FitId, readonly string[]> = { first: S.FIRST_FIT_CODE, best: S.BEST_FIT_CODE, worst: S.WORST_FIT_CODE };
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const [b, p] of [[B, P], [[10, 20], [5, 30]], [[50], [10]]] as number[][][]) for (const s of traceAllocation(id, b, p).steps) if (s.line !== undefined) seen.add(s.line);
      for (const n of seen) {
        expect(n).toBeLessThanOrEqual(code[id].length);
        expect(code[id][n - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*|)$/);
      }
      for (const [name, line] of Object.entries(LINES[id])) expect(seen.has(line), `${id} ${name}`).toBe(true);
    }
  });
});
