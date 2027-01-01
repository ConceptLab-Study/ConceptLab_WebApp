import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Banker's algorithm (deadlock avoidance): the safety algorithm, which looks for an order in which every process
 * can finish, and the resource-request algorithm, which grants a request only if the state afterwards is still safe.
 * Processes are tried in numeric order, and a pass continues with the next process after one finishes (the same as
 * the C++ listing). Pure TypeScript.
 */
export type BankersId = 'safety' | 'request';
export const ALGORITHM_IDS: readonly BankersId[] = ['safety', 'request'];
export const LIMITS = { processes: 5, resources: 3, value: 20 } as const;
export const RESOURCE_NAMES = ['A', 'B', 'C'] as const;

export const SAFETY_CODE: readonly string[] = [
  'vector<int> safeSequence(vector<vector<int>> alloc,',
  '                         vector<vector<int>> need, vector<int> avail) {',
  '    int n = alloc.size(), m = avail.size();',
  '    vector<int> work = avail, order;',
  '    vector<bool> done(n, false);',
  '    while ((int)order.size() < n) {',
  '        bool found = false;',
  '        for (int i = 0; i < n; i++) {',
  '            if (done[i]) continue;',
  '            bool ok = true;',
  '            for (int j = 0; j < m; j++)',
  '                if (need[i][j] > work[j]) ok = false;',
  '            if (!ok) continue;',
  '            for (int j = 0; j < m; j++) work[j] += alloc[i][j];',
  '            done[i] = true;',
  '            order.push_back(i);',
  '            found = true;',
  '        }',
  '        if (!found) return {};',
  '    }',
  '    return order;',
  '}',
];

const REQUEST_PART: readonly string[] = [
  '',
  'bool requestResources(int p, const vector<int>& req,',
  '                      vector<vector<int>>& alloc,',
  '                      vector<vector<int>>& need, vector<int>& avail) {',
  '    int m = avail.size();',
  '    for (int j = 0; j < m; j++)',
  '        if (req[j] > need[p][j]) return false;',
  '    for (int j = 0; j < m; j++)',
  '        if (req[j] > avail[j]) return false;',
  '    for (int j = 0; j < m; j++) {',
  '        avail[j] -= req[j];',
  '        alloc[p][j] += req[j];',
  '        need[p][j] -= req[j];',
  '    }',
  '    if (!safeSequence(alloc, need, avail).empty()) return true;',
  '    for (int j = 0; j < m; j++) {',
  '        avail[j] += req[j];',
  '        alloc[p][j] -= req[j];',
  '        need[p][j] += req[j];',
  '    }',
  '    return false;',
  '}',
];
export const REQUEST_CODE: readonly string[] = [...SAFETY_CODE, ...REQUEST_PART];
export const CODE: Readonly<Record<BankersId, readonly string[]>> = { safety: SAFETY_CODE, request: REQUEST_CODE };

const lineIn = (code: readonly string[], text: string): number => {
  const i = code.findIndex((l) => l.includes(text));
  if (i < 0) throw new Error(`line "${text}" not found`);
  return i + 1;
};
const lineEq = (code: readonly string[], text: string): number => {
  const i = code.findIndex((l) => l.trim() === text);
  if (i < 0) throw new Error(`line "${text}" not found`);
  return i + 1;
};
export const LINES = {
  setup: lineIn(SAFETY_CODE, 'vector<int> work = avail, order;'),
  test: lineIn(SAFETY_CODE, 'if (need[i][j] > work[j]) ok = false;'),
  release: lineIn(SAFETY_CODE, 'work[j] += alloc[i][j];'),
  finish: lineIn(SAFETY_CODE, 'done[i] = true;'),
  stuck: lineIn(SAFETY_CODE, 'if (!found) return {};'),
  done: lineEq(SAFETY_CODE, 'return order;'),
  overNeed: lineIn(REQUEST_CODE, 'if (req[j] > need[p][j]) return false;'),
  overAvail: lineIn(REQUEST_CODE, 'if (req[j] > avail[j]) return false;'),
  pretend: lineIn(REQUEST_CODE, 'avail[j] -= req[j];'),
  verify: lineIn(REQUEST_CODE, 'if (!safeSequence(alloc, need, avail).empty()) return true;'),
  rollback: lineIn(REQUEST_CODE, 'avail[j] += req[j];'),
  deny: lineEq(REQUEST_CODE, 'return false;'),
} as const;

