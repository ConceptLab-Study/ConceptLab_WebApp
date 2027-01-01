import { parseNumberList } from '../../utils/numberList';
import { ALGORITHMS as SORTS, ALGORITHM_IDS as SORT_IDS, traceSort, type SortAlgorithmId, type SortState } from '../algorithms/sorting/solver';
import { traceLinearSearch, type LinearState } from '../algorithms/searching/solver';
import { traceBinarySearch, type BinarySearchState } from '../algorithms/binary-search/solver';
import { ALGORITHMS as PAGES, ALGORITHM_IDS as PAGE_IDS, MAX_FRAMES, parseReferences, tracePageReplacement, type PageId } from '../algorithms/page-replacement/solver';
import { ALGORITHMS as DISKS, ALGORITHM_IDS as DISK_IDS, MAX_CYLINDERS, parseRequests, traceDisk, type DiskId } from '../algorithms/disk-scheduling/solver';
import { ALGORITHMS as SCHEDS, ALGORITHM_IDS as SCHED_IDS, fmt2, parseProcesses, traceSchedule, type SchedId } from '../algorithms/cpu-scheduling/solver';
import { ALGORITHMS as FITS, ALGORITHM_IDS as FIT_IDS, MAX_BLOCKS, MAX_PROCESSES, parseSizes, traceAllocation, type FitId } from '../algorithms/memory-allocation/solver';
import { ALGORITHMS as MATCHES, traceKmp, traceRabinKarp } from '../algorithms/string-matching/solver';
import { ALGORITHMS as FIBS, ALGORITHM_IDS as FIB_IDS, MAX_N, traceFibonacci, type FibId } from '../algorithms/fibonacci/solver';
import { ALGORITHMS as GRAPHS, describeGraph, parseGraph, traceGraph, type GraphId, type GraphState } from '../algorithms/graphs/solver';
import { ALGORITHMS as HASHES, LIMITS as HASH_LIMITS, layoutOf, parseOps, traceHashing, type HashId } from '../algorithms/hashing/solver';
import { parseTreeValues, traceTree, treeHeight, type TreeId, type TreeState } from '../algorithms/trees/solver';
import { traceKnapsack, traceUnbounded } from '../algorithms/dp/solver';
import type { BarTone } from '../../visualizers/charts/BarChart';
import type { CellTone } from '../../visualizers/arrays/ArrayStrip';
import type { FamilyDef, Frame, Lane, LaneStep } from './lanes';

type V = Readonly<Record<string, string>>;

function whole(text: string | undefined, what: string, lo: number, hi: number): number {
  const t = (text ?? '').trim();
  const x = Number(t);
  if (t === '' || !Number.isInteger(x) || x < lo || x > hi) throw new Error(`${what} must be a whole number from ${lo} to ${hi}`);
  return x;
}
const list = (xs: readonly (number | string)[]): string => (xs.length ? xs.join(', ') : 'none');

/* ---------------------------------------------------------------- sorting */

const ITEM_LIMIT = 40;
function numbers(v: V): number[] {
  let values: number[];
  try { values = parseNumberList(v.list ?? ''); } catch (e) { throw new Error(`List: ${e instanceof Error ? e.message : 'invalid'}`); }
  if (values.length > ITEM_LIMIT) throw new Error(`List: please use at most ${ITEM_LIMIT} numbers (you entered ${values.length})`);
  return values;
}

function sortTones(st: SortState): Record<number, BarTone> {
  const tones: Record<number, BarTone> = {};
  const done = new Set(st.done);
  st.values.forEach((_, i) => {
    if (done.has(i)) tones[i] = 'done';
    else if (st.range && (i < st.range[0] || i > st.range[1])) tones[i] = 'dim';
    else tones[i] = 'default';
  });
  if (st.marked !== null) tones[st.marked] = 'marked';
  st.active.forEach((i) => { tones[i] = 'active'; });
  return tones;
}

function sortLane(id: string, v: V): Lane {
  const t = traceSort(id as SortAlgorithmId, numbers(v));
  const moveLabel = SORTS[id as SortAlgorithmId].moveWord === 'writes' ? 'Writes' : 'Swaps';
  return {
    id, name: SORTS[id as SortAlgorithmId].name,
    steps: t.steps.map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.comparisons + s.state.moves,
      counters: [{ label: 'Comparisons', value: s.state.comparisons }, { label: moveLabel, value: s.state.moves }],
      frame: { kind: 'bars', values: s.state.values, tones: sortTones(s.state), pointers: s.state.marked !== null && s.state.markedLabel ? { [s.state.marked]: s.state.markedLabel } : {} },
    })),
    answer: `Sorted with ${t.result.comparisons} comparisons and ${t.result.moves} ${moveLabel.toLowerCase()}.`,
    measure: { label: 'Work (comparisons plus swaps or writes)', lowerIsBetter: true },
    score: t.result.comparisons + t.result.moves,
  };
}

