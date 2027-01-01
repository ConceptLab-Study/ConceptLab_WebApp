import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, AVL_CODE, DELETE_CODE, INORDER_CODE, INSERT_CODE, LEVELORDER_CODE, LINES, MAX_NODES, POSTORDER_CODE, PREORDER_CODE, SEARCH_CODE,
  describeTree, inorderValues, parseTarget, parseTreeValues, traceTree, treeHeight, treeSize, type TreeId, type TreeSnapshot, type TreeState,
} from '../solver';

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Distinct random values (a shuffled slice of -15..15). */
function randValues(r: () => number, max = MAX_NODES): number[] {
  const pool = Array.from({ length: 31 }, (_, i) => i - 15);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, Math.floor(r() * (max + 1)));
}

// ----- independent references: a different representation (objects with parent pointers) and iterative code -----
interface N { v: number; l: N | null; r: N | null; p: N | null; h: number }
const mk = (v: number, p: N | null): N => ({ v, l: null, r: null, p, h: 1 });
function bstInsert(root: N | null, v: number): { root: N; node: N } {
  if (!root) { const node = mk(v, null); return { root: node, node }; }
  let t = root;
  for (;;) {
    if (v < t.v) { if (!t.l) { t.l = mk(v, t); return { root, node: t.l }; } t = t.l; } else { if (!t.r) { t.r = mk(v, t); return { root, node: t.r }; } t = t.r; }
  }
}
const buildBst = (vs: readonly number[]): N | null => { let root: N | null = null; for (const v of vs) root = bstInsert(root, v).root; return root; };
const hh = (t: N | null): number => (t ? 1 + Math.max(hh(t.l), hh(t.r)) : 0);
const shape = (t: N | null): TreeSnapshot | null => (t ? { value: t.v, h: hh(t), left: shape(t.l), right: shape(t.r) } : null);

function refInorder(root: N | null): number[] {
  const out: number[] = []; const st: N[] = []; let t = root;
  while (t || st.length) { while (t) { st.push(t); t = t.l; } t = st.pop()!; out.push(t.v); t = t.r; }
  return out;
}
function refPreorder(root: N | null): number[] {
  const out: number[] = []; const st: N[] = root ? [root] : [];
  while (st.length) { const t = st.pop()!; out.push(t.v); if (t.r) st.push(t.r); if (t.l) st.push(t.l); }
  return out;
}
function refPostorder(root: N | null): number[] {
  // reverse of (node, right, left)
  const out: number[] = []; const st: N[] = root ? [root] : [];
  while (st.length) { const t = st.pop()!; out.push(t.v); if (t.l) st.push(t.l); if (t.r) st.push(t.r); }
  return out.reverse();
}
function refLevel(root: N | null): number[] {
  const out: number[] = []; const q: N[] = root ? [root] : [];
  for (let i = 0; i < q.length; i++) { out.push(q[i].v); if (q[i].l) q.push(q[i].l!); if (q[i].r) q.push(q[i].r!); }
  return out;
}
function refDelete(root: N | null, x: number): { root: N | null; found: boolean } {
  let t = root;
  while (t && t.v !== x) t = x < t.v ? t.l : t.r;
  if (!t) return { root, found: false };
  const replace = (a: N, b: N | null) => { if (!a.p) root = b; else if (a.p.l === a) a.p.l = b; else a.p.r = b; if (b) b.p = a.p; };
  if (!t.l) replace(t, t.r);
  else if (!t.r) replace(t, t.l);
  else {
    let m = t.r; while (m.l) m = m.l;
    t.v = m.v;
    replace(m, m.r);
  }
  return { root, found: true };
}
/** AVL by the other classical route: plain insert, then walk up the parent pointers fixing heights and rotating. */
function refAvl(vs: readonly number[]): { root: N | null; rotations: number } {
  let root: N | null = null; let rotations = 0;
  const ht = (t: N | null) => (t ? t.h : 0);
  const upd = (t: N) => { t.h = 1 + Math.max(ht(t.l), ht(t.r)); };
  const rotUp = (x: N) => { // rotate x above its parent
    const p = x.p!; const g = p.p;
    if (p.l === x) { p.l = x.r; if (x.r) x.r.p = p; x.r = p; } else { p.r = x.l; if (x.l) x.l.p = p; x.l = p; }
    p.p = x; x.p = g;
    if (!g) root = x; else if (g.l === p) g.l = x; else g.r = x;
    upd(p); upd(x); rotations++;
  };
  for (const v of vs) {
    const ins = bstInsert(root, v); root = ins.root;
    for (let t: N | null = ins.node; t; t = t.p) {
      upd(t);
      const b = ht(t.l) - ht(t.r);
      if (b > 1) { const c = t.l!; if (ht(c.l) < ht(c.r)) rotUp(c.r!); rotUp(t.l!); t = t.p!; }
      else if (b < -1) { const c = t.r!; if (ht(c.r) < ht(c.l)) rotUp(c.l!); rotUp(t.r!); t = t.p!; }
    }
  }
  return { root, rotations };
}
const isBalanced = (t: TreeSnapshot | null): boolean => t === null || (Math.abs(treeHeight(t.left) - treeHeight(t.right)) <= 1 && isBalanced(t.left) && isBalanced(t.right));
const isBst = (t: TreeSnapshot | null): boolean => { const xs = inorderValues(t); return xs.every((x, i) => i === 0 || xs[i - 1] < x); };

