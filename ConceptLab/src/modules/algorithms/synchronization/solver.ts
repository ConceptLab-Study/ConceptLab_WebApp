import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Synchronization with semaphores: the bounded buffer (producer and consumer) and the dining philosophers, with a
 * schedule you choose. Each schedule token lets one thread run ONE instruction. A thread that has to wait on a
 * semaphore with value 0 joins that semaphore's queue and is blocked until another thread signals it (a signal wakes
 * the first waiter in the queue, handing the unit over). If every thread is blocked the run ends in deadlock.
 * Pure TypeScript and deterministic: the same schedule always gives the same trace.
 */
export type SyncId = 'prodcons' | 'philosophers' | 'ordered';
export const ALGORITHM_IDS: readonly SyncId[] = ['prodcons', 'philosophers', 'ordered'];
export const LIMITS = { minBuffer: 1, maxBuffer: 5, minPhilosophers: 3, maxPhilosophers: 5, maxSteps: 80 } as const;

export const PRODCONS_CODE: readonly string[] = [
  'Semaphore empty(N), full(0), mutex(1);',
  'int buffer[N], in = 0, out = 0;',
  '',
  'void producer() {',
  '    while (true) {',
  '        int item = produce();',
  '        empty.wait();',
  '        mutex.wait();',
  '        buffer[in] = item;',
  '        in = (in + 1) % N;',
  '        mutex.signal();',
  '        full.signal();',
  '    }',
  '}',
  '',
  'void consumer() {',
  '    while (true) {',
  '        full.wait();',
  '        mutex.wait();',
  '        int item = buffer[out];',
  '        out = (out + 1) % N;',
  '        mutex.signal();',
  '        empty.signal();',
  '        consume(item);',
  '    }',
  '}',
];
export const PHILOSOPHERS_CODE: readonly string[] = [
  'Semaphore fork[N];          // each starts at 1',
  '',
  'void philosopher(int i) {',
  '    while (true) {',
  '        think();',
  '        fork[i].wait();',
  '        fork[(i + 1) % N].wait();',
  '        eat();',
  '        fork[i].signal();',
  '        fork[(i + 1) % N].signal();',
  '    }',
  '}',
];
export const ORDERED_CODE: readonly string[] = [
  'Semaphore fork[N];          // each starts at 1',
  '',
  'void philosopher(int i) {',
  '    int first = min(i, (i + 1) % N);',
  '    int second = max(i, (i + 1) % N);',
  '    while (true) {',
  '        think();',
  '        fork[first].wait();',
  '        fork[second].wait();',
  '        eat();',
  '        fork[first].signal();',
  '        fork[second].signal();',
  '    }',
  '}',
];
export const CODE: Readonly<Record<SyncId, readonly string[]>> = { prodcons: PRODCONS_CODE, philosophers: PHILOSOPHERS_CODE, ordered: ORDERED_CODE };

/** Line number of the nth (1-based) listing line containing the text. */
const lineOf = (code: readonly string[], text: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(text) && ++seen === nth) return i + 1;
  throw new Error(`line "${text}" not found`);
};
export const LINES = {
  prodcons: {
    pWaitEmpty: lineOf(PRODCONS_CODE, 'empty.wait();'), pWaitMutex: lineOf(PRODCONS_CODE, 'mutex.wait();', 1), put: lineOf(PRODCONS_CODE, 'buffer[in] = item;'),
    pSignalMutex: lineOf(PRODCONS_CODE, 'mutex.signal();', 1), pSignalFull: lineOf(PRODCONS_CODE, 'full.signal();'),
    cWaitFull: lineOf(PRODCONS_CODE, 'full.wait();'), cWaitMutex: lineOf(PRODCONS_CODE, 'mutex.wait();', 2), take: lineOf(PRODCONS_CODE, 'int item = buffer[out];'),
    cSignalMutex: lineOf(PRODCONS_CODE, 'mutex.signal();', 2), cSignalEmpty: lineOf(PRODCONS_CODE, 'empty.signal();'),
  },
  philosophers: {
    waitFirst: lineOf(PHILOSOPHERS_CODE, 'fork[i].wait();'), waitSecond: lineOf(PHILOSOPHERS_CODE, 'fork[(i + 1) % N].wait();'), eat: lineOf(PHILOSOPHERS_CODE, 'eat();'),
    signalFirst: lineOf(PHILOSOPHERS_CODE, 'fork[i].signal();'), signalSecond: lineOf(PHILOSOPHERS_CODE, 'fork[(i + 1) % N].signal();'),
  },
  ordered: {
    waitFirst: lineOf(ORDERED_CODE, 'fork[first].wait();'), waitSecond: lineOf(ORDERED_CODE, 'fork[second].wait();'), eat: lineOf(ORDERED_CODE, 'eat();'),
    signalFirst: lineOf(ORDERED_CODE, 'fork[first].signal();'), signalSecond: lineOf(ORDERED_CODE, 'fork[second].signal();'),
  },
} as const;