/* -------------------------------------------------------------- searching */

function linearFrame(st: LinearState): Frame {
  const tones: Record<number, CellTone> = {};
  const pointers: Record<number, string> = {};
  st.values.forEach((_, i) => {
    if (st.status === 'not-found') tones[i] = 'dim';
    else if (st.status === 'found') tones[i] = i === st.foundIndex ? 'done' : 'dim';
    else if (st.index !== null && i < st.index) tones[i] = 'dim';
    else tones[i] = i === st.index ? 'active' : 'default';
  });
  if (st.index !== null && st.status === 'running') pointers[st.index] = 'i';
  return { kind: 'cells', items: st.values.map(String), tones, pointers };
}

function binaryFrame(st: BinarySearchState): Frame {
  const tones: Record<number, CellTone> = {};
  const pointers: Record<number, string> = {};
  st.values.forEach((_, i) => { tones[i] = st.status === 'not-found' || i < st.low || i > st.high ? 'dim' : 'default'; });
  const midIn = st.mid !== null && st.status !== 'not-found' && st.mid >= st.low && st.mid <= st.high;
  if (midIn) tones[st.mid as number] = 'active';
  if (st.status === 'found' && st.foundIndex !== null) tones[st.foundIndex] = 'done';
  if (st.status !== 'not-found') {
    const at: Record<number, string[]> = {};
    const put = (i: number | null, l: string) => { if (i !== null && i >= 0 && i < st.values.length) (at[i] ??= []).push(l); };
    put(st.low, 'L'); if (midIn) put(st.mid, 'M'); put(st.high, 'H');
    for (const [i, l] of Object.entries(at)) pointers[Number(i)] = l.join('/');
  }
  return { kind: 'cells', items: st.values.map(String), tones, pointers };
}

function searchLane(id: string, v: V): Lane {
  const sorted = [...numbers(v)].sort((a, b) => a - b);
  const tText = (v.target ?? '').trim();
  const target = Number(tText);
  if (tText === '' || !Number.isFinite(target)) throw new Error(tText === '' ? 'Enter the number to search for' : `Target: "${tText}" is not a number`);
  const linear = id === 'linear';
  const t = linear ? traceLinearSearch(sorted, target) : traceBinarySearch(sorted, target);
  const r = t.result as { found: boolean; index: number | null; comparisons: number };
  return {
    id, name: linear ? 'Linear search' : 'Binary search',
    steps: (t.steps as { action: string; explanation: string; state: LinearState & BinarySearchState }[]).map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.comparisons,
      counters: [{ label: 'Comparisons', value: s.state.comparisons }],
      frame: linear ? linearFrame(s.state) : binaryFrame(s.state),
    })),
    answer: `${r.found ? `Found at index ${r.index}` : 'Not found'} after ${r.comparisons} comparisons.`,
    measure: { label: 'Comparisons', lowerIsBetter: true },
    score: r.comparisons,
  };
}

/* ------------------------------------------------------ page replacement */

function pagesLane(id: string, v: V): Lane {
  const refs = parseReferences(v.refs ?? '');
  const frames = whole(v.frames, 'Frames', 1, MAX_FRAMES);
  const t = tracePageReplacement(id as PageId, refs, frames);
  return {
    id, name: PAGES[id as PageId].name,
    steps: t.steps.map((s) => {
      const all = s.state.columns, cols = all.slice(-6);
      return {
        action: s.action, explanation: s.explanation, work: s.state.faults,
        counters: [{ label: 'Page faults', value: s.state.faults }, { label: 'Hits', value: s.state.hits }],
        frame: {
          kind: 'grid', headers: ['', ...cols.map((c) => String(c.page))],
          rows: [
            ...Array.from({ length: frames }, (_, k) => [`F${k + 1}`, ...cols.map((c) => (c.frames[k] === null || c.frames[k] === undefined ? '–' : String(c.frames[k])))]),
            ['Result', ...cols.map((c) => (c.outcome === 'fault' ? 'Fault' : 'Hit'))],
          ],
          highlightLast: true,
          caption: all.length > cols.length ? `Showing the latest ${cols.length} of ${all.length} references so far (F = frame).` : 'F = frame',
        } as Frame,
      };
    }),
    answer: `${t.result.faults} page faults and ${t.result.hits} hits for ${refs.length} references.`,
    measure: { label: 'Page faults', lowerIsBetter: true },
    score: t.result.faults,
  };
}