export interface Matrix { alloc: readonly (readonly number[])[]; max: readonly (readonly number[])[]; avail: readonly number[] }
export interface Request { process: number; amount: readonly number[] }

export interface BankersState {
  processes: readonly string[];
  resources: readonly string[];
  alloc: readonly (readonly number[])[];
  max: readonly (readonly number[])[];
  need: readonly (readonly number[])[];
  avail: readonly number[];
  work: readonly number[] | null;
  finish: readonly boolean[];
  order: readonly number[];
  current: number | null;
  /** Resource columns where the current process needs more than is free. */
  short: readonly number[];
  pass: number;
  request: Request | null;
  verdict: 'safe' | 'unsafe' | 'granted' | 'denied' | null;
  status: 'running' | 'done';
}
export interface BankersResult { safe: boolean; order: readonly number[]; granted: boolean | null }

const pn = (i: number) => `P${i}`;
const vec = (v: readonly number[]) => `(${v.join(', ')})`;
const le = (a: readonly number[], b: readonly number[]) => a.every((x, j) => x <= b[j]);

export function checkMatrix(m: Matrix): void {
  const n = m.alloc.length;
  if (n === 0) throw new Error('Enter at least one process (one row of numbers each)');
  if (n > LIMITS.processes) throw new RangeError(`At most ${LIMITS.processes} processes`);
  if (m.max.length !== n) throw new Error(`Allocation has ${n} rows but Max has ${m.max.length}`);
  const r = m.avail.length;
  if (r < 1 || r > LIMITS.resources) throw new RangeError(`Between 1 and ${LIMITS.resources} resource types`);
  const all = [...m.alloc.flat(), ...m.max.flat(), ...m.avail];
  if (all.some((x) => !Number.isInteger(x) || x < 0 || x > LIMITS.value)) throw new RangeError(`All numbers must be whole numbers from 0 to ${LIMITS.value}`);
  for (let i = 0; i < n; i++) {
    if (m.alloc[i].length !== r) throw new Error(`Allocation row ${i + 1} needs ${r} numbers, one per resource`);
    if (m.max[i].length !== r) throw new Error(`Max row ${i + 1} needs ${r} numbers, one per resource`);
    if (!le(m.alloc[i], m.max[i])) throw new Error(`${pn(i)} holds more than its Max in some resource`);
  }
}

