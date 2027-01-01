import type { ExecutionTrace } from '../../../engine/execution/types';
import { MAX_VALUE, World, at, parseDistinct, plural, strip, type Table, type TreeMethodResult, type TreeMethodState } from './solver';

/**
 * Tree problems, part B: red-black insert, B-tree insert, BST validation, lowest common ancestor,
 * diameter, iterative traversals and Morris traversal. Trees are typed level by level ("8 4 12 - 6"),
 * where "-" is an empty place. Pure TypeScript with recorded traces.
 */
export const MAX_SLOTS = 15;
export const MAX_RB = 10;
export const MAX_BT = 12;

export type TreeProblemId = 'rbt' | 'btree' | 'bst-valid' | 'lca' | 'diameter' | 'iterative' | 'morris';
type Trace = ExecutionTrace<TreeMethodState, TreeMethodResult>;

/** Level-order text such as "8 4 12 - 6" becomes a tree. Place i has children at 2i+1 and 2i+2. */
export function buildLevelTree(text: string): World {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) throw new Error('Tree: enter the root value first');
  if (parts.length > MAX_SLOTS) throw new RangeError(`Tree: please use at most ${MAX_SLOTS} places (you entered ${parts.length})`);
  const w = new World();
  const id: (number | null)[] = [];
  parts.forEach((p, i) => {
    if (p === '-' || p.toLowerCase() === 'x') { if (i === 0) throw new Error('Tree: the first place is the root and cannot be empty'); id.push(null); return; }
    const v = Number(p);
    if (!Number.isInteger(v)) throw new Error(`Tree: "${p}" is not a whole number (write - for an empty place)`);
    if (v < -MAX_VALUE || v > MAX_VALUE) throw new RangeError(`Tree: use numbers from ${-MAX_VALUE} to ${MAX_VALUE}`);
    if (i > 0) { const par = (i - 1) >> 1; if (id[par] === null) throw new Error(`Tree: place ${i + 1} (${p}) has no parent because place ${par + 1} is empty`); }
    id.push(w.node(v));
  });
  if (id[0] === null) throw new Error('Tree: the first place is the root and cannot be empty');
  id.forEach((t, i) => {
    if (t === null) return;
    if (2 * i + 1 < id.length) w.left[t] = id[2 * i + 1];
    if (2 * i + 2 < id.length) w.right[t] = id[2 * i + 2];
  });
  w.root = id[0];
  w.recomputeHeights(w.root);
  return w;
}
const need = (w: World, v: number) => { if (!w.values.includes(v)) throw new Error(`${v} is not in the tree`); };
const noRepeat = (w: World) => { const d = w.values.find((v, i) => w.values.indexOf(v) !== i); if (d !== undefined) throw new Error(`Tree: ${d} appears twice. This method needs different values`); };

/* ---------------------------------------------------------- red-black */

export const RBT_CODE = [
  'struct Node {',
  '    int val; bool red;',
  '    Node *left, *right, *parent;',
  '};',
  'Node* root = nullptr;',
  '',
  'void rotateLeft(Node* x) {',
  '    Node* y = x->right;',
  '    x->right = y->left;',
  '    if (y->left) y->left->parent = x;',
  '    y->parent = x->parent;',
  '    if (!x->parent) root = y;',
  '    else if (x == x->parent->left) x->parent->left = y;',
  '    else x->parent->right = y;',
  '    y->left = x;',
  '    x->parent = y;',
  '}',
  '',
  'void rotateRight(Node* x) {',
  '    Node* y = x->left;',
  '    x->left = y->right;',
  '    if (y->right) y->right->parent = x;',
  '    y->parent = x->parent;',
  '    if (!x->parent) root = y;',
  '    else if (x == x->parent->right) x->parent->right = y;',
  '    else x->parent->left = y;',
  '    y->right = x;',
  '    x->parent = y;',
  '}',
  '',
  'void fixInsert(Node* z) {',
  '    while (z->parent && z->parent->red) {',
  '        Node* g = z->parent->parent;',
  '        bool left = (z->parent == g->left);',
  '        Node* u = left ? g->right : g->left;',
  '        if (u && u->red) {',
  '            z->parent->red = false;',
  '            u->red = false;',
  '            g->red = true;',
  '            z = g;',
  '        } else {',
  '            if (left && z == z->parent->right) {',
  '                z = z->parent;',
  '                rotateLeft(z);',
  '            } else if (!left && z == z->parent->left) {',
  '                z = z->parent;',
  '                rotateRight(z);',
  '            }',
  '            z->parent->red = false;',
  '            g->red = true;',
  '            if (left) rotateRight(g); else rotateLeft(g);',
  '        }',
  '    }',
  '    root->red = false;',
  '}',
  '',
  'void insert(int v) {',
  '    Node* z = new Node{v, true, nullptr, nullptr, nullptr};',
  '    Node *p = nullptr, *t = root;',
  '    while (t) { p = t; t = v < t->val ? t->left : t->right; }',
  '    z->parent = p;',
  '    if (!p) root = z;',
  '    else if (v < p->val) p->left = z;',
  '    else p->right = z;',
  '    fixInsert(z);',
  '}',
];