interface Instr { kind: 'wait' | 'signal' | 'work'; sem: number; tag?: 'put' | 'take' | 'eat'; line: number; text: string }

export interface SyncThread { name: string; next: string; status: 'ready' | 'blocked' | 'eating'; blockedOn: string | null; holds: readonly string[] }
export interface SyncSem { name: string; value: number; queue: readonly string[] }
export interface SyncState {
  threads: readonly SyncThread[];
  sems: readonly SyncSem[];
  buffer: { capacity: number; items: number } | null;
  meals: readonly number[];
  current: number | null;
  position: number;
  total: number;
  verdict: 'running' | 'deadlock' | 'finished';
  status: 'running' | 'done';
}
export interface SyncResult { deadlock: boolean; produced: number; consumed: number; items: number; meals: readonly number[]; blockedTokens: number }

export interface Config { buffer?: number; philosophers?: number }

/** Reads a schedule such as "P*5 C P" or "0 1 2*3": one thread per token, `*k` repeats it k times. */
export function parseSchedule(text: string, id: SyncId, philosophers = 5): number[] {
  const out: number[] = [];
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) throw new Error('Write a schedule: the order in which threads run, one step each');
  for (const tok of tokens) {
    const m = /^([A-Za-z0-9]+)(?:\*(\d+))?$/.exec(tok);
    if (!m) throw new Error(`"${tok}" is not a thread name, for example P, C, 3 or P*5`);
    const reps = m[2] === undefined ? 1 : Number(m[2]);
    if (reps < 1 || reps > LIMITS.maxSteps) throw new RangeError(`A repeat count must be from 1 to ${LIMITS.maxSteps}`);
    let t: number;
    if (id === 'prodcons') {
      const c = m[1].toUpperCase();
      if (c !== 'P' && c !== 'C') throw new Error(`"${m[1]}" is not a thread: use P for the producer and C for the consumer`);
      t = c === 'P' ? 0 : 1;
    } else {
      t = /^\d+$/.test(m[1]) ? Number(m[1]) : -1;
      if (t < 0 || t >= philosophers) throw new RangeError(`"${m[1]}" is not a philosopher: use numbers from 0 to ${philosophers - 1}`);
    }
    for (let k = 0; k < reps; k++) out.push(t);
    if (out.length > LIMITS.maxSteps) throw new RangeError(`At most ${LIMITS.maxSteps} steps in a schedule`);
  }
  return out;
}

