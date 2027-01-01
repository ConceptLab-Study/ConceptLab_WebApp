import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, FCFS_CODE, LINES, MAX_ARRIVAL, MAX_BURST, MAX_PROCESSES, PRIORITY_CODE, RR_CODE, SJF_CODE, SRTF_CODE,
  describeSchedule, fmt2, parseProcesses, traceSchedule, type Proc, type SchedId,
} from '../solver';

const procs = (rows: number[][]): Proc[] => rows.map(([arrival, burst, priority = 0], i) => ({ name: `P${i + 1}`, arrival, burst, priority }));
const completions = (id: SchedId, rows: number[][], q = 2) => traceSchedule(id, procs(rows), q).result.metrics.map((m) => m.completion);

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A one-time-unit-at-a-time simulator, written differently from the real one, with the same tie rules. */
function reference(id: SchedId, rows: number[][], q: number): number[] {
  const n = rows.length;
  const at = rows.map((r) => r[0]);
  const bt = rows.map((r) => r[1]);
  const pr = rows.map((r) => r[2] ?? 0);
  const rem = [...bt];
  const ct: number[] = Array(n).fill(0);
  let t = 0;
  let done = 0;
  if (id === 'rr') {
    const queue: number[] = [];
    const added = new Set<number>();
    const admit = () => {
      [...Array(n).keys()].filter((i) => !added.has(i) && at[i] <= t).sort((a, b) => at[a] - at[b] || a - b).forEach((i) => { added.add(i); queue.push(i); });
    };
    while (done < n) {
      admit();
      if (queue.length === 0) { t++; continue; }
      const p = queue.shift()!;
      const run = Math.min(q, rem[p]);
      for (let k = 0; k < run; k++) { t++; rem[p]--; if (k < run - 1) admit(); }
      admit();
      if (rem[p] > 0) queue.push(p);
      else { ct[p] = t; done++; }
    }
    return ct;
  }
  const key = (i: number) => (id === 'fcfs' ? at[i] : id === 'sjf' ? bt[i] : id === 'srtf' ? rem[i] : pr[i]);
  while (done < n) {
    let pick = -1;
    for (let i = 0; i < n; i++) if (rem[i] > 0 && at[i] <= t && (pick === -1 || key(i) < key(pick))) pick = i;
    if (pick === -1) { t++; continue; }
    if (id === 'srtf') {
      rem[pick]--;
      t++;
    } else {
      t += rem[pick];
      rem[pick] = 0;
    }
    if (rem[pick] === 0) { ct[pick] = t; done++; }
  }
  return ct;
}