/* --------------------------------------------------------------- disk */

function diskLane(id: string, v: V): Lane {
  const size = whole(v.size, 'Cylinders', 2, MAX_CYLINDERS);
  const requests = parseRequests(v.requests ?? '', size);
  const head = whole(v.head, 'Head start', 0, size - 1);
  const t = traceDisk(id as DiskId, requests, head, size, { direction: v.direction === 'down' ? 'down' : 'up' });
  return {
    id, name: DISKS[id as DiskId].name,
    steps: t.steps.map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.total,
      counters: [{ label: 'Head movement', value: s.state.total }],
      frame: { kind: 'facts', rows: [['Head at', String(s.state.head)], ['Served so far', list(s.state.served)], ['Still waiting', list(s.state.pending)]] },
    })),
    answer: `Total head movement ${t.result.total} cylinders. Order: ${list(t.result.order)}.`,
    measure: { label: 'Head movement (cylinders)', lowerIsBetter: true },
    score: t.result.total,
  };
}

/* ---------------------------------------------------------------- CPU */

function cpuLane(id: string, v: V): Lane {
  const procs = parseProcesses(v.procs ?? '', id === 'priority');
  const t = traceSchedule(id as SchedId, procs, whole(v.quantum, 'Time quantum', 1, 30));
  const name = (i: number | null) => (i === null ? 'idle' : procs[i].name);
  return {
    id, name: SCHEDS[id as SchedId].name,
    steps: t.steps.map((s) => {
      const st = s.state;
      return {
        action: s.action, explanation: s.explanation, work: 0,
        counters: [{ label: 'Finished', value: st.completion.filter((c) => c !== null).length }],
        frame: {
          kind: 'facts',
          rows: [['Time', String(st.time)], ['Running', st.running === null ? 'nobody yet' : name(st.running)], ['Waiting', list(st.ready.filter((i) => i !== st.running).map(name))], ['Timeline', st.gantt.length ? st.gantt.map((g) => `${name(g.pid)} ${g.start}-${g.end}`).join('  ') : 'empty']],
        } as Frame,
      } satisfies LaneStep;
    }),
    answer: `Average waiting ${fmt2(t.result.avgWaiting)}, turnaround ${fmt2(t.result.avgTurnaround)}, response ${fmt2(t.result.avgResponse)}.`,
    measure: { label: 'Average waiting time', lowerIsBetter: true },
    score: t.result.avgWaiting,
  };
}

/* ------------------------------------------------------------- memory */

function memoryLane(id: string, v: V): Lane {
  const blocks = parseSizes('block', v.blocks ?? '', MAX_BLOCKS);
  const procs = parseSizes('process', v.procs ?? '', MAX_PROCESSES);
  const t = traceAllocation(id as FitId, blocks, procs);
  return {
    id, name: FITS[id as FitId].name,
    steps: t.steps.map((s) => {
      const placed = s.state.where.filter((w) => w !== null && w >= 0).length;
      const failed = s.state.where.filter((w) => w === -1).length;
      return {
        action: s.action, explanation: s.explanation, work: 0,
        counters: [{ label: 'Placed', value: placed }, { label: 'Could not place', value: failed }],
        frame: {
          kind: 'facts',
          rows: [['Placing', s.state.current === null ? 'none right now' : `P${s.state.current + 1} (size ${procs[s.state.current]})`], ['Free space in each block', s.state.blocks.map((b) => b.free).join(', ')], ['Where each process went', s.state.where.map((w, i) => `P${i + 1}: ${w === null ? 'waiting' : w === -1 ? 'no room' : `block ${w + 1}`}`).join('  ')]],
        } as Frame,
      } satisfies LaneStep;
    }),
    answer: `${t.result.placed} of ${procs.length} placed; ${t.result.freeTotal} units left free, largest hole ${t.result.largestHole}.`,
    measure: { label: 'Processes that could not be placed', lowerIsBetter: true },
    score: t.result.unplaced.length,
  };
}

/* ----------------------------------------------------- string matching */

