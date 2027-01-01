import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Memory allocation by First Fit, Best Fit and Worst Fit. Blocks are split: a process takes the start of a
 * block and the rest stays free for later processes. Ties go to the block listed first. Pure TypeScript.
 */
export const MAX_BLOCKS = 10;
export const MAX_PROCESSES = 10;
export const MAX_SIZE = 9999;

export type FitId = 'first' | 'best' | 'worst';
export const ALGORITHM_IDS: readonly FitId[] = ['first', 'best', 'worst'];

export const FIRST_FIT_CODE: readonly string[] = [
  'vector<int> firstFit(vector<int> block, const vector<int>& proc) {',
  '    vector<int> where(proc.size(), -1);',
  '    for (int p = 0; p < (int)proc.size(); p++) {',
  '        for (int b = 0; b < (int)block.size(); b++) {',
  '            if (block[b] >= proc[p]) {',
  '                where[p] = b;',
  '                block[b] -= proc[p];',
  '                break;',
  '            }',
  '        }',
  '    }',
  '    return where;',
  '}',
];

const fit = (name: string, cmp: string): readonly string[] => [
  `vector<int> ${name}(vector<int> block, const vector<int>& proc) {`,
  '    vector<int> where(proc.size(), -1);',
  '    for (int p = 0; p < (int)proc.size(); p++) {',
  '        int best = -1;',
  '        for (int b = 0; b < (int)block.size(); b++)',
  '            if (block[b] >= proc[p] &&',
  `                (best == -1 || block[b] ${cmp} block[best]))`,
  '                best = b;',
  '        if (best != -1) {',
  '            where[p] = best;',
  '            block[best] -= proc[p];',
  '        }',
  '    }',
  '    return where;',
  '}',
];
export const BEST_FIT_CODE = fit('bestFit', '<');
export const WORST_FIT_CODE = fit('worstFit', '>');

/** Highlighted line numbers (1-based) in the listings above. */
export const LINES: Readonly<Record<FitId, Readonly<Record<string, number>>>> = {
  first: { start: 2, next: 3, check: 5, fit: 6, place: 7, none: 4, done: 12 },
  best: { start: 2, next: 3, check: 6, better: 8, place: 11, none: 9, done: 14 },
  worst: { start: 2, next: 3, check: 6, better: 8, place: 11, none: 9, done: 14 },
};

export interface Allocation { proc: number; size: number }
export interface BlockInfo {
  size: number;
  free: number;
  /** Processes placed in this block, in the order they were placed. */
  allocations: readonly Allocation[];
}

export interface FitState {
  blocks: readonly BlockInfo[];
  procs: readonly number[];
  /** The process being placed. */
  current: number | null;
  /** The block being looked at. */
  checking: number | null;
  /** The best (or worst) block found so far, or the one finally chosen. */
  candidate: number | null;
  /** Where each process went: a block index, null while waiting, -1 when it could not be placed. */
  where: readonly (number | null)[];
  verdict: 'too-small' | 'fits' | 'better' | 'not-better' | 'placed' | 'none' | null;
  status: 'running' | 'done';
}
export interface FitResult {
  where: (number | null)[];
  placed: number;
  unplaced: number[];
  freeTotal: number;
  largestHole: number;
}

export function parseSizes(label: string, text: string, max: number): number[] {
  const parts = text.split(/[\s,;]+/).filter((p) => p !== '');
  if (parts.length === 0) throw new Error(`Enter at least one ${label}`);
  if (parts.length > max) throw new RangeError(`Please use at most ${max} ${label}s (you entered ${parts.length})`);
  return parts.map((p) => {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 1 || n > MAX_SIZE) throw new Error(`"${p}" is not a valid ${label}. Use whole numbers from 1 to ${MAX_SIZE}`);
    return n;
  });
}

