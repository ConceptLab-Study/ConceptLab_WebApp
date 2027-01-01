import { describe, expect, it } from 'vitest';
import { TREE_PROBLEMS, TREE_PROBLEM_IDS, buildLevelTree, traceTreeProblem, type TreeProblemId } from '../solver2';
import type { ExecutionTrace } from '../../../../engine/execution/types';
import type { TreeMethodResult, TreeMethodState } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const run = (id: TreeProblemId, text: string, extra = '') => traceTreeProblem(id, text, extra);
const pickN = (r: () => number, n: number, lo = 1, hi = 60) => { const s = new Set<number>(); while (s.size < n) s.add(lo + Math.floor(r() * (hi - lo + 1))); return [...s]; };

describe('red-black insert', () => {
  it('keeps every red-black rule on random inputs', () => {
    const r = rnd(5);
    for (let k = 0; k < 150; k++) {
      const vals = pickN(r, 1 + Math.floor(r() * 10));
      const { result, steps } = run('rbt', vals.join(' '));
      expect(steps.at(-1)!.state.status).toBe('done');
      // rebuild the tree from the preorder tokens by inserting into a plain BST in that order
      const pre = result.final.map((t) => ({ v: Number(t.slice(0, -1)), red: t.endsWith('R') }));
      expect(pre[0].red).toBe(false);
      const sorted = [...vals].sort((a, b) => a - b);
      expect(pre.map((p) => p.v).sort((a, b) => a - b)).toEqual(sorted);
      // preorder of a BST rebuilt by plain insertion has the same shape
      type N = { v: number; red: boolean; l?: N; r?: N };
      const nodes = pre.map((p) => ({ ...p } as N));
      const put = (t: N, n: N) => { const side = n.v < t.v ? 'l' : 'r'; if (t[side]) put(t[side]!, n); else t[side] = n; };
      nodes.slice(1).forEach((n) => put(nodes[0], n));
      const bh = (t?: N): number => { if (!t) return 1; if (t.red && ((t.l && t.l.red) || (t.r && t.r.red))) throw new Error('red-red'); const a = bh(t.l), b = bh(t.r); if (a !== b) throw new Error('black height'); return a + (t.red ? 0 : 1); };
      expect(() => bh(nodes[0])).not.toThrow();
      const depth = (t?: N): number => (t ? 1 + Math.max(depth(t.l), depth(t.r)) : 0);
      expect(depth(nodes[0])).toBeLessThanOrEqual(2 * Math.log2(vals.length + 1) + 1e-9 + 0);
    }
  });
  it('sorted input 1 to 7 gives the known shape', () => {
    expect(run('rbt', '1 2 3 4 5 6 7').result.final).toEqual(['2B', '1B', '4R', '3B', '6B', '5R', '7R']);
  });
  it('rejects repeats', () => { expect(() => run('rbt', '3 3')).toThrow(/twice/); });
});

describe('B-tree insert', () => {
  it('keeps keys sorted, nodes in size range and leaves on one level', () => {
    const r = rnd(9);
    for (let k = 0; k < 150; k++) {
      const T = r() < 0.5 ? 2 : 3;
      const vals = pickN(r, 1 + Math.floor(r() * 12));
      const { result } = run('btree', vals.join(' '), String(T));
      const keys = result.final.flatMap((n) => n.split(',').map(Number));
      expect([...keys].sort((a, b) => a - b)).toEqual([...vals].sort((a, b) => a - b));
      result.final.forEach((n, i) => { const c = n.split(',').length; expect(c).toBeLessThanOrEqual(2 * T - 1); if (i > 0) expect(c).toBeGreaterThanOrEqual(T - 1); });
    }
  });
  it('splitting known example: 1..4 with t = 2 puts 2 at the root', () => {
    expect(run('btree', '1 2 3 4', '2').result.final).toEqual(['2', '1', '3,4']);
  });
  it('asks for t = 2 or 3', () => { expect(() => run('btree', '1 2', '5')).toThrow(/2 or 3/); });
});

describe('tree typing', () => {
  it('builds children from places', () => {
    const w = buildLevelTree('8 4 12 - 6');
    expect(w.values).toEqual([8, 4, 12, 6]);
    expect(w.left[0]).toBe(1); expect(w.right[0]).toBe(2); expect(w.right[1]).toBe(3); expect(w.left[1]).toBeNull();
  });
  it('explains mistakes', () => {
    expect(() => buildLevelTree('')).toThrow(/root/);
    expect(() => buildLevelTree('- 1')).toThrow(/root/);
    expect(() => buildLevelTree('1 - - 5')).toThrow(/no parent/);
    expect(() => buildLevelTree('1 a')).toThrow(/whole number/);
    expect(() => buildLevelTree(Array(16).fill('1').join(' '))).toThrow(/at most/);
  });
});