function matchLane(id: string, v: V): Lane {
  const text = v.text ?? '', pattern = v.pattern ?? '';
  if (pattern === '') throw new Error('Enter a pattern to look for');
  const kmp = id === 'kmp';
  const t = kmp ? traceKmp(text, pattern) : traceRabinKarp(text, pattern);
  const m = pattern.length;
  const mk = (items: readonly string[], active: number[], matches: readonly number[], caption: string): Frame => {
    const tones: Record<number, CellTone> = {};
    items.forEach((_, i) => { tones[i] = 'default'; });
    matches.forEach((s) => { for (let k = s; k < s + m; k++) tones[k] = 'done'; });
    active.forEach((i) => { if (i >= 0 && i < items.length) tones[i] = 'active'; });
    return { kind: 'cells', items, tones, pointers: {}, caption };
  };
  const steps: LaneStep[] = kmp
    ? (t.steps as { action: string; explanation: string; state: import('../algorithms/string-matching/solver').KmpState }[]).map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.comparisons,
      counters: [{ label: 'Character comparisons', value: s.state.comparisons }],
      frame: mk(s.state.text, s.state.phase === 'search' && s.state.cmp ? [s.state.cmp.a] : [], s.state.matches, `Pattern: ${pattern}`),
    }))
    : (t.steps as { action: string; explanation: string; state: import('../algorithms/string-matching/solver').RkState }[]).map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.hashChecks + s.state.charChecks,
      counters: [{ label: 'Hash checks', value: s.state.hashChecks }, { label: 'Character checks', value: s.state.charChecks }],
      frame: mk(s.state.text, s.state.start === null ? [] : Array.from({ length: m }, (_, k) => (s.state.start as number) + k), s.state.matches, `Pattern: ${pattern}`),
    }));
  const r = t.result as { matches: number[] };
  const score = steps[steps.length - 1].work;
  return {
    id, name: MATCHES[id as 'kmp' | 'rabin-karp'].name, steps,
    answer: `${r.matches.length ? `Found at ${list(r.matches)}` : 'No match'} with ${score} checks.`,
    measure: { label: 'Checks (character comparisons, or hash plus character checks)', lowerIsBetter: true },
    score,
  };
}

/* ---------------------------------------------------------- Fibonacci */

function fibLane(id: string, v: V): Lane {
  const n = whole(v.n, 'n', 0, MAX_N[id as FibId]);
  const t = traceFibonacci(id as FibId, n);
  return {
    id, name: FIBS[id as FibId].name,
    steps: t.steps.map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.totalCalls + s.state.additions,
      counters: [{ label: 'Function calls', value: s.state.totalCalls }, { label: 'Additions', value: s.state.additions }],
      frame: { kind: 'facts', rows: [['Working on', s.state.current === null ? 'nothing right now' : `fib(${s.state.current})`], ['Calls waiting', String(s.state.frames.length)], ['Stored values', list(s.state.table.map((x, i) => (x === null ? '' : `fib(${i})=${x}`)).filter(Boolean))]] } as Frame,
    })),
    answer: `fib(${n}) = ${t.result.value} with ${t.result.calls} calls and ${t.result.additions} additions.`,
    measure: { label: 'Work (calls plus additions)', lowerIsBetter: true },
    score: t.result.calls + t.result.additions,
  };
}


/* ------------------------------------------------------------- graphs */

const gname = (st: GraphState, i: number | null): string => (i === null ? '–' : st.names[i]);

function graphLane(kind: 'search' | 'path' | 'tree') {
  return (id: string, v: V): Lane => {
    const directed = kind === 'tree' ? false : v.directed === 'directed';
    const g = parseGraph(v.edges ?? '', directed);
    const startName = (v.start ?? '').trim();
    const start = g.names.indexOf(startName);
    if (kind !== 'tree' && start < 0) throw new Error(`Start vertex "${startName}" is not in the graph. Vertices: ${g.names.join(', ')}`);
    const gid = id as GraphId;
    let t: ReturnType<typeof traceGraph>;
    try {
      t = traceGraph(gid, g, Math.max(start, 0));
    } catch (e) {
      if (gid !== 'dijkstra' || !(e instanceof Error)) throw e;
      const step: LaneStep = { action: 'Cannot run', explanation: e.message, work: 0, counters: [{ label: 'Edges looked at', value: 0 }], frame: { kind: 'facts', rows: [['Problem', e.message]] } };
      return { id, name: GRAPHS[gid].name, steps: [step], answer: e.message, measure: { label: 'Edges looked at', lowerIsBetter: true }, score: 0, failed: e.message };
    }
    const valueLabel = kind === 'path' ? 'Distance' : kind === 'tree' ? 'Key / component' : 'Visit number';
    let peak = 0;
    const steps: LaneStep[] = t.steps.map((s) => {
      const st = s.state;
      peak = Math.max(peak, st.frontier.length);
      const tree = st.edges.map((e, i) => (st.edgeTone[i] === 'tree' ? `${st.names[e.from]}-${st.names[e.to]}${kind === 'search' ? '' : ` (${e.w})`}` : '')).filter(Boolean);
      const rows: [string, string][] = [['Working on', gname(st, st.current)], ['Visited in order', list(st.order.map((i) => st.names[i]))]];
      if (kind === 'search') rows.push([gid === 'bfs' ? 'Queue (waiting)' : 'Path (stack)', list(st.frontier.map((i) => st.names[i]))]);
      if (kind === 'path') rows.push([valueLabel, st.names.map((nm, i) => `${nm}=${st.value[i] === null ? '∞' : st.value[i]}`).join('  ')]);
      if (kind !== 'search') rows.push(['Chosen edges', list(tree)]);
      if (kind === 'tree') rows.push(['Total weight so far', String(st.total)]);
      const counters = kind === 'search'
        ? [{ label: 'Vertices visited', value: st.order.length }, { label: 'Most held at once', value: peak }]
        : [{ label: 'Edges looked at', value: st.looked }, { label: 'Updates', value: st.updates }];
      return { action: s.action, explanation: s.explanation, work: kind === 'search' ? 0 : st.looked, counters, frame: { kind: 'facts', rows } as Frame };
    });
    const score = kind === 'search' ? peak : steps[steps.length - 1].counters[0].value;
    const answer = describeGraph(gid, t.result, g, Math.max(start, 0));
    return {
      id, name: GRAPHS[gid].name, steps, answer: kind === 'search' ? `${answer}. Most vertices held at once: ${peak}.` : `${answer}. Edges looked at: ${score}.`,
      measure: { label: kind === 'search' ? 'Most vertices held in the waiting list at once' : 'Edges looked at', lowerIsBetter: true },
      score,
    };
  };
}