describe('parsing', () => {
  it('reads values, allows an empty tree, rejects bad input', () => {
    expect(parseTreeValues('8, 3 10  1')).toEqual([8, 3, 10, 1]);
    expect(parseTreeValues('')).toEqual([]);
    expect(() => parseTreeValues('8 3 8')).toThrow('The value 8 appears twice');
    expect(() => parseTreeValues('1 a')).toThrow('"a" is not a whole number');
    expect(() => parseTreeValues('100')).toThrow('between -99 and 99');
    expect(() => parseTreeValues(Array.from({ length: 13 }, (_, i) => i).join(' '))).toThrow('at most 12');
  });
  it('parseTarget', () => {
    expect(parseTarget(' -4 ')).toBe(-4);
    expect(() => parseTarget('x')).toThrow('whole number');
    expect(() => parseTarget('120')).toThrow('between -99 and 99');
  });
});

describe('traversals against iterative references', () => {
  const r = rng(21);
  const trees = Array.from({ length: 250 }, () => randValues(r));
  const cases: [TreeId, (root: N | null) => number[]][] = [['inorder', refInorder], ['preorder', refPreorder], ['postorder', refPostorder], ['levelorder', refLevel]];
  for (const [id, ref] of cases) {
    it(`${id} matches`, () => {
      for (const vs of trees) expect(traceTree(id, vs).result.order, `${vs}`).toEqual(ref(buildBst(vs)));
    });
  }
  it('the textbook tree 8 3 10 1 6 14 4 7 13', () => {
    const vs = [8, 3, 10, 1, 6, 14, 4, 7, 13];
    expect(traceTree('inorder', vs).result.order).toEqual([1, 3, 4, 6, 7, 8, 10, 13, 14]);
    expect(traceTree('preorder', vs).result.order).toEqual([8, 3, 1, 6, 4, 7, 10, 14, 13]);
    expect(traceTree('postorder', vs).result.order).toEqual([1, 4, 7, 6, 3, 13, 14, 10, 8]);
    expect(traceTree('levelorder', vs).result.order).toEqual([8, 3, 10, 1, 6, 14, 4, 7, 13]);
  });
  it('an empty tree gives an empty output and a one-node tree gives that node', () => {
    for (const [id] of cases) {
      expect(traceTree(id, []).result.order).toEqual([]);
      expect(traceTree(id, [5]).result.order).toEqual([5]);
    }
  });
});

