import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Disk scheduling: FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK. Each trace records every head movement
 * and the total distance. Pure TypeScript, matching the C++ listings step for step.
 *
 * Conventions (they differ between textbooks, so they are stated on the page too):
 *  - SCAN and C-SCAN always travel to the end of the disk in their direction, LOOK and C-LOOK stop at the last request;
 *  - after reaching the end, SCAN reverses and C-SCAN jumps to the other end, but only when requests remain;
 *  - a request exactly at the head position counts as being on the way and is served first (distance 0);
 *  - the return jump of C-SCAN and C-LOOK is counted in the total by default and can be switched off.
 */
export const MAX_REQUESTS = 20;
export const MAX_CYLINDERS = 1000;

export type DiskId = 'fcfs' | 'sstf' | 'scan' | 'cscan' | 'look' | 'clook';
export const ALGORITHM_IDS: readonly DiskId[] = ['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'];
export type Direction = 'up' | 'down';

export const FCFS_CODE: readonly string[] = [
  'int fcfs(int head, const vector<int>& req) {',
  '    int total = 0;',
  '    for (int r : req) {',
  '        total += abs(r - head);',
  '        head = r;',
  '    }',
  '    return total;',
  '}',
];

export const SSTF_CODE: readonly string[] = [
  'int sstf(int head, vector<int> req) {',
  '    int total = 0;',
  '    while (!req.empty()) {',
  '        int best = 0;',
  '        for (int i = 1; i < (int)req.size(); i++)',
  '            if (abs(req[i] - head) < abs(req[best] - head))',
  '                best = i;',
  '        total += abs(req[best] - head);',
  '        head = req[best];',
  '        req.erase(req.begin() + best);',
  '    }',
  '    return total;',
  '}',
];

const GO = [
  '    auto go = [&](int to) {',
  '        total += abs(to - head);',
  '        head = to;',
  '    };',
];
const SPLIT = [
  '    sort(req.begin(), req.end());',
  '    VI hi, lo;',
  '    for (int r : req) {',
  '        bool above = up ? r >= head : r > head;',
  '        (above ? hi : lo).push_back(r);',
  '    }',
];

export const SCAN_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'int scan(int head, VI req, int size, bool up) {',
  '    int total = 0;',
  ...GO,
  ...SPLIT,
  '    reverse(lo.begin(), lo.end());',
  '    for (int r : up ? hi : lo) go(r);',
  '    go(up ? size - 1 : 0);',
  '    for (int r : up ? lo : hi) go(r);',
  '    return total;',
  '}',
];

export const LOOK_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'int look(int head, VI req, bool up) {',
  '    int total = 0;',
  ...GO,
  ...SPLIT,
  '    reverse(lo.begin(), lo.end());',
  '    for (int r : up ? hi : lo) go(r);',
  '    for (int r : up ? lo : hi) go(r);',
  '    return total;',
  '}',
];

const ORDER = [
  '    if (!up) {',
  '        reverse(hi.begin(), hi.end());',
  '        reverse(lo.begin(), lo.end());',
  '    }',
  '    VI& first = up ? hi : lo;',
  '    VI& second = up ? lo : hi;',
];

export const CSCAN_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'int cscan(int head, VI req,',
  '          int size, bool up, bool jump) {',
  '    int total = 0;',
  ...GO,
  ...SPLIT,
  ...ORDER,
  '    for (int r : first) go(r);',
  '    go(up ? size - 1 : 0);',
  '    if (second.empty()) return total;',
  '    int wrap = up ? 0 : size - 1;',
  '    if (jump) go(wrap); else head = wrap;',
  '    for (int r : second) go(r);',
  '    return total;',
  '}',
];

export const CLOOK_CODE: readonly string[] = [
  'using VI = vector<int>;',
  '',
  'int clook(int head, VI req, bool up, bool jump) {',
  '    int total = 0;',
  ...GO,
  ...SPLIT,
  ...ORDER,
  '    for (int r : first) go(r);',
  '    if (!jump && !second.empty()) head = second[0];',
  '    for (int r : second) go(r);',
  '    return total;',
  '}',
];

