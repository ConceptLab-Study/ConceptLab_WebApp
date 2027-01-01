import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * CPU scheduling: FCFS, SJF, SRTF, Priority (all four take the process list in the same form) and Round Robin.
 * One recorded run produces a Gantt chart and the usual times. Pure TypeScript.
 *
 * Tie rules (the same as the C++ listings): equal keys go to the process listed first.
 * Priority numbers: a smaller number means a higher priority.
 */
export const MAX_PROCESSES = 10;
export const MAX_ARRIVAL = 50;
export const MAX_BURST = 30;
export const MAX_QUANTUM = 30;

export type SchedId = 'fcfs' | 'sjf' | 'srtf' | 'priority' | 'rr';
export const ALGORITHM_IDS: readonly SchedId[] = ['fcfs', 'sjf', 'srtf', 'priority', 'rr'];

export interface Proc { name: string; arrival: number; burst: number; priority: number }

export const FCFS_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'VI fcfs(VI at, VI bt) {',
  '    int n = at.size(), t = 0;',
  '    VI order(n), ct(n);',
  '    iota(order.begin(), order.end(), 0);',
  '    stable_sort(order.begin(), order.end(),',
  '                [&](int a, int b) { return at[a] < at[b]; });',
  '    for (int i : order) {',
  '        t = max(t, at[i]);',
  '        t += bt[i];',
  '        ct[i] = t;',
  '    }',
  '    return ct;',
  '}',
];

export const SJF_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'VI sjf(VI at, VI bt) {',
  '    int n = at.size(), t = 0, done = 0;',
  '    VI ct(n);',
  '    vector<bool> fin(n, false);',
  '    while (done < n) {',
  '        int pick = -1;',
  '        for (int i = 0; i < n; i++)',
  '            if (!fin[i] && at[i] <= t &&',
  '                (pick == -1 || bt[i] < bt[pick]))',
  '                pick = i;',
  '        if (pick == -1) { t++; continue; }',
  '        t += bt[pick];',
  '        ct[pick] = t;',
  '        fin[pick] = true;',
  '        done++;',
  '    }',
  '    return ct;',
  '}',
];

export const SRTF_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'VI srtf(VI at, VI bt) {',
  '    int n = at.size(), t = 0, done = 0;',
  '    VI rem = bt, ct(n);',
  '    while (done < n) {',
  '        int pick = -1;',
  '        for (int i = 0; i < n; i++)',
  '            if (rem[i] > 0 && at[i] <= t &&',
  '                (pick == -1 || rem[i] < rem[pick]))',
  '                pick = i;',
  '        if (pick == -1) { t++; continue; }',
  '        rem[pick]--;',
  '        t++;',
  '        if (rem[pick] == 0) {',
  '            ct[pick] = t;',
  '            done++;',
  '        }',
  '    }',
  '    return ct;',
  '}',
];

export const PRIORITY_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'VI prio(VI at, VI bt, VI pr) {',
  '    int n = at.size(), t = 0, done = 0;',
  '    VI ct(n);',
  '    vector<bool> fin(n, false);',
  '    while (done < n) {',
  '        int pick = -1;',
  '        for (int i = 0; i < n; i++)',
  '            if (!fin[i] && at[i] <= t &&',
  '                (pick == -1 || pr[i] < pr[pick]))',
  '                pick = i;',
  '        if (pick == -1) { t++; continue; }',
  '        t += bt[pick];',
  '        ct[pick] = t;',
  '        fin[pick] = true;',
  '        done++;',
  '    }',
  '    return ct;',
  '}',
];