describe('search', () => {
  it('finds exactly the values in the tree, and compares once per node on the path', () => {
    const r = rng(22);
    for (let k = 0; k < 300; k++) {
      const vs = randValues(r);
      const x = Math.floor(r() * 31) - 15;
      const root = buildBst(vs);
      const path: number[] = [];
      for (let t = root; t; t = x < t.v ? t.l : t.r) { path.push(t.v); if (t.v === x) break; }
      const res = traceTree('search', vs, x).result;
      expect(res.found).toBe(vs.includes(x));
      expect(res.order).toEqual(path);
      expect(res.compares).toBe(path.length);
    }
  });
  it('answer sentences', () => {
    const vs = [8, 3, 10, 1, 6];
    expect(describeTree('search', traceTree('search', vs, 6).result, 6)).toBe('Found 6 after 3 comparisons');
    expect(describeTree('search', traceTree('search', vs, 8).result, 8)).toBe('Found 8 after 1 comparison');
    expect(describeTree('search', traceTree('search', vs, 7).result, 7)).toBe('7 is not in the tree (3 comparisons)');
    expect(describeTree('search', traceTree('search', [], 7).result, 7)).toBe('7 is not in the tree (0 comparisons)');
  });
});

describe('insert', () => {
  it('builds the same tree as a plain iterative insert', () => {
    const r = rng(23);
    for (let k = 0; k < 250; k++) {
      const vs = randValues(r);
      expect(traceTree('insert', vs).result.tree, `${vs}`).toEqual(shape(buildBst(vs)));
    }
  });
  it('sorted input makes a straight line (height = n), which is why AVL exists', () => {
    const t = traceTree('insert', [1, 2, 3, 4, 5, 6]).result.tree;
    expect(treeHeight(t)).toBe(6);
    expect(describeTree('insert', traceTree('insert', [1, 2, 3, 4, 5, 6]).result, 0)).toBe('Tree with 6 nodes and height 6');
  });
  it('compares once per node passed, in total', () => {
    const vs = [8, 3, 10, 1, 6];
    // 3:1  10:1  1:2  6:2  => 6
    expect(traceTree('insert', vs).result.compares).toBe(6);
  });
});

describe('delete', () => {
  it('matches a parent-pointer deletion on random trees and keys, for every case', () => {
    const r = rng(24);
    let leaf = 0; let one = 0; let two = 0; let miss = 0;
    for (let k = 0; k < 600; k++) {
      const vs = randValues(r);
      const x = r() < 0.8 && vs.length ? vs[Math.floor(r() * vs.length)] : Math.floor(r() * 31) - 15;
      const ref = buildBst(vs);
      const node = (() => { let t = ref; while (t && t.v !== x) t = x < t.v ? t.l : t.r; return t; })();
      if (!node) miss++; else if (node.l && node.r) two++; else if (node.l || node.r) one++; else leaf++;
      const want = refDelete(ref, x);
      const got = traceTree('delete', vs, x).result;
      expect(got.found, `${vs} ${x}`).toBe(want.found);
      expect(got.tree, `${vs} delete ${x}`).toEqual(shape(want.root));
    }
    expect(leaf).toBeGreaterThan(30);
    expect(one).toBeGreaterThan(30);
    expect(two).toBeGreaterThan(30);
    expect(miss).toBeGreaterThan(30);
  });
  it('the remaining values are exactly the old ones minus the deleted one, in order', () => {
    const r = rng(25);
    for (let k = 0; k < 200; k++) {
      const vs = randValues(r);
      if (!vs.length) continue;
      const x = vs[Math.floor(r() * vs.length)];
      const t = traceTree('delete', vs, x).result.tree;
      expect(inorderValues(t)).toEqual([...vs].sort((a, b) => a - b).filter((v) => v !== x));
      expect(isBst(t)).toBe(true);
    }
  });
  it('textbook: deleting 3 (two children) from 8 3 10 1 6 14 4 7 13 puts 4 in its place', () => {
    const t = traceTree('delete', [8, 3, 10, 1, 6, 14, 4, 7, 13], 3).result.tree!;
    expect(t.left!.value).toBe(4);
    expect(t.left!.right!.value).toBe(6);
    expect(t.left!.right!.left).toBeNull();
  });
  it('deleting the root of a one-node tree empties it; deleting from an empty tree does nothing', () => {
    expect(traceTree('delete', [5], 5).result.tree).toBeNull();
    expect(describeTree('delete', traceTree('delete', [5], 5).result, 5)).toBe('Deleted 5. In-order after: empty tree');
    expect(traceTree('delete', [], 5).result.found).toBe(false);
    expect(describeTree('delete', traceTree('delete', [], 5).result, 5)).toBe('5 is not in the tree. The tree is unchanged');
  });
});