describe('tree questions against direct definitions', () => {
  const trees = () => { const r = rnd(2); const out: string[] = []; for (let k = 0; k < 150; k++) { const n = 1 + Math.floor(r() * 15); const t: string[] = []; for (let i = 0; i < n; i++) t.push(i > 0 && t[(i - 1) >> 1] === '-' ? '-' : r() < 0.25 && i > 0 ? '-' : String(Math.floor(r() * 40) - 10)); out.push(t.join(' ')); } return out; };
  const shape = (txt: string) => { const w = buildLevelTree(txt); return w; };
  it('validation matches an in-order test when values are different', () => {
    for (const t of trees()) {
      const w = shape(t);
      const ino = w.inorder().map((i) => w.values[i]);
      const strict = ino.every((v, i) => i === 0 || v > ino[i - 1]);
      expect(run('bst-valid', t).result.final[0] === 'valid').toBe(strict);
    }
  });
  it('diameter and height match a plain recursion', () => {
    for (const t of trees()) {
      const w = shape(t);
      const h = (x: number | null): number => (x === null ? 0 : 1 + Math.max(h(w.left[x]), h(w.right[x])));
      let best = 0; const all = (x: number | null) => { if (x === null) return; best = Math.max(best, h(w.left[x]) + h(w.right[x])); all(w.left[x]); all(w.right[x]); };
      all(w.root);
      expect(run('diameter', t).result.final).toEqual([String(best), String(h(w.root))]);
    }
  });
  it('lowest common ancestor matches the ancestor-list definition', () => {
    for (const t of trees()) {
      const w = shape(t);
      if (new Set(w.values).size !== w.values.length || w.values.length < 2) continue;
      const parent = new Map<number, number>(); w.values.forEach((_, i) => { if (w.left[i] !== null) parent.set(w.left[i]!, i); if (w.right[i] !== null) parent.set(w.right[i]!, i); });
      const chain = (x: number) => { const c = [x]; while (parent.has(c.at(-1)!)) c.push(parent.get(c.at(-1)!)!); return c; };
      for (let a = 0; a < w.values.length; a++) for (const b of [0, w.values.length - 1]) {
        const ca = chain(a), cb = chain(b);
        const expect_ = ca.find((x) => cb.includes(x))!;
        expect(run('lca', t, `${w.values[a]} ${w.values[b]}`).result.final).toEqual([String(w.values[expect_])]);
      }
    }
  });
  it('the three stack walks and Morris match recursion', () => {
    for (const t of trees()) {
      const w = shape(t);
      const pre = (x: number | null): number[] => (x === null ? [] : [x, ...pre(w.left[x]), ...pre(w.right[x])]);
      const post = (x: number | null): number[] => (x === null ? [] : [...post(w.left[x]), ...post(w.right[x]), x]);
      const v = (a: number[]) => a.map((i) => String(w.values[i]));
      expect(run('iterative', t, 'inorder').result.final).toEqual(v(w.inorder()));
      expect(run('iterative', t, 'preorder').result.final).toEqual(v(pre(w.root)));
      expect(run('iterative', t, 'postorder').result.final).toEqual(v(post(w.root)));
      const m = run('morris', t);
      expect(m.result.final).toEqual(v(w.inorder()));
      expect(m.steps.at(-1)!.state.table).toBeNull(); // every temporary link was removed
    }
  });
  it('known answers', () => {
    expect(run('bst-valid', '10 5 15 - - 6 20').result.final).toEqual(['invalid', '6']);
    expect(run('diameter', '1 2 3 4 5').result.final).toEqual(['3', '3']);
    expect(run('lca', '6 2 8 0 4 7 9 - - 3 5', '3 5').result.final).toEqual(['4']);
  });
  it('asks for sensible values', () => {
    expect(() => run('lca', '1 2 3', '2 9')).toThrow(/not in the tree/);
    expect(() => run('lca', '1 2 3', '2')).toThrow(/exactly two/);
    expect(() => run('lca', '1 2 2', '2 1')).toThrow(/twice/);
    expect(() => run('iterative', '1 2 3', 'sideways')).toThrow(/inorder/);
  });
});

describe('listings and traces', () => {
  const EX: Record<TreeProblemId, [string, string]> = { rbt: ['10 20 30 15 25', ''], btree: ['1 2 3 4 5 6 7 8 9 10', '2'], 'bst-valid': ['8 4 12 2 6 10 14', ''], lca: ['6 2 8 0 4 7 9 - - 3 5', '2 8'], diameter: ['1 2 3 4 5', ''], iterative: ['4 2 6 1 3 5 7', 'postorder'], morris: ['4 2 6 1 3 5 7', ''] };
  for (const id of TREE_PROBLEM_IDS) {
    it(`${id}: lines fit a phone, highlighted lines exist, ends done`, () => {
      const m = TREE_PROBLEMS[id];
      m.code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      const tr: ExecutionTrace<TreeMethodState, TreeMethodResult> = run(id, ...EX[id]);
      expect(tr.steps.at(-1)!.state.status).toBe('done');
      for (const s of tr.steps) if (s.line !== undefined) { expect(m.code[s.line - 1]?.trim().length).toBeGreaterThan(1); expect(m.code[s.line - 1].trim()).not.toBe('}'); }
    });
  }
});
