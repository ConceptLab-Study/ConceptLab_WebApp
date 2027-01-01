import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, CODE, LINES, checkMatrix, describeBankers, traceBankers, type BankersId, type Matrix } from '../solver';

const BOOK: Matrix = { alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]], max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]], avail: [3, 3, 2] };

let seed = 31;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };

// Independent reference: try every order of the processes (at most 120) instead of the greedy scan.
function permutations<T>(xs: T[]): T[][] { return xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])); }
function safeByBruteForce(alloc: number[][], need: number[][], avail: number[]): boolean {
  return permutations(alloc.map((_, i) => i)).some((perm) => {
    const work = [...avail];
    for (const i of perm) { if (need[i].some((v, j) => v > work[j])) return false; work.forEach((_, j) => { work[j] += alloc[i][j]; }); }
    return true;
  });
}
function randomMatrix(): Matrix {
  const n = 1 + rnd(5); const m = 1 + rnd(3);
  const max = Array.from({ length: n }, () => Array.from({ length: m }, () => rnd(10)));
  const alloc = max.map((row) => row.map((v) => rnd(v + 1)));
  return { alloc, max, avail: Array.from({ length: m }, () => rnd(6)) };
}
const needOf = (x: Matrix) => x.max.map((r, i) => r.map((v, j) => v - x.alloc[i][j]));

describe("Banker's safety algorithm", () => {
  it('textbook example: safe, order P1 P3 P4 P0 P2', () => {
    const r = traceBankers('safety', BOOK).result;
    expect(r).toEqual({ safe: true, order: [1, 3, 4, 0, 2], granted: null });
    expect(describeBankers('safety', r)).toBe('Safe state. Safe sequence: P1 → P3 → P4 → P0 → P2');
  });
  it('nothing free means unsafe', () => {
    const t = traceBankers('safety', { ...BOOK, avail: [0, 0, 0] });
    expect(t.result.safe).toBe(false);
    expect(t.steps.at(-1)!.state.verdict).toBe('unsafe');
    expect(describeBankers('safety', t.result)).toContain('Unsafe');
  });
  it('a process that needs nothing can always finish', () => {
    expect(traceBankers('safety', { alloc: [[2]], max: [[2]], avail: [0] }).result).toEqual({ safe: true, order: [0], granted: null });
  });
  it('agrees with trying every order on 400 random states, and the order it returns really works', () => {
    for (let k = 0; k < 400; k++) {
      const x = randomMatrix(); const need = needOf(x);
      const r = traceBankers('safety', x).result;
      expect(r.safe, JSON.stringify(x)).toBe(safeByBruteForce(x.alloc as number[][], need, [...x.avail]));
      if (r.safe) {
        const work = [...x.avail];
        expect([...r.order].sort()).toEqual(x.alloc.map((_, i) => i));
        for (const i of r.order) { need[i].forEach((v, j) => expect(v).toBeLessThanOrEqual(work[j])); work.forEach((_, j) => { work[j] += x.alloc[i][j]; }); }
      } else expect(r.order).toEqual([]);
    }
  });
  it('the work vector only ever grows, and finished never un-finishes', () => {
    const t = traceBankers('safety', BOOK);
    let prev = [3, 3, 2]; let done = 0;
    for (const s of t.steps) {
      if (s.state.work) { s.state.work.forEach((v, j) => expect(v).toBeGreaterThanOrEqual(prev[j])); prev = [...s.state.work]; }
      const f = s.state.finish.filter(Boolean).length; expect(f).toBeGreaterThanOrEqual(done); done = f;
    }
  });
  it('the Need column is Max minus Allocation', () => {
    const s = traceBankers('safety', BOOK).steps[0].state;
    expect(s.need).toEqual([[7, 4, 3], [1, 2, 2], [6, 0, 0], [0, 1, 1], [4, 3, 1]]);
  });
});

