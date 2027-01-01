import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, FIFO_CODE, LINES, LRU_CODE, MAX_FRAMES, MAX_PAGE, MAX_REFS, OPTIMAL_CODE, describePages, parseReferences, tracePageReplacement, type PageId,
} from '../solver';

const TEXTBOOK = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
const BELADY = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
const faults = (id: PageId, refs: number[], frames: number) => tracePageReplacement(id, refs, frames).result.faults;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Independent versions that keep different data (a queue, a recency list, a look-ahead), returning hit or fault for each reference. */
function reference(id: PageId, refs: number[], frames: number): ('hit' | 'fault')[] {
  const mem: number[] = []; // fifo: oldest first; lru: least recent first; optimal: any order
  return refs.map((page, i) => {
    const at = mem.indexOf(page);
    if (at !== -1) {
      if (id === 'lru') { mem.splice(at, 1); mem.push(page); }
      return 'hit';
    }
    if (mem.length >= frames) {
      if (id === 'optimal') {
        const distance = (p: number) => { const j = refs.indexOf(p, i + 1); return j === -1 ? Infinity : j; };
        let v = 0;
        for (let k = 1; k < mem.length; k++) if (distance(mem[k]) > distance(mem[v])) v = k;
        mem.splice(v, 1);
      } else mem.shift();
    }
    mem.push(page);
    return 'fault';
  });
}

describe('textbook results', () => {
  it('the 20-reference string with 3 frames: FIFO 15, LRU 12, Optimal 9', () => {
    expect(faults('fifo', TEXTBOOK, 3)).toBe(15);
    expect(faults('lru', TEXTBOOK, 3)).toBe(12);
    expect(faults('optimal', TEXTBOOK, 3)).toBe(9);
  });
  it("Belady's anomaly: FIFO gets worse with a 4th frame (9 to 10), LRU and Optimal do not", () => {
    expect(faults('fifo', BELADY, 3)).toBe(9);
    expect(faults('fifo', BELADY, 4)).toBe(10);
    expect(faults('lru', BELADY, 3)).toBe(10);
    expect(faults('lru', BELADY, 4)).toBe(8);
    expect(faults('optimal', BELADY, 3)).toBe(7);
    expect(faults('optimal', BELADY, 4)).toBe(6);
  });
  it('the frame contents after each reference follow FIFO order on the textbook string', () => {
    const cols = tracePageReplacement('fifo', TEXTBOOK, 3).result.columns;
    expect(cols.slice(0, 6).map((c) => c.frames)).toEqual([[7, null, null], [7, 0, null], [7, 0, 1], [2, 0, 1], [2, 0, 1], [2, 3, 1]]);
    expect(cols.map((c) => c.outcome).slice(0, 6)).toEqual(['fault', 'fault', 'fault', 'fault', 'hit', 'fault']);
    expect(cols[3].replaced).toBe(7);
    expect(cols[0].replaced).toBeNull();
  });
});

describe('every policy against an independent version (1800 random strings)', () => {
  it.each(ALGORITHM_IDS)('%s', (id) => {
    const r = rng(500 + id.length);
    for (let i = 0; i < 600; i++) {
      const refs = Array.from({ length: 1 + Math.floor(r() * 25) }, () => Math.floor(r() * 7));
      const frames = 1 + Math.floor(r() * 5);
      const got = tracePageReplacement(id, refs, frames).result.columns.map((c) => c.outcome);
      expect(got, JSON.stringify([refs, frames])).toEqual(reference(id, refs, frames));
    }
  });
});

describe('properties', () => {
  it('Optimal never faults more than FIFO or LRU, and faults + hits = references', () => {
    const r = rng(8);
    for (let i = 0; i < 300; i++) {
      const refs = Array.from({ length: 1 + Math.floor(r() * 25) }, () => Math.floor(r() * 8));
      const frames = 1 + Math.floor(r() * 5);
      const f = ALGORITHM_IDS.map((id) => tracePageReplacement(id, refs, frames).result);
      f.forEach((x) => expect(x.faults + x.hits).toBe(refs.length));
      expect(f[2].faults).toBeLessThanOrEqual(f[0].faults);
      expect(f[2].faults).toBeLessThanOrEqual(f[1].faults);
      expect(f[1].faults).toBeGreaterThanOrEqual(new Set(refs).size > frames ? Math.min(new Set(refs).size, refs.length) : new Set(refs).size);
    }
  });
  it('a first use of every distinct page is always a fault, and a repeat that is still in memory is a hit', () => {
    for (const id of ALGORITHM_IDS) {
      const cols = tracePageReplacement(id, [4, 4, 4, 9, 9], 2).result.columns.map((c) => c.outcome);
      expect(cols).toEqual(['fault', 'hit', 'hit', 'fault', 'hit']);
    }
  });
  it('frames never hold a page twice or more pages than there are frames, and a hit changes nothing', () => {
    const r = rng(3);
    for (const id of ALGORITHM_IDS) {
      const refs = Array.from({ length: 30 }, () => Math.floor(r() * 6));
      const { columns } = tracePageReplacement(id, refs, 3).result;
      columns.forEach((c, i) => {
        const pages = c.frames.filter((p): p is number => p !== null);
        expect(new Set(pages).size).toBe(pages.length);
        expect(pages).toContain(c.page);
        if (c.outcome === 'hit') expect(c.frames).toEqual(columns[i - 1].frames);
        else if (c.replaced !== null) expect(pages).not.toContain(c.replaced);
      });
    }
  });
  it('with one frame every change of page is a fault', () => {
    for (const id of ALGORITHM_IDS) expect(faults(id, [1, 2, 1, 2, 2, 3], 1)).toBe(5);
  });
  it('with as many frames as distinct pages only the first uses fault', () => {
    for (const id of ALGORITHM_IDS) expect(faults(id, TEXTBOOK, 8)).toBe(new Set(TEXTBOOK).size);
  });
  it('Optimal replaces the lowest frame when several pages are never used again', () => {
    const cols = tracePageReplacement('optimal', [1, 2, 3, 4], 3).result.columns;
    expect(cols[3]).toMatchObject({ slot: 0, replaced: 1 });
  });
  it('LRU counts a hit as a use', () => {
    // 1 is used again at reference 3, so 2 (not 1) is the least recently used when 4 arrives
    const cols = tracePageReplacement('lru', [1, 2, 3, 1, 4], 3).result.columns;
    expect(cols[4].replaced).toBe(2);
    expect(tracePageReplacement('fifo', [1, 2, 3, 1, 4], 3).result.columns[4].replaced).toBe(1);
  });
});

