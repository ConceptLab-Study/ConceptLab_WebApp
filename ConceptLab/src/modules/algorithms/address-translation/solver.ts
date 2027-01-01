import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Address translation: paging (page table), paging with a small FIFO TLB, and segmentation (base and limit).
 * Every step follows one line of the C++ listing. A failed translation (page fault, bad segment, offset past the
 * limit) is reported as `null`, which is -1 in the C++ code. Pure TypeScript.
 */
export type XlatId = 'paging' | 'tlb' | 'segmentation';
export const ALGORITHM_IDS: readonly XlatId[] = ['paging', 'tlb', 'segmentation'];
export const LIMITS = { minPage: 2, maxPage: 1024, pages: 8, frame: 63, addresses: 10, address: 9999, tlb: 4, segments: 6, base: 9999, limit: 9999 } as const;

export const PAGING_CODE: readonly string[] = [
  'int translate(int addr, int pageSize, const vector<int>& table) {',
  '    int page = addr / pageSize;',
  '    int offset = addr % pageSize;',
  '    if (page >= (int)table.size()) return -1;',
  '    int frame = table[page];',
  '    if (frame < 0) return -1;',
  '    return frame * pageSize + offset;',
  '}',
];
export const TLB_CODE: readonly string[] = [
  'struct Tlb {',
  '    deque<pair<int, int>> entries;   // (page, frame), oldest 1st',
  '    int capacity;',
  '};',
  '',
  'int translate(int addr, int pageSize, const vector<int>& table,',
  '              Tlb& tlb, bool& hit) {',
  '    int page = addr / pageSize;',
  '    int offset = addr % pageSize;',
  '    hit = false;',
  '    for (auto& e : tlb.entries)',
  '        if (e.first == page) {',
  '            hit = true;',
  '            return e.second * pageSize + offset;',
  '        }',
  '    if (page >= (int)table.size()) return -1;',
  '    int frame = table[page];',
  '    if (frame < 0) return -1;',
  '    if ((int)tlb.entries.size() == tlb.capacity)',
  '        tlb.entries.pop_front();',
  '    tlb.entries.push_back({page, frame});',
  '    return frame * pageSize + offset;',
  '}',
];
export const SEG_CODE: readonly string[] = [
  'int translate(int seg, int offset, const vector<int>& base,',
  '              const vector<int>& limit) {',
  '    if (seg < 0 || seg >= (int)base.size()) return -1;',
  '    if (offset < 0 || offset >= limit[seg]) return -1;',
  '    return base[seg] + offset;',
  '}',
];
export const CODE: Readonly<Record<XlatId, readonly string[]>> = { paging: PAGING_CODE, tlb: TLB_CODE, segmentation: SEG_CODE };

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
  paging: {
    split: lineIn(PAGING_CODE, 'int page = addr / pageSize;'),
    range: lineIn(PAGING_CODE, 'if (page >= (int)table.size()) return -1;'),
    frame: lineIn(PAGING_CODE, 'if (frame < 0) return -1;'),
    compute: lineEq(PAGING_CODE, 'return frame * pageSize + offset;'),
  },
  tlb: {
    split: lineIn(TLB_CODE, 'int page = addr / pageSize;'),
    search: lineIn(TLB_CODE, 'for (auto& e : tlb.entries)'),
    hit: lineIn(TLB_CODE, 'return e.second * pageSize + offset;'),
    range: lineIn(TLB_CODE, 'if (page >= (int)table.size()) return -1;'),
    frame: lineIn(TLB_CODE, 'if (frame < 0) return -1;'),
    evict: lineIn(TLB_CODE, 'tlb.entries.pop_front();'),
    insert: lineIn(TLB_CODE, 'tlb.entries.push_back({page, frame});'),
    compute: lineEq(TLB_CODE, 'return frame * pageSize + offset;'),
  },
  segmentation: {
    seg: lineIn(SEG_CODE, 'if (seg < 0 || seg >= (int)base.size()) return -1;'),
    limit: lineIn(SEG_CODE, 'if (offset < 0 || offset >= limit[seg]) return -1;'),
    compute: lineEq(SEG_CODE, 'return base[seg] + offset;'),
  },
} as const;

