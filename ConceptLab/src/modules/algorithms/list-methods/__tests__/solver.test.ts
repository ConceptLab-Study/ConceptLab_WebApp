import { describe, expect, it } from 'vitest';
import { LIST_METHODS, LIST_METHOD_IDS, traceListMethod, traceNth, tracePalindrome, parseCmds, DOUBLY_OPS } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const cmds = (r: () => number, ops: Record<string, number>, n: number, vmax = 9) =>
  Array.from({ length: n }, () => { const o = Object.keys(ops)[Math.floor(r() * Object.keys(ops).length)]; return [o, ...Array.from({ length: ops[o] }, () => String(Math.floor(r() * vmax)))].join(' '); }).join(', ');

describe('remove the n-th node from the end', () => {
  it('removes exactly the right node for every list length and n', () => {
    const r = rnd(1);
    for (let k = 0; k < 400; k++) {
      const len = 1 + Math.floor(r() * 10), n = 1 + Math.floor(r() * len);
      const v = Array.from({ length: len }, () => Math.floor(r() * 50));
      const want = v.filter((_, i) => i !== len - n).map(String);
      expect(traceNth(v, n).result.final, `${v} ${n}`).toEqual(want);
    }
  });
  it('removes the head when n equals the length, and checks n', () => {
    expect(traceNth([4, 5, 6], 3).result.final).toEqual(['5', '6']);
    expect(() => traceNth([1, 2], 3)).toThrow(/from 1 to 2/);
    expect(() => traceNth([1, 2], 0)).toThrow();
  });
});

describe('palindrome', () => {
  it('matches the array check for every random list', () => {
    const r = rnd(2);
    for (let k = 0; k < 600; k++) {
      const v = Array.from({ length: 1 + Math.floor(r() * 9) }, () => Math.floor(r() * 3));
      const want = v.join() === [...v].reverse().join();
      expect(tracePalindrome(v).result.output[0], `${v}`).toBe(String(want));
    }
  });
  it('knows the classic cases', () => {
    expect(tracePalindrome([1, 2, 3, 2, 1]).result.output[0]).toBe('true');
    expect(tracePalindrome([1, 2, 2, 1]).result.output[0]).toBe('true');
    expect(tracePalindrome([1, 2, 3]).result.output[0]).toBe('false');
    expect(tracePalindrome([7]).result.output[0]).toBe('true');
  });
});

describe('doubly linked list', () => {
  it('matches an array model, and forward and backward reads agree', () => {
    const r = rnd(3);
    for (let k = 0; k < 300; k++) {
      const text = cmds(r, { insertFront: 1, insertBack: 1, removeFront: 0, removeBack: 0, remove: 1 }, 1 + Math.floor(r() * 25), 6);
      const m: number[] = [];
      let ok = true;
      for (const c of text.split(', ')) {
        const [op, x] = c.split(' ');
        if (op === 'insertFront') m.unshift(+x); else if (op === 'insertBack') m.push(+x);
        else if (op === 'removeFront') m.shift(); else if (op === 'removeBack') m.pop();
        else { const i = m.indexOf(+x); if (i >= 0) m.splice(i, 1); }
        if (m.length > 10) ok = false;
      }
      if (!ok) { expect(() => traceListMethod('doubly', text, '')).toThrow(/at most 10/); continue; }
      const t = traceListMethod('doubly', text, '');
      expect(t.result.final, text).toEqual(m.map(String));
      if (m.length) expect(t.result.answer).toContain(`Backward: ${[...m].reverse().join(', ')}`);
    }
  });
  it('stops with a plain message when the picture would overflow', () => {
    expect(() => traceListMethod('doubly', Array(11).fill('insertBack 1').join(', '), '')).toThrow(/at most 10/);
  });
});

