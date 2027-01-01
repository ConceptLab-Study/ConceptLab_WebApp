import { describe, expect, it } from 'vitest';
import { TREE_METHODS, TREE_METHOD_IDS, traceTreeMethod, traceBstToAvl, traceAvlDelete, parseCmds, SEG_OPS } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const distinct = (r: () => number, n: number, hi = 60) => { const s = new Set<number>(); while (s.size < n) s.add(Math.floor(r() * hi)); return [...s]; };

interface N { v: number; l: N | null; r: N | null }
/** Rebuilds a tree from a pre-order list (pre-order inserts reproduce the shape exactly). */
const fromPre = (pre: number[]): N | null => { let root: N | null = null; for (const v of pre) { const n: N = { v, l: null, r: null }; if (!root) { root = n; continue; } let t = root; for (;;) { const k = v < t.v ? 'l' : 'r'; if (!t[k]) { t[k] = n; break; } t = t[k]!; } } return root; };
const ht = (t: N | null): number => (t ? 1 + Math.max(ht(t.l), ht(t.r)) : 0);
const isAvl = (t: N | null): boolean => !t || (Math.abs(ht(t.l) - ht(t.r)) <= 1 && isAvl(t.l) && isAvl(t.r));
const inorder = (t: N | null): number[] => (t ? [...inorder(t.l), t.v, ...inorder(t.r)] : []);
const mid = (s: number[]): number[] => (s.length === 0 ? [] : [s[(s.length - 1) >> 1], ...mid(s.slice(0, (s.length - 1) >> 1)), ...mid(s.slice(((s.length - 1) >> 1) + 1))]);

describe('BST to AVL', () => {
  it('always gives a balanced tree with the same values, shaped by the middle rule', () => {
    const r = rnd(1);
    for (let k = 0; k < 300; k++) {
      const v = distinct(r, 1 + Math.floor(r() * 12));
      const res = traceBstToAvl(v).result;
      const pre = res.final.map(Number);
      const t = fromPre(pre);
      expect(isAvl(t), v.join()).toBe(true);
      expect(inorder(t)).toEqual([...v].sort((a, b) => a - b));
      expect(pre).toEqual(mid([...v].sort((a, b) => a - b)));
    }
  });
  it('turns a sorted (stick) tree of 7 into height 3', () => {
    const t = traceBstToAvl([1, 2, 3, 4, 5, 6, 7]);
    expect(t.result.answer).toContain('height 7 → 3');
    expect(t.result.final).toEqual(['4', '2', '1', '3', '6', '5', '7']);
  });
  it('rejects repeated numbers and empty input', () => {
    expect(() => traceTreeMethod('bst-to-avl', '3 3', '')).toThrow(/appears twice/);
    expect(() => traceTreeMethod('bst-to-avl', '', '')).toThrow(/at least one/);
    expect(() => traceTreeMethod('bst-to-avl', '1 2 3 4 5 6 7 8 9 10 11 12 13', '')).toThrow(/at most 12/);
  });
});

describe('AVL delete', () => {
  it('keeps the tree balanced and removes exactly the right values', () => {
    const r = rnd(2);
    let rotating = 0;
    for (let k = 0; k < 400; k++) {
      const v = distinct(r, 1 + Math.floor(r() * 12));
      const dels = Array.from({ length: 1 + Math.floor(r() * 4) }, () => (r() < 0.8 ? v[Math.floor(r() * v.length)] : Math.floor(r() * 60)));
      const res = traceAvlDelete(v, dels).result;
      const pre = res.final.map(Number);
      const t = fromPre(pre);
      expect(isAvl(t), `${v} - ${dels}`).toBe(true);
      const want = v.filter((x) => !dels.includes(x)).sort((a, b) => a - b);
      expect(inorder(t), `${v} - ${dels}`).toEqual(want);
      if (/[1-9]\d* rotation/.test(res.answer)) rotating++;
    }
    expect(rotating).toBeGreaterThan(20);
  });
  it('the classic cases: LL, LR and a delete that cascades', () => {
    expect(traceAvlDelete([5, 3, 8, 2, 4], [8]).steps.some((s) => s.action.includes('Left-left'))).toBe(true);
    expect(traceAvlDelete([5, 3, 8, 4], [8]).steps.some((s) => s.action.includes('Left-right'))).toBe(true);
    expect(traceAvlDelete([5, 3, 8, 6], [3]).steps.some((s) => s.action.includes('Right-left'))).toBe(true);
    expect(traceAvlDelete([5, 3, 8, 9], [3]).steps.some((s) => s.action.includes('Right-right'))).toBe(true);
  });
  it('a missing value leaves the tree alone', () => {
    const t = traceAvlDelete([1, 2, 3], [9]);
    expect(t.result.answer).toContain('Deleted nothing');
    expect(t.result.final).toEqual(['2', '1', '3']);
  });
});