describe('resource request', () => {
  it('P1 asks (1,0,2): granted, safe order afterwards', () => {
    const r = traceBankers('request', BOOK, { process: 1, amount: [1, 0, 2] }).result;
    expect(r.granted).toBe(true);
    expect(r.order).toEqual([1, 3, 4, 0, 2]);
  });
  it('P4 asks (3,3,0): resources are free, but the state would be unsafe', () => {
    const t = traceBankers('request', BOOK, { process: 4, amount: [3, 3, 0] });
    expect(t.result.granted).toBe(false);
    const last = t.steps.at(-1)!;
    expect(last.state.verdict).toBe('denied');
    expect(last.state.avail).toEqual([3, 3, 2]); // rolled back
    expect(last.state.alloc[4]).toEqual([0, 0, 2]);
  });
  it('asking for more than the declared need, or than is free, is denied before any pretend step', () => {
    const a = traceBankers('request', BOOK, { process: 1, amount: [5, 0, 0] });
    expect(a.steps.at(-1)!.line).toBe(LINES.overNeed);
    const b = traceBankers('request', BOOK, { process: 0, amount: [4, 0, 0] });
    expect(b.steps.at(-1)!.line).toBe(LINES.overAvail);
    expect(b.result.granted).toBe(false);
  });
  it('matches "check the limits, pretend, try every order" on 400 random requests', () => {
    for (let k = 0; k < 400; k++) {
      const x = randomMatrix(); const need = needOf(x);
      const p = rnd(x.alloc.length); const amount = x.avail.map(() => rnd(5));
      const r = traceBankers('request', x, { process: p, amount }).result;
      let expected = false;
      if (amount.every((v, j) => v <= need[p][j]) && amount.every((v, j) => v <= x.avail[j])) {
        const alloc = x.alloc.map((row) => [...row]); const n2 = need.map((row) => [...row]);
        amount.forEach((v, j) => { alloc[p][j] += v; n2[p][j] -= v; });
        expected = safeByBruteForce(alloc, n2, x.avail.map((v, j) => v - amount[j]));
      }
      expect(r.granted, JSON.stringify({ x, p, amount })).toBe(expected);
    }
  });
  it('a zero request on a safe state is granted', () => {
    expect(traceBankers('request', BOOK, { process: 0, amount: [0, 0, 0] }).result.granted).toBe(true);
  });
});

describe('input checks', () => {
  it('rejects bad matrices', () => {
    expect(() => checkMatrix({ alloc: [], max: [], avail: [1] })).toThrow('at least one process');
    expect(() => checkMatrix({ ...BOOK, max: BOOK.max.slice(1) })).toThrow('rows');
    expect(() => checkMatrix({ ...BOOK, avail: [1, 2, 3, 4] })).toThrow('resource types');
    expect(() => checkMatrix({ alloc: [[5]], max: [[3]], avail: [0] })).toThrow('more than its Max');
    expect(() => checkMatrix({ alloc: [[1, 2]], max: [[3]], avail: [0] })).toThrow('needs 1 numbers');
    expect(() => checkMatrix({ alloc: [[1]], max: [[30]], avail: [0] })).toThrow('0 to 20');
    expect(() => checkMatrix({ alloc: Array(6).fill([0]), max: Array(6).fill([1]), avail: [0] })).toThrow('At most 5');
  });
  it('rejects bad requests', () => {
    expect(() => traceBankers('request', BOOK)).toThrow('Enter a request');
    expect(() => traceBankers('request', BOOK, { process: 9, amount: [0, 0, 0] })).toThrow('0 to 4');
    expect(() => traceBankers('request', BOOK, { process: 0, amount: [0, 0] })).toThrow('3 numbers');
  });
});

describe('highlighted lines', () => {
  it('uses every named line, only real non-blank lines, and the listings fit', () => {
    const used = new Set<number | undefined>();
    const reqs = [[1, [1, 0, 2]], [4, [3, 3, 0]], [1, [5, 0, 0]], [0, [4, 0, 0]]] as const;
    for (const [p, amount] of reqs) traceBankers('request', BOOK, { process: p, amount }).steps.forEach((s) => used.add(s.line));
    traceBankers('safety', BOOK).steps.forEach((s) => used.add(s.line));
    traceBankers('safety', { ...BOOK, avail: [0, 0, 0] }).steps.forEach((s) => used.add(s.line));
    Object.entries(LINES).forEach(([name, n]) => expect(used.has(n), name).toBe(true));
    used.forEach((n) => { if (n !== undefined) expect(CODE.request[n - 1].trim()).not.toBe(''); });
    (ALGORITHM_IDS as readonly BankersId[]).forEach((id) => { CODE[id].forEach((l) => expect(l.length).toBeLessThanOrEqual(76)); expect(ALGORITHMS[id].code).toBe(CODE[id]); });
    CODE.request.forEach((l) => expect(l.length).toBeLessThanOrEqual(76));
    traceBankers('safety', BOOK).steps.forEach((s) => { if (s.line !== undefined) expect(s.line).toBeLessThanOrEqual(CODE.safety.length); });
  });
});