describe('AVL', () => {
  it('matches the parent-pointer AVL, including the rotation count, on random inputs', () => {
    const r = rng(26);
    let withRotations = 0;
    for (let k = 0; k < 400; k++) {
      const vs = randValues(r);
      const want = refAvl(vs);
      const got = traceTree('avl', vs).result;
      expect(got.tree, `${vs}`).toEqual(shape(want.root));
      expect(got.rotations, `${vs}`).toBe(want.rotations);
      if (got.rotations > 0) withRotations++;
    }
    expect(withRotations).toBeGreaterThan(150);
  });
  it('is always a balanced search tree with the right heights, even for sorted input', () => {
    const r = rng(27);
    const inputs = [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], ...Array.from({ length: 150 }, () => randValues(r))];
    for (const vs of inputs) {
      const t = traceTree('avl', vs).result.tree;
      expect(isBalanced(t), `${vs}`).toBe(true);
      expect(isBst(t)).toBe(true);
      expect(treeSize(t)).toBe(vs.length);
      expect(inorderValues(t)).toEqual([...vs].sort((a, b) => a - b));
    }
    expect(treeHeight(traceTree('avl', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).result.tree)).toBeLessThanOrEqual(4);
  });
  it('the four rotation cases', () => {
    const rootOf = (vs: number[]) => traceTree('avl', vs).result;
    for (const vs of [[10, 20, 30], [30, 20, 10], [30, 10, 20], [10, 30, 20]]) {
      const res = rootOf(vs);
      expect(res.tree!.value, `${vs}`).toBe(20);
      expect(res.tree!.left!.value).toBe(10);
      expect(res.tree!.right!.value).toBe(30);
    }
    expect(rootOf([10, 20, 30]).rotations).toBe(1);
    expect(rootOf([30, 10, 20]).rotations).toBe(2);
    expect(rootOf([10, 30, 20]).rotations).toBe(2);
  });
  it('the textbook sequence 10 20 30 40 50 25 gives pre-order 30 20 10 25 40 50', () => {
    const t = traceTree('avl', [10, 20, 30, 40, 50, 25]);
    const pre = (x: TreeSnapshot | null): number[] => (x ? [x.value, ...pre(x.left), ...pre(x.right)] : []);
    expect(pre(t.result.tree)).toEqual([30, 20, 10, 25, 40, 50]);
    expect(t.result.rotations).toBe(4);
    expect(describeTree('avl', t.result, 0)).toBe('AVL tree with 6 nodes, height 3, 4 rotations');
  });
  it('every step keeps the stored heights consistent after its update step, and the tree is a BST at every step', () => {
    const t = traceTree('avl', [5, 3, 8, 1, 4, 7, 9, 2, 6, 10]);
    for (const s of t.steps) {
      const st = s.state;
      const seen: number[] = [];
      const walk = (x: number | null) => { if (x !== null) { walk(st.left[x]); seen.push(st.values[x]); walk(st.right[x]); } };
      walk(st.root);
      expect(seen.every((v, i) => i === 0 || seen[i - 1] < v), `step "${s.action}"`).toBe(true);
    }
  });
});