const graphFields = (withDirection: boolean): FamilyDef['fields'] => [
  { key: 'edges', label: 'Edges (one per line: from to weight)', kind: 'area' },
  { key: 'start', label: 'Start vertex', short: true },
  ...(withDirection ? [{ key: 'directed', label: 'Edges are', kind: 'select' as const, short: true, options: [{ value: 'undirected', label: 'Undirected' }, { value: 'directed', label: 'Directed' }] }] : []),
];
const TEXTBOOK = 'A B 7\nA C 9\nA F 14\nB C 10\nB D 15\nC D 11\nC F 2\nD E 6\nE F 9';

/* ------------------------------------------------------------ hashing */

function hashLane(id: string, v: V): Lane {
  const size = whole(v.size, 'Table size', HASH_LIMITS.minSize, HASH_LIMITS.maxSize);
  const t = traceHashing(id as HashId, size, parseOps(v.ops ?? ''));
  return {
    id, name: HASHES[id as HashId].name,
    steps: t.steps.map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.totalProbes,
      counters: [{ label: 'Probes', value: s.state.totalProbes }, { label: 'Collisions', value: s.state.collisions }],
      frame: { kind: 'facts', rows: [['Table', layoutOf(s.state.kind, s.state.slots, s.state.chains)], ['Now doing', s.state.op ? `${s.state.op.kind} ${s.state.op.key}` : 'nothing yet'], ['Slots tried', list(s.state.probes)]] } as Frame,
    })),
    answer: `${t.result.probes} probes and ${t.result.collisions} collisions. Final table: ${t.result.layout}.`,
    measure: { label: 'Probes (slots or chain items looked at)', lowerIsBetter: true },
    score: t.result.probes,
  };
}

/* -------------------------------------------------------------- trees */

function levelsOf(st: TreeState): string {
  if (st.root === null) return 'empty';
  const out: string[] = [];
  let row: number[] = [st.root];
  while (row.length) {
    out.push(row.map((i) => st.values[i]).join(', '));
    row = row.flatMap((i) => [st.left[i], st.right[i]].filter((c): c is number => c !== null));
  }
  return out.map((r, i) => `${i + 1}: ${r}`).join('   ');
}

function treeLane(id: string, v: V): Lane {
  const values = parseTreeValues(v.values ?? '');
  const t = traceTree(id as TreeId, values);
  const height = treeHeight(t.result.tree);
  return {
    id, name: id === 'insert' ? 'Plain BST' : 'AVL tree',
    steps: t.steps.map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.compares + s.state.rotations,
      counters: [{ label: 'Comparisons', value: s.state.compares }, { label: 'Rotations', value: s.state.rotations }],
      frame: { kind: 'facts', rows: [['Tree, level by level', levelsOf(s.state)], ['Working on', s.state.current === null ? 'nothing right now' : String(s.state.values[s.state.current])]] } as Frame,
    })),
    answer: `Final height ${height}, ${t.result.compares} comparisons, ${t.result.rotations} rotations.`,
    measure: { label: 'Height of the finished tree (a lower tree is faster to search)', lowerIsBetter: true },
    score: height,
  };
}