export const RR_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'VI roundRobin(VI at, VI bt, int q) {',
  '    int n = at.size(), t = 0, next = 0;',
  '    VI rem = bt, ct(n), order(n);',
  '    iota(order.begin(), order.end(), 0);',
  '    stable_sort(order.begin(), order.end(),',
  '                [&](int a, int b) { return at[a] < at[b]; });',
  '    queue<int> ready;',
  '    while (next < n || !ready.empty()) {',
  '        if (ready.empty() && t < at[order[next]])',
  '            t = at[order[next]];',
  '        while (next < n && at[order[next]] <= t)',
  '            ready.push(order[next++]);',
  '        int p = ready.front();',
  '        ready.pop();',
  '        int run = min(q, rem[p]);',
  '        t += run;',
  '        rem[p] -= run;',
  '        while (next < n && at[order[next]] <= t)',
  '            ready.push(order[next++]);',
  '        if (rem[p] > 0) ready.push(p);',
  '        else ct[p] = t;',
  '    }',
  '    return ct;',
  '}',
];

/** Highlighted line numbers (1-based) in the listings above. */
export const LINES: Readonly<Record<SchedId, Readonly<Record<string, number>>>> = {
  fcfs: { start: 4, pick: 9, idle: 10, run: 11, done: 14 },
  sjf: { start: 4, pick: 12, idle: 13, run: 14, done: 19 },
  srtf: { start: 4, pick: 11, idle: 12, run: 13, finish: 16, done: 20 },
  priority: { start: 4, pick: 12, idle: 13, run: 14, done: 19 },
  rr: { start: 4, idle: 12, admit: 14, pick: 15, run: 18, admitLate: 21, requeue: 22, finish: 23, done: 25 },
};

export interface Seg { pid: number | null; start: number; end: number }

export interface SchedState {
  procs: readonly Proc[];
  time: number;
  /** Colour blocks so far; neighbours of the same process are merged. pid null means the CPU was idle. */
  gantt: readonly Seg[];
  remaining: readonly number[];
  completion: readonly (number | null)[];
  /** When each process first got the CPU. */
  firstRun: readonly (number | null)[];
  /** Processes that have arrived and are waiting (or, for non-preemptive runs, about to run), in scheduling order. */
  ready: readonly number[];
  /** The process chosen or running in this step. */
  running: number | null;
  status: 'running' | 'done';
}

export interface Metric {
  name: string;
  arrival: number;
  burst: number;
  priority: number;
  completion: number;
  turnaround: number;
  waiting: number;
  response: number;
}
export interface SchedResult {
  metrics: Metric[];
  avgWaiting: number;
  avgTurnaround: number;
  avgResponse: number;
  /** Time at which the last process finished. */
  length: number;
  /** Time the CPU sat idle before that. */
  idle: number;
  gantt: Seg[];
}

/** Rounds to two decimals for display. */
export const fmt2 = (x: number): string => String(Math.round(x * 100) / 100);

/** One process per line: "arrival burst" plus "priority" for the priority policy. Throws an Error naming the line. */
export function parseProcesses(text: string, needPriority: boolean): Proc[] {
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l !== '');
  if (lines.length === 0) throw new Error('Enter at least one process');
  if (lines.length > MAX_PROCESSES) throw new RangeError(`Please use at most ${MAX_PROCESSES} processes (you entered ${lines.length})`);
  return lines.map((line, i) => {
    const name = `P${i + 1}`;
    const parts = line.split(/[\s,;]+/).filter((p) => p !== '');
    const nums = parts.map(Number);
    if (nums.some((x) => !Number.isFinite(x))) throw new Error(`${name} ("${line}"): every value must be a number`);
    if (nums.length < (needPriority ? 3 : 2)) throw new Error(`${name} ("${line}"): write ${needPriority ? '"arrival burst priority"' : '"arrival burst"'}, for example ${needPriority ? '"0 5 2"' : '"0 5"'}`);
    if (nums.length > 3) throw new Error(`${name} ("${line}"): at most three values per line (arrival, burst, priority)`);
    const [arrival, burst, priority = 0] = nums;
    if (!Number.isInteger(arrival) || arrival < 0 || arrival > MAX_ARRIVAL) throw new Error(`${name}: arrival time must be a whole number from 0 to ${MAX_ARRIVAL}`);
    if (!Number.isInteger(burst) || burst < 1 || burst > MAX_BURST) throw new Error(`${name}: burst time must be a whole number from 1 to ${MAX_BURST}`);
    if (!Number.isInteger(priority) || Math.abs(priority) > 99) throw new Error(`${name}: priority must be a whole number from -99 to 99`);
    return { name, arrival, burst, priority };
  });
}