export function traceBankers(id: BankersId, matrix: Matrix, request?: Request): ExecutionTrace<BankersState, BankersResult> {
  checkMatrix(matrix);
  const n = matrix.alloc.length;
  const r = matrix.avail.length;
  const resources = RESOURCE_NAMES.slice(0, r);
  const alloc = matrix.alloc.map((row) => [...row]);
  const max = matrix.max.map((row) => [...row]);
  const need = max.map((row, i) => row.map((v, j) => v - alloc[i][j]));
  const avail = [...matrix.avail];
  if (id === 'request') {
    if (!request) throw new Error('Enter a request');
    if (!Number.isInteger(request.process) || request.process < 0 || request.process >= n) throw new RangeError(`The process must be a number from 0 to ${n - 1}`);
    if (request.amount.length !== r) throw new Error(`The request needs ${r} numbers, one per resource`);
    if (request.amount.some((x) => !Number.isInteger(x) || x < 0 || x > LIMITS.value)) throw new RangeError(`Each requested amount must be a whole number from 0 to ${LIMITS.value}`);
  }
  const L = LINES;
  const steps: ExecutionStep<BankersState>[] = [];
  let work: number[] | null = null;
  const finish: boolean[] = Array(n).fill(false);
  const order: number[] = [];
  let pass = 0;
  const processes = Array.from({ length: n }, (_, i) => pn(i));
  const snap = (line: number | undefined, action: string, explanation: string, current: number | null = null, short: number[] = [], verdict: BankersState['verdict'] = null, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: {
        processes, resources, alloc: alloc.map((x) => [...x]), max, need: need.map((x) => [...x]), avail: [...avail], work: work ? [...work] : null,
        finish: [...finish], order: [...order], current, short, pass, request: request && id === 'request' ? request : null, verdict, status,
      },
    });
  const col = (j: number) => resources[j];

  const safety = (): boolean => {
    work = [...avail];
    snap(L.setup, `Work = Available = ${vec(avail)}`, `The safety algorithm pretends that processes run one by one. Work starts as the free resources, ${vec(avail)}. A process can run to the end if its Need (Max − Allocation) fits in Work. When it ends it gives back everything it holds.`);
    while (order.length < n) {
      pass++;
      let found = false;
      for (let i = 0; i < n; i++) {
        if (finish[i]) continue;
        const short = need[i].map((v, j) => (v > work![j] ? j : -1)).filter((j) => j >= 0);
        if (short.length) {
          snap(L.test, `${pn(i)} cannot run yet`, `${pn(i)} needs ${vec(need[i])} but only ${vec(work)} is free: not enough of ${short.map(col).join(', ')} (it needs ${short.map((j) => `${need[i][j]} of ${col(j)}`).join(', ')}, there is ${short.map((j) => work![j]).join(', ')}). Skip it for now.`, i, short);
          continue;
        }
        const before = [...work];
        work = work.map((w, j) => w + alloc[i][j]);
        snap(L.release, `${pn(i)} runs and releases ${vec(alloc[i])}`, `${pn(i)} needs ${vec(need[i])}, which fits in ${vec(before)}. It can run to completion and then returns what it holds, ${vec(alloc[i])}. Work becomes ${vec(before)} + ${vec(alloc[i])} = ${vec(work)}.`, i);
        finish[i] = true;
        order.push(i);
        found = true;
        snap(L.finish, `${pn(i)} finished (${order.length} of ${n})`, `${pn(i)} is marked finished. Safe order so far: ${order.map(pn).join(' → ')}.`, i);
      }
      if (!found) {
        const left = processes.filter((_, i) => !finish[i]);
        snap(L.stuck, 'No process can finish: unsafe', `A full pass found nobody whose Need fits in Work = ${vec(work)}. ${left.join(', ')} cannot finish, so every order ends in a deadlock risk. The state is NOT safe.`, null, [], 'unsafe');
        return false;
      }
    }
    snap(L.done, `Safe sequence: ${order.map(pn).join(' → ')}`, `Every process can finish in this order, so the state is safe: the system can always satisfy everyone's maximum, one process at a time.`, null, [], 'safe');
    return true;
  };

  if (id === 'safety') {
    const safe = safety();
    steps[steps.length - 1].state = { ...steps[steps.length - 1].state, status: 'done' };
    return { steps, result: { safe, order: safe ? [...order] : [], granted: null } };
  }

  const { process: p, amount: req } = request!;
  snap(undefined, `${pn(p)} requests ${vec(req)}`, `The resource-request algorithm decides whether to grant the request. Check 1: it must not exceed the process's Need. Check 2: it must not exceed what is free. Then pretend to grant it and check that the state is still safe.`, p);
  const over = req.map((v, j) => (v > need[p][j] ? j : -1)).filter((j) => j >= 0);
  if (over.length) {
    snap(L.overNeed, 'Denied: more than the declared maximum', `${pn(p)} asks for ${vec(req)} but its remaining Need is ${vec(need[p])}. Asking for more than it declared is an error.`, p, over, 'denied', 'done');
    return { steps, result: { safe: false, order: [], granted: false } };
  }
  const lack = req.map((v, j) => (v > avail[j] ? j : -1)).filter((j) => j >= 0);
  if (lack.length) {
    snap(L.overAvail, 'Denied for now: not enough free', `Only ${vec(avail)} is free but ${pn(p)} asks for ${vec(req)}. It must wait.`, p, lack, 'denied', 'done');
    return { steps, result: { safe: false, order: [], granted: false } };
  }
  for (let j = 0; j < r; j++) { avail[j] -= req[j]; alloc[p][j] += req[j]; need[p][j] -= req[j]; }
  snap(L.pretend, 'Pretend to grant the request', `Available becomes ${vec(avail)}, ${pn(p)} now holds ${vec(alloc[p])} and still needs ${vec(need[p])}. Now check whether this new state is safe.`, p);
  const safe = safety();
  if (safe) {
    snap(L.verify, `Granted: ${pn(p)} gets ${vec(req)}`, `The state after granting is safe (order ${order.map(pn).join(' → ')}), so the request is granted for real.`, p, [], 'granted', 'done');
    return { steps, result: { safe: true, order: [...order], granted: true } };
  }
  for (let j = 0; j < r; j++) { avail[j] += req[j]; alloc[p][j] -= req[j]; need[p][j] += req[j]; }
  work = null; finish.fill(false); order.length = 0;
  snap(L.rollback, 'Roll back the pretend grant', `The state would be unsafe, so the pretend allocation is undone: Available is ${vec(avail)} again.`, p);
  snap(L.deny, `Denied: ${pn(p)} must wait`, `Granting ${vec(req)} to ${pn(p)} could lead to deadlock, so it waits even though the resources are free right now.`, p, [], 'denied', 'done');
  return { steps, result: { safe: false, order: [], granted: false } };
}