/** Highlighted line numbers (1-based) in the listings above. */
export const LINES: Readonly<Record<DiskId, Readonly<Record<string, number>>>> = {
  fcfs: { start: 2, move: 4, done: 7 },
  sstf: { start: 2, pick: 7, move: 8, done: 12 },
  scan: { start: 4, first: 16, edge: 17, second: 18, done: 19 },
  look: { start: 4, first: 16, second: 17, done: 18 },
  cscan: { start: 5, first: 22, edge: 23, doneEarly: 24, jump: 26, second: 27, done: 28 },
  clook: { start: 4, first: 21, jumpFree: 22, second: 23, done: 24 },
};

export interface DiskPoint { pos: number; kind: 'start' | 'serve' | 'edge' | 'jump' }

export interface DiskState {
  size: number;
  requests: readonly number[];
  direction: Direction;
  countJump: boolean;
  /** Where the head has been, in order, starting with its first position. */
  path: readonly DiskPoint[];
  head: number;
  /** Total head movement so far. */
  total: number;
  /** Requests served so far, in order. */
  served: readonly number[];
  /** Requests still waiting. */
  pending: readonly number[];
  /** True when this step was a return jump that is not counted. */
  uncounted: boolean;
  status: 'running' | 'done';
}
export interface DiskResult { total: number; order: number[]; path: number[] }

export interface DiskOptions { direction?: Direction; countJump?: boolean }

export function parseRequests(text: string, size: number): number[] {
  const parts = text.split(/[\s,;]+/).filter((p) => p !== '');
  if (parts.length === 0) throw new Error('Enter at least one request');
  if (parts.length > MAX_REQUESTS) throw new RangeError(`Please use at most ${MAX_REQUESTS} requests (you entered ${parts.length})`);
  return parts.map((p) => {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n >= size) throw new Error(`"${p}" is not a valid cylinder. Use whole numbers from 0 to ${size - 1}`);
    return n;
  });
}

