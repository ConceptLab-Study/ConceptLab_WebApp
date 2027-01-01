import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Page replacement: FIFO, LRU and Optimal on a reference string with a fixed number of frames.
 * Ties for Optimal (several pages never used again) go to the lowest frame number, as in the C++ listing.
 * Pure TypeScript.
 */
export const MAX_REFS = 30;
export const MAX_FRAMES = 8;
export const MAX_PAGE = 99;

export type PageId = 'fifo' | 'lru' | 'optimal';
export const ALGORITHM_IDS: readonly PageId[] = ['fifo', 'lru', 'optimal'];

export const FIFO_CODE: readonly string[] = [
  'int fifo(const vector<int>& refs, int frames) {',
  '    vector<int> mem;',
  '    int next = 0, faults = 0;',
  '    for (int page : refs) {',
  '        if (find(mem.begin(), mem.end(), page) != mem.end())',
  '            continue;',
  '        faults++;',
  '        if ((int)mem.size() < frames) {',
  '            mem.push_back(page);',
  '        } else {',
  '            mem[next] = page;',
  '            next = (next + 1) % frames;',
  '        }',
  '    }',
  '    return faults;',
  '}',
];

export const LRU_CODE: readonly string[] = [
  'int lru(const vector<int>& refs, int frames) {',
  '    vector<int> mem, last;',
  '    int faults = 0;',
  '    for (int i = 0; i < (int)refs.size(); i++) {',
  '        auto it = find(mem.begin(), mem.end(), refs[i]);',
  '        if (it != mem.end()) {',
  '            last[it - mem.begin()] = i;',
  '            continue;',
  '        }',
  '        faults++;',
  '        if ((int)mem.size() < frames) {',
  '            mem.push_back(refs[i]);',
  '            last.push_back(i);',
  '        } else {',
  '            int v = 0;',
  '            for (int k = 1; k < frames; k++)',
  '                if (last[k] < last[v]) v = k;',
  '            mem[v] = refs[i];',
  '            last[v] = i;',
  '        }',
  '    }',
  '    return faults;',
  '}',
];

export const OPTIMAL_CODE: readonly string[] = [
  'int optimal(const vector<int>& refs, int frames) {',
  '    vector<int> mem;',
  '    int faults = 0, n = refs.size();',
  '    for (int i = 0; i < n; i++) {',
  '        if (find(mem.begin(), mem.end(), refs[i]) != mem.end())',
  '            continue;',
  '        faults++;',
  '        if ((int)mem.size() < frames) {',
  '            mem.push_back(refs[i]);',
  '            continue;',
  '        }',
  '        int v = 0, far = -1;',
  '        for (int k = 0; k < frames; k++) {',
  '            int j = i + 1;',
  '            while (j < n && refs[j] != mem[k]) j++;',
  '            if (j > far) { far = j; v = k; }',
  '        }',
  '        mem[v] = refs[i];',
  '    }',
  '    return faults;',
  '}',
];

/** Highlighted line numbers (1-based) in the listings above. */
export const LINES: Readonly<Record<PageId, Readonly<Record<string, number>>>> = {
  fifo: { check: 5, hit: 6, load: 9, replace: 11, done: 15 },
  lru: { check: 5, hit: 7, load: 12, replace: 18, done: 22 },
  optimal: { check: 5, hit: 6, load: 9, replace: 18, done: 20 },
};

export interface PageColumn {
  page: number;
  /** The frames after this reference was handled. */
  frames: readonly (number | null)[];
  outcome: 'hit' | 'fault';
  /** The frame that was hit or loaded. */
  slot: number;
  /** The page thrown out to make room, if any. */
  replaced: number | null;
}