export function traceRbt(values: readonly number[]): Trace {
  if (values.length === 0) throw new Error('Insertion order: enter at least one whole number');
  const dup = values.find((v, i) => values.indexOf(v) !== i);
  if (dup !== undefined) throw new Error(`Insertion order: ${dup} appears twice. A search tree here holds each number once`);
  const C = RBT_CODE;
  const L = {
    ins: at(C, 'Node* z = new Node{'), recolour: at(C, 'u->red = false;'), inner: at(C, 'if (left && z == z->parent->right) {'),
    rot: at(C, 'if (left) rotateRight(g); else rotateLeft(g);'), root: at(C, 'root->red = false;'),
  };
  const w = new World();
  const par: (number | null)[] = [];
  const red: boolean[] = [];
  let rotations = 0, recolours = 0;
  const paint = () => { for (let i = 0; i < w.values.length; i++) w.tone[i] = red[i] ? 'red' : 'black'; };
  const facts = () => [{ label: 'Rotations', value: String(rotations) }, { label: 'Recolourings', value: String(recolours) }];
  const snap = (line: number, a: string, e: string, cur: number | null, end = false) => { paint(); w.snap(line, a, e, { current: cur, showHeights: false, facts: facts(), end }); };
  const rotL = (x: number) => {
    const y = w.right[x] as number;
    w.right[x] = w.left[y]; if (w.left[y] !== null) par[w.left[y] as number] = x;
    par[y] = par[x];
    if (par[x] === null) w.root = y; else if (x === w.left[par[x] as number]) w.left[par[x] as number] = y; else w.right[par[x] as number] = y;
    w.left[y] = x; par[x] = y; rotations++;
  };
  const rotR = (x: number) => {
    const y = w.left[x] as number;
    w.left[x] = w.right[y]; if (w.right[y] !== null) par[w.right[y] as number] = x;
    par[y] = par[x];
    if (par[x] === null) w.root = y; else if (x === w.right[par[x] as number]) w.right[par[x] as number] = y; else w.left[par[x] as number] = y;
    w.right[y] = x; par[x] = y; rotations++;
  };
  const val = (t: number) => w.values[t];
  for (const v of values) {
    let z = w.node(v); par.push(null); red.push(true);
    let p: number | null = null, t = w.root;
    while (t !== null) { p = t; t = v < val(t) ? w.left[t] : w.right[t]; }
    par[z] = p;
    if (p === null) w.root = z; else if (v < val(p)) w.left[p] = z; else w.right[p] = z;
    snap(L.ins, `Insert ${v} as a red node`, `${v} goes where a normal search tree would put it, and starts red. A red node can break only one rule: no red node may have a red parent.${p === null ? ' It is the root, so it will be painted black at the end.' : p !== null && red[p] ? ` Its parent ${val(p)} is red, so there is a problem to fix.` : ` Its parent ${val(p)} is black, so nothing is broken.`}`, z);
    while (par[z] !== null && red[par[z] as number]) {
      const pp = par[z] as number, g = par[pp] as number;
      const leftSide = pp === w.left[g];
      const u = leftSide ? w.right[g] : w.left[g];
      if (u !== null && red[u]) {
        red[pp] = false; red[u] = false; red[g] = true; recolours++;
        snap(L.recolour, `Uncle ${val(u)} is red: recolour`, `${val(z)} and its parent ${val(pp)} are both red, and the uncle ${val(u)} is red too. Paint the parent and uncle black and the grandparent ${val(g)} red. The black count on every path stays the same. Then check ${val(g)}, which may now have a red parent.`, g);
        z = g;
      } else {
        const inner = leftSide ? z === w.right[pp] : z === w.left[pp];
        if (inner) {
          const old = z;
          z = pp;
          if (leftSide) rotL(z); else rotR(z);
          snap(L.inner, `Uncle is black and ${val(old)} is an inner child: rotate ${leftSide ? 'left' : 'right'} at ${val(z)}`, `${val(old)} bends the path (it is the ${leftSide ? 'right' : 'left'} child of a ${leftSide ? 'left' : 'right'} child). One rotation at ${val(z)} straightens it into a line, so the next step can finish the job.`, old);
        }
        const zp = par[z] as number;
        red[zp] = false; red[g] = true;
        if (leftSide) rotR(g); else rotL(g);
        recolours += 2;
        snap(L.rot, `Rotate ${leftSide ? 'right' : 'left'} at ${val(g)} and recolour`, `The uncle is black (or empty) and the three nodes form a straight line. Paint the parent ${val(zp)} black, the grandparent ${val(g)} red, then rotate ${leftSide ? 'right' : 'left'} at ${val(g)}. ${val(zp)} becomes the top of this part and the red-red problem is gone for good.`, zp);
      }
    }
    if (red[w.root as number]) {
      red[w.root as number] = false;
      snap(L.root, `Paint the root ${val(w.root as number)} black`, `The root must always be black. A recolouring step had turned it red.`, w.root);
    }
  }
  const n = w.values.length;
  let bh = 0; for (let t = w.root; t !== null; t = w.left[t]) if (!red[t]) bh++;
  snap(L.root, `Red-black tree with ${plural(n, 'node')}`, `Every red node has black children, the root is black, and every path from the top down to an empty place passes the same number of black nodes (${bh}). That keeps the longest path less than twice the shortest, so searching stays O(log n). It took ${plural(rotations, 'rotation')} and ${plural(recolours, 'recolouring')}.`, null, true);
  const pre = w.preorder().map((t) => `${val(t)}${red[t] ? 'R' : 'B'}`);
  return { steps: w.steps, result: { answer: `Red-black tree: ${plural(n, 'node')}, black height ${bh}, ${plural(rotations, 'rotation')}, ${plural(recolours, 'recolouring')}`, final: pre, output: [] } };
}

/* ------------------------------------------------------------- B-tree */