describe('trace', () => {
  it('uses two steps per reference: check, then the result', () => {
    const t = tracePageReplacement('fifo', [1, 2, 1], 2);
    expect(t.steps.map((s) => s.action)).toEqual([
      'Reference 1: page 1', 'Fault: load page 1 into frame 1',
      'Reference 2: page 2', 'Fault: load page 2 into frame 2',
      'Reference 3: page 1', 'Hit: page 1 is in frame 1',
      '2 page faults',
    ]);
    expect(t.steps[4].state).toMatchObject({ current: 2, slot: 0, phase: 'checking' });
    expect(t.steps[5].state).toMatchObject({ phase: 'hit', hits: 1, faults: 2 });
    expect(t.steps.at(-1)!.state).toMatchObject({ status: 'done', current: null });
  });
  it('explains the victim with the numbers used to choose it', () => {
    const lru = tracePageReplacement('lru', [1, 2, 3, 1, 4], 3).steps.find((s) => s.state.phase === 'replaced')!;
    expect(lru.explanation).toContain('page 1 at 3, page 2 at 1, page 3 at 2');
    const opt = tracePageReplacement('optimal', [1, 2, 3, 4, 1, 2], 3).steps.find((s) => s.state.phase === 'replaced')!;
    expect(opt.explanation).toContain('page 3 never again');
    expect(tracePageReplacement('fifo', [1, 2, 3, 4], 3).steps.find((s) => s.state.phase === 'replaced')!.explanation).toContain('longest');
  });
  it('shows a short note for each frame', () => {
    const fifo = tracePageReplacement('fifo', [1, 2, 3, 1], 3).steps;
    expect(fifo.at(-2)!.state.notes).toEqual(['out next', '', '']);
    const lru = tracePageReplacement('lru', [1, 2, 3], 3).steps.at(-2)!;
    expect(lru.state.notes).toEqual(['last used 0', 'last used 1', 'last used 2']);
    const opt = tracePageReplacement('optimal', [1, 2, 1], 2).steps[2];
    expect(opt.state.notes).toEqual(['next used 2', '']);
  });
  it('gives each step its own snapshot', () => {
    const t = tracePageReplacement('lru', TEXTBOOK, 3);
    const cols = t.steps.map((s) => s.state.columns);
    expect(new Set(cols).size).toBe(cols.length);
  });
});

describe('input', () => {
  it('parses page numbers with spaces or commas', () => {
    expect(parseReferences('7 0, 1;2\n0')).toEqual([7, 0, 1, 2, 0]);
  });
  it('rejects bad references and frame counts', () => {
    expect(() => parseReferences('')).toThrow(/at least one page/);
    expect(() => parseReferences('1 x')).toThrow(/"x" is not a page number/);
    expect(() => parseReferences('1 -2')).toThrow(/not a page number/);
    expect(() => parseReferences('1.5')).toThrow(/not a page number/);
    expect(() => parseReferences(String(MAX_PAGE + 1))).toThrow(/not a page number/);
    expect(() => parseReferences(Array(MAX_REFS + 1).fill('1').join(' '))).toThrow(RangeError);
    expect(() => tracePageReplacement('fifo', [1], 0)).toThrow(/frames/);
    expect(() => tracePageReplacement('fifo', [1], MAX_FRAMES + 1)).toThrow(RangeError);
    expect(() => tracePageReplacement('fifo', [1], 2.5)).toThrow(RangeError);
    expect(() => tracePageReplacement('fifo', [], 2)).toThrow();
  });
  it('words the answer', () => {
    expect(describePages(tracePageReplacement('fifo', TEXTBOOK, 3).result, 20)).toBe('15 page faults and 5 hits in 20 references');
    expect(describePages(tracePageReplacement('fifo', [1], 1).result, 1)).toBe('1 page fault and 0 hits in 1 reference');
  });
});

describe('registry and listings', () => {
  it('highlights meaningful, non-blank lines and uses every named line', () => {
    const code: Record<PageId, readonly string[]> = { fifo: FIFO_CODE, lru: LRU_CODE, optimal: OPTIMAL_CODE };
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const s of [...tracePageReplacement(id, TEXTBOOK, 3).steps, ...tracePageReplacement(id, [1], 1).steps]) if (s.line !== undefined) seen.add(s.line);
      for (const n of seen) {
        expect(n).toBeLessThanOrEqual(code[id].length);
        expect(code[id][n - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*|)$/);
      }
      for (const [name, line] of Object.entries(LINES[id])) expect(seen.has(line), `${id} ${name}`).toBe(true);
    }
  });
});