export interface PageState {
  refs: readonly number[];
  frameCount: number;
  /** One column for every reference handled so far. */
  columns: readonly PageColumn[];
  /** The frames right now. */
  frames: readonly (number | null)[];
  /** Index of the reference being handled; null before the first and after the last. */
  current: number | null;
  /** The frame in play: where the page was found, or where it was loaded. */
  slot: number | null;
  /** What this step found out: still checking, a hit, a free frame used, or a page replaced. */
  phase: 'checking' | 'hit' | 'free' | 'replaced' | null;
  faults: number;
  hits: number;
  /** A short caption for each frame that explains the replacement rule (for example "last used at 3"). */
  notes: readonly string[];
  status: 'running' | 'done';
}
export interface PageResult { faults: number; hits: number; columns: PageColumn[] }

export function parseReferences(text: string): number[] {
  const parts = text.split(/[\s,;]+/).filter((p) => p !== '');
  if (parts.length === 0) throw new Error('Enter at least one page number');
  if (parts.length > MAX_REFS) throw new RangeError(`Please use at most ${MAX_REFS} page references (you entered ${parts.length})`);
  return parts.map((p) => {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > MAX_PAGE) throw new Error(`"${p}" is not a page number. Use whole numbers from 0 to ${MAX_PAGE}`);
    return n;
  });
}

export function tracePageReplacement(id: PageId, refs: readonly number[], frameCount: number): ExecutionTrace<PageState, PageResult> {
  if (refs.length === 0) throw new Error('Enter at least one page number');
  if (refs.length > MAX_REFS) throw new RangeError(`More than ${MAX_REFS} references`);
  if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > MAX_FRAMES) throw new RangeError(`The number of frames must be a whole number from 1 to ${MAX_FRAMES}`);

  const L = LINES[id];
  const mem: (number | null)[] = Array.from({ length: frameCount }, () => null);
  const last: number[] = Array.from({ length: frameCount }, () => -1);
  const columns: PageColumn[] = [];
  const steps: ExecutionStep<PageState>[] = [];
  let used = 0;
  let next = 0; // FIFO: the frame that will be replaced next
  let faults = 0;
  let hits = 0;

  const notes = (i: number | null): string[] =>
    mem.map((page, k) => {
      if (page === null) return '';
      if (id === 'fifo') return used === frameCount && k === next ? 'out next' : '';
      if (id === 'lru') return `last used ${last[k]}`;
      if (i === null) return '';
      const j = refs.findIndex((r, idx) => idx > i && r === page);
      return j === -1 ? 'not used again' : `next used ${j}`;
    });
  const snap = (line: number | undefined, action: string, explanation: string, current: number | null, slot: number | null, phase: PageState['phase'], status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: { refs, frameCount, columns: [...columns], frames: [...mem], current, slot, phase, faults, hits, notes: notes(current), status },
    });
  const word = { fifo: 'oldest', lru: 'least recently used', optimal: 'used farthest in the future' }[id];

  for (let i = 0; i < refs.length; i++) {
    const page = refs[i];
    const found = mem.indexOf(page);
    snap(L.check, `Reference ${i + 1}: page ${page}`, `Is page ${page} already in one of the ${frameCount} frame${frameCount === 1 ? '' : 's'}?`, i, found === -1 ? null : found, 'checking');

    if (found !== -1) {
      hits++;
      last[found] = i;
      columns.push({ page, frames: [...mem], outcome: 'hit', slot: found, replaced: null });
      snap(L.hit, `Hit: page ${page} is in frame ${found + 1}`, `Yes, so nothing needs to be loaded. ${id === 'lru' ? `Its last-use time becomes ${i}.` : id === 'fifo' ? 'FIFO ignores hits: the order of loading does not change.' : 'No page fault.'}`, i, found, 'hit');
      continue;
    }

    faults++;
    if (used < frameCount) {
      const slot = used++;
      mem[slot] = page;
      last[slot] = i;
      columns.push({ page, frames: [...mem], outcome: 'fault', slot, replaced: null });
      snap(L.load, `Fault: load page ${page} into frame ${slot + 1}`, `Page ${page} is not in memory (a page fault), and frame ${slot + 1} is still empty, so it is loaded there.`, i, slot, 'free');
      continue;
    }

    let v = 0;
    let why = '';
    if (id === 'fifo') {
      v = next;
      next = (next + 1) % frameCount;
      why = `FIFO replaces the page that has been in memory longest. That is page ${mem[v]} in frame ${v + 1}.`;
    } else if (id === 'lru') {
      for (let k = 1; k < frameCount; k++) if (last[k] < last[v]) v = k;
      why = `Last used: ${mem.map((p, k) => `page ${p} at ${last[k]}`).join(', ')}. LRU replaces the page unused for the longest time: page ${mem[v]}.`;
    } else {
      let far = -1;
      const nextUse: string[] = [];
      for (let k = 0; k < frameCount; k++) {
        let j = i + 1;
        while (j < refs.length && refs[j] !== mem[k]) j++;
        nextUse.push(`page ${mem[k]} ${j === refs.length ? 'never again' : `at ${j}`}`);
        if (j > far) { far = j; v = k; }
      }
      why = `Next use: ${nextUse.join(', ')}. Optimal replaces the page ${word}: page ${mem[v]}${far === refs.length ? ' (never used again)' : ''}.`;
    }
    const out = mem[v]!;
    mem[v] = page;
    last[v] = i;
    columns.push({ page, frames: [...mem], outcome: 'fault', slot: v, replaced: out });
    snap(L.replace, `Fault: replace page ${out} with ${page}`, `Page ${page} is not in memory and every frame is full. ${why}`, i, v, 'replaced');
  }

  snap(L.done, `${plural(faults, 'page fault')}`, `${plural(hits, 'hit')} and ${plural(faults, 'fault')} in ${plural(refs.length, 'reference')}. Hit ratio ${Math.round((hits / refs.length) * 1000) / 10}%, fault ratio ${Math.round((faults / refs.length) * 1000) / 10}%.`, null, null, null, 'done');
  return { steps, result: { faults, hits, columns: [...columns] } };
}