export function traceSync(id: SyncId, config: Config, schedule: readonly number[]): ExecutionTrace<SyncState, SyncResult> {
  const steps: ExecutionStep<SyncState>[] = [];
  let names: string[];
  let semNames: string[];
  let semInit: number[];
  let progs: Instr[][];
  let cap: number | null = null;
  const n = config.philosophers ?? 5;
  if (id === 'prodcons') {
    cap = config.buffer ?? 3;
    if (!Number.isInteger(cap) || cap < LIMITS.minBuffer || cap > LIMITS.maxBuffer) throw new RangeError(`The buffer holds ${LIMITS.minBuffer} to ${LIMITS.maxBuffer} items`);
    const L = LINES.prodcons;
    names = ['Producer (P)', 'Consumer (C)'];
    semNames = ['empty', 'full', 'mutex'];
    semInit = [cap, 0, 1];
    progs = [
      [
        { kind: 'wait', sem: 0, line: L.pWaitEmpty, text: 'empty.wait()' }, { kind: 'wait', sem: 2, line: L.pWaitMutex, text: 'mutex.wait()' },
        { kind: 'work', sem: -1, tag: 'put', line: L.put, text: 'put item in buffer' }, { kind: 'signal', sem: 2, line: L.pSignalMutex, text: 'mutex.signal()' }, { kind: 'signal', sem: 1, line: L.pSignalFull, text: 'full.signal()' },
      ],
      [
        { kind: 'wait', sem: 1, line: L.cWaitFull, text: 'full.wait()' }, { kind: 'wait', sem: 2, line: L.cWaitMutex, text: 'mutex.wait()' },
        { kind: 'work', sem: -1, tag: 'take', line: L.take, text: 'take item from buffer' }, { kind: 'signal', sem: 2, line: L.cSignalMutex, text: 'mutex.signal()' }, { kind: 'signal', sem: 0, line: L.cSignalEmpty, text: 'empty.signal()' },
      ],
    ];
  } else {
    if (!Number.isInteger(n) || n < LIMITS.minPhilosophers || n > LIMITS.maxPhilosophers) throw new RangeError(`Use ${LIMITS.minPhilosophers} to ${LIMITS.maxPhilosophers} philosophers`);
    const L = LINES[id];
    names = Array.from({ length: n }, (_, i) => `Philosopher ${i}`);
    semNames = Array.from({ length: n }, (_, i) => `fork${i}`);
    semInit = Array(n).fill(1);
    progs = names.map((_, i) => {
      const a = i, b = (i + 1) % n;
      const [f, s] = id === 'ordered' ? [Math.min(a, b), Math.max(a, b)] : [a, b];
      return [
        { kind: 'wait', sem: f, line: L.waitFirst, text: `fork[${f}].wait()` }, { kind: 'wait', sem: s, line: L.waitSecond, text: `fork[${s}].wait()` },
        { kind: 'work', sem: -1, tag: 'eat', line: L.eat, text: 'eat' }, { kind: 'signal', sem: f, line: L.signalFirst, text: `fork[${f}].signal()` }, { kind: 'signal', sem: s, line: L.signalSecond, text: `fork[${s}].signal()` },
      ];
    });
  }
  if (schedule.some((t) => !Number.isInteger(t) || t < 0 || t >= names.length)) throw new RangeError('The schedule names a thread that does not exist');
  if (schedule.length === 0) throw new Error('Write a schedule: the order in which threads run, one step each');
  if (schedule.length > LIMITS.maxSteps) throw new RangeError(`At most ${LIMITS.maxSteps} steps in a schedule`);

  const T = names.length;
  const value = [...semInit];
  const queue: number[][] = semNames.map(() => []);
  const pc: number[] = Array(T).fill(0);
  const blocked: number[] = Array(T).fill(-1);
  const holds: string[][] = Array.from({ length: T }, () => []);
  const meals: number[] = Array(T).fill(0);
  let items = 0, produced = 0, consumed = 0, blockedTokens = 0;
  const fork = (s: number) => id !== 'prodcons' && s >= 0;

  const snap = (line: number | undefined, action: string, explanation: string, current: number | null, position: number, verdict: SyncState['verdict'] = 'running', status: 'running' | 'done' = 'running') => {
    steps.push({
      line, action, explanation,
      state: {
        threads: names.map((name, t) => ({
          name, next: progs[t][pc[t]].text,
          status: blocked[t] >= 0 ? 'blocked' : id !== 'prodcons' && pc[t] >= 3 ? 'eating' : 'ready',
          blockedOn: blocked[t] >= 0 ? semNames[blocked[t]] : null, holds: [...holds[t]],
        })),
        sems: semNames.map((name, s) => ({ name, value: value[s], queue: queue[s].map((t) => names[t]) })),
        buffer: cap === null ? null : { capacity: cap, items }, meals: [...meals], current, position, total: schedule.length, verdict, status,
      },
    });
  };
  const short = (t: number) => (id === 'prodcons' ? (t === 0 ? 'The producer' : 'The consumer') : names[t]);
  snap(undefined, 'Start', id === 'prodcons'
    ? `A buffer with ${cap} slot${cap === 1 ? '' : 's'} is shared. empty counts free slots (${cap}), full counts filled slots (0) and mutex (1) lets only one thread touch the buffer at a time. Each schedule step lets one thread run one instruction.`
    : `${n} philosophers sit around a table with ${n} forks, one between each pair. A philosopher needs both neighbouring forks to eat. Each fork is a semaphore starting at 1. Each schedule step lets one philosopher run one instruction.`, null, 0);

  let deadlock = false;
  for (let k = 0; k < schedule.length; k++) {
    const t = schedule[k];
    const ins = progs[t][pc[t]];
    const pos = k + 1;
    if (blocked[t] >= 0) {
      blockedTokens++;
      snap(ins.line, `${short(t)} is blocked`, `${short(t)} is waiting at ${ins.text} because ${semNames[blocked[t]]} is 0. It cannot run until another thread signals ${semNames[blocked[t]]}, so this step does nothing.`, t, pos);
    } else if (ins.kind === 'wait') {
      const s = ins.sem;
      if (value[s] > 0) {
        value[s]--;
        if (fork(s)) holds[t].push(semNames[s]);
        pc[t] = (pc[t] + 1) % progs[t].length;
        snap(ins.line, `${short(t)}: ${ins.text}`, `${semNames[s]} was ${value[s] + 1}, so ${short(t)} passes and ${semNames[s]} becomes ${value[s]}.`, t, pos);
      } else {
        blocked[t] = s;
        queue[s].push(t);
        snap(ins.line, `${short(t)}: ${ins.text} blocks`, `${semNames[s]} is 0, so ${short(t)} cannot continue. It joins the queue of ${semNames[s]} and sleeps until someone signals it.`, t, pos);
      }
    } else if (ins.kind === 'signal') {
      const s = ins.sem;
      const w = queue[s].shift();
      let extra: string;
      if (w !== undefined) {
        blocked[w] = -1;
        if (fork(s)) holds[w].push(semNames[s]);
        pc[w] = (pc[w] + 1) % progs[w].length;
        extra = `${names[w]} was waiting on ${semNames[s]}, so it is woken and takes the unit directly: ${semNames[s]} stays ${value[s]}.`;
      } else {
        value[s]++;
        extra = `Nobody is waiting, so ${semNames[s]} becomes ${value[s]}.`;
      }
      if (fork(s)) holds[t] = holds[t].filter((h) => h !== semNames[s]);
      pc[t] = (pc[t] + 1) % progs[t].length;
      snap(ins.line, `${short(t)}: ${ins.text}`, extra, t, pos);
    } else if (ins.tag === 'put') {
      items++; produced++;
      pc[t] = (pc[t] + 1) % progs[t].length;
      snap(ins.line, 'Producer puts an item in the buffer', `The producer holds mutex, so it is alone in the buffer. The buffer now holds ${items} of ${cap} items.`, t, pos);
    } else if (ins.tag === 'take') {
      items--; consumed++;
      pc[t] = (pc[t] + 1) % progs[t].length;
      snap(ins.line, 'Consumer takes an item from the buffer', `The consumer holds mutex, so it is alone in the buffer. The buffer now holds ${items} of ${cap} items.`, t, pos);
    } else {
      meals[t]++;
      pc[t] = (pc[t] + 1) % progs[t].length;
      snap(ins.line, `${names[t]} eats (meal ${meals[t]})`, `${names[t]} holds ${holds[t].join(' and ')}, so it can eat. Then it puts the forks back.`, t, pos);
    }
    if (blocked.every((b) => b >= 0)) {
      deadlock = true;
      const last = steps[steps.length - 1];
      last.state = { ...last.state, verdict: 'deadlock', status: 'done' };
      last.explanation += ` Now every thread is blocked${id !== 'prodcons' ? `: each philosopher holds one fork and waits for the next, a circle of waiting that never ends` : ''}. This is a deadlock.`;
      break;
    }
  }
  const last = steps[steps.length - 1];
  if (!deadlock) last.state = { ...last.state, verdict: 'finished', status: 'done' };
  return { steps, result: { deadlock, produced, consumed, items, meals: [...meals], blockedTokens } };
}