describe('segment tree', () => {
  it('range sums and point updates match a plain array', () => {
    const r = rnd(3);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(r() * 8);
      const a = Array.from({ length: n }, () => Math.floor(r() * 40) - 10);
      const cmds: string[] = []; const want: string[] = []; const m = [...a];
      for (let c = 0; c < 1 + Math.floor(r() * 10); c++) {
        if (r() < 0.5) { const l = Math.floor(r() * n), rr = l + Math.floor(r() * (n - l)); cmds.push(`sum ${l} ${rr}`); want.push(String(m.slice(l, rr + 1).reduce((x, y) => x + y, 0))); }
        else { const i = Math.floor(r() * n), x = Math.floor(r() * 40) - 10; cmds.push(`set ${i} ${x}`); m[i] = x; }
      }
      const res = traceTreeMethod('segment', a.join(' '), cmds.join(', ')).result;
      expect(res.output, `${a} ${cmds}`).toEqual(want);
      expect(res.final).toEqual(m.map(String));
    }
  });
  it('uses fewer nodes than items for a long range', () => {
    const t = traceTreeMethod('segment', '1 2 3 4 5 6 7 8', 'sum 0 7');
    expect(t.steps.some((s) => /is inside: use 36/.test(s.action))).toBe(true);
  });
  it('checks positions', () => {
    expect(() => traceTreeMethod('segment', '1 2 3', 'sum 2 5')).toThrow(/0 ≤ l ≤ r ≤ 2/);
    expect(() => traceTreeMethod('segment', '1 2 3', 'set 3 1')).toThrow(/0 to 2/);
    expect(() => parseCmds('sum 1', SEG_OPS, 'x', 0, 0, 's')).toThrow(/needs 2 numbers/);
  });
});

describe('Fenwick tree', () => {
  it('prefix sums and adds match a plain array', () => {
    const r = rnd(4);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(r() * 12);
      const a = Array.from({ length: n }, () => Math.floor(r() * 40) - 10);
      const cmds: string[] = []; const want: string[] = []; const m = [...a];
      for (let c = 0; c < 1 + Math.floor(r() * 12); c++) {
        if (r() < 0.5) { const i = Math.floor(r() * (n + 1)); cmds.push(`sum ${i}`); want.push(String(m.slice(0, i).reduce((x, y) => x + y, 0))); }
        else { const i = 1 + Math.floor(r() * n), x = Math.floor(r() * 40) - 10; cmds.push(`add ${i} ${x}`); m[i - 1] += x; }
      }
      const res = traceTreeMethod('fenwick', a.join(' '), cmds.join(', ')).result;
      expect(res.output, `${a} ${cmds}`).toEqual(want);
      expect(res.final).toEqual(m.map(String));
    }
  });
  it('checks positions', () => {
    expect(() => traceTreeMethod('fenwick', '1 2 3', 'add 0 1')).toThrow(/start at 1/);
    expect(() => traceTreeMethod('fenwick', '1 2 3', 'sum 4')).toThrow(/0 to 3/);
  });
});

describe('trace shape', () => {
  it('every defined line is real and meaningful, lines fit a phone, last step is done', () => {
    const cases: Record<string, [string, string][]> = {
      'bst-to-avl': [['1 2 3 4 5 6 7', ''], ['5', ''], ['5 3 8 1 4', '']],
      'avl-delete': [['5 3 8 2 4 7 9 1', '5 2 99'], ['5 3 8 4', '8'], ['7', '7']],
      segment: [['5 3 8 1 9', 'sum 0 4, sum 1 2, set 2 10, sum 2 3'], ['4', 'sum 0 0']],
      fenwick: [['5 3 8 1 9 2', 'sum 5, add 3 4, sum 3, sum 0'], ['4', 'add 1 1']],
    };
    for (const id of TREE_METHOD_IDS) {
      const m = TREE_METHODS[id];
      for (const l of m.code) expect(l.length, l).toBeLessThanOrEqual(66);
      for (const [a, b] of cases[id]) {
        const t = traceTreeMethod(id, a, b);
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