export const describePages = (r: PageResult, total: number): string =>
  `${plural(r.faults, 'page fault')} and ${plural(r.hits, 'hit')} in ${plural(total, 'reference')}`;

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  code: readonly string[];
}

export const ALGORITHMS: Readonly<Record<PageId, AlgorithmInfo>> = {
  fifo: {
    name: 'FIFO',
    summary: 'First In First Out: when memory is full, replace the page that has been there the longest, whether or not it was used recently.',
    rule: 'On a fault with all frames full, replace the oldest loaded page. A hit changes nothing.',
    shortcut: 'Frames fill in order and are then replaced in the same order, round and round.',
    mistake: 'Moving a page to the back after a hit (that is LRU). FIFO can even get worse with more frames: Belady\'s anomaly (try the example).',
    time: 'O(n · frames)',
    code: FIFO_CODE,
  },
  lru: {
    name: 'LRU',
    summary: 'Least Recently Used: replace the page whose last use is the furthest in the past, on the guess that it will not be needed soon.',
    rule: 'Remember when each page was last used (hits count). On a fault with all frames full, replace the smallest last-use time.',
    shortcut: 'Look backwards from the current reference: the page you meet last is the one to replace.',
    mistake: 'Not updating the last-use time on a hit.',
    time: 'O(n · frames)',
    code: LRU_CODE,
  },
  optimal: {
    name: 'Optimal',
    summary: 'Replace the page that will not be needed for the longest time. It needs to know the future, so it is not usable in practice, but it gives the fewest possible faults and is the yardstick for the others.',
    rule: 'On a fault with all frames full, look forward: replace the page whose next use is the furthest away, or that is never used again.',
    shortcut: 'Look forwards from the current reference. A page never used again is the best victim.',
    mistake: 'Looking backwards (that is LRU). If two pages are never used again, either is fine; here the lower frame number goes first.',
    time: 'O(n² · frames)',
    code: OPTIMAL_CODE,
  },
};