export const BTREE_CODE = [
  'int T = 2;   // every node except the root keeps T-1 to 2T-1 keys',
  '',
  'struct Node {',
  '    vector<int> key;',
  '    vector<Node*> child;',
  '    bool leaf = true;',
  '};',
  '',
  'void splitChild(Node* x, int i) {',
  '    Node* y = x->child[i];',
  '    Node* z = new Node;',
  '    z->leaf = y->leaf;',
  '    int mid = y->key[T - 1];',
  '    z->key.assign(y->key.begin() + T, y->key.end());',
  '    y->key.resize(T - 1);',
  '    if (!y->leaf) {',
  '        z->child.assign(y->child.begin() + T, y->child.end());',
  '        y->child.resize(T);',
  '    }',
  '    x->key.insert(x->key.begin() + i, mid);',
  '    x->child.insert(x->child.begin() + i + 1, z);',
  '}',
  '',
  'void insertNonFull(Node* x, int k) {',
  '    auto it = upper_bound(x->key.begin(), x->key.end(), k);',
  '    if (x->leaf) {',
  '        x->key.insert(it, k);',
  '        return;',
  '    }',
  '    int i = it - x->key.begin();',
  '    if ((int)x->child[i]->key.size() == 2 * T - 1) {',
  '        splitChild(x, i);',
  '        if (k > x->key[i]) i++;',
  '    }',
  '    insertNonFull(x->child[i], k);',
  '}',
  '',
  'void insert(Node*& root, int k) {',
  '    if ((int)root->key.size() == 2 * T - 1) {',
  '        Node* s = new Node;',
  '        s->leaf = false;',
  '        s->child.push_back(root);',
  '        root = s;',
  '        splitChild(s, 0);',
  '    }',
  '    insertNonFull(root, k);',
  '}',
];

interface BNode { keys: number[]; kids: BNode[]; leaf: boolean }

export function traceBtree(values: readonly number[], T: number): Trace {
  if (values.length === 0) throw new Error('Keys: enter at least one whole number');
  if (T !== 2 && T !== 3) throw new Error('Minimum degree t: use 2 or 3');
  const dup = values.find((v, i) => values.indexOf(v) !== i);
  if (dup !== undefined) throw new Error(`Keys: ${dup} appears twice. A B-tree here holds each key once`);
  const C = BTREE_CODE, MAXK = 2 * T - 1;
  const L = {
    rootSplit: at(C, 'splitChild(s, 0);'), call: at(C, 'insertNonFull(root, k);'), leaf: at(C, 'x->key.insert(it, k);'),
    split: at(C, 'splitChild(x, i);'), down: at(C, 'insertNonFull(x->child[i], k);'), start: at(C, 'int T = 2;'),
  };
  const w = new World();
  w.hasTree = false;
  let root: BNode = { keys: [], kids: [], leaf: true };
  let splits = 0;
  const level = (): { n: BNode; d: number }[] => { const out: { n: BNode; d: number }[] = []; let q = [{ n: root, d: 0 }]; while (q.length) { out.push(...q); q = q.flatMap((e) => e.n.kids.map((k) => ({ n: k, d: e.d + 1 }))); } return out; };
  const height = () => { let h = 1; for (let n = root; !n.leaf; n = n.kids[0]) h++; return h; };
  const view = (focus: BNode[]): Table => {
    const lv = level();
    return { title: `Nodes, level by level (t = ${T}: up to ${MAXK} keys per node)`, head: ['Level', 'Keys in the node', 'Children'], rows: lv.map((e) => [String(e.d), e.n.keys.length ? e.n.keys.join(' | ') : '(empty)', String(e.n.kids.length)]), hot: lv.map((e, i) => (focus.includes(e.n) ? i : -1)).filter((i) => i >= 0) };
  };
  const facts = () => [{ label: 'Keys', value: String(level().reduce((s, e) => s + e.n.keys.length, 0)) }, { label: 'Nodes', value: String(level().length) }, { label: 'Height', value: String(height()) }, { label: 'Splits', value: String(splits) }];
  const snap = (line: number, a: string, e: string, focus: BNode[], end = false) => w.snap(line, a, e, { table: view(focus), facts: facts(), end });
  const split = (x: BNode, i: number) => {
    const y = x.kids[i];
    const mid = y.keys[T - 1];
    const z: BNode = { keys: y.keys.slice(T), kids: y.leaf ? [] : y.kids.slice(T), leaf: y.leaf };
    y.keys = y.keys.slice(0, T - 1);
    if (!y.leaf) y.kids = y.kids.slice(0, T);
    x.keys.splice(i, 0, mid); x.kids.splice(i + 1, 0, z); splits++;
    return { y, z, mid };
  };
  const ub = (a: number[], k: number) => { let i = 0; while (i < a.length && a[i] <= k) i++; return i; };
  snap(L.start, `Start with an empty root, t = ${T}`, `A B-tree keeps many keys in each node, so it stays short and wide. With t = ${T} every node except the root holds between ${T - 1} and ${MAXK} keys, and a node with k keys has k + 1 children. All leaves are on the same level. The tree is shown as a table because a node holds several keys.`, [root]);
  for (const k of values) {
    if (root.keys.length === MAXK) {
      const s: BNode = { keys: [], kids: [root], leaf: false };
      root = s;
      const { mid } = split(s, 0);
      snap(L.rootSplit, `Root is full: split it, ${mid} moves up`, `The root already has ${MAXK} keys, so there is no room. It is split around its middle key ${mid} and a new root is made above it. This is the only way a B-tree grows taller, and it grows at the top, so all leaves stay on one level.`, [s]);
    }
    let x = root;
    snap(L.call, `Insert ${k}`, `Walk down from the root. On the way, any full child is split before stepping into it, so the leaf always has room.`, [x]);
    for (;;) {
      const i = ub(x.keys, k);
      if (x.leaf) {
        x.keys.splice(i, 0, k);
        snap(L.leaf, `Put ${k} into the leaf`, `This node is a leaf. ${k} goes into its place in the sorted keys: ${x.keys.join(' | ')}.`, [x]);
        break;
      }
      let j = i;
      if (x.kids[j].keys.length === MAXK) {
        const full = x.kids[j];
        const { mid, z } = split(x, j);
        if (k > x.keys[j]) j++;
        snap(L.split, `Child is full: split it, ${mid} moves up`, `The child ${[...full.keys, mid, ...z.keys].sort((a, b) => a - b).join(' | ')} was full, so it is split around its middle key ${mid}. The two halves become siblings and ${mid} moves up into ${x.keys.join(' | ')}. Now ${k} is ${k > mid ? 'larger' : 'smaller'} than ${mid}, so it goes to the ${k > mid ? 'right' : 'left'} half.`, [x, x.kids[j]]);
      }
      x = x.kids[j];
      snap(L.down, `Go down to the child ${x.keys.join(' | ')}`, `${k} lies between the keys around child number ${j + 1}, so the walk continues there.`, [x]);
    }
  }
  const lv = level();
  const final = lv.map((e) => e.n.keys.join(','));
  snap(L.leaf, `B-tree: ${plural(values.length, 'key')} in ${plural(lv.length, 'node')}`, `Every node holds sorted keys, all leaves are at depth ${height() - 1}, and the tree has height ${height()}. A search reads one node per level, so ${height()} node reads here.`, [], true);
  return { steps: w.steps, result: { answer: `B-tree (t = ${T}): ${plural(values.length, 'key')}, ${plural(lv.length, 'node')}, height ${height()}, ${plural(splits, 'split')}`, final, output: [] } };
}