export interface Translation { input: string; output: string; outcome: 'ok' | 'hit' | 'fault' }
export interface XlatState {
  header: readonly string[];
  rows: readonly (readonly string[])[];
  /** Row of the table being looked at, and how it ended. */
  active: number | null;
  activeKind: 'ok' | 'hit' | 'fault' | null;
  tlb: readonly { page: number; frame: number }[];
  tlbCapacity: number;
  /** The address being translated now, and the translations finished so far. */
  now: string | null;
  done: readonly Translation[];
  hits: number;
  misses: number;
  faults: number;
  status: 'running' | 'done';
}
export interface XlatResult { outputs: readonly (number | null)[]; hits: number; misses: number; faults: number }

const isPow2 = (n: number) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
const int = (v: number, lo: number, hi: number) => Number.isInteger(v) && v >= lo && v <= hi;

export function tracePaging(id: 'paging' | 'tlb', pageSize: number, frames: readonly (number | null)[], addrs: readonly number[], tlbSize = 2): ExecutionTrace<XlatState, XlatResult> {
  if (!isPow2(pageSize) || pageSize < LIMITS.minPage || pageSize > LIMITS.maxPage) throw new RangeError(`Page size must be a power of 2 from ${LIMITS.minPage} to ${LIMITS.maxPage}`);
  if (frames.length < 1 || frames.length > LIMITS.pages) throw new RangeError(`The page table needs 1 to ${LIMITS.pages} entries`);
  if (frames.some((f) => f !== null && !int(f, 0, LIMITS.frame))) throw new RangeError(`Frame numbers are whole numbers from 0 to ${LIMITS.frame}, or - for a page that is not in memory`);
  if (addrs.length < 1 || addrs.length > LIMITS.addresses) throw new RangeError(`Enter 1 to ${LIMITS.addresses} addresses`);
  if (addrs.some((a) => !int(a, 0, LIMITS.address))) throw new RangeError(`Addresses are whole numbers from 0 to ${LIMITS.address}`);
  if (id === 'tlb' && !int(tlbSize, 1, LIMITS.tlb)) throw new RangeError(`The TLB holds 1 to ${LIMITS.tlb} entries`);

  const L = id === 'tlb' ? LINES.tlb : LINES.paging;
  const cap = id === 'tlb' ? tlbSize : 0;
  const rows = frames.map((f, p) => [`${p}`, f === null ? '–' : `${f}`]);
  const steps: ExecutionStep<XlatState>[] = [];
  const tlb: { page: number; frame: number }[] = [];
  const done: Translation[] = [];
  const outputs: (number | null)[] = [];
  let hits = 0, misses = 0, faults = 0;
  const snap = (line: number | undefined, action: string, explanation: string, now: string | null, active: number | null = null, kind: XlatState['activeKind'] = null, status: 'running' | 'done' = 'running') =>
    steps.push({ line, action, explanation, state: { header: ['Page', 'Frame'], rows, active, activeKind: kind, tlb: tlb.map((e) => ({ ...e })), tlbCapacity: cap, now, done: done.map((d) => ({ ...d })), hits, misses, faults, status } });
  const finish = (input: string, output: string, outcome: Translation['outcome']) => done.push({ input, output, outcome });

  addrs.forEach((a, k) => {
    const page = Math.floor(a / pageSize), offset = a % pageSize;
    const last = k === addrs.length - 1;
    const tag = `${a}`;
    snap(L.split, `Address ${a}: page ${page}, offset ${offset}`, `The page size is ${pageSize}, so address ${a} is page ${a} ÷ ${pageSize} = ${page} (whole part) with offset ${a} mod ${pageSize} = ${offset}. The page number picks a row of the page table; the offset is kept as it is.`, tag);
    const fault = (line: number, why: string) => {
      faults++;
      outputs.push(null);
      finish(tag, 'fault', 'fault');
      snap(line, `Page fault for address ${a}`, why, tag, page < rows.length ? page : null, 'fault', last ? 'done' : 'running');
    };
    if (id === 'tlb') {
      const at = tlb.findIndex((e) => e.page === page);
      if (at >= 0) {
        hits++;
        const phys = tlb[at].frame * pageSize + offset;
        outputs.push(phys);
        finish(tag, `${phys}`, 'hit');
        snap(LINES.tlb.hit, `TLB hit: ${a} → ${phys}`, `Page ${page} is already in the TLB with frame ${tlb[at].frame}, so the page table is not needed. Physical address = ${tlb[at].frame} × ${pageSize} + ${offset} = ${phys}.`, tag, page, 'hit', last ? 'done' : 'running');
        return;
      }
      misses++;
      snap(LINES.tlb.search, `TLB miss for page ${page}`, `The TLB (${tlb.length ? tlb.map((e) => `page ${e.page}`).join(', ') : 'empty'}) does not hold page ${page}. The page table in memory has to be read.`, tag);
    }
    if (page >= frames.length) return fault(L.range, `Page ${page} does not exist: the page table has only ${frames.length} entries (pages 0 to ${frames.length - 1}). The address is outside the process.`);
    const frame = frames[page];
    if (frame === null) return fault(L.frame, `Page ${page} is marked invalid (–): it is not in memory. The hardware raises a page fault and the operating system must load it.`);
    if (id === 'tlb') {
      if (tlb.length === cap) {
        const old = tlb.shift()!;
        snap(LINES.tlb.evict, `TLB full: drop page ${old.page}`, `The TLB holds ${cap} entries and is full, so the oldest entry (page ${old.page}) is removed (FIFO).`, tag, page, null);
      }
      tlb.push({ page, frame });
      snap(LINES.tlb.insert, `Remember page ${page} → frame ${frame}`, `Page ${page} is stored in the TLB so the next access to it is fast.`, tag, page, null);
    }
    const phys = frame * pageSize + offset;
    outputs.push(phys);
    finish(tag, `${phys}`, 'ok');
    snap(L.compute, `${a} → ${phys}`, `Page ${page} is in frame ${frame}. Physical address = frame × page size + offset = ${frame} × ${pageSize} + ${offset} = ${phys}.`, tag, page, 'ok', last ? 'done' : 'running');
  });
  return { steps, result: { outputs, hits, misses, faults } };
}