describe('circular linked list', () => {
  it('matches a model with rotation', () => {
    const r = rnd(4);
    for (let k = 0; k < 300; k++) {
      const text = cmds(r, { addFront: 1, addBack: 1, removeFront: 0, rotate: 0 }, 1 + Math.floor(r() * 25), 6);
      const m: number[] = []; let ok = true;
      for (const c of text.split(', ')) {
        const [op, x] = c.split(' ');
        if (op === 'addFront') m.unshift(+x); else if (op === 'addBack') m.push(+x);
        else if (op === 'removeFront') m.shift(); else if (m.length) m.push(m.shift()!);
        if (m.length > 10) ok = false;
      }
      if (!ok) { expect(() => traceListMethod('circular', text, '')).toThrow(/at most 10/); continue; }
      expect(traceListMethod('circular', text, '').result.final, text).toEqual(m.map(String));
    }
  });
});

describe('LRU cache', () => {
  it('matches a Map-based model', () => {
    const r = rnd(5);
    for (let k = 0; k < 300; k++) {
      const cap = 1 + Math.floor(r() * 5);
      const text = Array.from({ length: 1 + Math.floor(r() * 25) }, () => (r() < 0.5 ? `get ${Math.floor(r() * 6)}` : `put ${Math.floor(r() * 6)} ${Math.floor(r() * 90)}`)).join(', ');
      const m = new Map<number, number>(); const out: string[] = [];
      for (const c of text.split(', ')) {
        const [op, a, b] = c.split(' ');
        if (op === 'get') { const key = +a; if (m.has(key)) { const v = m.get(key)!; m.delete(key); m.set(key, v); out.push(String(v)); } else out.push('-1'); }
        else { const key = +a; if (m.has(key)) m.delete(key); else if (m.size === cap) m.delete(m.keys().next().value as number); m.set(key, +b); }
      }
      const res = traceListMethod('lru', text, String(cap)).result;
      expect(res.output, `${cap} ${text}`).toEqual(out);
      expect(res.final, `${cap} ${text}`).toEqual([...m.entries()].reverse().map(([a, b]) => `${a}:${b}`));
    }
  });
  it('checks capacity and keys', () => {
    expect(() => traceListMethod('lru', 'get 1', '0')).toThrow(/1 to 5/);
    expect(() => traceListMethod('lru', 'put 1', '2')).toThrow(/needs 2 numbers/);
    expect(() => traceListMethod('lru', 'get -1', '2')).toThrow(/0 to 99/);
  });
});

describe('input and trace shape', () => {
  it('commands are checked in plain words', () => {
    expect(() => parseCmds('fly', DOUBLY_OPS, 'x')).toThrow(/not known/);
    expect(() => parseCmds('removeFront 3', DOUBLY_OPS, 'x')).toThrow(/does not take a value/);
    expect(() => parseCmds('insertBack', DOUBLY_OPS, 'x')).toThrow(/needs one number/);
    expect(() => parseCmds('insertBack 1.5', DOUBLY_OPS, 'x')).toThrow(/whole number/);
    expect(() => traceListMethod('nth', '1 2 x', '1')).toThrow(/not a whole number/);
  });
  it('every defined line is real and meaningful, lines fit a phone, last step is done', () => {
    const cases: Record<string, [string, string][]> = {
      nth: [['1 2 3 4 5', '2'], ['7', '1'], ['1 2 3', '3']],
      palindrome: [['1 2 3 2 1', ''], ['1 2 3', ''], ['4 4', '']],
      doubly: [['insertBack 1, insertFront 2, insertBack 3, remove 1, removeFront, removeBack, removeBack, remove 9, insertFront 4', '']],
      circular: [['addBack 1, addFront 2, addBack 3, rotate, removeFront, removeFront, removeFront, removeFront, rotate', '']],
      lru: [['put 1 10, put 2 20, get 1, put 3 30, get 2, put 1 11, get 7', '2']],
    };
    for (const id of LIST_METHOD_IDS) {
      const m = LIST_METHODS[id];
      for (const l of m.code) expect(l.length, l).toBeLessThanOrEqual(66);
      for (const [a, b] of cases[id]) {
        const t = traceListMethod(id, a, b);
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