/* ------------------------------------------------------ BST validation */

export const VALID_CODE = [
  'struct Node { int val; Node *left, *right; };',
  '',
  'bool check(Node* t, long lo, long hi, Node*& bad) {',
  '    if (!t) return true;',
  '    if (t->val <= lo || t->val >= hi) {',
  '        if (!bad) bad = t;',
  '        return false;',
  '    }',
  '    bool a = check(t->left, lo, t->val, bad);',
  '    bool b = check(t->right, t->val, hi, bad);',
  '    return a && b;',
  '}',
  '',
  'bool isBST(Node* root, Node*& bad) {',
  '    return check(root, LONG_MIN, LONG_MAX, bad);',
  '}',
];

export function traceBstValid(w: World): Trace {
  const L = { top: at(VALID_CODE, 'return check(root'), test: at(VALID_CODE, 'if (t->val <= lo'), bad: at(VALID_CODE, 'if (!bad) bad = t;'), ret: at(VALID_CODE, 'return a && b;') };
  const lim = (x: number) => (x === -Infinity ? '−∞' : x === Infinity ? '+∞' : String(x));
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'Allowed range for each node', head: ['Node', 'Must be above', 'Must be below', 'Verdict'], rows: rows.map((r) => r.slice()), hot });
  const st: { bad: number | null; range: string } = { bad: null, range: '' };
  const snap = (line: number, a: string, e: string, cur: number | null, hot: number[], end = false) => w.snap(line, a, e, { current: cur, table: tbl(hot), showHeights: false, end });
  snap(L.top, 'Check every node against a range', `A search tree needs more than "left child is smaller, right child is larger". Every node in the left part of a node must be smaller than that node, and every node in the right part larger, all the way down. So each call carries the range the node is allowed to be in, starting with everything (−∞ to +∞).`, null, []);
  const rec = (t: number | null, lo: number, hi: number) => {
    if (t === null) return;
    const v = w.values[t];
    const breaks = v <= lo || v >= hi;
    rows.push([String(v), lim(lo), lim(hi), breaks ? 'breaks the rule' : 'fine']);
    if (breaks) {
      w.tone[t] = 'removed';
      if (st.bad === null) { st.bad = t; st.range = `${lim(lo)} to ${lim(hi)}`; }
      snap(L.bad, `${v} is outside ${lim(lo)} to ${lim(hi)}`, `${v} must be above ${lim(lo)} and below ${lim(hi)}, but it is not. ${v <= lo ? `It is not above ${lim(lo)}` : `It is not below ${lim(hi)}`}, a value higher up in the tree. The answer is no. Its own children are not looked at.`, t, [rows.length - 1]);
      return;
    }
    w.tone[t] = 'visited';
    snap(L.test, `${v} is inside ${lim(lo)} to ${lim(hi)}`, `${v} is above ${lim(lo)} and below ${lim(hi)}, so it is fine. Its left child must lie in ${lim(lo)} to ${v} and its right child in ${v} to ${lim(hi)}.`, t, [rows.length - 1]);
    rec(w.left[t], lo, v);
    rec(w.right[t], v, hi);
  };
  rec(w.root, -Infinity, Infinity);
  const ok = st.bad === null;
  const bn = st.bad as number;
  snap(L.ret, ok ? 'Valid search tree' : 'Not a search tree', ok ? `Every node is inside its range, so this is a valid binary search tree. (An in-order walk would give a strictly increasing list.)` : `At least one node is outside its range, so this is not a search tree. The first one found, going top-down and left to right, is ${w.values[bn]}.`, null, [], true);
  return { steps: w.steps, result: { answer: ok ? `Valid binary search tree (${plural(w.values.length, 'node')} checked)` : `Not a search tree: ${w.values[bn]} must be in the range ${st.range}`, final: ok ? ['valid'] : ['invalid', String(w.values[bn])], output: [] } };
}

/* --------------------------------------------------------------- LCA */

export const LCA_CODE = [
  'struct Node { int val; Node *left, *right; };',
  '',
  'Node* lca(Node* t, int p, int q) {',
  '    if (!t || t->val == p || t->val == q) return t;',
  '    Node* a = lca(t->left, p, q);',
  '    Node* b = lca(t->right, p, q);',
  '    if (a && b) return t;',
  '    return a ? a : b;',
  '}',
];