export function describeSync(id: SyncId, r: SyncResult): string {
  if (r.deadlock) return 'Deadlock: every thread is blocked and none can ever continue';
  if (id === 'prodcons') return `No deadlock. Produced ${r.produced}, consumed ${r.consumed}, ${r.items} left in the buffer`;
  const total = r.meals.reduce((a, b) => a + b, 0);
  return `No deadlock. ${total} meal${total === 1 ? '' : 's'} eaten (${r.meals.map((m, i) => `P${i}: ${m}`).join(', ')})`;
}

export interface AlgorithmInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export const ALGORITHMS: Readonly<Record<SyncId, AlgorithmInfo>> = {
  prodcons: {
    name: 'Producer and consumer',
    summary: 'A producer puts items in a shared buffer and a consumer takes them out. They must not overfill, underflow or collide.',
    rule: 'empty counts free slots, full counts filled slots, mutex gives one thread at a time access. Producer: wait(empty), wait(mutex), put, signal(mutex), signal(full). Consumer: the mirror image.',
    shortcut: 'wait on the counting semaphore first, then on mutex. The producer waits for space, the consumer waits for items.',
    mistake: 'Taking mutex before empty/full: a producer holding mutex on a full buffer blocks the consumer forever (deadlock).',
    time: 'O(1) per step', space: 'O(buffer)', code: PRODCONS_CODE,
  },
  philosophers: {
    name: 'Dining philosophers (deadlock)',
    summary: 'Every philosopher picks up the left fork, then the right. If all pick the left at once, nobody can eat.',
    rule: 'Deadlock needs four things: mutual exclusion, hold and wait, no preemption and circular wait. Here every philosopher holds one fork and waits for the next.',
    shortcut: 'Try the schedule 0 1 2 3 4 0 1 2 3 4: each takes a left fork, then each blocks.',
    mistake: 'Thinking deadlock happens on every schedule. It needs the unlucky interleaving.',
    time: 'O(1) per step', space: 'O(philosophers)', code: PHILOSOPHERS_CODE,
  },
  ordered: {
    name: 'Dining philosophers (ordered forks)',
    summary: 'Everyone picks the lower-numbered fork first. This breaks the circle of waiting, so deadlock cannot happen.',
    rule: 'Number the forks and always pick up the lower number first. Then no cycle of waiting can form.',
    shortcut: 'Only the last philosopher is different: they pick fork 0 before fork N−1.',
    mistake: 'Believing ordered forks make it fair. A philosopher can still wait a long time, but never forever.',
    time: 'O(1) per step', space: 'O(philosophers)', code: ORDERED_CODE,
  },
};