export function traceAllocation(id: FitId, blockSizes: readonly number[], procSizes: readonly number[]): ExecutionTrace<FitState, FitResult> {
  if (blockSizes.length === 0 || procSizes.length === 0) throw new Error('Enter at least one block and one process');
  if (blockSizes.length > MAX_BLOCKS) throw new RangeError(`More than ${MAX_BLOCKS} blocks`);
  if (procSizes.length > MAX_PROCESSES) throw new RangeError(`More than ${MAX_PROCESSES} processes`);
  if ([...blockSizes, ...procSizes].some((x) => !Number.isInteger(x) || x < 1 || x > MAX_SIZE)) throw new RangeError(`Every size must be a whole number from 1 to ${MAX_SIZE}`);

  const L = LINES[id];
  const free = [...blockSizes];
  const allocations: Allocation[][] = blockSizes.map(() => []);
  const where: (number | null)[] = procSizes.map(() => null);
  const steps: ExecutionStep<FitState>[] = [];
  const nb = (b: number) => `Block ${b + 1}`;
  const np = (p: number) => `P${p + 1}`;

  const snap = (line: number | undefined, action: string, explanation: string, current: number | null, checking: number | null, candidate: number | null, verdict: FitState['verdict'], status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: {
        blocks: blockSizes.map((size, b) => ({ size, free: free[b], allocations: [...allocations[b]] })),
        procs: procSizes, current, checking, candidate, where: [...where], verdict, status,
      },
    });

  snap(L.start, 'Start with every block empty', id === 'first' ? 'First Fit gives each process the first block, from the top, that is big enough.' : id === 'best' ? 'Best Fit gives each process the smallest block that is still big enough, to waste the least space.' : 'Worst Fit gives each process the largest block, hoping the leftover piece is still useful.', null, null, null, null);

  for (let p = 0; p < procSizes.length; p++) {
    const size = procSizes[p];
    snap(L.next, `Place ${np(p)} (${size})`, `Look for a block with at least ${size} free.`, p, null, null, null);
    let chosen = -1;
    for (let b = 0; b < blockSizes.length; b++) {
      const fitsHere = free[b] >= size;
      if (!fitsHere) {
        snap(L.check, `${nb(b)}: ${free[b]} free, too small`, `${free[b]} is less than ${size}, so ${np(p)} does not fit in ${nb(b).toLowerCase()}.`, p, b, chosen === -1 ? null : chosen, 'too-small');
        continue;
      }
      if (id === 'first') {
        chosen = b;
        snap(L.fit, `${nb(b)}: ${free[b]} free, it fits`, `${free[b]} ≥ ${size}, and it is the first block that fits, so ${np(p)} goes here and the search stops.`, p, b, b, 'fits');
        break;
      }
      const better = chosen === -1 || (id === 'best' ? free[b] < free[chosen] : free[b] > free[chosen]);
      if (better) {
        const prev = chosen;
        chosen = b;
        snap(L.better, `${nb(b)}: ${free[b]} free, best so far`, prev === -1 ? `${free[b]} ≥ ${size}, so it fits. It is the only candidate so far.` : `${free[b]} ≥ ${size} and ${free[b]} is ${id === 'best' ? 'smaller' : 'larger'} than ${free[prev]} (${nb(prev).toLowerCase()}), so ${nb(b).toLowerCase()} is now the ${id === 'best' ? 'tightest' : 'roomiest'} fit.`, p, b, b, 'better');
      } else {
        snap(L.check, `${nb(b)}: ${free[b]} free, not better`, `${free[b]} ≥ ${size}, but ${free[chosen]} (${nb(chosen).toLowerCase()}) is ${id === 'best' ? 'already tighter' : 'already roomier'}, so the candidate stays.`, p, b, chosen, 'not-better');
      }
    }
    if (chosen === -1) {
      where[p] = -1;
      snap(L.none, `${np(p)} cannot be placed`, `No block has ${size} free. ${np(p)} has to wait, even if the free pieces added together would be enough.`, p, null, null, 'none');
    } else {
      free[chosen] -= size;
      allocations[chosen].push({ proc: p, size });
      where[p] = chosen;
      snap(L.place, `${np(p)} goes in ${nb(chosen).toLowerCase()}`, `${np(p)} takes ${size}, leaving ${free[chosen]} free in ${nb(chosen).toLowerCase()}.`, p, null, chosen, 'placed');
    }
  }

  const unplaced = where.flatMap((w, p) => (w === -1 ? [p] : []));
  const result: FitResult = {
    where: [...where],
    placed: procSizes.length - unplaced.length,
    unplaced,
    freeTotal: free.reduce((a, b) => a + b, 0),
    largestHole: Math.max(...free),
  };
  snap(L.done, `${result.placed} of ${procSizes.length} placed`, unplaced.length === 0 ? 'Every process found a block.' : `${unplaced.map(np).join(', ')} could not be placed. Free space in total: ${result.freeTotal}; the largest single hole: ${result.largestHole}.`, null, null, null, null, 'done');
  return { steps, result };
}

export const describeAllocation = (r: FitResult, procs: readonly number[]): string =>
  r.unplaced.length === 0
    ? `All ${plural(procs.length, 'process', 'processes')} placed`
    : `${r.placed} of ${procs.length} placed. ${r.unplaced.map((p) => `P${p + 1}`).join(', ')} could not be placed`;

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  code: readonly string[];
}

export const ALGORITHMS: Readonly<Record<FitId, AlgorithmInfo>> = {
  first: {
    name: 'First Fit',
    summary: 'Scan the blocks from the start and use the first one that is big enough. Fast, and it tends to leave small holes at the front.',
    rule: 'For each process, take the first block with free ≥ size. Subtract the size from that block.',
    shortcut: 'Stop at the first block that fits; no need to look at the rest.',
    mistake: 'Using the original block sizes. After a process is placed, that block has less free space.',
    time: 'O(n · m) for n processes and m blocks',
    code: FIRST_FIT_CODE,
  },
  best: {
    name: 'Best Fit',
    summary: 'Look at every block and use the smallest one that is big enough. It leaves the smallest leftover, but the leftovers are often too tiny to use.',
    rule: 'For each process, among blocks with free ≥ size choose the one with the smallest free space.',
    shortcut: 'List the blocks that fit, then take the smallest. If two are equal, the earlier one wins.',
    mistake: 'Choosing the block closest in size to the original block, not to the free space remaining.',
    time: 'O(n · m)',
    code: BEST_FIT_CODE,
  },
  worst: {
    name: 'Worst Fit',
    summary: 'Look at every block and use the largest one. The leftover piece is as big as possible, so it is more likely to be useful later.',
    rule: 'For each process, among blocks with free ≥ size choose the one with the largest free space.',
    shortcut: 'Only the largest free block matters: if the process does not fit there, it fits nowhere.',
    mistake: 'Confusing it with Best Fit. Worst Fit picks the largest block, which can leave nothing big enough for a later large process.',
    time: 'O(n · m)',
    code: WORST_FIT_CODE,
  },
};