export function traceLca(w: World, p: number, q: number): Trace {
  noRepeat(w); need(w, p); need(w, q);
  const L = { call: at(LCA_CODE, 'Node* a = lca('), base: at(LCA_CODE, 'if (!t ||'), both: at(LCA_CODE, 'if (a && b)'), up: at(LCA_CODE, 'return a ? a : b;') };
  const path: number[] = [];
  const snap = (line: number, a: string, e: string, cur: number | null, end = false) => w.snap(line, a, e, { current: cur, stack: path.slice(), showHeights: false, end });
  snap(L.base, `Find the lowest common ancestor of ${p} and ${q}`, `The lowest common ancestor is the deepest node that has both ${p} and ${q} below it (a node counts as below itself). Each call searches its whole subtree and reports what it found. The list on the right is the chain of calls waiting for an answer.`, null);
  const v = (t: number) => w.values[t];
  const rec = (t: number | null): number | null => {
    if (t === null) return null;
    path.push(t);
    if (v(t) === p || v(t) === q) {
      w.tone[t] = 'found';
      snap(L.base, `${v(t)} is one of the two: return it`, `${v(t)} is one of the values we are looking for, so this call returns it at once. If the other value is below it, then ${v(t)} is the answer, and the code never needs to look further down.`, t);
      path.pop();
      return t;
    }
    w.tone[t] = 'visited';
    snap(L.call, `At ${v(t)}: search both sides`, `${v(t)} is neither value, so ask the left child and the right child what they found.`, t);
    const a = rec(w.left[t]);
    const b = rec(w.right[t]);
    if (a !== null && b !== null) {
      w.tone[t] = 'new';
      snap(L.both, `Both sides found one: ${v(t)} is the answer`, `The left side found ${v(a)} and the right side found ${v(b)}. The two values are in different parts below ${v(t)}, so ${v(t)} is the lowest node above both. It returns itself.`, t);
      path.pop();
      return t;
    }
    const r = a ?? b;
    snap(L.up, r === null ? `Nothing found below ${v(t)}` : `Pass ${v(r)} upward`, r === null ? `Neither side contains ${p} or ${q}, so this call returns nothing.` : `Only one side found something (${v(r)}), so pass it up unchanged. If the other value is hiding elsewhere, the caller will meet it.`, t);
    path.pop();
    return r;
  };
  const res = rec(w.root) as number;
  snap(L.up, `Lowest common ancestor: ${v(res)}`, `The first call returned ${v(res)}. It is the deepest node with ${p} and ${q} in its subtree.`, res, true);
  return { steps: w.steps, result: { answer: `Lowest common ancestor of ${p} and ${q} is ${v(res)}`, final: [String(v(res))], output: [] } };
}

/* ---------------------------------------------------------- diameter */

export const DIAM_CODE = [
  'struct Node { int val; Node *left, *right; };',
  '',
  'int best = 0;   // longest path so far, counted in edges',
  '',
  'int height(Node* t) {',
  '    if (!t) return 0;',
  '    int a = height(t->left);',
  '    int b = height(t->right);',
  '    best = max(best, a + b);',
  '    return 1 + max(a, b);',
  '}',
];

export function traceDiameter(w: World): Trace {
  const L = { start: at(DIAM_CODE, 'int a = height('), best: at(DIAM_CODE, 'best = max('), ret: at(DIAM_CODE, 'return 1 + max(a, b);') };
  const rows: string[][] = [];
  const dm: { best: number; node: number | null } = { best: 0, node: null };
  const tbl = (hot: number[]): Table => ({ title: 'Each node, children first', head: ['Node', 'Left height', 'Right height', 'Path through it', 'Best so far'], rows: rows.map((r) => r.slice()), hot });
  const snap = (line: number, a: string, e: string, cur: number | null, hot: number[], end = false) => w.snap(line, a, e, { current: cur, table: tbl(hot), showHeights: false, facts: [{ label: 'Best path', value: `${dm.best} edges` }], end });
  snap(L.start, 'Diameter = longest path between any two nodes', `The longest path in a tree bends at some node: it goes down the left side as far as it can and down the right side as far as it can. If the left height is a and the right height is b (counted in nodes), that path has a + b edges. So while computing heights from the bottom up, every node also tries a + b. The path does not have to pass through the root.`, null, []);
  const rec = (t: number | null): number => {
    if (t === null) return 0;
    const a = rec(w.left[t]);
    const b = rec(w.right[t]);
    const v = w.values[t];
    const improved = a + b > dm.best;
    if (improved) { if (dm.node !== null) w.tone[dm.node] = 'visited'; dm.best = a + b; dm.node = t; w.tone[t] = 'new'; } else w.tone[t] = 'visited';
    w.h[t] = 1 + Math.max(a, b);
    rows.push([String(v), String(a), String(b), `${a} + ${b} = ${a + b}`, String(dm.best)]);
    snap(L.best, `${v}: left ${a}, right ${b}, path ${a + b}`, `Below ${v} the left side is ${a} deep and the right side ${b} deep, so a path bending at ${v} has ${a} + ${b} = ${a + b} edges. ${improved ? `That beats the old best, so best becomes ${dm.best}.` : `That does not beat the best so far (${dm.best}).`} ${v} reports height 1 + max(${a}, ${b}) = ${1 + Math.max(a, b)} to its parent.`, t, [rows.length - 1]);
    return 1 + Math.max(a, b);
  };
  const h = rec(w.root);
  snap(L.ret, `Diameter ${dm.best} edges, height ${h}`, `The longest path has ${dm.best} edges${dm.node !== null ? ` and bends at ${w.values[dm.node]}` : ''}. The height of the whole tree is ${h} nodes. (Counting nodes instead of edges, the diameter would be ${dm.best + 1}.)`, dm.node, [], true);
  return { steps: w.steps, result: { answer: `Diameter ${dm.best} edges (${dm.best + 1} nodes on the path), height ${h}`, final: [String(dm.best), String(h)], output: [] } };
}

/* -------------------------------------------------- iterative traversal */

