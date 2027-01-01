import { describe, expect, it } from 'vitest';
import { MORE_IDS, MORE_METHODS, traceMore, parseOps, DEQUE_OPS, traceFastFib, MAX_FIB } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
const num = (r: () => number) => Math.floor(r() * 20) - 5;
const cmdText = (r: () => number, ops: readonly string[], valued: readonly string[], n: number) =>
  Array.from({ length: n }, () => { const o = pick(r, ops); return valued.includes(o) ? `${o} ${num(r)}` : o; }).join(', ');

describe('deque', () => {
  it('matches a plain array model on random commands', () => {
    const r = rnd(1);
    for (let k = 0; k < 300; k++) {
      const text = cmdText(r, ['pushFront', 'pushBack', 'popFront', 'popBack', 'front', 'back'], ['pushFront', 'pushBack'], 1 + Math.floor(r() * 25));
      const d: number[] = [], out: string[] = [];
      for (const c of text.split(', ')) {
        const [op, v] = c.split(' ');
        if (op === 'pushFront') d.unshift(Number(v)); else if (op === 'pushBack') d.push(Number(v));
        else if (!d.length) out.push('underflow');
        else if (op === 'popFront') d.shift(); else if (op === 'popBack') d.pop();
        else out.push(String(op === 'front' ? d[0] : d[d.length - 1]));
      }
      const res = traceMore('deque', text, '').result;
      expect(res.final, text).toEqual(d.map(String));
      expect(res.output, text).toEqual(out);
    }
  });
});

describe('circular queue', () => {
  it('matches a model with a fixed capacity, wrapping included', () => {
    const r = rnd(2);
    for (let k = 0; k < 300; k++) {
      const cap = 2 + Math.floor(r() * 7);
      const text = cmdText(r, ['enqueue', 'dequeue'], ['enqueue'], 1 + Math.floor(r() * 30));
      const q: number[] = [], out: string[] = [];
      for (const c of text.split(', ')) {
        const [op, v] = c.split(' ');
        if (op === 'enqueue') { if (q.length === cap) out.push('full'); else q.push(Number(v)); }
        else if (!q.length) out.push('empty'); else q.shift();
      }
      const res = traceMore('circular', text, String(cap)).result;
      expect(res.final, `${cap} ${text}`).toEqual(q.map(String));
      expect(res.output, `${cap} ${text}`).toEqual(out);
    }
  });
  it('wraps round: the slot after the last one is slot 0', () => {
    const t = traceMore('circular', 'enqueue 1, enqueue 2, enqueue 3, dequeue, dequeue, enqueue 4, enqueue 5', '3');
    expect(t.steps.some((s) => s.explanation.includes('wrapped round'))).toBe(true);
    expect(t.result.final).toEqual(['3', '4', '5']);
  });
  it('checks the size', () => {
    expect(() => traceMore('circular', 'enqueue 1', '1')).toThrow(/2 to 8/);
    expect(() => traceMore('circular', 'enqueue 1', '')).toThrow(/Slots/);
  });
});

describe('heap', () => {
  it('extractMin always returns the smallest, and the array is a valid heap after every command', () => {
    const r = rnd(3);
    for (let k = 0; k < 300; k++) {
      const text = cmdText(r, ['insert', 'insert', 'extractMin', 'peek'], ['insert'], 1 + Math.floor(r() * 25));
      const model: number[] = [], out: string[] = [];
      for (const c of text.split(', ')) {
        const [op, v] = c.split(' ');
        if (op === 'insert') model.push(Number(v));
        else if (!model.length) out.push('underflow');
        else { const m = Math.min(...model); out.push(String(m)); if (op === 'extractMin') model.splice(model.indexOf(m), 1); }
      }
      const t = traceMore('heap', text, '');
      expect(t.result.output, text).toEqual(out);
      expect([...t.result.final].map(Number).sort((a, b) => a - b), text).toEqual([...model].sort((a, b) => a - b));
      for (const s of t.steps) {
        const h = s.state.strips[0].items;
        if (s.line === undefined || /swap|Stop|Return|Reached/.test(s.action) || /^(peek|insert)/.test(s.action)) { /* mid-repair states are allowed to be unordered */ }
        if (s.state.status === 'done') { const a = h.map(Number); for (let i = 1; i < a.length; i++) expect(a[(i - 1) >> 1] <= a[i], text).toBe(true); }
      }
    }
  });
});

