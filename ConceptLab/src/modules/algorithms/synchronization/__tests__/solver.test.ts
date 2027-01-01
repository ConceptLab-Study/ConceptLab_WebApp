import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, CODE, LINES, describeSync, parseSchedule, traceSync, type SyncId } from '../solver';

let seed = 11;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };

describe('parseSchedule', () => {
  it('reads names, repeats and separators', () => {
    expect(parseSchedule('P*3, C p', 'prodcons')).toEqual([0, 0, 0, 1, 0]);
    expect(parseSchedule('0 2*2;1', 'philosophers', 3)).toEqual([0, 2, 2, 1]);
  });
  it('rejects bad tokens with clear messages', () => {
    expect(() => parseSchedule('', 'prodcons')).toThrow('Write a schedule');
    expect(() => parseSchedule('X', 'prodcons')).toThrow('producer');
    expect(() => parseSchedule('5', 'philosophers', 5)).toThrow('0 to 4');
    expect(() => parseSchedule('P*0', 'prodcons')).toThrow('repeat count');
    expect(() => parseSchedule('P*81', 'prodcons')).toThrow('repeat count');
    expect(() => parseSchedule('P*50 P*50', 'prodcons')).toThrow('At most 80');
    expect(() => parseSchedule('P-3', 'prodcons')).toThrow('not a thread name');
  });
});