export interface Segment { base: number; limit: number }
export interface SegRef { seg: number; offset: number }

export function traceSegmentation(segments: readonly Segment[], refs: readonly SegRef[]): ExecutionTrace<XlatState, XlatResult> {
  if (segments.length < 1 || segments.length > LIMITS.segments) throw new RangeError(`The segment table needs 1 to ${LIMITS.segments} rows`);
  if (segments.some((s) => !int(s.base, 0, LIMITS.base) || !int(s.limit, 1, LIMITS.limit))) throw new RangeError(`Base is a whole number from 0 to ${LIMITS.base}, limit from 1 to ${LIMITS.limit}`);
  if (refs.length < 1 || refs.length > LIMITS.addresses) throw new RangeError(`Enter 1 to ${LIMITS.addresses} references`);
  if (refs.some((r) => !int(r.seg, 0, 99) || !int(r.offset, 0, LIMITS.address))) throw new RangeError(`Each reference is segment:offset with whole numbers, offset up to ${LIMITS.address}`);
  const L = LINES.segmentation;
  const rows = segments.map((s, i) => [`${i}`, `${s.base}`, `${s.limit}`]);
  const steps: ExecutionStep<XlatState>[] = [];
  const done: Translation[] = [];
  const outputs: (number | null)[] = [];
  let faults = 0;
  const snap = (line: number | undefined, action: string, explanation: string, now: string, active: number | null, kind: XlatState['activeKind'], status: 'running' | 'done' = 'running') =>
    steps.push({ line, action, explanation, state: { header: ['Segment', 'Base', 'Limit'], rows, active, activeKind: kind, tlb: [], tlbCapacity: 0, now, done: done.map((d) => ({ ...d })), hits: 0, misses: 0, faults, status } });
  refs.forEach(({ seg, offset }, k) => {
    const last = k === refs.length - 1;
    const tag = `${seg}:${offset}`;
    const row = seg < segments.length ? seg : null;
    const fail = (line: number, why: string, action: string) => {
      faults++; outputs.push(null); done.push({ input: tag, output: 'fault', outcome: 'fault' });
      snap(line, action, why, tag, row, 'fault', last ? 'done' : 'running');
    };
    if (seg >= segments.length) return fail(L.seg, `Segment ${seg} does not exist: the table has segments 0 to ${segments.length - 1}. The hardware traps to the operating system (segmentation fault).`, `Segment ${seg} does not exist`);
    const { base, limit } = segments[seg];
    if (offset >= limit) return fail(L.limit, `The offset ${offset} must be less than the limit ${limit} (valid offsets are 0 to ${limit - 1}). It points past the end of segment ${seg}, so the access is blocked.`, `Offset ${offset} is past the limit ${limit}`);
    const phys = base + offset;
    outputs.push(phys); done.push({ input: tag, output: `${phys}`, outcome: 'ok' });
    snap(L.compute, `${tag} → ${phys}`, `Segment ${seg} starts at base ${base} and is ${limit} long. Offset ${offset} is inside it, so physical address = base + offset = ${base} + ${offset} = ${phys}.`, tag, seg, 'ok', last ? 'done' : 'running');
  });
  return { steps, result: { outputs, hits: 0, misses: 0, faults } };
}