export const ITER_CODE = [
  'struct Node { int val; Node *left, *right; };',
  '',
  'void inorder(Node* root, vector<int>& out) {',
  '    stack<Node*> s;',
  '    Node* t = root;',
  '    while (t || !s.empty()) {',
  '        while (t) { s.push(t); t = t->left; }',
  '        t = s.top(); s.pop();',
  '        out.push_back(t->val);',
  '        t = t->right;',
  '    }',
  '}',
  '',
  'void preorder(Node* root, vector<int>& out) {',
  '    stack<Node*> s;',
  '    if (root) s.push(root);',
  '    while (!s.empty()) {',
  '        Node* t = s.top(); s.pop();',
  '        out.push_back(t->val);',
  '        if (t->right) s.push(t->right);',
  '        if (t->left) s.push(t->left);',
  '    }',
  '}',
  '',
  'void postorder(Node* root, vector<int>& out) {',
  '    stack<Node*> s;',
  '    Node *last = nullptr, *t = root;',
  '    while (t || !s.empty()) {',
  '        while (t) { s.push(t); t = t->left; }',
  '        Node* top = s.top();',
  '        if (top->right && top->right != last) {',
  '            t = top->right;',
  '        } else {',
  '            out.push_back(top->val);',
  '            last = top; s.pop();',
  '        }',
  '    }',
  '}',
];

export type Order = 'inorder' | 'preorder' | 'postorder';
export function parseOrder(text: string): Order {
  const s = text.trim().toLowerCase();
  if (s.startsWith('in')) return 'inorder';
  if (s.startsWith('pre')) return 'preorder';
  if (s.startsWith('post')) return 'postorder';
  throw new Error('Order: write inorder, preorder or postorder');
}

export function traceIterative(w: World, order: Order): Trace {
  const C = ITER_CODE;
  const pick = (i: number, p: number, q: number) => (order === 'inorder' ? i : order === 'preorder' ? p : q);
  const L = {
    start: pick(at(C, 'stack<Node*> s;', 1), at(C, 'if (root) s.push(root);'), at(C, 'Node *last = nullptr')),
    push: pick(at(C, 'while (t) { s.push(t); t = t->left; }', 1), at(C, 'if (t->left) s.push(t->left);'), at(C, 'while (t) { s.push(t); t = t->left; }', 2)),
    pop: pick(at(C, 't = s.top(); s.pop();'), at(C, 'Node* t = s.top(); s.pop();'), at(C, 'last = top; s.pop();')),
    done: pick(at(C, 't = t->right;'), at(C, 'out.push_back(t->val);', 2), at(C, 'out.push_back(top->val);')),
    right: at(C, 't = top->right;'),
  };
  const s: number[] = [];
  const out: number[] = [];
  const v = (t: number) => w.values[t];
  const snap = (line: number, a: string, e: string, cur: number | null, end = false) => w.snap(line, a, e, { current: cur, stack: s.slice(), strips: [strip('Output so far', out.map(v))], showHeights: false, end });
  snap(L.start, `Stack-based ${order} walk`, `Recursion keeps a hidden stack of waiting calls. Here the stack is written out by hand, so no recursion is needed. The list on the right is the stack, bottom to top. The ${order} order ${order === 'inorder' ? 'visits the left part, then the node, then the right part' : order === 'preorder' ? 'visits the node first, then the left part, then the right part' : 'visits the left part, then the right part, then the node last'}.`, null);
  if (order === 'inorder') {
    let t: number | null = w.root;
    while (t !== null || s.length) {
      while (t !== null) { s.push(t); w.tone[t] = 'found'; snap(L.push, `Push ${v(t)}, go left`, `${v(t)} cannot be visited until everything on its left is done, so it waits on the stack. Move to its left child${w.left[t] === null ? ' (there is none, so the push loop ends)' : ''}.`, t); t = w.left[t]; }
      t = s.pop() as number; out.push(t); w.tone[t] = 'visited';
      snap(L.pop, `Pop ${v(t)} and visit it`, `The left side of ${v(t)} is finished, so ${v(t)} is visited now. Next, go to its right child${w.right[t] === null ? ' (none, so the next pop is the node below it on the stack)' : ''}.`, t);
      t = w.right[t];
    }
  } else if (order === 'preorder') {
    if (w.root !== null) s.push(w.root);
    while (s.length) {
      const t = s.pop() as number; out.push(t); w.tone[t] = 'visited';
      const r = w.right[t], l = w.left[t];
      if (r !== null) s.push(r);
      if (l !== null) s.push(l);
      snap(L.pop, `Pop ${v(t)} and visit it`, `${v(t)} is visited first. Then its right child${r === null ? ' (none)' : ` ${v(r)}`} is pushed, then its left child${l === null ? ' (none)' : ` ${v(l)}`}. The left child goes in last so it is on top and comes out first.`, t);
    }
  } else {
    let t: number | null = w.root, last: number | null = null;
    while (t !== null || s.length) {
      while (t !== null) { s.push(t); w.tone[t] = 'found'; snap(L.push, `Push ${v(t)}, go left`, `${v(t)} has to wait for both of its sides, so it goes on the stack. Move to its left child.`, t); t = w.left[t]; }
      const top = s[s.length - 1];
      const r = w.right[top];
      if (r !== null && r !== last) {
        t = r;
        snap(L.right, `${v(top)} still has an unfinished right side`, `Peek at the top, ${v(top)}. Its right child ${v(r)} has not been visited yet, so go there first. ${v(top)} stays on the stack.`, top);
      } else {
        out.push(top); w.tone[top] = 'visited'; last = top; s.pop();
        snap(L.pop, `Pop ${v(top)} and visit it`, `Both sides of ${v(top)} are finished (${r === null ? 'there is no right child' : `its right child ${v(r)} was just visited`}), so ${v(top)} is visited last. "last" remembers it so the parent does not go back down.`, top);
      }
    }
  }
  snap(L.done, `${order[0].toUpperCase()}${order.slice(1)} order: ${out.map(v).join(', ')}`, `The stack is empty, so every node has been visited exactly once. This gives the same order as the recursive version, without recursion.`, null, true);
  return { steps: w.steps, result: { answer: `${order[0].toUpperCase()}${order.slice(1)}: ${out.map(v).join(', ')}`, final: out.map((t) => String(v(t))), output: [] } };
}