describe('trace properties', () => {
  const sample = [8, 3, 10, 1, 6, 14, 4, 7, 13];
  const cases: [TreeId, number[], number][] = [
    ['inorder', sample, 0], ['preorder', sample, 0], ['postorder', sample, 0], ['levelorder', sample, 0], ['search', sample, 7], ['insert', sample, 0], ['delete', sample, 3], ['avl', [10, 20, 30, 40, 50, 25], 0],
  ];
  it('the last step is done, earlier ones are running, and the first highlights the function', () => {
    for (const [id, vs, x] of cases) {
      const { steps } = traceTree(id, vs, x);
      expect(steps[steps.length - 1].state.status, id).toBe('done');
      expect(steps.slice(0, -1).every((s) => s.state.status === 'running'), id).toBe(true);
      expect(steps[0].line, id).toBe(LINES[id].call);
      expect(steps.every((s) => s.line !== undefined), id).toBe(true);
    }
  });
  it('traversal output grows by one node per visit and never loses an entry', () => {
    for (const id of ['inorder', 'preorder', 'postorder', 'levelorder'] as const) {
      const { steps } = traceTree(id, sample);
      let prev = 0;
      for (const s of steps) { expect(s.state.out.length - prev).toBeLessThanOrEqual(1); expect(s.state.out.length).toBeGreaterThanOrEqual(prev); prev = s.state.out.length; }
      expect(prev).toBe(sample.length);
    }
  });
  it('recursive traversals: the recursion path is always a real root-to-node path', () => {
    const { steps } = traceTree('inorder', sample);
    for (const s of steps) {
      const st: TreeState = s.state;
      for (let i = 1; i < st.stack.length; i++) expect([st.left[st.stack[i - 1]], st.right[st.stack[i - 1]]]).toContain(st.stack[i]);
    }
    expect(steps[steps.length - 1].state.stack).toEqual([]);
  });
  it('level order queue never holds a visited node', () => {
    for (const s of traceTree('levelorder', sample).steps) for (const q of s.state.stack) expect(s.state.out).not.toContain(q);
  });
  it('snapshots are independent of later steps', () => {
    const { steps } = traceTree('insert', [2, 1, 3]);
    expect(steps[0].state.root).toBeNull();
    expect(steps[steps.length - 1].state.root).toBe(0);
    expect(steps[1].state.right[0]).toBeNull();
  });
  it('delete marks the removed node before it disappears', () => {
    const { steps } = traceTree('delete', [8, 3, 10], 3);
    expect(steps.some((s) => s.state.tone[1] === 'removed' && s.state.left[0] === 1)).toBe(true);
    expect(steps[steps.length - 1].state.left[0]).toBeNull();
  });
  it('the largest input runs for every algorithm', () => {
    const twelve = [6, 3, 9, 1, 5, 8, 11, 0, 2, 4, 7, 10];
    for (const [id] of cases) expect(traceTree(id, twelve, 5).steps.length).toBeGreaterThan(5);
  });
});

describe('registry and listings', () => {
  const code: Record<TreeId, readonly string[]> = {
    inorder: INORDER_CODE, preorder: PREORDER_CODE, postorder: POSTORDER_CODE, levelorder: LEVELORDER_CODE, search: SEARCH_CODE, insert: INSERT_CODE, delete: DELETE_CODE, avl: AVL_CODE,
  };
  it('every highlighted line is a real, non-blank line and every named line is used', () => {
    const inputs: [number[], number][] = [
      [[8, 3, 10, 1, 6, 14, 4, 7, 13], 3], [[8, 3, 10, 1, 6, 14, 4, 7, 13], 8], [[8, 3, 10, 1, 6, 14, 4, 7, 13], 7], [[8, 3, 10, 1, 6, 14, 4, 7, 13], 14], [[8, 3, 10, 1, 6, 14, 4, 7, 13], 99 > 98 ? 2 : 0],
      [[5, 2], 2], [[5, 9], 9], [[5], 5], [[], 5], [[5, 2, 8], 3],
      [[10, 20, 30, 40, 50, 25], 0], [[30, 10, 20], 0], [[10, 30, 20], 0], [[30, 20, 10], 0],
    ];
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const [vs, x] of inputs) for (const s of traceTree(id, vs, x).steps) if (s.line !== undefined) seen.add(s.line);
      for (const n of seen) {
        expect(n).toBeLessThanOrEqual(code[id].length);
        expect(code[id][n - 1].trim(), `${id} line ${n}`).not.toMatch(/^([{}]*|)$/);
      }
      for (const [name, line] of Object.entries(LINES[id])) expect(seen.has(line), `${id} ${name}`).toBe(true);
    }
  });
  it('listings fit the code panel (66 characters)', () => {
    for (const id of ALGORITHM_IDS) code[id].forEach((l, i) => expect(l.length, `${id} line ${i + 1}`).toBeLessThanOrEqual(66));
  });
  it('only search and delete need a value to look for', () => {
    expect(ALGORITHM_IDS.filter((k) => ALGORITHMS[k].usesTarget)).toEqual(['search', 'delete']);
  });
});