describe('textbook results', () => {
  it('FCFS convoy effect: waiting 0, 23, 25 and average 16', () => {
    const t = traceSchedule('fcfs', procs([[0, 24], [1, 3], [2, 3]]));
    expect(t.result.metrics.map((m) => m.completion)).toEqual([24, 27, 30]);
    expect(t.result.metrics.map((m) => m.waiting)).toEqual([0, 23, 25]);
    expect(t.result.avgWaiting).toBe(16);
    expect(t.result.avgTurnaround).toBeCloseTo(26, 10);
  });
  it('SJF with equal arrivals runs shortest first: P4, P1, P3, P2, average waiting 7', () => {
    const t = traceSchedule('sjf', procs([[0, 6], [0, 8], [0, 7], [0, 3]]));
    expect(t.result.metrics.map((m) => m.waiting)).toEqual([3, 16, 9, 0]);
    expect(t.result.avgWaiting).toBe(7);
    expect(t.result.gantt.map((g) => g.pid)).toEqual([3, 0, 2, 1]);
  });
  it('SRTF preempts: completion 17, 5, 26, 10 and average waiting 6.5', () => {
    const rows = [[0, 8], [1, 4], [2, 9], [3, 5]];
    const t = traceSchedule('srtf', procs(rows));
    expect(t.result.metrics.map((m) => m.completion)).toEqual([17, 5, 26, 10]);
    expect(t.result.avgWaiting).toBe(6.5);
    expect(t.result.gantt.map((g) => [g.pid, g.start, g.end])).toEqual([[0, 0, 1], [1, 1, 5], [3, 5, 10], [0, 10, 17], [2, 17, 26]]);
    // non-preemptive SJF on the same input is worse (7.75), which is the point of preemption
    expect(traceSchedule('sjf', procs(rows)).result.avgWaiting).toBe(7.75);
  });
  it('priority (smaller number first) gives average waiting 8.2', () => {
    const t = traceSchedule('priority', procs([[0, 10, 3], [0, 1, 1], [0, 2, 4], [0, 1, 5], [0, 5, 2]]));
    expect(t.result.metrics.map((m) => m.waiting)).toEqual([6, 0, 16, 18, 1]);
    expect(t.result.avgWaiting).toBe(8.2);
    expect(t.result.gantt.map((g) => g.pid)).toEqual([1, 4, 0, 2, 3]);
  });
  it('Round Robin with quantum 4: completion 30, 7, 10 and average waiting 5.67', () => {
    const t = traceSchedule('rr', procs([[0, 24], [0, 3], [0, 3]]), 4);
    expect(t.result.metrics.map((m) => m.completion)).toEqual([30, 7, 10]);
    expect(t.result.metrics.map((m) => m.waiting)).toEqual([6, 4, 7]);
    expect(fmt2(t.result.avgWaiting)).toBe('5.67');
    expect(t.result.metrics.map((m) => m.response)).toEqual([0, 4, 7]);
  });
  it('Round Robin queues new arrivals before the process that was interrupted', () => {
    // P1 runs 0-2 and P2 arrives at 1, P3 arrives at 2: P2 and P3 both join before P1 goes back
    const t = traceSchedule('rr', procs([[0, 5], [1, 3], [2, 1]]), 2);
    expect(t.result.gantt.map((g) => g.pid)).toEqual([0, 1, 2, 0, 1, 0]);
    expect(t.result.metrics.map((m) => m.completion)).toEqual([9, 8, 5]);
  });
});

describe('every policy against a unit-by-unit reference (1500 random process sets)', () => {
  it.each(ALGORITHM_IDS)('%s', (id) => {
    const r = rng(1000 + id.length);
    for (let i = 0; i < 300; i++) {
      const rows = Array.from({ length: 1 + Math.floor(r() * 6) }, () => [Math.floor(r() * 13), 1 + Math.floor(r() * 9), Math.floor(r() * 5)]);
      const q = 1 + Math.floor(r() * 5);
      expect(completions(id, rows, q), JSON.stringify([rows, q])).toEqual(reference(id, rows, q));
    }
  });
});

