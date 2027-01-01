import { Rec, at, list, num, plural, strip, sup, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

/**
 * More operating-system topics: Clock, LFU and NRU page replacement, Next Fit, the buddy system,
 * multilevel (feedback) queues and Round Robin with a context-switch cost. Every trace follows its C++ listing.
 */
const grid = (title: string, head: readonly (string | number)[], rows: readonly (readonly (string | number)[])[], hot: number[] = []): Table => ({ title, head: head.map(String), rows: rows.map((r) => r.map(String)), hot });
const f2 = (x: number) => (Math.round(x * 100) / 100).toFixed(2);

/* --------------------------------------------- page replacement helpers */

interface Col { cells: string[]; mark: string }
const refTable = (title: string, refs: string[], frames: number, cols: Col[], extra?: { label: string; vals: string[] }): Table => {
  const rows: string[][] = [];
  for (let f = 0; f < frames; f++) rows.push([`Frame ${f + 1}`, ...refs.map((_, i) => (i < cols.length ? cols[i].cells[f] : '·'))]);
  rows.push(['Result', ...refs.map((_, i) => (i < cols.length ? cols[i].mark : '·'))]);
  if (extra) rows.push([extra.label, ...refs.map((_, i) => (i < cols.length ? extra.vals[i] : '·'))]);
  return grid(title, ['Reference', ...refs], rows, [rows.length - 1]);
};

/* --------------------------------------------------------------- Clock */

export const CLOCK_CODE = [
  'int clockFaults(const vector<int>& r, int F) {',
  '    vector<int> pg(F, -1), use(F, 0);',
  '    int hand = 0, faults = 0;',
  '    for (int p : r) {',
  '        bool hit = false;',
  '        for (int i = 0; i < F; i++)',
  '            if (pg[i] == p) { use[i] = 1; hit = true; }',
  '        if (hit) continue;',
  '        faults++;',
  '        while (pg[hand] != -1 && use[hand]) {',
  '            use[hand] = 0;',
  '            hand = (hand + 1) % F;',
  '        }',
  '        pg[hand] = p;',
  '        use[hand] = 1;',
  '        hand = (hand + 1) % F;',
  '    }',
  '    return faults;',
  '}',
];
function traceClock(refs: number[], F: number): DTrace {
  const C = CLOCK_CODE;
  const L = { init: at(C, 'vector<int> pg(F, -1)'), hit: at(C, 'if (pg[i] == p)'), fault: at(C, 'faults++;'), clear: at(C, 'use[hand] = 0;'), load: at(C, 'pg[hand] = p;'), ret: at(C, 'return faults;') };
  const rec = new Rec();
  const pg = Array(F).fill(-1), use = Array(F).fill(0);
  let hand = 0, faults = 0;
  const cols: Col[] = []; const handRow: string[] = [];
  const labels = refs.map(String);
  const cell = (i: number) => (pg[i] < 0 ? '–' : `${pg[i]}${sup(use[i])}`);
  const strips = (tones: Record<number, CellTone> = {}) => [strip('Frames (page, small number = use bit)', pg.map((_, i) => (pg[i] < 0 ? 'empty' : `${pg[i]} (${use[i]})`)), tones, { [hand]: 'hand' })];
  const tbl = () => refTable('Frames after each reference (small ¹ or ⁰ is the use bit)', labels, F, cols, { label: 'Hand at', vals: handRow });
  rec.snap(L.init, 'All frames empty, hand at frame 1', `Clock keeps the pages in a circle with a hand. Each page has a use bit that is set to 1 whenever the page is used. When a page must go, the hand moves round: a page with use bit 1 gets a second chance (the bit is cleared and the hand moves on); the first page with use bit 0 is replaced.`, { strips: strips(), table: tbl() });
  for (const p of refs) {
    const i = pg.indexOf(p);
    if (i >= 0) {
      use[i] = 1;
      cols.push({ cells: pg.map((_, k) => cell(k)), mark: 'hit' }); handRow.push(String(hand + 1));
      rec.snap(L.hit, `${p}: hit`, `Page ${p} is in frame ${i + 1}, so there is no fault. Its use bit is set to 1. The hand does not move.`, { strips: strips({ [i]: 'done' }), table: tbl() });
      continue;
    }
    faults++;
    rec.snap(L.fault, `${p}: fault`, `Page ${p} is not in memory. The hand is at frame ${hand + 1}.`, { strips: strips({ [hand]: 'active' }), table: tbl(), facts: [{ label: 'Faults', value: String(faults) }] });
    while (pg[hand] !== -1 && use[hand]) {
      use[hand] = 0;
      rec.snap(L.clear, `Frame ${hand + 1} gets a second chance`, `Page ${pg[hand]} has use bit 1, so it was used recently. Clear the bit to 0 and move the hand on to frame ${((hand + 1) % F) + 1}.`, { strips: strips({ [hand]: 'dim' }), table: tbl() });
      hand = (hand + 1) % F;
    }
    const old = pg[hand];
    pg[hand] = p; use[hand] = 1;
    const at1 = hand;
    hand = (hand + 1) % F;
    cols.push({ cells: pg.map((_, k) => cell(k)), mark: 'fault' }); handRow.push(String(hand + 1));
    rec.snap(L.load, old < 0 ? `Put ${p} in empty frame ${at1 + 1}` : `Replace ${old} with ${p} in frame ${at1 + 1}`, `${old < 0 ? `Frame ${at1 + 1} is empty` : `Frame ${at1 + 1} has use bit 0 (page ${old} was not used since the hand last passed)`}, so page ${p} goes there with use bit 1. The hand moves on to frame ${hand + 1}.`, { strips: strips({ [at1]: 'active' }), table: tbl(), facts: [{ label: 'Faults', value: String(faults) }] });
  }
  rec.snap(L.ret, `${faults} faults`, `${plural(faults, 'page fault')} in ${refs.length} references (hit ratio ${f2((refs.length - faults) / refs.length)}). Clock behaves like FIFO when every use bit is 1, and like LRU when the bits are accurate; it needs only one bit per frame.`, { strips: strips(), table: tbl(), facts: [{ label: 'Faults', value: String(faults) }], end: true });
  return rec.done({ answer: `${plural(faults, 'fault')} with ${plural(F, 'frame')} (Clock)`, final: [String(faults)], output: [] });
}

/* ----------------------------------------------------------------- LFU */

export const LFU_CODE = [
  'int lfuFaults(const vector<int>& r, int F) {',
  '    vector<int> pg, cnt, born;',
  '    int faults = 0, t = 0;',
  '    for (int p : r) {',
  '        t++;',
  '        int at = -1;',
  '        for (size_t i = 0; i < pg.size(); i++)',
  '            if (pg[i] == p) at = i;',
  '        if (at >= 0) { cnt[at]++; continue; }',
  '        faults++;',
  '        if ((int)pg.size() < F) {',
  '            pg.push_back(p);',
  '            cnt.push_back(1);',
  '            born.push_back(t);',
  '            continue;',
  '        }',
  '        int v = 0;',
  '        for (size_t i = 1; i < pg.size(); i++)',
  '            if (cnt[i] < cnt[v] ||',
  '                (cnt[i] == cnt[v] && born[i] < born[v])) v = i;',
  '        pg[v] = p; cnt[v] = 1; born[v] = t;',
  '    }',
  '    return faults;',
  '}',
];
function traceLfu(refs: number[], F: number): DTrace {
  const C = LFU_CODE;
  const L = { init: at(C, 'vector<int> pg, cnt, born;'), hit: at(C, 'if (at >= 0)'), fault: at(C, 'faults++;'), fill: at(C, 'pg.push_back(p);'), pick: at(C, 'int v = 0;'), repl: at(C, 'pg[v] = p; cnt[v] = 1;'), ret: at(C, 'return faults;') };
  const rec = new Rec();
  const pg: number[] = [], cnt: number[] = [], born: number[] = [];
  let faults = 0, t = 0;
  const cols: Col[] = []; const labels = refs.map(String);
  const cell = (i: number) => (i < pg.length ? `${pg[i]}×${cnt[i]}` : '–');
  const snapCols = (mark: string) => cols.push({ cells: Array.from({ length: F }, (_, i) => cell(i)), mark });
  const strips = (tones: Record<number, CellTone> = {}) => [strip('Frames (page × times used)', Array.from({ length: F }, (_, i) => (i < pg.length ? `${pg[i]} ×${cnt[i]}` : 'empty')), tones)];
  const tbl = () => refTable('Frames after each reference (page × use count)', labels, F, cols);
  rec.snap(L.init, 'Count how often each page is used', `LFU (least frequently used) keeps a counter per page in memory. On a fault it throws out the page with the smallest count. If two pages have the same count, the one that has been in memory longer goes first. A page that is thrown out loses its count.`, { strips: strips(), table: tbl() });
  for (const p of refs) {
    t++;
    const i = pg.indexOf(p);
    if (i >= 0) {
      cnt[i]++; snapCols('hit');
      rec.snap(L.hit, `${p}: hit, count ${cnt[i]}`, `Page ${p} is in memory, so it is a hit and its count goes up to ${cnt[i]}.`, { strips: strips({ [i]: 'done' }), table: tbl() });
      continue;
    }
    faults++;
    if (pg.length < F) {
      pg.push(p); cnt.push(1); born.push(t); snapCols('fault');
      rec.snap(L.fill, `${p}: fault, free frame`, `Page ${p} is not in memory, but a frame is free. It goes in with count 1.`, { strips: strips({ [pg.length - 1]: 'active' }), table: tbl(), facts: [{ label: 'Faults', value: String(faults) }] });
      continue;
    }
    let v = 0;
    for (let k = 1; k < pg.length; k++) if (cnt[k] < cnt[v] || (cnt[k] === cnt[v] && born[k] < born[v])) v = k;
    const tied = pg.map((_, k) => k).filter((k) => cnt[k] === cnt[v]);
    const old = pg[v], oldCount = cnt[v];
    rec.snap(L.pick, `${p}: fault, victim is ${old}`, `All frames are full. The smallest count is ${oldCount} (page${tied.length > 1 ? 's' : ''} ${tied.map((k) => pg[k]).join(', ')}). ${tied.length > 1 ? `They are tied, so the one loaded earliest goes: page ${old}.` : `So page ${old} goes.`}`, { strips: strips({ [v]: 'bad' }), table: tbl() });
    pg[v] = p; cnt[v] = 1; born[v] = t; snapCols('fault');
    rec.snap(L.repl, `Replace ${old} with ${p}`, `Page ${p} takes the frame of page ${old}, with a fresh count of 1.`, { strips: strips({ [v]: 'active' }), table: tbl(), facts: [{ label: 'Faults', value: String(faults) }] });
  }
  rec.snap(L.ret, `${faults} faults`, `${plural(faults, 'page fault')} in ${refs.length} references. LFU suits pages that stay popular, but a page that was used a lot early on and never again keeps its high count and can stay in memory for too long.`, { strips: strips(), table: tbl(), facts: [{ label: 'Faults', value: String(faults) }], end: true });
  return rec.done({ answer: `${plural(faults, 'fault')} with ${plural(F, 'frame')} (LFU)`, final: [String(faults)], output: [] });
}

/* ----------------------------------------------------------------- NRU */

export const NRU_CODE = [
  'struct Pg { int id = -1, r = 0, m = 0; };',
  'int nru(const vector<int>& refs, const vector<int>& wr,',
  '        int F, int period, int& wb) {',
  '    vector<Pg> f(F);',
  '    int faults = 0;',
  '    wb = 0;',
  '    for (size_t t = 0; t < refs.size(); t++) {',
  '        int hit = -1, empty = -1;',
  '        for (int i = 0; i < F; i++) {',
  '            if (f[i].id == refs[t]) hit = i;',
  '            if (f[i].id == -1 && empty < 0) empty = i;',
  '        }',
  '        if (hit >= 0) {',
  '            f[hit].r = 1;',
  '            if (wr[t]) f[hit].m = 1;',
  '        } else {',
  '            faults++;',
  '            int v = empty;',
  '            if (v < 0) {',
  '                v = 0;',
  '                for (int i = 1; i < F; i++)',
  '                    if (2 * f[i].r + f[i].m <',
  '                        2 * f[v].r + f[v].m) v = i;',
  '            }',
  '            wb += f[v].m;',
  '            f[v] = {refs[t], 1, wr[t]};',
  '        }',
  '        if ((t + 1) % period == 0)',
  '            for (auto& x : f) x.r = 0;',
  '    }',
  '    return faults;',
  '}',
];
function traceNru(refs: number[], wr: number[], F: number, period: number): DTrace {
  const C = NRU_CODE;
  const L = { init: at(C, 'vector<Pg> f(F);'), hit: at(C, 'f[hit].r = 1;'), fault: at(C, 'faults++;'), pick: at(C, 'int v = empty;'), load: at(C, 'f[v] = {refs[t], 1, wr[t]};'), reset: at(C, 'if ((t + 1) % period == 0)'), ret: at(C, 'return faults;') };
  const rec = new Rec();
  const f = Array.from({ length: F }, () => ({ id: -1, r: 0, m: 0 }));
  let faults = 0, wb = 0;
  const labels = refs.map((p, i) => `${p}${wr[i] ? 'w' : ''}`);
  const cols: Col[] = [];
  const cell = (i: number) => (f[i].id < 0 ? '–' : `${f[i].id}:${f[i].r}${f[i].m}`);
  const snapCols = (mark: string) => cols.push({ cells: f.map((_, i) => cell(i)), mark });
  const strips = (tones: Record<number, CellTone> = {}) => [strip('Frames (page, R bit, M bit)', f.map((x) => (x.id < 0 ? 'empty' : `${x.id} R${x.r} M${x.m}`)), tones)];
  const tbl = () => refTable('Frames after each reference (page:RM; w after a page = a write)', labels, F, cols);
  const cls = (x: { r: number; m: number }) => 2 * x.r + x.m;
  const facts = () => [{ label: 'Faults', value: String(faults) }, { label: 'Write-backs', value: String(wb) }];
  rec.snap(L.init, 'Two bits per page', `Every page has R (referenced) and M (modified). A use sets R; a write also sets M. Every ${period} references the system clears all R bits. On a fault NRU (not recently used) throws out a page from the lowest non-empty class: 0 = R0 M0, 1 = R0 M1, 2 = R1 M0, 3 = R1 M1. Ties go to the first such frame.`, { strips: strips(), table: tbl(), facts: facts() });
  refs.forEach((p, t) => {
    const hit = f.findIndex((x) => x.id === p);
    const empty = f.findIndex((x) => x.id === -1);
    if (hit >= 0) {
      f[hit].r = 1; if (wr[t]) f[hit].m = 1; snapCols('hit');
      rec.snap(L.hit, `${labels[t]}: hit`, `Page ${p} is in memory. R is set to 1${wr[t] ? ' and, because this is a write, M is set to 1' : ''}.`, { strips: strips({ [hit]: 'done' }), table: tbl(), facts: facts() });
    } else {
      faults++;
      let v = empty, why = '';
      if (v < 0) {
        v = 0;
        for (let i = 1; i < F; i++) if (cls(f[i]) < cls(f[v])) v = i;
        const lowest = cls(f[v]);
        why = `The classes are ${f.map((x, i) => `frame ${i + 1}: ${cls(x)}`).join(', ')}. The lowest class is ${lowest}, first found in frame ${v + 1} (page ${f[v].id}).${f[v].m ? ' Its M bit is 1, so it must be written back to disk first.' : ''}`;
        rec.snap(L.pick, `${labels[t]}: fault, victim is page ${f[v].id}`, why, { strips: strips({ [v]: 'bad' }), table: tbl(), facts: facts() });
      }
      const old = f[v].id; wb += f[v].m;
      f[v] = { id: p, r: 1, m: wr[t] }; snapCols('fault');
      rec.snap(L.load, old < 0 ? `${labels[t]}: fault, load into frame ${v + 1}` : `Replace ${old} with ${p}`, `Page ${p} is loaded into frame ${v + 1} with R = 1 and M = ${wr[t]}.`, { strips: strips({ [v]: 'active' }), table: tbl(), facts: facts() });
    }
    if ((t + 1) % period === 0) {
      f.forEach((x) => { x.r = 0; });
      rec.snap(L.reset, `Reference ${t + 1}: clear all R bits`, `${period} references have passed, so every R bit is cleared. Pages that are used again will set it back to 1, which is how NRU tells recently used pages from old ones.`, { strips: strips(), table: tbl(), facts: facts() });
    }
  });
  rec.snap(L.ret, `${faults} faults, ${plural(wb, 'write-back')}`, `${plural(faults, 'page fault')} and ${plural(wb, 'modified page')} written back to disk. NRU prefers clean, unused pages because they are cheapest to replace.`, { strips: strips(), table: tbl(), facts: facts(), end: true });
  return rec.done({ answer: `${plural(faults, 'fault')} and ${plural(wb, 'write-back')} with ${plural(F, 'frame')} (NRU)`, final: [String(faults), String(wb)], output: [] });
}

/* ----------------------------------------------------------- Next Fit */

export const NEXT_CODE = [
  'vector<int> nextFit(vector<int> hole, const vector<int>& req) {',
  '    int n = hole.size(), last = 0;',
  '    vector<int> out;',
  '    for (int r : req) {',
  '        int pick = -1;',
  '        for (int k = 0; k < n; k++) {',
  '            int i = (last + k) % n;',
  '            if (hole[i] >= r) { pick = i; break; }',
  '        }',
  '        if (pick >= 0) { hole[pick] -= r; last = pick; }',
  '        out.push_back(pick);',
  '    }',
  '    return out;',
  '}',
];
function traceNext(holes: number[], reqs: number[]): DTrace {
  const C = NEXT_CODE;
  const L = { init: at(C, 'int n = hole.size()'), start: at(C, 'int pick = -1;'), test: at(C, 'if (hole[i] >= r)'), place: at(C, 'if (pick >= 0)'), none: at(C, 'out.push_back(pick);'), ret: at(C, 'return out;') };
  const rec = new Rec();
  const n = holes.length, hole = [...holes];
  let last = 0; const out: number[] = []; const rows: string[][] = [['start', ...hole.map(String)]];
  const view = (tones: Record<number, CellTone> = {}, ptr: Record<number, string> = {}) => [strip('Free holes (size)', hole, tones, { ...ptr, [last]: ptr[last] ? `${ptr[last]}, last` : 'last' })];
  const tbl = (hot: number[] = []) => grid('Hole sizes after each request', ['After', ...hole.map((_, i) => `Hole ${i + 1}`)], rows, hot);
  rec.snap(L.init, 'Remember where the last allocation was', `Next Fit works like First Fit, but it does not start from hole 1 every time. It starts where the previous allocation stopped (the "last" marker) and goes round the list until a hole is big enough. That spreads allocations over the memory and avoids piling small leftovers at the front.`, { strips: view(), table: tbl([0]) });
  reqs.forEach((r, q) => {
    rec.snap(L.start, `Request ${q + 1}: ${r}`, `Look for a hole of at least ${r}, starting at hole ${last + 1}.`, { strips: view(), table: tbl() });
    let pick = -1;
    for (let k = 0; k < n; k++) {
      const i = (last + k) % n;
      const ok = hole[i] >= r;
      rec.snap(L.test, `Hole ${i + 1} (${hole[i]}) ${ok ? '≥' : '<'} ${r}`, ok ? `${hole[i]} is at least ${r}, so this hole is used.` : `${hole[i]} is smaller than ${r}, so move on${k === n - 1 ? '; every hole has been tried' : ' to the next hole'}.`, { strips: view({ [i]: ok ? 'done' : 'bad' }, { [i]: 'try' }), table: tbl() });
      if (ok) { pick = i; break; }
    }
    if (pick >= 0) {
      hole[pick] -= r; last = pick;
      rows.push([`${q + 1}: ${r} → hole ${pick + 1}`, ...hole.map(String)]);
      rec.snap(L.place, `Request ${r} goes to hole ${pick + 1}`, `The hole shrinks to ${hole[pick]}, and the "last" marker now points at hole ${pick + 1}, so the next search starts there.`, { strips: view({ [pick]: 'active' }), table: tbl([rows.length - 1]) });
    } else {
      rows.push([`${q + 1}: ${r} → waits`, ...hole.map(String)]);
      rec.snap(L.none, `Request ${r} must wait`, `No single hole is big enough, even though the free space may add up to ${hole.reduce((a, b) => a + b, 0)}. That is external fragmentation.`, { strips: view(), table: tbl([rows.length - 1]) });
    }
    out.push(pick);
  });
  const placed = out.filter((x) => x >= 0).length;
  rec.snap(L.ret, `${placed} of ${reqs.length} requests placed`, out.map((x, q) => `${reqs[q]} → ${x >= 0 ? `hole ${x + 1}` : 'waits'}`).join('; ') + '.', { strips: view(), table: tbl([rows.length - 1]), end: true });
  return rec.done({ answer: out.map((x, q) => `${reqs[q]} → ${x >= 0 ? `hole ${x + 1}` : 'waits'}`).join(', '), final: out.map(String), output: [] });
}

/* ---------------------------------------------------------- Buddy system */

export const BUDDY_CODE = [
  'int buddy(int total, const vector<int>& ops, vector<int>& st) {',
  '    int K = 0;',
  '    while ((4 << K) < total) K++;',
  '    vector<set<int>> fr(K + 1);',
  '    fr[K].insert(0);',
  '    vector<int> ord;',
  '    int failed = 0;',
  '    for (int op : ops) {',
  '        if (op > 0) {',
  '            int k = 0;',
  '            while ((4 << k) < op) k++;',
  '            int j = k;',
  '            while (j <= K && fr[j].empty()) j++;',
  '            if (j > K) {',
  '                st.push_back(-1); ord.push_back(-1);',
  '                failed++;',
  '                continue;',
  '            }',
  '            int a = *fr[j].begin();',
  '            fr[j].erase(fr[j].begin());',
  '            while (j > k) {',
  '                j--;',
  '                fr[j].insert(a + (4 << j));',
  '            }',
  '            st.push_back(a); ord.push_back(k);',
  '        } else {',
  '            int id = -op - 1;',
  '            int a = st[id], k = ord[id];',
  '            ord[id] = -1;',
  '            while (k < K && fr[k].count(a ^ (4 << k))) {',
  '                fr[k].erase(a ^ (4 << k));',
  '                a = min(a, a ^ (4 << k));',
  '                k++;',
  '            }',
  '            fr[k].insert(a);',
  '        }',
  '    }',
  '    return failed;',
  '}',
];
function traceBuddy(total: number, ops: number[]): DTrace {
  const C = BUDDY_CODE;
  const L = { init: at(C, 'fr[K].insert(0);'), order: at(C, 'while ((4 << k) < op) k++;'), find: at(C, 'while (j <= K && fr[j].empty()) j++;'), fail: at(C, 'failed++;'), take: at(C, 'int a = *fr[j].begin();'), split: at(C, 'fr[j].insert(a + (4 << j));'), give: at(C, 'st.push_back(a); ord.push_back(k);'), free: at(C, 'ord[id] = -1;'), merge: at(C, 'a = min(a, a ^ (4 << k));'), put: at(C, 'fr[k].insert(a);'), ret: at(C, 'return failed;') };
  const rec = new Rec();
  let K = 0; while ((4 << K) < total) K++;
  const fr: number[][] = Array.from({ length: K + 1 }, () => []);
  fr[K].push(0);
  const alloc: { a: number; k: number; req: number; live: boolean }[] = [];
  const name = (i: number) => String.fromCharCode(65 + i);
  const size = (k: number) => 4 << k;
  let failed = 0;
  const ins = (k: number, a: number) => { fr[k].push(a); fr[k].sort((x, y) => x - y); };
  const del = (k: number, a: number) => { fr[k].splice(fr[k].indexOf(a), 1); };
  const view = (hold: { a: number; k: number; s: string } | null) => {
    const blocks: { a: number; k: number; s: string }[] = [];
    fr.forEach((l, k) => l.forEach((a) => blocks.push({ a, k, s: 'free' })));
    alloc.forEach((x, i) => { if (x.live) blocks.push({ a: x.a, k: x.k, s: `${name(i)} (asked ${x.req})` }); });
    if (hold) blocks.push(hold);
    blocks.sort((x, y) => x.a - y.a);
    const cells: string[] = [], tones: Record<number, CellTone> = {};
    blocks.forEach((b) => { for (let u = 0; u < size(b.k) / 4; u++) { const idx = b.a / 4 + u; cells[idx] = b.s === 'free' ? '·' : b.s.startsWith('being') ? '?' : b.s[0]; tones[idx] = b.s === 'free' ? 'dim' : b.s.startsWith('being') ? 'active' : 'done'; } });
    const hot = hold ? blocks.map((b, i) => (b === hold ? i : -1)).filter((i) => i >= 0) : [];
    return {
      strips: [strip('Memory in units of 4 (letter = allocated, · = free)', cells, tones)],
      table: grid('Memory map', ['Addresses', 'Size', 'State'], blocks.map((b) => [`${b.a}–${b.a + size(b.k) - 1}`, size(b.k), b.s]), hot),
      facts: Array.from({ length: K + 1 }, (_, i) => K - i).map((k) => ({ label: `Free ${size(k)}`, value: fr[k].length ? fr[k].join(', ') : '–' })),
    };
  };
  rec.snap(L.init, `One free block of ${total}`, `The buddy system only hands out blocks whose size is 4 times a power of two (4, 8, 16, ...). A request is rounded up to the next such size. If no free block of that size exists, a bigger block is split in two equal buddies, again and again. When a block is freed and its buddy is free too, they join back into one block. The buddy of a block at address a with size s is at a XOR s.`, view(null));
  ops.forEach((op) => {
    if (op > 0) {
      let k = 0; while (size(k) < op) k++;
      const id = alloc.length;
      rec.snap(L.order, `Request ${name(id)}: ${op}`, `${op} is rounded up to a block of ${size(k)}${size(k) > op ? `, so ${size(k) - op} units inside the block will be wasted (internal fragmentation)` : ' (a perfect fit)'}.`, view(null));
      let j = k;
      while (j <= K && fr[j].length === 0) j++;
      if (j > K) {
        failed++; alloc.push({ a: -1, k: -1, req: op, live: false });
        rec.snap(L.fail, `${name(id)} fails`, `There is no free block of ${size(k)} or bigger, so the request cannot be served, even if the small free blocks add up to more.`, view(null));
        return;
      }
      let a = fr[j][0]; del(j, a);
      rec.snap(L.take, `Take the free block at ${a} (size ${size(j)})`, j === k ? `A free block of exactly ${size(k)} exists, so no splitting is needed.` : `The smallest free block that is big enough has size ${size(j)} (address ${a}). It is bigger than ${size(k)}, so it will be split.`, view({ a, k: j, s: 'being split' }));
      while (j > k) {
        j--; ins(j, a + size(j));
        rec.snap(L.split, `Split into two blocks of ${size(j)}`, `The block ${a}–${a + 2 * size(j) - 1} is cut in half. The upper half (address ${a + size(j)}) goes to the free list of size ${size(j)}; the lower half (address ${a}) is used further.`, view({ a, k: j, s: 'being split' }));
      }
      alloc.push({ a, k, req: op, live: true });
      rec.snap(L.give, `${name(id)} gets ${a}–${a + size(k) - 1}`, `The block at ${a} with size ${size(k)} is given to the request.`, view(null));
    } else {
      const id = -op - 1;
      if (!alloc[id].live) throw new Error(`Operations: request ${id + 1} is not in memory (it failed or was already freed)`);
      let { a, k } = alloc[id];
      alloc[id].live = false;
      rec.snap(L.free, `Free ${name(id)}`, `Block ${name(id)} (${a}–${a + size(k) - 1}) is released. Now check whether its buddy is free too.`, view({ a, k, s: 'being merged' }));
      while (k < K && fr[k].includes(a ^ size(k))) {
        const b = a ^ size(k);
        del(k, b); const na = Math.min(a, b);
        rec.snap(L.merge, `Merge with buddy at ${b}`, `The buddy of address ${a} (size ${size(k)}) is ${a} XOR ${size(k)} = ${b}, and it is free. They join into one block of ${size(k + 1)} at address ${na}.`, view({ a: na, k: k + 1, s: 'being merged' }));
        a = na; k++;
      }
      ins(k, a);
      rec.snap(L.put, `Block ${a} (size ${size(k)}) is now free`, `The buddy is not free (or the block is the whole memory), so the merging stops. The block goes into the free list of size ${size(k)}.`, view(null));
    }
  });
  const live = alloc.filter((x) => x.live);
  const waste = live.reduce((s, x) => s + size(x.k) - x.req, 0);
  rec.snap(L.ret, `${plural(failed, 'request')} failed`, `${live.length} block${live.length === 1 ? ' is' : 's are'} allocated, wasting ${waste} units inside the blocks (internal fragmentation). ${failed ? `${plural(failed, 'request')} could not be served.` : 'Every request was served.'}`, { ...view(null), end: true });
  return rec.done({ answer: `${live.length} allocated, ${failed} failed, ${waste} units wasted inside blocks`, final: [String(failed), ...alloc.map((x) => String(x.a))], output: [] });
}

/* ------------------------------------------- multilevel queues (shared) */

interface QCfg { title: string; arr: number[]; burst: number[]; init: number[]; qt: number[]; demote: boolean; qnames: string[]; intro: string; lines: { start: number; idle: number; fin: number; cut: number; down: number; ret: number } }
function runQueues(c: QCfg): DTrace {
  const n = c.arr.length, LV = c.qt.length;
  const rec = new Rec();
  const ord = [...Array(n).keys()].sort((a, b) => c.arr[a] - c.arr[b] || a - b);
  const Q: number[][] = Array.from({ length: LV }, () => []);
  const rem = [...c.burst], fin = Array(n).fill(-1), lvl = [...c.init];
  const seg: { p: number; from: number; to: number }[] = [];
  let t = 0, left = n, adm = 0;
  const admit = () => { while (adm < n && c.arr[ord[adm]] <= t) { const p = ord[adm++]; Q[c.init[p]].push(p); } };
  const view = (hot: number, tones: Record<number, CellTone> = {}) => ({
    strips: [
      ...Q.map((q, l) => strip(`${c.qnames[l]} (front first, burst left)`, q.map((p) => `P${p + 1}(${rem[p]})`))),
      strip('Gantt chart (who ran, from–to)', seg.map((s) => `P${s.p + 1} ${s.from}–${s.to}`), tones),
    ],
    table: grid('Processes', ['', 'Arrive', 'Burst', 'Left', 'Queue', 'Finish', 'Turnaround', 'Waiting'], Array.from({ length: n }, (_, p) => [`P${p + 1}`, c.arr[p], c.burst[p], rem[p], c.arr[p] > t ? 'not yet' : fin[p] >= 0 ? 'done' : c.qnames[lvl[p]].split(' ')[0], fin[p] >= 0 ? fin[p] : '–', fin[p] >= 0 ? fin[p] - c.arr[p] : '–', fin[p] >= 0 ? fin[p] - c.arr[p] - c.burst[p] : '–']), hot >= 0 ? [hot] : []),
  });
  rec.snap(c.lines.start, 'Start at time 0', c.intro, view(-1));
  while (left > 0) {
    admit();
    let l = 0; while (l < LV && Q[l].length === 0) l++;
    if (l === LV) {
      const nt = c.arr[ord[adm]];
      rec.snap(c.lines.idle, `Idle from ${t} to ${nt}`, `No process is waiting. The CPU stays idle until the next arrival at time ${nt}.`, view(-1));
      t = nt; continue;
    }
    const p = Q[l].shift()!;
    let run = Math.min(rem[p], c.qt[l]), cut = false;
    if (l > 0) {
      const k = ord.slice(adm).find((x) => c.init[x] < l);
      if (k !== undefined && c.arr[k] < t + run) { run = c.arr[k] - t; cut = true; }
    }
    const from = t; t += run; rem[p] -= run; seg.push({ p, from, to: t });
    admit();
    let line: number, text: string;
    const qn = c.qnames[l].split(' ')[0];
    if (rem[p] === 0) { fin[p] = t; left--; line = c.lines.fin; text = `P${p + 1} runs ${from}–${t} from ${qn} and finishes at ${t}. Turnaround ${t - c.arr[p]}, waiting ${t - c.arr[p] - c.burst[p]}.`; }
    else if (cut) { Q[l].push(p); line = c.lines.cut; text = `P${p + 1} runs ${from}–${t} from ${qn}, then a more important process arrives at ${t} and takes the CPU. P${p + 1} goes to the back of ${qn} with ${rem[p]} left.`; }
    else { const nl = c.demote ? Math.min(l + 1, LV - 1) : l; lvl[p] = nl; Q[nl].push(p); line = c.lines.down; text = c.demote ? `P${p + 1} runs ${from}–${t} and uses its whole quantum of ${c.qt[l]} without finishing, so it moves down to ${c.qnames[nl].split(' ')[0]} (${rem[p]} left). Jobs that run long sink to the slower queues.` : `P${p + 1} runs ${from}–${t}, uses its whole quantum of ${c.qt[l]} and goes to the back of ${qn} (${rem[p]} left).`; }
    rec.snap(line, rem[p] === 0 ? `P${p + 1} finishes at ${t}` : cut ? `P${p + 1} preempted at ${t}` : `P${p + 1}: quantum used up at ${t}`, `The CPU picks the front process of the highest non-empty queue: P${p + 1} from ${qn}. ` + text, view(p, { [seg.length - 1]: 'active' }));
  }
  const tat = fin.map((x, p) => x - c.arr[p]), wt = tat.map((x, p) => x - c.burst[p]);
  const avgT = tat.reduce((a, b) => a + b, 0) / n, avgW = wt.reduce((a, b) => a + b, 0) / n;
  rec.snap(c.lines.ret, `Average waiting ${f2(avgW)}`, `Finish times: ${fin.map((x, p) => `P${p + 1} at ${x}`).join(', ')}. Average turnaround ${f2(avgT)}, average waiting ${f2(avgW)}.`, { ...view(-1), end: true });
  return rec.done({ answer: `${c.title}: average turnaround ${f2(avgT)}, average waiting ${f2(avgW)}`, final: fin.map(String), output: [] });
}

export const MLFQ_CODE = [
  'vector<int> mlfq(const vector<int>& arr,',
  '                 const vector<int>& burst, int q0, int q1) {',
  '    int n = arr.size(), t = 0, left = n, adm = 0;',
  '    int qt[3] = {q0, q1, 1 << 30};',
  '    vector<int> ord(n), rem = burst, fin(n, 0);',
  '    iota(ord.begin(), ord.end(), 0);',
  '    stable_sort(ord.begin(), ord.end(), [&](int a, int b) {',
  '        return arr[a] < arr[b]; });',
  '    deque<int> Q[3];',
  '    auto admit = [&]() {',
  '        while (adm < n && arr[ord[adm]] <= t)',
  '            Q[0].push_back(ord[adm++]);',
  '    };',
  '    while (left > 0) {',
  '        admit();',
  '        int L = 0;',
  '        while (L < 3 && Q[L].empty()) L++;',
  '        if (L == 3) { t = arr[ord[adm]]; continue; }',
  '        int p = Q[L].front(); Q[L].pop_front();',
  '        int run = min(rem[p], qt[L]);',
  '        bool cut = false;',
  '        if (L > 0 && adm < n && arr[ord[adm]] < t + run) {',
  '            run = arr[ord[adm]] - t; cut = true;',
  '        }',
  '        t += run; rem[p] -= run;',
  '        admit();',
  '        if (rem[p] == 0) { fin[p] = t; left--; }',
  '        else if (cut) Q[L].push_back(p);',
  '        else Q[min(L + 1, 2)].push_back(p);',
  '    }',
  '    return fin;',
  '}',
];
function traceMlfq(arr: number[], burst: number[], q0: number, q1: number): DTrace {
  const C = MLFQ_CODE;
  return runQueues({ title: 'Multilevel feedback queue', arr, burst, init: arr.map(() => 0), qt: [q0, q1, Infinity], demote: true, qnames: [`Q0 (quantum ${q0})`, `Q1 (quantum ${q1})`, 'Q2 (first come first served)'],
    intro: `Three queues. Every new process starts in Q0, the top queue, which gives a short quantum of ${q0}. A process that uses its whole quantum without finishing drops one queue down (Q1 has quantum ${q1}, Q2 runs to the end). The CPU always serves the highest non-empty queue, and a new arrival in Q0 interrupts a process running in Q1 or Q2. Short jobs therefore finish quickly and long jobs sink.`,
    lines: { start: at(C, 'int qt[3]'), idle: at(C, 'if (L == 3)'), fin: at(C, 'if (rem[p] == 0)'), cut: at(C, 'else if (cut)'), down: at(C, 'else Q[min(L + 1, 2)]'), ret: at(C, 'return fin;') } });
}

export const MLQ_CODE = [
  'vector<int> mlq(const vector<int>& arr,',
  '                const vector<int>& burst,',
  '                const vector<int>& kind, int q) {',
  '    int n = arr.size(), t = 0, left = n, adm = 0;',
  '    int qt[2] = {q, 1 << 30};',
  '    vector<int> ord(n), rem = burst, fin(n, 0);',
  '    iota(ord.begin(), ord.end(), 0);',
  '    stable_sort(ord.begin(), ord.end(), [&](int a, int b) {',
  '        return arr[a] < arr[b]; });',
  '    deque<int> Q[2];',
  '    auto admit = [&]() {',
  '        while (adm < n && arr[ord[adm]] <= t) {',
  '            Q[kind[ord[adm]]].push_back(ord[adm]);',
  '            adm++;',
  '        }',
  '    };',
  '    while (left > 0) {',
  '        admit();',
  '        int L = Q[0].empty() ? 1 : 0;',
  '        if (Q[L].empty()) { t = arr[ord[adm]]; continue; }',
  '        int p = Q[L].front(); Q[L].pop_front();',
  '        int run = min(rem[p], qt[L]);',
  '        if (L == 1)',
  '            for (int k = adm; k < n; k++)',
  '                if (kind[ord[k]] == 0) {',
  '                    if (arr[ord[k]] < t + run) {',
  '                        run = arr[ord[k]] - t;',
  '                    }',
  '                    break;',
  '                }',
  '        t += run; rem[p] -= run;',
  '        admit();',
  '        if (rem[p] == 0) { fin[p] = t; left--; }',
  '        else Q[L].push_back(p);',
  '    }',
  '    return fin;',
  '}',
];
function traceMlq(arr: number[], burst: number[], kind: number[], q: number): DTrace {
  const C = MLQ_CODE;
  return runQueues({ title: 'Multilevel queue', arr, burst, init: kind, qt: [q, Infinity], demote: false, qnames: [`Q0 foreground (round robin, quantum ${q})`, 'Q1 background (first come first served)'],
    intro: `Two fixed queues. Foreground processes (F) wait in Q0 and share the CPU by round robin with quantum ${q}. Background processes (B) wait in Q1 and run first come first served. Q0 always goes first, and a foreground process that arrives while a background one is running interrupts it. A process never changes queue (unlike the feedback queue), so background jobs can starve.`,
    lines: { start: at(C, 'int qt[2]'), idle: at(C, 'if (Q[L].empty())'), fin: at(C, 'if (rem[p] == 0)'), cut: at(C, 'if (arr[ord[k]] < t + run)'), down: at(C, 'else Q[L].push_back(p);'), ret: at(C, 'return fin;') } });
}

/* ------------------------------------- Round Robin with switch cost */

export const RRS_CODE = [
  'int rrSwitch(const vector<int>& burst, int q, int s,',
  '             vector<int>& fin) {',
  '    int n = burst.size(), t = 0, last = -1;',
  '    vector<int> rem = burst;',
  '    fin.assign(n, 0);',
  '    deque<int> Q;',
  '    for (int i = 0; i < n; i++) Q.push_back(i);',
  '    while (!Q.empty()) {',
  '        int p = Q.front(); Q.pop_front();',
  '        if (last >= 0 && last != p) t += s;',
  '        int run = min(rem[p], q);',
  '        t += run; rem[p] -= run; last = p;',
  '        if (rem[p] > 0) Q.push_back(p);',
  '        else fin[p] = t;',
  '    }',
  '    return t;',
  '}',
];
function traceRrs(burst: number[], q: number, s: number): DTrace {
  const C = RRS_CODE, n = burst.length;
  const L = { init: at(C, 'deque<int> Q;'), sw: at(C, 'if (last >= 0 && last != p)'), run: at(C, 't += run; rem[p] -= run;'), back: at(C, 'if (rem[p] > 0)'), fin: at(C, 'else fin[p] = t;'), ret: at(C, 'return t;') };
  const rec = new Rec();
  const rem = [...burst], fin = Array(n).fill(-1), Q = [...Array(n).keys()];
  let t = 0, last = -1, switches = 0, lost = 0;
  const seg: string[] = [];
  const view = (tones: Record<number, CellTone> = {}) => ({
    strips: [strip('Ready queue (front first, burst left)', Q.map((p) => `P${p + 1}(${rem[p]})`)), strip('Timeline (S = context switch)', seg, tones)],
    table: grid('Processes', ['', 'Burst', 'Left', 'Finish'], rem.map((r, p) => [`P${p + 1}`, burst[p], r, fin[p] >= 0 ? fin[p] : '–']), []),
    facts: [{ label: 'Time', value: String(t) }, { label: 'Switches', value: String(switches) }, { label: 'Time lost', value: String(lost) }],
  });
  rec.snap(L.init, 'All processes arrive at time 0', `Round Robin gives each process at most ${q} units, then moves it to the back of the queue. Changing from one process to a different one costs ${s} unit${s === 1 ? '' : 's'} of switching, during which no process makes progress. There is no switch before the first process, and none when the same process continues.`, view());
  while (Q.length) {
    const p = Q.shift()!;
    if (last >= 0 && last !== p) { t += s; lost += s; switches++; if (s > 0) seg.push(`S ${t - s}–${t}`); rec.snap(L.sw, `Switch P${last + 1} → P${p + 1}: ${s} lost`, `The CPU changes from P${last + 1} to P${p + 1}. Saving and loading the state takes ${s} unit${s === 1 ? '' : 's'}, so the clock moves to ${t} with nothing useful done.`, view({ [seg.length - 1]: 'bad' })); }
    const run = Math.min(rem[p], q), from = t;
    t += run; rem[p] -= run; last = p; seg.push(`P${p + 1} ${from}–${t}`);
    if (rem[p] > 0) { Q.push(p); rec.snap(L.back, `P${p + 1} runs ${from}–${t}`, `P${p + 1} uses its quantum of ${q} and still needs ${rem[p]}, so it goes to the back of the queue.`, view({ [seg.length - 1]: 'active' })); }
    else { fin[p] = t; rec.snap(L.fin, `P${p + 1} finishes at ${t}`, `P${p + 1} needed only ${run} more units, so it ends at time ${t} and leaves the queue.`, view({ [seg.length - 1]: 'done' })); }
  }
  const work = burst.reduce((a, b) => a + b, 0);
  rec.snap(L.ret, `Total time ${t}`, `All work is ${work} units, but the whole run took ${t}: ${switches} switches cost ${lost}. CPU utilisation is ${work} / ${t} = ${f2((100 * work) / t)} %. A smaller quantum means more switches and a lower utilisation; a larger quantum behaves more like first come first served.`, { ...view(), end: true });
  return rec.done({ answer: `Total time ${t}, ${plural(switches, 'switch')}, utilisation ${f2((100 * work) / t)} %`, final: [String(t), ...fin.map(String)], output: [] });
}

/* ------------------------------------------------------------ registry */

const procs = (a: string, b: string, max: number) => {
  const arr = list(a, 'Arrival times', 1, max, 0, 10), burst = list(b, 'Burst times', 1, max, 1, 9);
  if (arr.length !== burst.length) throw new Error('Arrival times and burst times need the same number of processes');
  return { arr, burst };
};
const rwList = (text: string): { refs: number[]; wr: number[] } => {
  const parts = (text ?? '').split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 1) throw new Error('Pages: enter at least 1 page');
  if (parts.length > 14) throw new RangeError('Pages: enter at most 14 pages');
  const refs: number[] = [], wr: number[] = [];
  parts.forEach((p) => { const m = /^(\d)(w?)$/i.exec(p); if (!m) throw new Error(`Pages: "${p}" must be a digit 0 to 9, with w after it for a write (like 3w)`); refs.push(Number(m[1])); wr.push(m[2] ? 1 : 0); });
  return { refs, wr };
};
const EX_REFS = '7 0 1 2 0 3 0 4 2 3 0 3 2 1';