/* ---------------------------------------------------------------- DP */

function knapsackLane(id: string, v: V): Lane {
  const nums = (t: string | undefined, what: string) => (t ?? '').split(/[\s,;]+/).filter(Boolean).map((x) => { const n = Number(x); if (!Number.isInteger(n)) throw new Error(`${what}: "${x}" is not a whole number`); return n; });
  const w = nums(v.weights, 'Weights'), val = nums(v.values, 'Values');
  if (w.length !== val.length) throw new Error('Give one value for every weight');
  const cap = whole(v.capacity, 'Capacity', 1, 20);
  const t = id === 'knapsack' ? traceKnapsack(w, val, cap) : traceUnbounded(w, val, cap);
  return {
    id, name: id === 'knapsack' ? '0/1 knapsack' : 'Unbounded knapsack',
    steps: t.steps.map((s) => ({
      action: s.action, explanation: s.explanation, work: s.state.filled,
      counters: [{ label: 'Table cells filled', value: s.state.filled }],
      frame: { kind: 'grid', headers: ['', ...s.state.colLabels], rows: s.state.grid.map((r, i) => [s.state.rowLabels[i], ...r.map((c) => (c === null ? '' : String(c)))]) } as Frame,
    })),
    answer: `Best total value ${t.result.value}. Taken: ${list(t.result.sequence)}.`,
    measure: { label: 'Best total value (higher is better)', lowerIsBetter: false },
    score: t.result.value,
  };
}

/* ---------------------------------------------------------------- list */

const opt = (names: Readonly<Record<string, string>>, ids: readonly string[]) => ids.map((i) => ({ value: i, label: names[i] }));
const namesOf = <T extends string>(ids: readonly T[], f: (id: T) => string): Record<string, string> => Object.fromEntries(ids.map((i) => [i, f(i)]));
void opt;