export function traceSchedule(id: SchedId, procs: readonly Proc[], quantum = 2): ExecutionTrace<SchedState, SchedResult> {
  const n = procs.length;
  if (n === 0) throw new Error('Enter at least one process');
  if (n > MAX_PROCESSES) throw new RangeError(`More than ${MAX_PROCESSES} processes`);
  if (id === 'rr' && (!Number.isInteger(quantum) || quantum < 1 || quantum > MAX_QUANTUM)) throw new RangeError(`The time quantum must be a whole number from 1 to ${MAX_QUANTUM}`);

  const L = LINES[id];
  const rem = procs.map((p) => p.burst);
  const completion: (number | null)[] = procs.map(() => null);
  const firstRun: (number | null)[] = procs.map(() => null);
  const gantt: Seg[] = [];
  const steps: ExecutionStep<SchedState>[] = [];
  let t = 0;
  let done = 0;
  let queue: number[] = []; // Round Robin only
  const nameOf = (i: number) => procs[i].name;

  const addSeg = (pid: number | null, start: number, end: number) => {
    const last = gantt[gantt.length - 1];
    if (last && last.pid === pid && last.end === start) gantt[gantt.length - 1] = { pid, start: last.start, end };
    else gantt.push({ pid, start, end });
  };
  const key = (i: number): number => (id === 'fcfs' ? procs[i].arrival : id === 'sjf' ? procs[i].burst : id === 'srtf' ? rem[i] : procs[i].priority);
  const keyName = id === 'fcfs' ? 'arrival' : id === 'sjf' ? 'burst' : id === 'srtf' ? 'remaining' : 'priority';
  const readyList = (): number[] =>
    procs.map((_, i) => i).filter((i) => rem[i] > 0 && procs[i].arrival <= t).sort((a, b) => key(a) - key(b) || a - b);
  const snap = (line: number | undefined, action: string, explanation: string, ready: readonly number[], running: number | null, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: { procs, time: t, gantt: [...gantt], remaining: [...rem], completion: [...completion], firstRun: [...firstRun], ready: [...ready], running, status },
    });
  const list = (idx: readonly number[], withKey: boolean) => idx.map((i) => (withKey ? `${nameOf(i)} (${key(i)})` : nameOf(i))).join(', ');

  snap(L.start, 'Start at time 0', id === 'rr' ? `Round Robin gives each process the CPU for at most ${quantum} time unit${quantum === 1 ? '' : 's'} at a time, in the order they queue.` : 'Time 0. The scheduler decides which ready process gets the CPU.', [], null);

  if (id === 'rr') {
    const order = procs.map((_, i) => i).sort((a, b) => procs[a].arrival - procs[b].arrival || a - b);
    let next = 0;
    const admit = (line: number, late: boolean) => {
      const joined: number[] = [];
      while (next < n && procs[order[next]].arrival <= t) { queue.push(order[next]); joined.push(order[next]); next++; }
      if (joined.length > 0) {
        snap(line, `${list(joined, false)} ${joined.length === 1 ? 'joins' : 'join'} the queue`,
          late ? `Arrived while the last process was running, so ${joined.length === 1 ? 'it joins' : 'they join'} the queue before that process goes back.` : `${joined.length === 1 ? 'It has' : 'They have'} arrived by time ${t}.`, queue, null);
      }
    };
    while (next < n || queue.length > 0) {
      if (queue.length === 0 && t < procs[order[next]].arrival) {
        const to = procs[order[next]].arrival;
        addSeg(null, t, to);
        t = to;
        snap(L.idle, `CPU idle until time ${to}`, `Nobody is waiting, so the CPU stays idle until ${nameOf(order[next])} arrives at time ${to}.`, queue, null);
      }
      admit(L.admit, false);
      const p = queue.shift()!;
      snap(L.pick, `Take ${nameOf(p)} from the front`, `${nameOf(p)} has waited longest in the queue. It has ${rem[p]} time unit${rem[p] === 1 ? '' : 's'} left.`, queue, p);
      if (firstRun[p] === null) firstRun[p] = t;
      const run = Math.min(quantum, rem[p]);
      const from = t;
      addSeg(p, from, from + run);
      t += run;
      rem[p] -= run;
      snap(L.run, `${nameOf(p)} runs from ${from} to ${t}`, run < quantum ? `${nameOf(p)} needed only ${run} more unit${run === 1 ? '' : 's'}, less than the quantum of ${quantum}, so it finishes inside its turn.` : `${nameOf(p)} runs for a full quantum of ${quantum}.`, queue, p);
      admit(L.admitLate, true);
      if (rem[p] > 0) {
        queue.push(p);
        snap(L.requeue, `${nameOf(p)} goes to the back`, `${nameOf(p)} still needs ${rem[p]} time unit${rem[p] === 1 ? '' : 's'}, so it waits at the end of the queue for its next turn.`, queue, null);
      } else {
        completion[p] = t;
        done++;
        snap(L.finish, `${nameOf(p)} finishes at time ${t}`, `${nameOf(p)} has no time left and leaves the system.`, queue, null);
      }
    }
  } else {
    const preemptive = id === 'srtf';
    while (done < n) {
      const ready = readyList();
      if (ready.length === 0) {
        const to = Math.min(...procs.map((p, i) => (rem[i] > 0 ? p.arrival : Infinity)));
        addSeg(null, t, to);
        t = to;
        snap(L.idle, `CPU idle until time ${to}`, `No process has arrived yet, so the CPU is idle until time ${to}.`, [], null);
        continue;
      }
      const p = ready[0];
      const why: Record<string, string> = {
        arrival: 'First Come First Served picks the process that arrived first',
        burst: 'Shortest Job First picks the shortest burst time',
        remaining: 'Shortest Remaining Time First picks the least time left',
        priority: 'Priority scheduling picks the smallest priority number (the highest priority)',
      };
      const tie = ready.length > 1 && ready.some((o) => o !== p && key(o) === key(p)) ? ' A tie goes to the process listed first.' : '';
      snap(L.pick, `Pick ${nameOf(p)}`, `Waiting at time ${t}: ${list(ready, id !== 'fcfs')}${id !== 'fcfs' ? ` (${keyName} in brackets)` : ''}. ${why[keyName]}: ${nameOf(p)}.${tie}`, ready, p);
      if (firstRun[p] === null) firstRun[p] = t;
      let run = rem[p];
      let cut = '';
      if (preemptive) {
        const nextArrival = Math.min(...procs.map((q, i) => (rem[i] > 0 && q.arrival > t ? q.arrival : Infinity)));
        if (nextArrival - t < run) { run = nextArrival - t; cut = ` until a new process arrives at time ${nextArrival}, when the choice is made again`; }
      }
      const from = t;
      addSeg(p, from, from + run);
      t += run;
      rem[p] -= run;
      const finished = rem[p] === 0;
      if (finished) { completion[p] = t; done++; }
      snap(
        finished && L.finish ? L.finish : L.run,
        `${nameOf(p)} runs from ${from} to ${t}`,
        finished ? `${nameOf(p)} runs ${run} unit${run === 1 ? '' : 's'} and finishes at time ${t}.` : `${nameOf(p)} runs ${run} unit${run === 1 ? '' : 's'}${cut}. It still needs ${rem[p]}.`,
        readyList(), p,
      );
    }
  }

  const metrics: Metric[] = procs.map((p, i) => {
    const c = completion[i]!;
    return { name: p.name, arrival: p.arrival, burst: p.burst, priority: p.priority, completion: c, turnaround: c - p.arrival, waiting: c - p.arrival - p.burst, response: firstRun[i]! - p.arrival };
  });
  const avg = (f: (m: Metric) => number) => metrics.reduce((s, m) => s + f(m), 0) / n;
  const result: SchedResult = {
    metrics,
    avgWaiting: avg((m) => m.waiting),
    avgTurnaround: avg((m) => m.turnaround),
    avgResponse: avg((m) => m.response),
    length: t,
    idle: gantt.filter((g) => g.pid === null).reduce((s, g) => s + g.end - g.start, 0),
    gantt: [...gantt],
  };
  snap(L.done, 'All processes finished', `The last process finished at time ${t}. Average waiting time ${fmt2(result.avgWaiting)}, average turnaround time ${fmt2(result.avgTurnaround)}.`, [], null, 'done');
  return { steps, result };
}