export const OS_MORE: MethodInfo[] = [
  { id: 'clock', name: 'Clock page replacement', code: CLOCK_CODE, time: 'O(frames) per reference', fields: [{ label: 'Pages', hint: 'up to 14 page numbers from 0 to 9' }, { label: 'Frames', hint: 'a number from 1 to 5' }],
    examples: [{ label: 'Textbook string', values: [EX_REFS, '3'] }, { label: 'Second chances', values: ['1 2 3 1 4 1 5 2', '3'] }, { label: 'All hits', values: ['1 1 1 1', '2'] }, { label: 'One frame', values: ['1 2 1 2', '1'] }],
    summary: 'A cheap approximation of LRU: pages sit in a circle, a hand sweeps and gives pages with use bit 1 a second chance.', rule: 'Hit: set use bit to 1. Fault: move the hand; while use bit is 1, clear it and move on; replace the first page whose bit is 0, set its bit to 1, move on.', shortcut: 'If every use bit is 1 the hand goes once round, clearing all, and replaces the page it started on, exactly like FIFO.', mistake: 'Moving the hand on a hit. The hand moves only when a page is loaded or a bit is cleared.',
    run: (v) => traceClock(list(v[0], 'Pages', 1, 14, 0, 9), num(v[1], 'Frames', 1, 5)) },
  { id: 'lfu', name: 'LFU page replacement', code: LFU_CODE, time: 'O(frames) per reference', fields: [{ label: 'Pages', hint: 'up to 14 page numbers from 0 to 9' }, { label: 'Frames', hint: 'a number from 1 to 5' }],
    examples: [{ label: 'Textbook string', values: [EX_REFS, '3'] }, { label: 'Popular page stays', values: ['1 1 1 2 3 4 1 5', '3'] }, { label: 'Ties go to oldest', values: ['1 2 3 4 5', '3'] }, { label: 'Two frames', values: ['1 2 1 3 1 2', '2'] }],
    summary: 'Replace the page that has been used the fewest times; if equal, the one loaded earliest.', rule: 'Count each page while it is in memory. On a fault with full frames, the victim has the smallest count (earliest load among ties). A new page starts at 1.', shortcut: 'With all counts equal LFU becomes FIFO.', mistake: 'Keeping the count after a page is evicted. The count restarts at 1 when it comes back.',
    run: (v) => traceLfu(list(v[0], 'Pages', 1, 14, 0, 9), num(v[1], 'Frames', 1, 5)) },
  { id: 'nru', name: 'NRU page replacement', code: NRU_CODE, time: 'O(frames) per reference', fields: [{ label: 'Pages', hint: 'up to 14 pages, digit 0 to 9, add w for a write (3w)' }, { label: 'Frames', hint: 'a number from 1 to 5' }, { label: 'Clear R every', hint: 'a number of references from 1 to 8' }],
    examples: [{ label: 'With writes', values: ['0 1w 2 0 3 0w 4 2 1 3', '3', '4'] }, { label: 'Reads only', values: [EX_REFS, '3', '5'] }, { label: 'Dirty pages', values: ['1w 2w 3w 4 1 2', '3', '3'] }, { label: 'Clear every time', values: ['1 2 3 1 4', '2', '1'] }],
    summary: 'Not Recently Used: replace a page from the lowest class made of the referenced (R) and modified (M) bits.', rule: 'Class = 2R + M. Class 0: not used, clean. 1: not used, modified. 2: used, clean. 3: used, modified. Replace from the lowest class. R is cleared every few references.', shortcut: 'A page with M = 1 costs a disk write when it is replaced, so it is kept longer than a clean page of the same R.', mistake: 'Putting R = 0 on a new page. A page that was just loaded was just referenced, so R = 1.',
    run: (v) => { const { refs, wr } = rwList(v[0]); return traceNru(refs, wr, num(v[1], 'Frames', 1, 5), num(v[2], 'Clear R every', 1, 8)); } },
  { id: 'nextfit', name: 'Next Fit memory allocation', code: NEXT_CODE, time: 'O(holes) per request', fields: [{ label: 'Holes', hint: 'up to 6 free block sizes from 1 to 50' }, { label: 'Requests', hint: 'up to 6 sizes from 1 to 50' }],
    examples: [{ label: 'Textbook', values: ['10 50 20 30 40', '21 41 11 42'] }, { label: 'Wraps round', values: ['10 20 30', '15 25 5 5'] }, { label: 'Nothing fits', values: ['5 8', '10 3'] }, { label: 'Next vs first', values: ['20 20 20', '5 5 5 5'] }],
    summary: 'First Fit that continues from where the last allocation was made instead of from the start.', rule: 'Start at the remembered hole, go round the list once, take the first hole that is big enough, shrink it, remember its position.', shortcut: 'It is as fast as First Fit but spreads the leftovers over the whole memory.', mistake: 'Restarting at hole 1 for each request (that is First Fit).',
    run: (v) => traceNext(list(v[0], 'Holes', 1, 6, 1, 50), list(v[1], 'Requests', 1, 6, 1, 50)) },
  { id: 'buddy', name: 'Buddy system', code: BUDDY_CODE, time: 'O(log memory) per request', fields: [{ label: 'Memory size', hint: '16, 32 or 64' }, { label: 'Operations', hint: 'up to 10: a positive number asks for that size; −2 frees the second request' }],
    examples: [{ label: 'Textbook', values: ['64', '10 20 5 -1 -3'] }, { label: 'Merging back', values: ['32', '8 8 -1 -2'] }, { label: 'Fragmentation', values: ['32', '8 8 8 8 -1 -3 16'] }, { label: 'Waste', values: ['16', '5 5 5'] }],
    summary: 'Memory is split in halves ("buddies") until a block just big enough exists; freed buddies are merged back.', rule: 'Round the request up to 4·2^k. Take the smallest free block that is big enough and split it until it has that size. When freeing, merge with the buddy (address XOR size) while the buddy is free.', shortcut: 'Block addresses are multiples of their size, so the buddy of a block is found with one XOR.', mistake: 'Merging with a neighbour that is not the buddy. Two free blocks of equal size next to each other merge only if they are two halves of the same parent.',
    run: (v) => {
      const total = num(v[0], 'Memory size', 16, 64); if (![16, 32, 64].includes(total)) throw new Error('Memory size: use 16, 32 or 64');
      const ops = list(v[1], 'Operations', 1, 10, -10, 64);
      const made: number[] = []; const live: boolean[] = [];
      ops.forEach((o) => { if (o === 0) throw new Error('Operations: 0 is not allowed'); if (o > total) throw new RangeError(`Operations: ${o} is bigger than the memory (${total})`);
        if (o > 0) { made.push(o); live.push(true); } else { const id = -o; if (id > made.length) throw new Error(`Operations: ${o} frees request ${id}, which has not been made yet`); if (!live[id - 1]) throw new Error(`Operations: request ${id} is not in memory (already freed or it failed)`); live[id - 1] = false; } });
      return traceBuddy(total, ops);
    } },
  { id: 'mlfq', name: 'Multilevel feedback queue', code: MLFQ_CODE, time: 'O(total burst)', fields: [{ label: 'Arrival times', hint: 'up to 5 processes, times 0 to 10' }, { label: 'Burst times', hint: 'the same count, 1 to 9' }, { label: 'Quantum of Q0', hint: '1 to 4' }, { label: 'Quantum of Q1', hint: '1 to 8' }],
    examples: [{ label: 'Three jobs', values: ['0 0 0', '8 4 2', '2', '4'] }, { label: 'Late short job', values: ['0 3', '9 2', '2', '4'] }, { label: 'Gap in arrivals', values: ['0 8', '2 3', '2', '4'] }, { label: 'Four processes', values: ['0 1 2 3', '6 5 4 3', '1', '3'] }],
    summary: 'Three queues: new jobs start at the top with a short quantum and sink one level each time they use it all up.', rule: 'Serve the highest non-empty queue. A full quantum without finishing means demotion. A new arrival (it enters Q0) interrupts a process in Q1 or Q2, which goes to the back of its own queue.', shortcut: 'A job that needs less than q0 finishes in Q0 without ever being demoted.', mistake: 'Demoting a process that finishes exactly at the end of its quantum. It is finished, not demoted.',
    run: (v) => { const { arr, burst } = procs(v[0], v[1], 5); return traceMlfq(arr, burst, num(v[2], 'Quantum of Q0', 1, 4), num(v[3], 'Quantum of Q1', 1, 8)); } },
  { id: 'mlq', name: 'Multilevel queue', code: MLQ_CODE, time: 'O(total burst)', fields: [{ label: 'Arrival times', hint: 'up to 5 processes, times 0 to 10' }, { label: 'Burst times', hint: 'the same count, 1 to 9' }, { label: 'Type of each (F or B)', hint: 'F = foreground, B = background' }, { label: 'Foreground quantum', hint: '1 to 5' }],
    examples: [{ label: 'Mixed', values: ['0 0 0 0', '4 5 3 2', 'F B F B', '2'] }, { label: 'Foreground interrupts', values: ['0 2', '6 3', 'B F', '2'] }, { label: 'Only foreground', values: ['0 1 2', '3 3 3', 'F F F', '2'] }, { label: 'Late background', values: ['0 4', '3 2', 'F B', '1'] }],
    summary: 'Two permanent queues: foreground round robin always goes before background first-come-first-served.', rule: 'Q0 (F) runs round robin with the quantum. Q1 (B) runs only when Q0 is empty, in arrival order, and is interrupted by a foreground arrival.', shortcut: 'A background process waits until no foreground process is ready; it can starve if foreground work never stops.', mistake: 'Moving processes between the queues. In a plain multilevel queue they stay where they started.',
    run: (v) => { const { arr, burst } = procs(v[0], v[1], 5); const kinds = (v[2] ?? '').split(/[\s,;]+/).filter(Boolean).map((x) => x.toUpperCase()); if (kinds.length !== arr.length) throw new Error('Type of each: give one letter, F or B, for each process'); kinds.forEach((k) => { if (k !== 'F' && k !== 'B') throw new Error(`Type of each: "${k}" must be F or B`); }); return traceMlq(arr, burst, kinds.map((k) => (k === 'F' ? 0 : 1)), num(v[3], 'Foreground quantum', 1, 5)); } },
  { id: 'rrswitch', name: 'Round Robin with context-switch time', code: RRS_CODE, time: 'O(total burst / quantum)', fields: [{ label: 'Burst times', hint: 'up to 5 processes, 1 to 20, all arrive at time 0' }, { label: 'Quantum', hint: '1 to 10' }, { label: 'Switch time', hint: '0 to 3' }],
    examples: [{ label: 'Small quantum', values: ['10 6 8', '2', '1'] }, { label: 'Large quantum', values: ['10 6 8', '10', '1'] }, { label: 'Free switching', values: ['5 3 4', '2', '0'] }, { label: 'Costly switches', values: ['4 4 4', '1', '2'] }],
    summary: 'Round Robin where changing process costs time, so a small quantum wastes CPU.', rule: 'Add the switch time whenever the next process is different from the one that just ran. Utilisation = useful work / total time.', shortcut: 'Number of switches ≈ total work / quantum, so halving the quantum roughly doubles the switching cost.', mistake: 'Charging a switch when the same process keeps running (it is alone in the queue).',
    run: (v) => traceRrs(list(v[0], 'Burst times', 1, 5, 1, 20), num(v[1], 'Quantum', 1, 10), num(v[2], 'Switch time', 0, 3)) },
];