describe('properties of every run', () => {
  const cases: number[][][] = [
    [[0, 5, 2], [1, 3, 1], [2, 8, 3], [3, 6, 2]],
    [[3, 4, 1], [10, 2, 2]],
    [[0, 1, 0]],
    [[5, 5, 5], [5, 5, 5], [5, 5, 5]],
    [[0, 30, 1], [0, 30, 1], [50, 30, 1]],
  ];
  it.each(ALGORITHM_IDS)('%s: the Gantt chart is contiguous and each process gets exactly its burst', (id) => {
    for (const rows of cases) {
      const res = traceSchedule(id, procs(rows), 3).result;
      expect(res.gantt[0].start).toBe(0);
      res.gantt.forEach((g, i) => {
        expect(g.end).toBeGreaterThan(g.start);
        if (i > 0) expect(g.start).toBe(res.gantt[i - 1].end);
      });
      expect(res.gantt.at(-1)!.end).toBe(res.length);
      rows.forEach(([arrival, burst], p) => {
        const ran = res.gantt.filter((g) => g.pid === p);
        expect(ran.reduce((s, g) => s + g.end - g.start, 0)).toBe(burst);
        expect(Math.min(...ran.map((g) => g.start))).toBeGreaterThanOrEqual(arrival);
      });
      res.metrics.forEach((m) => {
        expect(m.turnaround).toBe(m.completion - m.arrival);
        expect(m.waiting).toBe(m.turnaround - m.burst);
        expect(m.waiting).toBeGreaterThanOrEqual(0);
        expect(m.response).toBeGreaterThanOrEqual(0);
        expect(m.response).toBeLessThanOrEqual(m.waiting);
      });
      expect(res.idle).toBe(res.length - rows.reduce((s, r) => s + r[1], 0));
    }
  });
  it('the CPU idles until the first arrival and across gaps', () => {
    const res = traceSchedule('fcfs', procs([[2, 3], [10, 2]])).result;
    expect(res.gantt).toEqual([{ pid: null, start: 0, end: 2 }, { pid: 0, start: 2, end: 5 }, { pid: null, start: 5, end: 10 }, { pid: 1, start: 10, end: 12 }]);
    expect(res.idle).toBe(7);
  });
  it('equal keys go to the process listed first', () => {
    expect(traceSchedule('sjf', procs([[0, 4], [0, 4], [0, 4]])).result.gantt.map((g) => g.pid)).toEqual([0, 1, 2]);
    expect(traceSchedule('priority', procs([[0, 4, 1], [0, 2, 1]])).result.gantt.map((g) => g.pid)).toEqual([0, 1]);
  });
  it('FCFS lists later arrivals after earlier ones even when written first', () => {
    expect(traceSchedule('fcfs', procs([[5, 2], [0, 2]])).result.gantt.filter((g) => g.pid !== null).map((g) => g.pid)).toEqual([1, 0]);
  });
  it('SRTF is never worse than SJF for average waiting time (random sets)', () => {
    const r = rng(77);
    for (let i = 0; i < 200; i++) {
      const rows = Array.from({ length: 1 + Math.floor(r() * 6) }, () => [Math.floor(r() * 10), 1 + Math.floor(r() * 9), 0]);
      expect(traceSchedule('srtf', procs(rows)).result.avgWaiting).toBeLessThanOrEqual(traceSchedule('sjf', procs(rows)).result.avgWaiting + 1e-9);
    }
  });
  it('a quantum of at least the longest burst makes Round Robin behave like FCFS', () => {
    const rows = [[0, 5], [1, 3], [2, 8], [3, 2]];
    expect(completions('rr', rows, 30)).toEqual(completions('fcfs', rows));
  });
});

describe('trace', () => {
  it('records the decision, then the run, for each process', () => {
    const t = traceSchedule('sjf', procs([[0, 6], [0, 3]]));
    expect(t.steps.map((s) => s.action)).toEqual(['Start at time 0', 'Pick P2', 'P2 runs from 0 to 3', 'Pick P1', 'P1 runs from 3 to 9', 'All processes finished']);
    expect(t.steps[1].state).toMatchObject({ running: 1, ready: [1, 0] });
    expect(t.steps[1].explanation).toContain('Shortest Job First');
    expect(t.steps[2].state).toMatchObject({ time: 3, completion: [null, 3], remaining: [6, 0] });
    expect(t.steps.at(-1)!.state.status).toBe('done');
  });
  it('SRTF cuts a run where a new process arrives and decides again', () => {
    const t = traceSchedule('srtf', procs([[0, 8], [1, 4]]));
    expect(t.steps[2].action).toBe('P1 runs from 0 to 1');
    expect(t.steps[2].explanation).toContain('until a new process arrives at time 1');
    expect(t.steps[3].action).toBe('Pick P2');
  });
  it('Round Robin steps through pick, run, requeue or finish', () => {
    const t = traceSchedule('rr', procs([[0, 3]]), 2);
    expect(t.steps.map((s) => s.action)).toEqual(['Start at time 0', 'P1 joins the queue', 'Take P1 from the front', 'P1 runs from 0 to 2', 'P1 goes to the back', 'Take P1 from the front', 'P1 runs from 2 to 3', 'P1 finishes at time 3', 'All processes finished']);
  });
  it('gives each step its own snapshot', () => {
    const t = traceSchedule('fcfs', procs([[0, 2], [1, 2]]));
    const g = t.steps.map((s) => s.state.gantt);
    expect(new Set(g).size).toBe(g.length);
    expect(t.steps[0].state.gantt).toEqual([]);
  });
});

