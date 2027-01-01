import { describe, expect, it } from 'vitest';
import { OS_MORE } from '../os-more';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const M = Object.fromEntries(OS_MORE.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
const refsOf = (r: () => number) => Array.from({ length: ri(r, 1, 14) }, () => ri(r, 0, 5));

describe('more operating systems against independent models', () => {
  it('Clock equals second-chance FIFO (a queue of pages with bits)', () => {
    const r = rnd(1);
    for (let k = 0; k < 200; k++) {
      const refs = refsOf(r), F = ri(r, 1, 4);
      const q: { p: number; b: number }[] = []; let faults = 0;
      for (const p of refs) {
        const e = q.find((x) => x.p === p);
        if (e) { e.b = 1; continue; }
        faults++;
        if (q.length < F) { q.push({ p, b: 1 }); continue; }
        for (;;) { const f = q.shift()!; if (f.b) { f.b = 0; q.push(f); } else break; }
        q.push({ p, b: 1 });
      }
      expect(run('clock', refs.join(' '), String(F)).final).toEqual([String(faults)]);
    }
  });
  it('LFU equals a version written with a map and sorting', () => {
    const r = rnd(2);
    for (let k = 0; k < 200; k++) {
      const refs = refsOf(r), F = ri(r, 1, 4);
      const mem = new Map<number, { c: number; t: number }>(); let faults = 0;
      refs.forEach((p, t) => {
        const e = mem.get(p);
        if (e) { e.c++; return; }
        faults++;
        if (mem.size >= F) { const v = [...mem.entries()].sort((a, b) => a[1].c - b[1].c || a[1].t - b[1].t)[0][0]; mem.delete(v); }
        mem.set(p, { c: 1, t });
      });
      expect(run('lfu', refs.join(' '), String(F)).final).toEqual([String(faults)]);
    }
  });
  it('NRU: faults and write-backs match a map-based model', () => {
    const r = rnd(3);
    for (let k = 0; k < 200; k++) {
      const n = ri(r, 1, 14), F = ri(r, 1, 4), per = ri(r, 1, 6);
      const refs = Array.from({ length: n }, () => ri(r, 0, 5)), wr = Array.from({ length: n }, () => (r() < 0.4 ? 1 : 0));
      const mem: { p: number; r: number; m: number }[] = []; let faults = 0, wb = 0;
      refs.forEach((p, t) => {
        const e = mem.find((x) => x.p === p);
        if (e) { e.r = 1; if (wr[t]) e.m = 1; }
        else {
          faults++;
          if (mem.length < F) mem.push({ p, r: 1, m: wr[t] });
          else {
            let v = 0; mem.forEach((x, i) => { if (2 * x.r + x.m < 2 * mem[v].r + mem[v].m) v = i; });
            wb += mem[v].m; mem[v] = { p, r: 1, m: wr[t] };
          }
        }
        if ((t + 1) % per === 0) mem.forEach((x) => { x.r = 0; });
      });
      const text = refs.map((p, i) => `${p}${wr[i] ? 'w' : ''}`).join(' ');
      expect(run('nru', text, String(F), String(per)).final).toEqual([String(faults), String(wb)]);
    }
  });
  it('Next Fit equals searching a rotated copy of the list', () => {
    const r = rnd(4);
    for (let k = 0; k < 200; k++) {
      const holes = Array.from({ length: ri(r, 1, 6) }, () => ri(r, 1, 30)), reqs = Array.from({ length: ri(r, 1, 6) }, () => ri(r, 1, 30));
      const h = [...holes]; let start = 0; const out: number[] = [];
      for (const q of reqs) {
        const order = [...h.keys()].map((i) => (start + i) % h.length);
        const pick = order.find((i) => h[i] >= q);
        if (pick === undefined) out.push(-1); else { h[pick] -= q; start = pick; out.push(pick); }
      }
      expect(run('nextfit', holes.join(' '), reqs.join(' ')).final).toEqual(out.map(String));
    }
  });
  it('buddy system: blocks are aligned, sized right, never overlap; a request fails only if no aligned free block exists', () => {
    const r = rnd(5);
    for (let k = 0; k < 200; k++) {
      const total = [16, 32, 64][ri(r, 0, 2)]; const ops: number[] = []; const live: boolean[] = [];
      for (let i = 0; i < ri(r, 1, 10); i++) {
        const idx = live.map((x, j) => (x ? j : -1)).filter((j) => j >= 0);
        if (idx.length && r() < 0.35) { const j = idx[ri(r, 0, idx.length - 1)]; ops.push(-(j + 1)); live[j] = false; }
        else { ops.push(ri(r, 1, total)); live.push(true); }
      }
      // replay with a unit occupancy array
      let res: string[]; try { res = run('buddy', String(total), ops.join(' ')).final; } catch (e) { expect((e as Error).message).toMatch(/not in memory/); continue; } const failed = Number(res[0]); const starts = res.slice(1).map(Number);
      const occ = Array(total / 4).fill(false); let a = 0, expectFail = 0; const placed: { a: number; s: number }[] = []; const rawStarts: number[] = [];
      ops.forEach((o) => {
        if (o > 0) {
          let s = 4; while (s < o) s *= 2; const st = starts[a++]; rawStarts.push(st);
          let canExist = false; for (let x = 0; x < total; x += s) if (!occ.slice(x / 4, (x + s) / 4).some(Boolean)) canExist = true;
          if (st < 0) { expectFail++; expect(canExist).toBe(false); placed.push({ a: -1, s }); }
          else { expect(canExist).toBe(true); expect(st % s).toBe(0); expect(st + s).toBeLessThanOrEqual(total); for (let u = st / 4; u < (st + s) / 4; u++) { expect(occ[u]).toBe(false); occ[u] = true; } placed.push({ a: st, s }); }
        } else { const b = placed[-o - 1]; for (let u = b.a / 4; u < (b.a + b.s) / 4; u++) occ[u] = false; }
      });
      expect(failed).toBe(expectFail);
    }
  });
  it('multilevel queues: invariants, plus special cases equal plain scheduling', () => {
    const r = rnd(6);
    for (let k = 0; k < 200; k++) {
      const n = ri(r, 1, 5); const arr = Array.from({ length: n }, () => ri(r, 0, 10)), bt = Array.from({ length: n }, () => ri(r, 1, 9));
      const q0 = ri(r, 1, 4), q1 = ri(r, 1, 8);
      const fin = run('mlfq', arr.join(' '), bt.join(' '), String(q0), String(q1)).final.map(Number);
      fin.forEach((f, i) => expect(f).toBeGreaterThanOrEqual(arr[i] + bt[i]));
      expect(Math.max(...fin)).toBeGreaterThanOrEqual(Math.min(...arr) + bt.reduce((x, y) => x + y, 0));
      // all in one queue with a quantum bigger than every burst = first come first served
      const bt4 = bt.map((x) => Math.min(x, 4));
      const f4 = run('mlfq', arr.join(' '), bt4.join(' '), '4', '4').final.map(Number);
      const order = [...Array(n).keys()].sort((a, b) => arr[a] - arr[b] || a - b); let t = 0; const exp = Array(n).fill(0);
      order.forEach((p) => { t = Math.max(t, arr[p]) + bt4[p]; exp[p] = t; });
      expect(f4).toEqual(exp);
      // all background = first come first served
      expect(run('mlq', arr.join(' '), bt.join(' '), Array(n).fill('B').join(' '), '2').final.map(Number)).toEqual((() => { let t2 = 0; const e = Array(n).fill(0); order.forEach((p) => { t2 = Math.max(t2, arr[p]) + bt[p]; e[p] = t2; }); return e; })());
      // all foreground = round robin written with a plain time loop
      const rem = [...bt], q = ri(r, 1, 5), e2 = Array(n).fill(0); let tt = 0, adm = 0; const queue: number[] = []; const ord = order;
      const admit = () => { while (adm < n && arr[ord[adm]] <= tt) queue.push(ord[adm++]); };
      let left = n; admit();
      while (left) { if (!queue.length) { tt = arr[ord[adm]]; admit(); continue; } const p = queue.shift()!; const d = Math.min(q, rem[p]); tt += d; rem[p] -= d; admit(); if (rem[p]) queue.push(p); else { e2[p] = tt; left--; } }
      expect(run('mlq', arr.join(' '), bt.join(' '), Array(n).fill('F').join(' '), String(q)).final.map(Number)).toEqual(e2);
    }
  });
  it('Round Robin with switch cost: total equals work plus switches times cost', () => {
    const r = rnd(7);
    for (let k = 0; k < 200; k++) {
      const bt = Array.from({ length: ri(r, 1, 5) }, () => ri(r, 1, 20)), q = ri(r, 1, 10), s = ri(r, 0, 3);
      const rem = [...bt]; const seq: number[] = []; let alive = bt.map((_, i) => i);
      while (alive.length) { const next: number[] = []; for (const p of alive) { seq.push(p); rem[p] -= Math.min(q, rem[p]); if (rem[p] > 0) next.push(p); } alive = next; }
      let sw = 0; for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]) sw++;
      expect(Number(run('rrswitch', bt.join(' '), String(q), String(s)).final[0])).toBe(bt.reduce((a, b) => a + b, 0) + sw * s);
    }
  });
  it('known answers and messages', () => {
    expect(run('mlfq', '0 0 0', '8 4 2', '2', '4').final).toEqual(['14', '12', '6']);
    expect(run('rrswitch', '5 3 4', '2', '0').final).toEqual(['12', '12', '9', '11']);
    expect(run('clock', '1 1 1 1', '2').final).toEqual(['1']);
    expect(run('nextfit', '10 20 30', '15 25 5 5').final).toEqual(['1', '2', '2', '0']);
    expect(run('buddy', '32', '8 8 -1 -2').final).toEqual(['0', '0', '8']);
    expect(() => run('buddy', '32', '8 -2')).toThrow(/not been made/);
    expect(() => run('buddy', '48', '8')).toThrow();
    expect(() => run('buddy', '16', '8 -1 -1')).toThrow(/not in memory/);
    expect(() => run('nru', '1 xw', '2', '2')).toThrow(/digit/);
    expect(() => run('mlq', '0 0', '2 2', 'F', '2')).toThrow(/one letter/);
    expect(() => run('mlfq', '0 0', '2', '2', '4')).toThrow(/same number/);
  });
  for (const m of OS_MORE) {
    it(`${m.id}: lines fit a phone, highlighted lines exist, examples run, ends done`, () => {
      m.code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      for (const ex of m.examples) {
        const tr = m.run(ex.values);
        expect(tr.steps.at(-1)!.state.status).toBe('done');
        for (const s of tr.steps) if (s.line !== undefined) { expect(m.code[s.line - 1]?.trim().length).toBeGreaterThan(1); expect(m.code[s.line - 1].trim()).not.toBe('}'); }
      }
    });
  }
});