describe('producer and consumer', () => {
  it('fills the buffer, blocks the producer, and wakes it when the consumer takes an item', () => {
    const t = traceSync('prodcons', { buffer: 3 }, parseSchedule('P*20 C*5', 'prodcons'));
    expect(t.result).toMatchObject({ deadlock: false, produced: 3, consumed: 1, items: 2 });
    const full = t.steps[16].state;
    expect(full.threads[0].status).toBe('blocked');
    expect(full.threads[0].blockedOn).toBe('empty');
    expect(full.buffer).toEqual({ capacity: 3, items: 3 });
    expect(t.steps[t.steps.length - 1].state.threads[0].status).toBe('ready');
  });
  it('a consumer that runs first blocks on full until the producer signals', () => {
    const t = traceSync('prodcons', { buffer: 3 }, parseSchedule('C*3 P*5 C*5', 'prodcons'));
    expect(t.steps[1].state.threads[1].blockedOn).toBe('full');
    expect(t.steps[3].explanation).toContain('does nothing');
    expect(t.result).toMatchObject({ produced: 1, consumed: 1, items: 0 });
  });
  it('keeps its invariants on 500 random schedules', () => {
    for (let c = 0; c < 500; c++) {
      const cap = 1 + rnd(5);
      const sched = Array.from({ length: 1 + rnd(80) }, () => rnd(2));
      const t = traceSync('prodcons', { buffer: cap }, sched);
      expect(t.result.deadlock).toBe(false);
      for (const s of t.steps) {
        const b = s.state.buffer!;
        expect(b.items).toBeGreaterThanOrEqual(0);
        expect(b.items).toBeLessThanOrEqual(cap);
        const v = Object.fromEntries(s.state.sems.map((m) => [m.name, m.value]));
        expect(v.empty).toBeGreaterThanOrEqual(0); expect(v.full).toBeGreaterThanOrEqual(0); expect(v.mutex).toBeGreaterThanOrEqual(0);
        expect(v.mutex).toBeLessThanOrEqual(1);
        expect(v.empty + v.full).toBeLessThanOrEqual(cap);
        // A thread is blocked exactly when it is in a semaphore queue.
        for (const th of s.state.threads) {
          const queued = s.state.sems.filter((m) => m.queue.includes(th.name)).length;
          expect(queued).toBe(th.status === 'blocked' ? 1 : 0);
        }
      }
      expect(t.result.produced - t.result.consumed).toBe(t.result.items);
    }
  });
  it('lets only one thread be inside the buffer code at a time', () => {
    for (let c = 0; c < 300; c++) {
      const t = traceSync('prodcons', { buffer: 1 + rnd(5) }, Array.from({ length: 80 }, () => rnd(2)));
      for (const s of t.steps) {
        // Inside means: has passed wait(mutex) and not yet signal(mutex), i.e. next is put/take or mutex.signal.
        const inside = s.state.threads.filter((th) => ['put item in buffer', 'take item from buffer'].includes(th.next) || (th.next === 'mutex.signal()'));
        expect(inside.length).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('dining philosophers', () => {
  it('the classic schedule deadlocks and the trace stops there', () => {
    const t = traceSync('philosophers', { philosophers: 5 }, parseSchedule('0 1 2 3 4 0 1 2 3 4', 'philosophers', 5));
    expect(t.result.deadlock).toBe(true);
    const end = t.steps[t.steps.length - 1];
    expect(end.state.verdict).toBe('deadlock');
    expect(end.state.threads.every((th) => th.status === 'blocked' && th.holds.length === 1)).toBe(true);
    expect(describeSync('philosophers', t.result)).toContain('Deadlock');
  });
  it('ordered forks avoid the same deadlock', () => {
    const t = traceSync('ordered', { philosophers: 5 }, parseSchedule('0 1 2 3 4 0 1 2 3 4 3*4 2*4 1*4', 'ordered', 5));
    expect(t.result.deadlock).toBe(false);
    expect(t.result.meals.reduce((a, b) => a + b, 0)).toBe(3);
  });
  it('a lone philosopher eats and puts the forks back', () => {
    const t = traceSync('philosophers', { philosophers: 3 }, parseSchedule('0*5', 'philosophers', 3));
    expect(t.result.meals).toEqual([1, 0, 0]);
    expect(t.steps[t.steps.length - 1].state.sems.map((s) => s.value)).toEqual([1, 1, 1]);
  });
  it('ordered forks never deadlock, and no fork is held by two philosophers, on random schedules', () => {
    for (let c = 0; c < 400; c++) {
      const n = 3 + rnd(3);
      const t = traceSync('ordered', { philosophers: n }, Array.from({ length: 80 }, () => rnd(n)));
      expect(t.result.deadlock).toBe(false);
      for (const s of t.steps) {
        const held = s.state.threads.flatMap((th) => th.holds);
        expect(new Set(held).size).toBe(held.length);
        for (const sem of s.state.sems) expect(held.includes(sem.name)).toBe(sem.value === 0);
      }
    }
  });
  it('the naive version deadlocks only when every philosopher holds exactly one fork', () => {
    let deadlocks = 0;
    for (let c = 0; c < 600; c++) {
      const n = 3 + rnd(3);
      const t = traceSync('philosophers', { philosophers: n }, Array.from({ length: 80 }, () => rnd(n)));
      const end = t.steps[t.steps.length - 1].state;
      if (t.result.deadlock) {
        deadlocks++;
        expect(end.threads.every((th) => th.holds.length === 1 && th.status === 'blocked')).toBe(true);
        expect(end.sems.every((s) => s.value === 0)).toBe(true);
      } else {
        expect(end.threads.some((th) => th.status !== 'blocked')).toBe(true);
      }
    }
    expect(deadlocks).toBeGreaterThan(20);
    expect(deadlocks).toBeLessThan(600);
  });
});

describe('listings and limits', () => {
  it('lines exist, are short, and every named line is used by some step', () => {
    const used: Record<SyncId, Set<number>> = { prodcons: new Set(), philosophers: new Set(), ordered: new Set() };
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length).toBeLessThanOrEqual(66);
      const n = 4;
      const t = traceSync(id, { buffer: 2, philosophers: n }, Array.from({ length: 80 }, (_, i) => (id === 'prodcons' ? [0, 0, 0, 0, 0, 1, 1, 1, 1, 1][i % 10] : [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3][i % 20])));
      for (const s of t.steps) if (s.line) used[id].add(s.line);
    }
    const named: Record<SyncId, number[]> = { prodcons: Object.values(LINES.prodcons), philosophers: Object.values(LINES.philosophers), ordered: Object.values(LINES.ordered) };
    for (const id of ALGORITHM_IDS) for (const n of named[id]) { expect(CODE[id][n - 1].trim()).not.toBe(''); expect(used[id].has(n)).toBe(true); }
  });
  it('rejects bad configuration', () => {
    expect(() => traceSync('prodcons', { buffer: 0 }, [0])).toThrow('1 to 5');
    expect(() => traceSync('philosophers', { philosophers: 2 }, [0])).toThrow('3 to 5');
    expect(() => traceSync('philosophers', { philosophers: 3 }, [3])).toThrow('does not exist');
    expect(() => traceSync('prodcons', { buffer: 2 }, [])).toThrow('Write a schedule');
  });
});