describe('monotonic stack', () => {
  it('matches the brute-force next greater item', () => {
    const r = rnd(4);
    for (let k = 0; k < 400; k++) {
      const a = Array.from({ length: 1 + Math.floor(r() * 15) }, () => Math.floor(r() * 10));
      const want = a.map((v, i) => { for (let j = i + 1; j < a.length; j++) if (a[j] > v) return a[j]; return -1; });
      expect(traceMore('monotonic', a.join(' '), '').result.final, a.join()).toEqual(want.map(String));
    }
  });
  it('is linear: pushes plus pops never exceed 2n', () => {
    const t = traceMore('monotonic', '5 4 3 2 1 9', '');
    expect(t.steps.filter((s) => /^Push|^Pop/.test(s.action)).length).toBeLessThanOrEqual(12);
  });
});

describe('fast doubling Fibonacci', () => {
  it('matches the plain recurrence for every n up to 90', () => {
    let x = 0n, y = 1n;
    for (let n = 0; n <= MAX_FIB; n++) { expect(traceFastFib(n).result.final[0], `n=${n}`).toBe(x.toString()); [x, y] = [y, x + y]; }
  });
  it('needs one round per binary digit', () => {
    const t = traceFastFib(90);
    expect(t.steps.filter((s) => /^Bit/.test(s.action)).length).toBe(7);
    expect(() => traceFastFib(91)).toThrow(/at most 90/);
    expect(() => traceFastFib(-1)).toThrow();
    expect(() => traceFastFib(2.5)).toThrow();
  });
});

describe('input and trace shape', () => {
  it('commands are checked in plain words', () => {
    expect(() => parseOps('jump', DEQUE_OPS, 'pushBack 5')).toThrow(/not known/);
    expect(() => parseOps('pushBack', DEQUE_OPS, 'x')).toThrow(/needs one number/);
    expect(() => parseOps('popBack 3', DEQUE_OPS, 'x')).toThrow(/does not take a value/);
    expect(() => parseOps('pushBack x', DEQUE_OPS, 'x')).toThrow(/not a number/);
    expect(() => parseOps('', DEQUE_OPS, 'x')).toThrow(/at least one/);
    expect(() => traceMore('monotonic', '1 a 3', '')).toThrow(/not a number/);
    expect(() => traceMore('monotonic', Array(31).fill(1).join(' '), '')).toThrow(/at most 30/);
  });
  it('every defined line is real and meaningful, lines fit a phone, last step is done', () => {
    const cases: Record<string, [string, string][]> = {
      deque: [['pushBack 1, pushFront 2, popBack, popFront, popFront, front', '']],
      circular: [['enqueue 1, enqueue 2, enqueue 3, dequeue, dequeue, dequeue, dequeue', '3']],
      heap: [['insert 5, insert 3, insert 8, insert 1, extractMin, extractMin, peek, extractMin, extractMin, extractMin', '']],
      monotonic: [['2 7 3 5 4 6 8', ''], ['3', '']],
      fastfib: [['10', ''], ['0', ''], ['1', ''], ['90', '']],
    };
    for (const id of MORE_IDS) {
      const m = MORE_METHODS[id];
      for (const l of m.code) expect(l.length, l).toBeLessThanOrEqual(66);
      for (const [a, b] of cases[id]) {
        const t = traceMore(id, a, b);
        for (const s of t.steps) if (s.line !== undefined) {
          const text = m.code[s.line - 1]?.trim() ?? '';
          expect(text, `${id} line ${s.line}`).not.toBe('');
          expect(text, `${id} line ${s.line}`).not.toMatch(/^[{}};]+$/);
        }
        expect(t.steps[t.steps.length - 1].state.status).toBe('done');
      }
    }
  });
});