export function traceDisk(id: DiskId, requests: readonly number[], startHead: number, size: number, options: DiskOptions = {}): ExecutionTrace<DiskState, DiskResult> {
  const direction = options.direction ?? 'up';
  const countJump = options.countJump ?? true;
  if (!Number.isInteger(size) || size < 2 || size > MAX_CYLINDERS) throw new RangeError(`The disk must have 2 to ${MAX_CYLINDERS} cylinders`);
  if (!Number.isInteger(startHead) || startHead < 0 || startHead >= size) throw new RangeError(`The head must start at a cylinder from 0 to ${size - 1}`);
  if (requests.length === 0) throw new Error('Enter at least one request');
  if (requests.length > MAX_REQUESTS) throw new RangeError(`More than ${MAX_REQUESTS} requests`);
  if (requests.some((r) => !Number.isInteger(r) || r < 0 || r >= size)) throw new RangeError(`Every request must be a whole number from 0 to ${size - 1}`);

  const L = LINES[id];
  const up = direction === 'up';
  const steps: ExecutionStep<DiskState>[] = [];
  const path: DiskPoint[] = [{ pos: startHead, kind: 'start' }];
  const pending = [...requests];
  const served: number[] = [];
  let head = startHead;
  let total = 0;
  let doneLine = L.done;
  let doneNote = '';

  const snap = (line: number | undefined, action: string, explanation: string, uncounted = false, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: { size, requests, direction, countJump, path: [...path], head, total, served: [...served], pending: [...pending], uncounted, status },
    });
  /** Moves the head. A request is served when the move lands on one (kind 'serve', or a jump that lands on a request). */
  const move = (to: number, kind: DiskPoint['kind'], line: number | undefined, say: (distance: number) => string, serves = kind === 'serve') => {
    const distance = Math.abs(to - head);
    const counted = kind === 'jump' && !countJump ? 0 : distance;
    const from = head;
    total += counted;
    head = to;
    path.push({ pos: to, kind });
    if (serves) {
      const at = pending.indexOf(to);
      if (at !== -1) pending.splice(at, 1);
      served.push(to);
    }
    const note = kind === 'jump' && !countJump ? ' This return jump is not counted in the total.' : '';
    snap(line, `${from} → ${to}${counted ? ` (${counted})` : ''}`, `${say(distance)}${note}`, kind === 'jump' && !countJump);
  };
  const dist = (d: number) => (d === 0 ? 'The head is already there, so the distance is 0.' : `Distance ${d}.`);

  snap(L.start, `Head starts at ${startHead}`, id === 'fcfs'
    ? 'Requests are served in the order they arrived.'
    : id === 'sstf'
      ? 'Each time, the request nearest to the head is served next.'
      : `The head ${up ? 'moves towards higher cylinders (up)' : 'moves towards lower cylinders (down)'} first. Disk cylinders are 0 to ${size - 1}.`);

  if (id === 'fcfs') {
    for (const r of requests) move(r, 'serve', L.move, (d) => `The next request in the queue is ${r}. ${dist(d)}`);
  } else if (id === 'sstf') {
    while (pending.length > 0) {
      let best = 0;
      for (let i = 1; i < pending.length; i++) if (Math.abs(pending[i] - head) < Math.abs(pending[best] - head)) best = i;
      const r = pending[best];
      const near = pending.map((p) => `${p} (${Math.abs(p - head)})`).join(', ');
      snap(L.pick, `Nearest to ${head} is ${r}`, `Distances from the head: ${near}. The smallest is ${Math.abs(r - head)}, so ${r} is next. A tie goes to the request listed first.`);
      move(r, 'serve', L.move, (d) => `Go to ${r}. ${dist(d)}`);
    }
  } else {
    const sorted = [...requests].sort((a, b) => a - b);
    const above = (r: number) => (up ? r >= startHead : r > startHead);
    let hi = sorted.filter(above);
    let lo = sorted.filter((r) => !above(r));
    const wrapOrder = id === 'cscan' || id === 'clook';
    if (wrapOrder) {
      if (!up) { hi = [...hi].reverse(); lo = [...lo].reverse(); }
    } else {
      lo = [...lo].reverse();
    }
    const first = up ? hi : lo;
    const second = up ? lo : hi;
    const way = up ? 'upwards' : 'downwards';
    const edge = up ? size - 1 : 0;
    const otherEdge = up ? 0 : size - 1;

    for (const r of first) move(r, 'serve', L.first, (d) => `Going ${way}, request ${r} is on the way. ${dist(d)}`);

    if (id === 'scan' || id === 'cscan') {
      move(edge, 'edge', L.edge, (d) => `SCAN-type scheduling always runs to the end of the disk (cylinder ${edge}) before turning. ${dist(d)}`);
    }
    if (id === 'scan' || id === 'look') {
      const rev = up ? 'downwards' : 'upwards';
      for (const r of second) move(r, 'serve', L.second, (d) => `Now going ${rev}, request ${r} is on the way. ${dist(d)}`);
    } else if (id === 'cscan') {
      if (second.length === 0) {
        doneLine = L.doneEarly;
        doneNote = ' No requests were left on the other side, so the head did not jump back.';
      } else {
        move(otherEdge, 'jump', L.jump, () => `The head jumps straight to the other end (cylinder ${otherEdge}) without serving anything on the way.`);
        for (const r of second) move(r, 'serve', L.second, (d) => `Going ${way} again, request ${r} is on the way. ${dist(d)}`);
      }
    } else if (id === 'clook') {
      second.forEach((r, k) => {
        if (k === 0) move(r, 'jump', countJump ? L.second : L.jumpFree, (d) => `No more requests ${way}, so the head jumps to the farthest request on the other side, ${r}, without serving anything on the way. Distance ${d}.`, true);
        else move(r, 'serve', L.second, (d) => `Going ${way}, request ${r} is on the way. ${dist(d)}`);
      });
    }
  }

  snap(doneLine, `Total head movement ${total}`, `${plural(served.length, 'request')} served, ${total} cylinders travelled in total, an average of ${Math.round((total / requests.length) * 100) / 100} per request.${doneNote}`, false, 'done');
  return { steps, result: { total, order: [...served], path: path.map((p) => p.pos) } };
}

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  code: readonly string[];
  usesDirection: boolean;
  usesJump: boolean;
}