export function describeBankers(id: BankersId, r: BankersResult, request?: Request): string {
  if (id === 'safety') return r.safe ? `Safe state. Safe sequence: ${r.order.map(pn).join(' → ')}` : 'Unsafe state: no order lets every process finish';
  const q = request ? `${pn(request.process)} requests ${vec(request.amount)}` : 'Request';
  return r.granted ? `${q}: granted. Safe sequence afterwards: ${r.order.map(pn).join(' → ')}` : `${q}: denied`;
}

export interface AlgorithmInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export const ALGORITHMS: Readonly<Record<BankersId, AlgorithmInfo>> = {
  safety: {
    name: 'Safety check',
    summary: 'Is there an order in which every process can get what it still needs, finish, and give its resources back?',
    rule: 'Need = Max − Allocation. Work starts as Available. Find a process with Need ≤ Work, let it finish, add its Allocation to Work, and repeat.',
    shortcut: 'If at some point nobody fits, the state is unsafe. Safe means "no deadlock can be forced", not that one will happen.',
    mistake: 'Comparing Max (not Need) with Work, or forgetting to add the finished process\'s allocation back.',
    time: 'O(n² · m)', space: 'O(n · m)', code: SAFETY_CODE,
  },
  request: {
    name: 'Resource request',
    summary: 'A process asks for more resources. Grant it only if the system stays safe afterwards.',
    rule: 'Request ≤ Need, and Request ≤ Available. Then pretend to grant it (Available −, Allocation +, Need −) and run the safety check. If unsafe, undo it and make the process wait.',
    shortcut: 'Enough free resources is not enough. The state after granting must still be safe.',
    mistake: 'Granting a request just because the resources are free, without the safety check.',
    time: 'O(n² · m)', space: 'O(n · m)', code: REQUEST_CODE,
  },
};
export const countText = (n: number) => plural(n, 'process', 'processes');