export const FAMILIES: readonly FamilyDef[] = [
  {
    id: 'sorting', label: 'Sorting', blurb: 'Same list, two sorting methods.',
    ids: SORT_IDS, names: namesOf(SORT_IDS, (i) => SORTS[i].name), defaults: ['bubble', 'merge'],
    fields: [{ key: 'list', label: `List to sort (up to ${ITEM_LIMIT} numbers)` }],
    examples: [
      { label: 'Mixed', values: { list: '5, 2, 9, 1, 7, 3, 8, 4, 6, 10, 12, 11' } },
      { label: 'Already sorted', values: { list: '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12' } },
      { label: 'Reversed', values: { list: '12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1' } },
    ],
    chartTitle: 'Work so far (comparisons plus swaps or writes)', build: sortLane,
  },
  {
    id: 'searching', label: 'Searching a sorted list', blurb: 'The list is put in order first, for both.',
    ids: ['linear', 'binary'], names: { linear: 'Linear search', binary: 'Binary search' }, defaults: ['linear', 'binary'],
    fields: [{ key: 'list', label: `List (up to ${ITEM_LIMIT} numbers)` }, { key: 'target', label: 'Number to find', short: true }],
    examples: [
      { label: 'Near the end', values: { list: '3, 8, 12, 15, 21, 27, 33, 40, 44, 51, 58, 63, 70, 77, 85, 92', target: '85' } },
      { label: 'Near the start', values: { list: '3, 8, 12, 15, 21, 27, 33, 40, 44, 51, 58, 63, 70, 77, 85, 92', target: '8' } },
      { label: 'Not in the list', values: { list: '3, 8, 12, 15, 21, 27, 33, 40, 44, 51, 58, 63, 70, 77, 85, 92', target: '50' } },
    ],
    chartTitle: 'Comparisons so far', build: searchLane,
  },
  {
    id: 'pages', label: 'Page replacement', blurb: 'Fewer page faults is better.',
    ids: PAGE_IDS, names: namesOf(PAGE_IDS, (i) => PAGES[i].name), defaults: ['fifo', 'lru'],
    fields: [{ key: 'refs', label: 'Page references' }, { key: 'frames', label: 'Frames', short: true }],
    examples: [
      { label: 'Textbook string', values: { refs: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', frames: '3' } },
      { label: "Belady's anomaly, 3 frames", values: { refs: '1 2 3 4 1 2 5 1 2 3 4 5', frames: '3' } },
      { label: "Belady's anomaly, 4 frames", values: { refs: '1 2 3 4 1 2 5 1 2 3 4 5', frames: '4' } },
    ],
    chartTitle: 'Page faults so far', build: pagesLane,
  },
  {
    id: 'disk', label: 'Disk scheduling', blurb: 'Less head movement is better.',
    ids: DISK_IDS, names: namesOf(DISK_IDS, (i) => DISKS[i].name), defaults: ['fcfs', 'sstf'],
    fields: [{ key: 'requests', label: 'Requests (cylinders)' }, { key: 'head', label: 'Head starts at', short: true }, { key: 'size', label: 'Cylinders on the disk', short: true },
      { key: 'direction', label: 'Direction (SCAN, C-SCAN, LOOK, C-LOOK)', kind: 'select', short: true, options: [{ value: 'up', label: 'Towards higher' }, { value: 'down', label: 'Towards lower' }] }],
    examples: [
      { label: 'Textbook queue', values: { requests: '98 183 37 122 14 124 65 67', head: '53', size: '200', direction: 'up' } },
      { label: 'Head in the middle', values: { requests: '10 190 100 50 150', head: '100', size: '200', direction: 'up' } },
    ],
    chartTitle: 'Head movement so far', build: diskLane,
  },
  {
    id: 'cpu', label: 'CPU scheduling', blurb: 'Lower average waiting time is better. One process per line: arrival, burst, priority.',
    ids: SCHED_IDS, names: namesOf(SCHED_IDS, (i) => SCHEDS[i].name), defaults: ['fcfs', 'sjf'],
    fields: [{ key: 'procs', label: 'Processes (arrival burst priority, one per line; Priority needs the third number)', kind: 'area' }, { key: 'quantum', label: 'Round Robin quantum', short: true }],
    examples: [
      { label: 'Long job first', values: { procs: '0 8 2\n1 4 1\n2 2 3\n3 1 4', quantum: '2' } },
      { label: 'All arrive together', values: { procs: '0 6 3\n0 3 1\n0 8 4\n0 2 2', quantum: '3' } },
    ],
    chartTitle: null, build: cpuLane,
  },
  {
    id: 'memory', label: 'Memory allocation', blurb: 'Fewer processes left without a block is better.',
    ids: FIT_IDS, names: namesOf(FIT_IDS, (i) => FITS[i].name), defaults: ['first', 'best'],
    fields: [{ key: 'blocks', label: 'Free block sizes' }, { key: 'procs', label: 'Process sizes' }],
    examples: [
      { label: 'Textbook', values: { blocks: '100 500 200 300 600', procs: '212 417 112 426' } },
      { label: 'Worst fit wastes', values: { blocks: '300 600 350 200 750 125', procs: '115 500 358 200 375' } },
    ],
    chartTitle: null, build: memoryLane,
  },
  {
    id: 'strings', label: 'String matching', blurb: 'KMP against Rabin-Karp: how many checks to find every match.',
    ids: ['kmp', 'rabin-karp'], names: { kmp: 'KMP', 'rabin-karp': 'Rabin-Karp' }, defaults: ['kmp', 'rabin-karp'],
    fields: [{ key: 'text', label: 'Text (up to 60 characters)' }, { key: 'pattern', label: 'Pattern (up to 20)', short: true }],
    examples: [
      { label: 'Repeats', values: { text: 'ABABDABACDABABCABABABABCABAB', pattern: 'ABABCABAB' } },
      { label: 'Almost matches', values: { text: 'AAAAAAAAAAAAAAAAAAAAAAAAB', pattern: 'AAAAAB' } },
    ],
    chartTitle: 'Checks so far', build: matchLane,
  },
  {
    id: 'graph-search', label: 'Graph search: BFS and DFS', blurb: 'Both visit every reachable vertex. The difference is the order and how many vertices wait in the list at once.',
    ids: ['bfs', 'dfs'], names: { bfs: 'Breadth-first search', dfs: 'Depth-first search' }, defaults: ['bfs', 'dfs'],
    fields: graphFields(true),
    examples: [
      { label: 'Textbook graph', values: { edges: TEXTBOOK, start: 'A', directed: 'undirected' } },
      { label: 'A long chain', values: { edges: 'A B\nB C\nC D\nD E\nE F', start: 'A', directed: 'undirected' } },
      { label: 'A wide star', values: { edges: 'A B\nA C\nA D\nA E\nA F\nA G', start: 'A', directed: 'undirected' } },
    ],
    chartTitle: null, build: graphLane('search'),
  },
  {
    id: 'graph-path', label: 'Shortest paths: Dijkstra and Bellman-Ford', blurb: 'Edges looked at is the cost. Dijkstra gives wrong answers when an edge is negative; Bellman-Ford does not.',
    ids: ['dijkstra', 'bellman-ford'], names: { dijkstra: 'Dijkstra', 'bellman-ford': 'Bellman-Ford' }, defaults: ['dijkstra', 'bellman-ford'],
    fields: graphFields(true),
    examples: [
      { label: 'Textbook graph', values: { edges: TEXTBOOK, start: 'A', directed: 'undirected' } },
      { label: 'Negative edge', values: { edges: 'S A 4\nS B 5\nB A -3\nA C 2', start: 'S', directed: 'directed' } },
    ],
    chartTitle: 'Edges looked at so far', build: graphLane('path'),
  },
  {
    id: 'graph-mst', label: 'Spanning tree: Prim and Kruskal', blurb: 'Both build a minimum spanning tree of the same weight. Edges looked at is the cost.',
    ids: ['prim', 'kruskal'], names: { prim: 'Prim', kruskal: 'Kruskal' }, defaults: ['prim', 'kruskal'],
    fields: [{ key: 'edges', label: 'Edges (one per line: from to weight)', kind: 'area' }, { key: 'start', label: 'Start vertex (Prim)', short: true }],
    examples: [
      { label: 'Textbook graph', values: { edges: TEXTBOOK, start: 'A' } },
      { label: 'A square with a diagonal', values: { edges: 'A B 1\nB C 2\nC D 3\nD A 4\nA C 5', start: 'A' } },
    ],
    chartTitle: 'Edges looked at so far', build: graphLane('tree'),
  },
  {
    id: 'hashing', label: 'Hash tables', blurb: 'Chaining against probing. Probes are the slots or chain items looked at.',
    ids: ['chaining', 'linear', 'quadratic'], names: { chaining: 'Chaining', linear: 'Linear probing', quadratic: 'Quadratic probing' }, defaults: ['chaining', 'linear'],
    fields: [{ key: 'size', label: 'Table size (3 to 11)', short: true }, { key: 'ops', label: 'Operations (insert 15, find 15, delete 15)' }],
    examples: [
      { label: 'Collisions', values: { size: '7', ops: 'insert 15, insert 22, insert 29, insert 8, find 29, find 36' } },
      { label: 'Delete and reuse', values: { size: '5', ops: 'insert 5, insert 10, insert 15, delete 10, find 15, insert 20' } },
    ],
    chartTitle: 'Probes so far', build: hashLane,
  },
  {
    id: 'trees', label: 'Trees: plain BST and AVL', blurb: 'The same values inserted in the same order. Height decides how fast searching is.',
    ids: ['insert', 'avl'], names: { insert: 'Plain BST', avl: 'AVL tree' }, defaults: ['insert', 'avl'],
    fields: [{ key: 'values', label: 'Values to insert, in order (up to 12)' }],
    examples: [
      { label: 'Sorted values', values: { values: '1 2 3 4 5 6 7' } },
      { label: 'Textbook tree', values: { values: '8 3 10 1 6 14 4 7 13' } },
      { label: 'Several rotations', values: { values: '10 20 30 40 50 25' } },
    ],
    chartTitle: 'Comparisons plus rotations so far', build: treeLane,
  },
  {
    id: 'knapsack', label: 'Knapsack: 0/1 and unbounded', blurb: 'The same items and capacity. 0/1 takes each item once; unbounded may repeat items, so its value can only be as good or better.',
    ids: ['knapsack', 'unbounded'], names: { knapsack: '0/1 knapsack', unbounded: 'Unbounded knapsack' }, defaults: ['knapsack', 'unbounded'],
    fields: [{ key: 'weights', label: 'Weights' }, { key: 'values', label: 'Values' }, { key: 'capacity', label: 'Capacity (1 to 20)', short: true }],
    examples: [
      { label: 'Textbook', values: { weights: '1 3 4 5', values: '1 4 5 7', capacity: '7' } },
      { label: 'Greedy fails', values: { weights: '1 3 4', values: '15 20 30', capacity: '4' } },
    ],
    chartTitle: 'Table cells filled so far', build: knapsackLane,
  },
  {
    id: 'fibonacci', label: 'Fibonacci', blurb: 'Plain recursion against remembering answers.',
    ids: FIB_IDS, names: namesOf(FIB_IDS, (i) => FIBS[i].name), defaults: ['naive', 'memo'],
    fields: [{ key: 'n', label: 'n (plain recursion allows up to 12)', short: true }],
    examples: [{ label: 'n = 6', values: { n: '6' } }, { label: 'n = 10', values: { n: '10' } }, { label: 'n = 12', values: { n: '12' } }],
    chartTitle: 'Calls plus additions so far', build: fibLane,
  },
];

export const familyById = (id: string): FamilyDef => FAMILIES.find((f) => f.id === id) ?? FAMILIES[0];