export const ALGORITHMS: Readonly<Record<DiskId, AlgorithmInfo>> = {
  fcfs: {
    name: 'FCFS',
    summary: 'First Come First Served: serve the requests in the order they arrived. Fair, but the head may swing back and forth a lot.',
    rule: 'Total = |r₁ − head| + |r₂ − r₁| + |r₃ − r₂| + …, with the requests in the given order.',
    shortcut: 'Just add up the distance between neighbours in the list, starting from the head.',
    mistake: 'Sorting the requests first. FCFS keeps the arrival order.',
    time: 'O(n)',
    code: FCFS_CODE,
    usesDirection: false,
    usesJump: false,
  },
  sstf: {
    name: 'SSTF',
    summary: 'Shortest Seek Time First: always serve the request nearest to the head. Short total movement, but far-away requests can starve.',
    rule: 'From the current head position, pick the pending request with the smallest distance, then repeat from there.',
    shortcut: 'Distances are measured from the new head position each time, not from the start.',
    mistake: 'Measuring every distance from the starting head position instead of the current one.',
    time: 'O(n²)',
    code: SSTF_CODE,
    usesDirection: false,
    usesJump: false,
  },
  scan: {
    name: 'SCAN',
    summary: 'The elevator algorithm: the head sweeps in one direction to the end of the disk, serving every request on the way, then reverses and sweeps back.',
    rule: 'Serve requests in the current direction up to the disk end (cylinder 0 or the last one), then reverse and serve the rest.',
    shortcut: 'Total = distance to the end + distance from there to the farthest request on the other side.',
    mistake: 'Stopping at the last request instead of the disk end. That is LOOK.',
    time: 'O(n log n)',
    code: SCAN_CODE,
    usesDirection: true,
    usesJump: false,
  },
  cscan: {
    name: 'C-SCAN',
    summary: 'Circular SCAN: sweep in one direction to the end, jump back to the other end without serving, then sweep the same direction again. Gives more even waiting times.',
    rule: 'Always serve in the same direction. After the last cylinder, jump to the first and continue.',
    shortcut: 'The return jump is a long move. Many books count it in the total, some do not; use the switch below to match your course.',
    mistake: 'Serving requests on the way back. C-SCAN only serves while moving in one direction.',
    time: 'O(n log n)',
    code: CSCAN_CODE,
    usesDirection: true,
    usesJump: true,
  },
  look: {
    name: 'LOOK',
    summary: 'Like SCAN, but the head only goes as far as the last request in each direction, not to the end of the disk.',
    rule: 'Serve requests in the current direction up to the last one, then reverse and serve the rest.',
    shortcut: 'Total = distance to the farthest request ahead + distance from there to the farthest request on the other side.',
    mistake: 'Travelling to the disk end. LOOK turns back at the last request.',
    time: 'O(n log n)',
    code: LOOK_CODE,
    usesDirection: true,
    usesJump: false,
  },
  clook: {
    name: 'C-LOOK',
    summary: 'Circular LOOK: sweep to the last request, jump to the farthest request on the other side, and sweep the same direction again.',
    rule: 'Always serve in the same direction. After the last request, jump to the lowest (or highest) pending request.',
    shortcut: 'Like C-SCAN, but the jump goes from the last request to the first request, not between the disk ends.',
    mistake: 'Jumping to the disk end. C-LOOK jumps to a request.',
    time: 'O(n log n)',
    code: CLOOK_CODE,
    usesDirection: true,
    usesJump: true,
  },
};