export function describeXlat(id: XlatId, r: XlatResult): string {
  const ok = r.outputs.filter((o) => o !== null).length;
  const bad = r.faults;
  const what = id === 'segmentation' ? 'segmentation fault' : 'page fault';
  const base = `${ok} of ${r.outputs.length} translated, ${bad} ${what}${bad === 1 ? '' : 's'}`;
  return id === 'tlb' ? `${base}. TLB: ${r.hits} hit${r.hits === 1 ? '' : 's'}, ${r.misses} miss${r.misses === 1 ? '' : 'es'}` : base;
}

export interface AlgorithmInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export const ALGORITHMS: Readonly<Record<XlatId, AlgorithmInfo>> = {
  paging: {
    name: 'Paging',
    summary: 'Memory is cut into equal pages and frames. The page table says which frame holds each page.',
    rule: 'page = address ÷ page size, offset = address mod page size. Physical address = frame × page size + offset.',
    shortcut: 'The offset never changes. Only the page number is replaced by a frame number.',
    mistake: 'Adding the page number instead of multiplying the frame by the page size, or forgetting an invalid page is a fault.',
    time: 'O(1) per address', space: 'O(pages)', code: PAGING_CODE,
  },
  tlb: {
    name: 'Paging with a TLB',
    summary: 'The TLB is a tiny fast cache of recent page → frame pairs, checked before the page table.',
    rule: 'Check the TLB first. On a hit use its frame. On a miss read the page table, then store the pair in the TLB (the oldest entry leaves when full).',
    shortcut: 'Hit ratio = hits ÷ accesses. Repeating the same pages gives hits.',
    mistake: 'Counting a page fault as a TLB miss that fills the TLB. A faulting page is never stored.',
    time: 'O(TLB size) per address', space: 'O(pages)', code: TLB_CODE,
  },
  segmentation: {
    name: 'Segmentation',
    summary: 'A program is split into segments of different sizes (code, stack, heap). Each has a base and a limit.',
    rule: 'An address is segment:offset. Valid only if offset < limit. Physical address = base + offset.',
    shortcut: 'The check is offset < limit, not offset ≤ limit: a segment of length 100 has offsets 0 to 99.',
    mistake: 'Allowing offset equal to the limit, or adding the limit instead of the base.',
    time: 'O(1) per address', space: 'O(segments)', code: SEG_CODE,
  },
};