/* ------------------------------------------------------------- Morris */

export const MORRIS_CODE = [
  'struct Node { int val; Node *left, *right; };',
  '',
  'void morris(Node* root, vector<int>& out) {',
  '    Node* cur = root;',
  '    while (cur) {',
  '        if (!cur->left) {',
  '            out.push_back(cur->val);',
  '            cur = cur->right;',
  '        } else {',
  '            Node* p = cur->left;',
  '            while (p->right && p->right != cur) p = p->right;',
  '            if (!p->right) {',
  '                p->right = cur;',
  '                cur = cur->left;',
  '            } else {',
  '                p->right = nullptr;',
  '                out.push_back(cur->val);',
  '                cur = cur->right;',
  '            }',
  '        }',
  '    }',
  '}',
];

export function traceMorris(w: World): Trace {
  const L = { start: at(MORRIS_CODE, 'Node* cur = root;'), leaf: at(MORRIS_CODE, 'out.push_back(cur->val);', 1), find: at(MORRIS_CODE, 'while (p->right && p->right != cur)'), make: at(MORRIS_CODE, 'p->right = cur;'), cut: at(MORRIS_CODE, 'p->right = nullptr;') };
  const R = w.right.slice();
  const links: [number, number][] = [];
  const out: number[] = [];
  const v = (t: number) => w.values[t];
  const table = (): Table | null => (links.length ? { title: 'Temporary links (a right pointer that points back up)', head: ['From', 'Points back to'], rows: links.map(([a, b]) => [String(v(a)), String(v(b))]), hot: [] } : null);
  const snap = (line: number, a: string, e: string, cur: number | null, pred: number | null, end = false) => {
    const tone: Record<number, 'new'> = pred === null ? {} : { [pred]: 'new' };
    w.snap(line, a, e, { current: cur, tone, table: table(), strips: [strip('Output so far', out.map(v))], showHeights: false, end });
  };
  snap(L.start, 'Morris traversal: in-order with no stack and no recursion', `Normally a stack remembers the way back up. Morris keeps the way back inside the tree itself: before going left, it makes the rightmost node of the left part point back at the current node (a temporary link). When the walk returns through that link, it knows the left part is done, removes the link and the tree is as it was. Time is O(n) and extra space is O(1).`, w.root, null);
  let cur = w.root;
  let guard = 0;
  while (cur !== null && guard++ < 200) {
    const left: number | null = w.left[cur];
    if (left === null) {
      out.push(cur); w.tone[cur] = 'visited';
      const nx: number | null = R[cur];
      snap(L.leaf, `${v(cur)} has no left part: visit it`, `${v(cur)} has nothing on its left, so it is visited now. Then move to its right pointer${nx === null ? ', which is empty: the walk ends' : links.some(([a]) => a === cur) ? `, which is a temporary link back up to ${v(nx)}` : ` (${v(nx)})`}.`, cur, null);
      cur = nx;
    } else {
      let p: number = left;
      while (R[p] !== null && R[p] !== cur) p = R[p] as number;
      if (R[p] === null) {
        R[p] = cur; links.push([p, cur]);
        snap(L.make, `Link ${v(p)} back to ${v(cur)}, then go left`, `${v(cur)} has a left part. Its rightmost node is ${v(p)}, the one visited just before ${v(cur)} in the final order. Make ${v(p)} point to ${v(cur)} (a temporary link), so the walk can find its way back, then go to the left child ${v(left)}.`, cur, p);
        cur = left;
      } else {
        R[p] = null; links.splice(links.findIndex(([a]) => a === p), 1);
        out.push(cur); w.tone[cur] = 'visited';
        const nx: number | null = R[cur];
        snap(L.cut, `Walked back: remove the link, visit ${v(cur)}`, `The rightmost node ${v(p)} of the left part already points to ${v(cur)}, so the left part has been fully visited. Remove the link (the tree is restored), visit ${v(cur)}, then go right.`, cur, p);
        cur = nx;
      }
    }
  }
  snap(L.leaf, `In-order: ${out.map(v).join(', ')}`, `Every node was visited once and all temporary links are gone, so the tree is unchanged. Each link is made once and removed once, which is why the total work is still O(n).`, null, null, true);
  return { steps: w.steps, result: { answer: `In-order (Morris): ${out.map(v).join(', ')}`, final: out.map((t) => String(v(t))), output: [] } };
}

/* -------------------------------------------------------------- registry */