export const describeSchedule = (r: SchedResult): string =>
  `Average waiting time ${fmt2(r.avgWaiting)}, average turnaround time ${fmt2(r.avgTurnaround)}, average response time ${fmt2(r.avgResponse)}`;

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  code: readonly string[];
  preemptive: boolean;
}

export const ALGORITHMS: Readonly<Record<SchedId, AlgorithmInfo>> = {
  fcfs: {
    name: 'FCFS',
    summary: 'First Come First Served: processes run to completion in the order they arrive. Simple and fair, but one long process makes everyone behind it wait (the convoy effect).',
    rule: 'Run the process that arrived first, to the end. Never preempt.',
    shortcut: 'Completion time of each process = start + burst. Waiting = completion − arrival − burst.',
    mistake: 'Forgetting idle time: if the next process has not arrived yet, the CPU waits and the clock jumps to its arrival time.',
    time: 'O(n log n) to sort by arrival',
    code: FCFS_CODE,
    preemptive: false,
  },
  sjf: {
    name: 'SJF',
    summary: 'Shortest Job First (non-preemptive): when the CPU is free, run the waiting process with the shortest burst time, to the end. It gives the smallest average waiting time of any non-preemptive policy.',
    rule: 'Among processes that have already arrived, pick the smallest burst time. Equal bursts: the one listed first.',
    shortcut: 'Only look at processes with arrival ≤ the current time. A short job that has not arrived yet cannot be chosen.',
    mistake: 'Picking the shortest job overall instead of the shortest job that has arrived. Long jobs can starve.',
    time: 'O(n²)',
    code: SJF_CODE,
    preemptive: false,
  },
  srtf: {
    name: 'SRTF',
    summary: 'Shortest Remaining Time First, the preemptive version of SJF: whenever a process arrives, the one with the least time left gets the CPU, even if that interrupts the running process.',
    rule: 'At every moment run the arrived process with the smallest remaining time. A new arrival with less time left than the running one preempts it.',
    shortcut: 'Decisions only change when a process arrives or finishes, so check the remaining times at those moments only.',
    mistake: 'Comparing a new arrival\'s full burst with the running process\'s original burst. Compare with its remaining time.',
    time: 'O(n²)',
    code: SRTF_CODE,
    preemptive: true,
  },
  priority: {
    name: 'Priority',
    summary: 'Non-preemptive priority scheduling: when the CPU is free, run the waiting process with the best priority. Here a smaller number means a higher priority.',
    rule: 'Among processes that have arrived, pick the smallest priority number. Equal priorities: the one listed first.',
    shortcut: 'Read the numbers carefully: priority 1 beats priority 5. Some books use the opposite rule, so check your question.',
    mistake: 'Treating a larger number as higher priority. Low-priority processes can starve without aging.',
    time: 'O(n²)',
    code: PRIORITY_CODE,
    preemptive: false,
  },
  rr: {
    name: 'Round Robin',
    summary: 'Each process gets the CPU for at most one time quantum, then goes to the back of the queue. Fair and good for response time, at the cost of more switching.',
    rule: 'Take the front process, run it for min(quantum, remaining), then admit new arrivals and put it at the back if it is not finished.',
    shortcut: 'Processes that arrive during a turn join the queue before the interrupted process does.',
    mistake: 'Putting the interrupted process back before the new arrivals, or giving a finished process another turn.',
    time: 'O(total burst time)',
    code: RR_CODE,
    preemptive: true,
  },
};