describe('input', () => {
  it('parses one process per line, with commas or spaces', () => {
    expect(parseProcesses('0 5\n1, 3\n\n 2 4 ', false)).toEqual(procs([[0, 5, 0], [1, 3, 0], [2, 4, 0]]));
    expect(parseProcesses('0 5 2', true)[0].priority).toBe(2);
    expect(parseProcesses('0 5 2', false)[0].priority).toBe(2); // a third value is accepted and ignored
  });
  it('explains what is wrong, naming the process', () => {
    expect(() => parseProcesses('', false)).toThrow(/at least one process/);
    expect(() => parseProcesses('0', false)).toThrow(/P1 \("0"\): write "arrival burst"/);
    expect(() => parseProcesses('0 5', true)).toThrow(/write "arrival burst priority"/);
    expect(() => parseProcesses('0 5 1 9', true)).toThrow(/at most three values/);
    expect(() => parseProcesses('0 x', false)).toThrow(/P1.*every value must be a number/);
    expect(() => parseProcesses('0 5\n-1 3', false)).toThrow(new RegExp(`P2: arrival time must be a whole number from 0 to ${MAX_ARRIVAL}`));
    expect(() => parseProcesses('0 0', false)).toThrow(new RegExp(`burst time must be a whole number from 1 to ${MAX_BURST}`));
    expect(() => parseProcesses('0 2.5', false)).toThrow(/burst time/);
    expect(() => parseProcesses(`0 ${MAX_BURST + 1}`, false)).toThrow(/burst time/);
    expect(() => parseProcesses('0 5 100', true)).toThrow(/priority must be/);
    expect(() => parseProcesses(Array(MAX_PROCESSES + 1).fill('0 1').join('\n'), false)).toThrow(RangeError);
  });
  it('rejects a bad quantum and an empty list', () => {
    expect(() => traceSchedule('rr', procs([[0, 3]]), 0)).toThrow(/time quantum/);
    expect(() => traceSchedule('rr', procs([[0, 3]]), 1.5)).toThrow(RangeError);
    expect(() => traceSchedule('fcfs', [])).toThrow();
  });
  it('words the answer', () => {
    expect(describeSchedule(traceSchedule('fcfs', procs([[0, 24], [1, 3], [2, 3]])).result)).toBe('Average waiting time 16, average turnaround time 26, average response time 16');
    expect(fmt2(2 / 3)).toBe('0.67');
    expect(fmt2(5)).toBe('5');
  });
});

describe('registry and listings', () => {
  it('highlights meaningful, non-blank lines of each listing', () => {
    const code: Record<SchedId, readonly string[]> = { fcfs: FCFS_CODE, sjf: SJF_CODE, srtf: SRTF_CODE, priority: PRIORITY_CODE, rr: RR_CODE };
    const sets = [[[0, 4, 1], [2, 3, 2], [3, 5, 1]], [[3, 4, 1], [12, 2, 2], [12, 1, 3]], [[0, 7, 2], [1, 2, 1], [2, 4, 3], [4, 1, 0]], [[0, 1, 1]]];
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const rows of sets) for (const q of [1, 2, 5]) for (const s of traceSchedule(id, procs(rows), q).steps) if (s.line !== undefined) seen.add(s.line);
      for (const n of seen) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(code[id].length);
        expect(code[id][n - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*|)$/);
      }
      // every named line constant is used by at least one step in the sample runs
      for (const [name, line] of Object.entries(LINES[id])) if (name !== 'idle' && name !== 'admitLate') expect(seen.has(line), `${id} ${name}`).toBe(true);
    }
  });
  it('marks the preemptive policies', () => {
    expect(ALGORITHM_IDS.filter((id) => ALGORITHMS[id].preemptive)).toEqual(['srtf', 'rr']);
  });
});