export interface TreeProblemInfo {
  id: TreeProblemId; name: string; code: readonly string[];
  label: string; hint: string; extraLabel?: string; extraHint?: string;
  time: string; summary: string; rule: string; shortcut: string; mistake: string;
}
const TREE_HINT = `level by level, up to ${MAX_SLOTS} places, - for an empty place (for example 8 4 12 - 6 10 14)`;
export const TREE_PROBLEMS: Record<TreeProblemId, TreeProblemInfo> = {
  rbt: { id: 'rbt', name: 'Red-black tree insert', code: RBT_CODE, label: 'Insertion order', hint: `up to ${MAX_RB} different whole numbers`, time: 'O(log n) per insert, at most 2 rotations',
    summary: 'A search tree that stays balanced by colouring nodes red or black. Insert like a normal search tree, then fix any red node with a red parent by recolouring or rotating.',
    rule: 'Rules: the root is black; a red node has black children; every path to an empty place has the same number of black nodes. A new node is red. If its parent is red: red uncle means recolour and move up; black uncle means rotate (once or twice).',
    shortcut: 'Look at the uncle. Red uncle: recolour only. Black uncle: the shape (straight line or bent) tells you one rotation or two.', mistake: 'Painting the new node black breaks the black count on its path. New nodes are always red; the root is painted black at the very end.' },
  btree: { id: 'btree', name: 'B-tree insert', code: BTREE_CODE, label: 'Keys to insert', hint: `up to ${MAX_BT} different whole numbers`, extraLabel: 'Minimum degree t', extraHint: '2 or 3', time: 'O(t log n) per insert',
    summary: 'A tree with many keys in each node, used for disks and databases. Full nodes are split on the way down and the middle key moves up.',
    rule: 'Every node except the root holds t−1 to 2t−1 keys; a node with k keys has k+1 children; all leaves are on one level. Split any full node you meet on the way down, so the leaf always has room.',
    shortcut: 'The tree gets taller only when the root splits, so the leaves always stay at the same depth.', mistake: 'The middle key moves up into the parent. It is not copied, and it is not left in either half.' },
  'bst-valid': { id: 'bst-valid', name: 'Is it a search tree?', code: VALID_CODE, label: 'Tree', hint: TREE_HINT, time: 'O(n)',
    summary: 'Check whether a binary tree is a valid binary search tree by passing down the range each node must lie in.',
    rule: 'Each node must be strictly above every value to its left and strictly below every value to its right, all the way up. Pass (low, high) down: going left sets high to the node, going right sets low to the node.',
    shortcut: 'An in-order walk of a real search tree is strictly increasing. If the list ever drops or repeats, it is not a search tree.', mistake: 'Comparing a node only with its parent is not enough: a node can be fine next to its parent and still be on the wrong side of an ancestor.' },
  lca: { id: 'lca', name: 'Lowest common ancestor', code: LCA_CODE, label: 'Tree', hint: TREE_HINT, extraLabel: 'Two values', extraHint: 'two different values that are in the tree', time: 'O(n)',
    summary: 'Find the deepest node that has both of two given nodes below it. Works on any binary tree, not only search trees.',
    rule: 'Search both sides. A call returns the node if it is one of the two values, otherwise whatever its children return. If both sides return something, the current node is the answer.',
    shortcut: 'In a search tree you can do better: if both values are smaller than the node go left, if both are larger go right, otherwise this node is the answer (O(height)).', mistake: 'A node is allowed to be its own ancestor. If one value sits above the other, that value is the answer.' },
  diameter: { id: 'diameter', name: 'Tree height and diameter', code: DIAM_CODE, label: 'Tree', hint: TREE_HINT, time: 'O(n)',
    summary: 'Find the height and the longest path between any two nodes in one walk from the bottom up.',
    rule: 'Height of a node = 1 + max(left height, right height), empty = 0. The longest path that bends at a node has (left height + right height) edges. The diameter is the best of these over all nodes.',
    shortcut: 'Do not compute the height again and again for each node: that is O(n²). One post-order walk does both jobs.', mistake: 'The longest path need not pass through the root. A deep thin side can make a longer path lower down.' },
  iterative: { id: 'iterative', name: 'Traversals with a stack', code: ITER_CODE, label: 'Tree', hint: TREE_HINT, extraLabel: 'Order', extraHint: 'inorder, preorder or postorder', time: 'O(n) time, O(height) stack',
    summary: 'Visit every node in in-order, pre-order or post-order using your own stack instead of recursion.',
    rule: 'In-order: push down the left side, pop and visit, then go right. Pre-order: pop, visit, push right then left. Post-order: like in-order, but only visit a node after its right side is done.',
    shortcut: 'Pre-order is the easiest of the three: push the right child before the left so the left comes out first.', mistake: 'Post-order needs to remember the last visited node, otherwise it goes back down into the right side again and again.' },
  morris: { id: 'morris', name: 'Morris traversal', code: MORRIS_CODE, label: 'Tree', hint: TREE_HINT, time: 'O(n) time, O(1) extra space',
    summary: 'An in-order walk with no recursion and no stack, by temporarily linking the rightmost node of each left part back to its parent.',
    rule: 'No left child: visit and go right. Otherwise find the rightmost node p of the left part. If p has no right pointer, point it at the current node and go left. If it already points here, remove the link, visit, go right.',
    shortcut: 'The temporary link replaces the stack: it is the way back up. Every link is made once and removed once.', mistake: 'Forgetting to remove a link leaves the tree changed (and a later walk can loop forever).' },
};
export const TREE_PROBLEM_IDS = Object.keys(TREE_PROBLEMS) as TreeProblemId[];

export function traceTreeProblem(id: TreeProblemId, text: string, extra: string): Trace {
  switch (id) {
    case 'rbt': return traceRbt(parseDistinct(text, 'Insertion order', MAX_RB));
    case 'btree': {
      const t = Number(extra.trim());
      return traceBtree(parseDistinct(text, 'Keys', MAX_BT), t);
    }
    case 'bst-valid': return traceBstValid(buildLevelTree(text));
    case 'lca': {
      const two = parseDistinct(extra, 'Two values', 2);
      if (two.length !== 2) throw new Error('Two values: enter exactly two values');
      return traceLca(buildLevelTree(text), two[0], two[1]);
    }
    case 'diameter': return traceDiameter(buildLevelTree(text));
    case 'iterative': return traceIterative(buildLevelTree(text), parseOrder(extra));
    case 'morris': return traceMorris(buildLevelTree(text));
    default: throw new RangeError(`Unknown method: ${String(id)}`);
  }
}
