import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Four more tree structures: turning a BST into an AVL tree, deleting from an AVL tree, a segment tree
 * (range sums) and a Fenwick tree (prefix sums). Pure TypeScript with recorded traces.
 */
export const MAX_TREE = 12;
export const MAX_ARRAY = 8;
export const MAX_FEN = 12;
export const MAX_COMMANDS = 20;
export const MAX_VALUE = 99;

export type TreeMethodId = 'bst-to-avl' | 'avl-delete' | 'segment' | 'fenwick';
export type TMTone = 'idle' | 'visited' | 'found' | 'new' | 'removed' | 'unbalanced' | 'red' | 'black';
export type CellTone = 'default' | 'done' | 'active' | 'bad' | 'dim';
export interface Fact { label: string; value: string }
export interface Strip { label: string; items: readonly string[]; tones: Readonly<Record<number, CellTone>>; pointers: Readonly<Record<number, string>> }
export interface Table { title: string; head: readonly string[]; rows: readonly (readonly string[])[]; hot: readonly number[] }
export interface TreeMethodState {
  values: number[]; left: (number | null)[]; right: (number | null)[]; h: number[]; root: number | null;
  tone: TMTone[]; current: number | null; showHeights: boolean; labels: string[] | null; hasTree: boolean;
  strips: Strip[]; table: Table | null; stack: number[]; facts: Fact[]; output: string[]; status: 'running' | 'done';
}
export interface TreeMethodResult { answer: string; final: string[]; output: string[] }
interface Patch {
  tone?: Record<number, TMTone>; current?: number | null; showHeights?: boolean; labels?: string[] | null; strips?: Strip[]; table?: Table | null;
  stack?: number[]; facts?: Fact[]; end?: boolean; root?: number | null;
}

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const at = (code: readonly string[], frag: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(frag) && ++seen === nth) return i + 1;
  throw new Error(`listing line not found: ${frag}`);
};
export const strip = (label: string, items: readonly (string | number)[], tones: Record<number, CellTone> = {}, pointers: Record<number, string> = {}): Strip => ({ label, items: items.map(String), tones, pointers });

/* ----------------------------------------------------------- world */

export class World {
  values: number[] = []; left: (number | null)[] = []; right: (number | null)[] = []; h: number[] = [];
  root: number | null = null;
  tone: TMTone[] = [];
  steps: ExecutionStep<TreeMethodState>[] = [];
  output: string[] = [];
  rotations = 0;
  hasTree = true;
  node(v: number): number { this.values.push(v); this.left.push(null); this.right.push(null); this.h.push(1); this.tone.push('idle'); return this.values.length - 1; }
  H(t: number | null): number { return t === null ? 0 : this.h[t]; }
  upd(t: number) { this.h[t] = 1 + Math.max(this.H(this.left[t]), this.H(this.right[t])); }
  bal(t: number): number { return this.H(this.left[t]) - this.H(this.right[t]); }
  rotR(y: number): number { const x = this.left[y] as number; this.left[y] = this.right[x]; this.right[x] = y; this.upd(y); this.upd(x); this.rotations++; return x; }
  rotL(x: number): number { const y = this.right[x] as number; this.right[x] = this.left[y]; this.left[y] = x; this.upd(x); this.upd(y); this.rotations++; return y; }
  snap(line: number | undefined, action: string, explanation: string, p: Patch = {}) {
    const tone = this.tone.slice();
    for (const [k, v] of Object.entries(p.tone ?? {})) tone[Number(k)] = v;
    this.steps.push({
      line, action, explanation,
      state: {
        values: this.values.slice(), left: this.left.slice(), right: this.right.slice(), h: this.h.slice(), root: p.root !== undefined ? p.root : this.root,
        tone, current: p.current ?? null, showHeights: p.showHeights ?? true, labels: p.labels ?? null, hasTree: this.hasTree,
        strips: p.strips ?? [], table: p.table ?? null, stack: p.stack ?? [], facts: p.facts ?? [], output: [...this.output], status: p.end ? 'done' : 'running',
      },
    });
  }
  /** Silent AVL insert, used only to build the starting tree. */
  avlInsert(t: number | null, v: number, id: number): number {
    if (t === null) return id;
    if (v < this.values[t]) this.left[t] = this.avlInsert(this.left[t], v, id); else this.right[t] = this.avlInsert(this.right[t], v, id);
    return this.fixQuiet(t);
  }
  fixQuiet(t: number): number {
    this.upd(t);
    const b = this.bal(t);
    if (b > 1) { if (this.H(this.left[this.left[t] as number]) < this.H(this.right[this.left[t] as number])) this.left[t] = this.rotL(this.left[t] as number); return this.rotR(t); }
    if (b < -1) { if (this.H(this.right[this.right[t] as number]) < this.H(this.left[this.right[t] as number])) this.right[t] = this.rotR(this.right[t] as number); return this.rotL(t); }
    return t;
  }
  bstInsert(v: number): number {
    const id = this.node(v);
    if (this.root === null) { this.root = id; return id; }
    let t = this.root;
    for (;;) { const side = v < this.values[t] ? this.left : this.right; const nx = side[t]; if (nx === null) { side[t] = id; break; } t = nx; }
    return id;
  }
  recomputeHeights(t: number | null): number { if (t === null) return 0; this.h[t] = 1 + Math.max(this.recomputeHeights(this.left[t]), this.recomputeHeights(this.right[t])); return this.h[t]; }
  preorder(t: number | null = this.root): number[] { return t === null ? [] : [t, ...this.preorder(this.left[t]), ...this.preorder(this.right[t])]; }
  inorder(t: number | null = this.root): number[] { return t === null ? [] : [...this.inorder(this.left[t]), t, ...this.inorder(this.right[t])]; }
  height(): number { return this.H(this.root); }
  isAvl(t: number | null = this.root): boolean { return t === null || (Math.abs(this.H(this.left[t]) - this.H(this.right[t])) <= 1 && this.isAvl(this.left[t]) && this.isAvl(this.right[t])); }
}

export function parseDistinct(text: string, label: string, max: number, lo = -MAX_VALUE, hi = MAX_VALUE): number[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) throw new Error(`${label}: enter at least one whole number`);
  if (parts.length > max) throw new RangeError(`${label}: please use at most ${max} numbers (you entered ${parts.length})`);
  const vals = parts.map((p) => {
    const v = Number(p);
    if (!Number.isInteger(v)) throw new Error(`${label}: "${p}" is not a whole number`);
    if (v < lo || v > hi) throw new RangeError(`${label}: use numbers from ${lo} to ${hi}`);
    return v;
  });
  return vals;
}
const noDuplicates = (vals: readonly number[], label: string) => {
  const dup = vals.find((v, i) => vals.indexOf(v) !== i);
  if (dup !== undefined) throw new Error(`${label}: ${dup} appears twice. A search tree here holds each number once`);
};

/* ---------------------------------------------------------- BST to AVL */

export const BST2AVL_CODE = [
  'struct Node { int val, h; Node *left, *right; };',
  '',
  'int H(Node* t) { return t ? t->h : 0; }',
  '',
  'void inorder(Node* t, vector<Node*>& v) {',
  '    if (!t) return;',
  '    inorder(t->left, v);',
  '    v.push_back(t);',
  '    inorder(t->right, v);',
  '}',
  '',
  'Node* build(vector<Node*>& v, int lo, int hi) {',
  '    if (lo > hi) return nullptr;',
  '    int mid = (lo + hi) / 2;',
  '    Node* t = v[mid];',
  '    t->left = build(v, lo, mid - 1);',
  '    t->right = build(v, mid + 1, hi);',
  '    t->h = 1 + max(H(t->left), H(t->right));',
  '    return t;',
  '}',
  '',
  'Node* toAVL(Node* root) {',
  '    vector<Node*> v;',
  '    inorder(root, v);',
  '    return build(v, 0, (int)v.size() - 1);',
  '}',
];

export function traceBstToAvl(values: readonly number[]): ExecutionTrace<TreeMethodState, TreeMethodResult> {
  if (values.length === 0) throw new Error('Insertion order: enter at least one whole number');
  noDuplicates(values, 'Insertion order');
  const L = { start: at(BST2AVL_CODE, 'vector<Node*> v;'), visit: at(BST2AVL_CODE, 'v.push_back(t)'), call: at(BST2AVL_CODE, 'return build(v, 0'), mid: at(BST2AVL_CODE, 'int mid = (lo + hi) / 2'), h: at(BST2AVL_CODE, 't->h = 1 + max'), ret: at(BST2AVL_CODE, 'return t;') };
  const w = new World();
  values.forEach((v) => w.bstInsert(v));
  w.recomputeHeights(w.root);
  const ids = values.map((_, i) => i);
  const oldRoot = w.root as number;
  const oldHeight = w.height();
  const oldBal = (t: number) => w.bal(t);
  const worstOld = Math.max(...ids.map((i) => Math.abs(oldBal(i))));
  const unb = Object.fromEntries(ids.filter((i) => Math.abs(oldBal(i)) > 1).map((i) => [i, 'unbalanced' as TMTone]));
  w.snap(L.start, `The BST built from ${values.join(', ')}`, `Inserting in this order gives a plain binary search tree of height ${oldHeight}. ${worstOld > 1 ? `Orange nodes are out of balance (left and right heights differ by more than 1), so this is not an AVL tree.` : 'Every node already has balance −1, 0 or +1, so it is already an AVL tree, but the method below works anyway.'} Plan: read the values out in sorted order, then rebuild a tree by always making the middle value the root.`, { tone: unb, facts: [{ label: 'Height', value: String(oldHeight) }] });
  const order = w.inorder();
  const sorted: number[] = [];
  const stripOf = (hot: Record<number, CellTone> = {}, ptr: Record<number, string> = {}) => strip('Sorted order (in-order walk)', sorted.map((t) => w.values[t]), hot, ptr);
  order.forEach((t, i) => {
    sorted.push(t);
    w.snap(L.visit, `Visit ${w.values[t]}`, `The in-order walk (left, node, right) reaches ${w.values[t]}. It is added to the list: a search tree always gives its values in sorted order. That is ${i + 1} of ${order.length}.`, { tone: { ...unb, [t]: 'visited' }, current: t, strips: [stripOf({ [i]: 'active' })] });
  });
  w.snap(L.call, 'Rebuild from the sorted list', `Now build(v, 0, ${order.length - 1}) rebuilds the tree from the sorted list. The nodes are reused, only their links change. The first picture below starts empty and grows from the top.`, { strips: [stripOf()], root: null, showHeights: false });
  // new links, built top-down for the picture
  const nl: (number | null)[] = values.map(() => null), nr: (number | null)[] = values.map(() => null);
  w.left.fill(null); w.right.fill(null); w.h.fill(0); w.tone.fill('idle');
  let newRoot: number | null = null;
  const placed: number[] = [];
  const build = (lo: number, hi: number, parent: number | null, side: 'left' | 'right' | null, depth: number): number | null => {
    if (lo > hi) return null;
    const mid = (lo + hi) >> 1, t = order[mid];
    if (parent === null) { newRoot = t; w.root = t; } else if (side === 'left') { nl[parent] = t; w.left[parent] = t; } else { nr[parent] = t; w.right[parent] = t; }
    placed.push(t);
    const tones: Record<number, CellTone> = {};
    for (let i = 0; i < order.length; i++) tones[i] = i < lo || i > hi ? 'dim' : i === mid ? 'active' : 'default';
    w.tone[t] = 'new';
    w.snap(L.mid, `mid = ${mid}: ${w.values[t]} is the root of this part`, `The range ${lo}..${hi} of the sorted list has its middle at index ${mid}, the value ${w.values[t]}. Making the middle the root puts about the same number of values on each side${parent === null ? '' : `, so ${w.values[t]} becomes the ${side} child of ${w.values[parent]}`}. (The code sets that link when the call returns; the picture shows it now.)`, { current: t, strips: [stripOf(tones, { [mid]: 'mid', [lo]: lo === mid ? 'lo = mid' : 'lo', [hi]: hi === mid ? 'hi = mid' : 'hi' })], showHeights: false, stack: placed.slice(0, depth + 1) });
    build(lo, mid - 1, t, 'left', depth + 1);
    build(mid + 1, hi, t, 'right', depth + 1);
    return t;
  };
  build(0, order.length - 1, null, null, 0);
  // heights, post-order
  w.tone.fill('visited');
  const done = new Set<number>();
  const post = (t: number | null) => {
    if (t === null) return;
    post(w.left[t]); post(w.right[t]);
    w.upd(t); done.add(t);
    w.snap(L.h, `Height of ${w.values[t]} is ${w.h[t]}`, `After both children are finished, ${w.values[t]} gets height 1 + max(${w.H(w.left[t])}, ${w.H(w.right[t])}) = ${w.h[t]}. Its balance is ${w.bal(t)}.`, { tone: { [t]: 'found' }, current: t, strips: [stripOf()], showHeights: true });
  };
  w.h.fill(0);
  post(w.root);
  w.tone.fill('visited');
  const ok = w.isAvl();
  const newHeight = w.height();
  const worstNew = Math.max(...ids.map((i) => Math.abs(w.bal(i))));
  w.snap(L.ret, `AVL tree: height ${oldHeight} → ${newHeight}`, `Every node now has balance ${worstNew === 0 ? '0' : 'between −1 and +1'}, so this is an AVL tree. The height dropped from ${oldHeight} to ${newHeight}. The in-order list is unchanged: still ${sorted.map((t) => w.values[t]).join(', ')}. (Rotating one node at a time would also work, but gives a different valid shape.)`, { strips: [stripOf()], end: true, showHeights: true });
  if (!ok) throw new Error('internal error: result is not balanced');
  void oldRoot; void newRoot;
  return { steps: w.steps, result: { answer: `AVL tree built: height ${oldHeight} → ${newHeight}, root ${w.values[w.root as number]}`, final: w.preorder().map((t) => String(w.values[t])), output: [] } };
}

/* ---------------------------------------------------------- AVL delete */

export const AVLDEL_CODE = [
  'struct Node { int val, h; Node *left, *right; };',
  '',
  'int H(Node* t) { return t ? t->h : 0; }',
  'void upd(Node* t) { t->h = 1 + max(H(t->left), H(t->right)); }',
  'Node* rotR(Node* y) {',
  '    Node* x = y->left;',
  '    y->left = x->right;',
  '    x->right = y;',
  '    upd(y); upd(x);',
  '    return x;',
  '}',
  'Node* rotL(Node* x) {',
  '    Node* y = x->right;',
  '    x->right = y->left;',
  '    y->left = x;',
  '    upd(x); upd(y);',
  '    return y;',
  '}',
  'Node* fix(Node* t) {',
  '    upd(t);',
  '    int b = H(t->left) - H(t->right);',
  '    if (b > 1) {',
  '        if (H(t->left->left) < H(t->left->right))',
  '            t->left = rotL(t->left);',
  '        return rotR(t);',
  '    }',
  '    if (b < -1) {',
  '        if (H(t->right->right) < H(t->right->left))',
  '            t->right = rotR(t->right);',
  '        return rotL(t);',
  '    }',
  '    return t;',
  '}',
  'Node* erase(Node* t, int x) {',
  '    if (!t) return nullptr;',
  '    if (x < t->val) t->left = erase(t->left, x);',
  '    else if (x > t->val) t->right = erase(t->right, x);',
  '    else if (!t->left || !t->right) {',
  '        Node* c = t->left ? t->left : t->right;',
  '        delete t;',
  '        return c;',
  '    } else {',
  '        Node* s = t->right;',
  '        while (s->left) s = s->left;',
  '        t->val = s->val;',
  '        t->right = erase(t->right, s->val);',
  '    }',
  '    return fix(t);',
  '}',
];

export function traceAvlDelete(values: readonly number[], targets: readonly number[]): ExecutionTrace<TreeMethodState, TreeMethodResult> {
  if (values.length === 0) throw new Error('Tree values: enter at least one whole number');
  if (targets.length === 0) throw new Error('Delete: enter at least one value to delete');
  noDuplicates(values, 'Tree values');
  const L = {
    nul: at(AVLDEL_CODE, 'if (!t) return nullptr'), lt: at(AVLDEL_CODE, 'if (x < t->val)'), gt: at(AVLDEL_CODE, 'else if (x > t->val)'), one: at(AVLDEL_CODE, 'else if (!t->left || !t->right)'),
    child: at(AVLDEL_CODE, 'Node* c = t->left ?'), del: at(AVLDEL_CODE, 'delete t;'), succ: at(AVLDEL_CODE, 'while (s->left)'), cp: at(AVLDEL_CODE, 't->val = s->val'), rec: at(AVLDEL_CODE, 't->right = erase(t->right, s->val)'), fixc: at(AVLDEL_CODE, 'return fix(t)'),
    upd: at(AVLDEL_CODE, 'upd(t);', 1), bal: at(AVLDEL_CODE, 'int b = H(t->left)'), big: at(AVLDEL_CODE, 'if (b > 1)'), lr: at(AVLDEL_CODE, 'if (H(t->left->left) <'), lrot: at(AVLDEL_CODE, 't->left = rotL(t->left)'), rr: at(AVLDEL_CODE, 'return rotR(t);'),
    small: at(AVLDEL_CODE, 'if (b < -1)'), rl: at(AVLDEL_CODE, 'if (H(t->right->right) <'), rrot: at(AVLDEL_CODE, 't->right = rotR(t->right)'), rl2: at(AVLDEL_CODE, 'return rotL(t);'), ok: at(AVLDEL_CODE, 'return t;'),
  };
  const w = new World();
  values.forEach((v) => { const id = w.node(v); w.root = w.avlInsert(w.root, v, id); });
  w.rotations = 0;
  const live = () => w.inorder().length;
  w.snap(undefined, `The AVL tree built from ${values.join(', ')}`, 'The values are inserted one by one into an AVL tree (with the rotations you saw on the AVL insert page), giving this balanced start. Each node shows its height h and balance b = left height − right height; balanced means b is −1, 0 or +1.', { facts: [{ label: 'Nodes', value: String(live()) }, { label: 'Height', value: String(w.height()) }] });
  const facts = (): Fact[] => [{ label: 'Nodes', value: String(live()) }, { label: 'Height', value: String(w.height()) }, { label: 'Rotations', value: String(w.rotations) }];

  const fix = (t: number, setLink: (n: number | null) => void, path: number[]): number => {
    w.upd(t);
    const b = w.bal(t);
    w.snap(L.bal, `Check ${w.values[t]}: height ${w.h[t]}, balance ${b > 0 ? '+' : ''}${b}`, `Going back up, ${w.values[t]} recomputes its height (${w.h[t]}) and its balance, left height ${w.H(w.left[t])} minus right height ${w.H(w.right[t])} = ${b}. ${Math.abs(b) <= 1 ? 'That is within −1 to +1, so nothing to repair here.' : 'That is outside −1 to +1, so this node is out of balance.'}`, { current: t, tone: Math.abs(b) > 1 ? { [t]: 'unbalanced' } : {}, stack: path, facts: facts() });
    const finish = (n: number, caseName: string) => { setLink(n); w.snap(L.fixc, `Rotations done (${caseName})`, `The subtree is balanced again and ${w.values[n]} is its new top. The nodes above are checked next.`, { current: n, tone: { [n]: 'new' }, stack: path, facts: facts() }); return n; };
    if (b > 1) {
      const l = w.left[t] as number;
      w.snap(L.big, 'b > 1: the left side is too tall', `${w.values[t]} leans left by ${b}. Look at its left child ${w.values[l]} (balance ${w.bal(l)}) to see which kind of rotation is needed.`, { current: t, tone: { [t]: 'unbalanced', [l]: 'visited' }, stack: path, facts: facts() });
      if (w.H(w.left[l]) < w.H(w.right[l])) {
        w.snap(L.lr, 'Left-right case', `The left child ${w.values[l]} leans right (its right side is taller), so a single rotation would not fix it. First rotate ${w.values[l]} to the left.`, { current: l, tone: { [t]: 'unbalanced', [l]: 'visited' }, stack: path, facts: facts() });
        w.left[t] = w.rotL(l);
        w.snap(L.lrot, `Rotate left at ${w.values[l]}`, `${w.values[w.left[t] as number]} moves up, so the left side now leans left and one more rotation will finish.`, { current: w.left[t], tone: { [w.left[t] as number]: 'new' }, stack: path, facts: facts() });
        return finish(w.rotR(t), 'left-right');
      }
      w.snap(L.rr, 'Left-left case', `The left child ${w.values[l]} does not lean right, so one rotation to the right at ${w.values[t]} is enough.`, { current: t, stack: path, facts: facts() });
      return finish(w.rotR(t), 'left-left');
    }
    if (b < -1) {
      const r = w.right[t] as number;
      w.snap(L.small, 'b < −1: the right side is too tall', `${w.values[t]} leans right by ${-b}. Look at its right child ${w.values[r]} (balance ${w.bal(r)}) to see which kind of rotation is needed.`, { current: t, tone: { [t]: 'unbalanced', [r]: 'visited' }, stack: path, facts: facts() });
      if (w.H(w.right[r]) < w.H(w.left[r])) {
        w.snap(L.rl, 'Right-left case', `The right child ${w.values[r]} leans left, so first rotate ${w.values[r]} to the right.`, { current: r, tone: { [t]: 'unbalanced', [r]: 'visited' }, stack: path, facts: facts() });
        w.right[t] = w.rotR(r);
        w.snap(L.rrot, `Rotate right at ${w.values[r]}`, `${w.values[w.right[t] as number]} moves up, so the right side now leans right and one more rotation will finish.`, { current: w.right[t], tone: { [w.right[t] as number]: 'new' }, stack: path, facts: facts() });
        return finish(w.rotL(t), 'right-left');
      }
      w.snap(L.rl2, 'Right-right case', `The right child ${w.values[r]} does not lean left, so one rotation to the left at ${w.values[t]} is enough.`, { current: t, stack: path, facts: facts() });
      return finish(w.rotL(t), 'right-right');
    }
    return t;
  };

  const erase = (t: number | null, x: number, setLink: (n: number | null) => void, path: number[]): void => {
    if (t === null) { w.snap(L.nul, `${x} is not in the tree`, `Reached an empty place without finding ${x}, so there is nothing to delete.`, { stack: path, facts: facts() }); setLink(null); return; }
    const here = [...path, t];
    if (x < w.values[t]) {
      w.snap(L.lt, `${x} < ${w.values[t]}: go left`, `${x} is smaller than ${w.values[t]}, so it can only be in the left subtree.`, { current: t, stack: here, facts: facts() });
      erase(w.left[t], x, (n) => { w.left[t] = n; }, here);
    } else if (x > w.values[t]) {
      w.snap(L.gt, `${x} > ${w.values[t]}: go right`, `${x} is larger than ${w.values[t]}, so it can only be in the right subtree.`, { current: t, stack: here, facts: facts() });
      erase(w.right[t], x, (n) => { w.right[t] = n; }, here);
    } else if (w.left[t] === null || w.right[t] === null) {
      const c = w.left[t] ?? w.right[t];
      w.snap(L.one, `Found ${x}: it has ${c === null ? 'no children' : 'one child'}`, `${x} is here and has ${c === null ? 'no children, so it can simply be removed.' : `only one child (${w.values[c]}), so that child can take its place.`}`, { current: t, tone: { [t]: 'removed' }, stack: here, facts: facts() });
      w.tone[t] = 'removed';
      w.snap(L.child, c === null ? 'c = nothing' : `c = ${w.values[c]}`, c === null ? 'The replacement is empty (null).' : `The replacement is the only child, ${w.values[c]}.`, { current: t, stack: here, facts: facts() });
      setLink(c);
      w.snap(L.del, `Delete ${x}`, `${x} is removed and its parent now points to ${c === null ? 'nothing' : w.values[c]}. Next, every node above must be checked, because its subtree got shorter.`, { stack: path, facts: facts() });
      return;
    } else {
      w.snap(L.one, `Found ${x}: it has two children`, `${x} has both a left and a right child, so it cannot just be removed. It will take the value of its in-order successor, the smallest value in its right subtree, and that successor node is removed instead.`, { current: t, tone: { [t]: 'removed' }, stack: here, facts: facts() });
      let s = w.right[t] as number;
      while (w.left[s] !== null) s = w.left[s] as number;
      w.snap(L.succ, `Successor is ${w.values[s]}`, `Go right once, then left as far as possible: the smallest value on the right is ${w.values[s]}.`, { current: s, tone: { [t]: 'removed', [s]: 'found' }, stack: here, facts: facts() });
      w.values[t] = w.values[s]; w.tone[t] = 'idle';
      w.snap(L.cp, `Copy ${w.values[s]} into the node`, `The node now holds ${w.values[s]}. The old node holding ${w.values[s]} further down still has to go.`, { current: t, tone: { [s]: 'removed' }, stack: here, facts: facts() });
      w.snap(L.rec, `Delete ${w.values[s]} from the right subtree`, `Run the same delete on the right subtree for ${w.values[s]}. That node has no left child, so it is the simple case.`, { current: t, stack: here, facts: facts() });
      erase(w.right[t], w.values[s], (n) => { w.right[t] = n; }, here);
    }
    const n = fix(t, setLink, path);
    setLink(n);
    w.snap(L.fixc, `Done at ${w.values[n]}`, `This part of the tree is finished.`, { current: n, stack: path, facts: facts() });
    w.tone.fill('idle');
  };
  const removed: number[] = [];
  for (const x of targets) {
    const before = live();
    w.snap(at(AVLDEL_CODE, 'Node* erase(Node* t, int x)'), `Delete ${x}`, `Start deleting ${x} from the tree, beginning at the root.`, { current: w.root, facts: facts() });
    erase(w.root, x, (n) => { w.root = n; }, []);
    w.tone.fill('idle');
    const gone = live() < before;
    if (gone) removed.push(x);
    w.snap(L.ok, gone ? `${x} deleted` : `${x} was not in the tree`, gone ? `The tree is balanced again. It has ${plural(live(), 'node')} and height ${w.height()}.` : 'The tree did not change.', { facts: facts() });
  }
  w.steps[w.steps.length - 1].state.status = 'done';
  const final = w.preorder().map((t) => String(w.values[t]));
  return { steps: w.steps, result: { answer: `Deleted ${removed.length ? removed.join(', ') : 'nothing'}. ${plural(live(), 'node')}, height ${w.height()}, ${plural(w.rotations, 'rotation')}${w.root !== null ? `, root ${w.values[w.root]}` : ''}`, final, output: [] } };
}

/* -------------------------------------------------------- segment tree */

export const SEG_CODE = [
  'struct SegTree {',
  '    int n;',
  '    vector<int> t;',
  '    SegTree(const vector<int>& a) : n(a.size()), t(4 * a.size()) {',
  '        build(a, 1, 0, n - 1);',
  '    }',
  '    void build(const vector<int>& a, int v, int lo, int hi) {',
  '        if (lo == hi) { t[v] = a[lo]; return; }',
  '        int mid = (lo + hi) / 2;',
  '        build(a, 2 * v, lo, mid);',
  '        build(a, 2 * v + 1, mid + 1, hi);',
  '        t[v] = t[2 * v] + t[2 * v + 1];',
  '    }',
  '    int query(int v, int lo, int hi, int l, int r) {',
  '        if (r < lo || hi < l) return 0;',
  '        if (l <= lo && hi <= r) return t[v];',
  '        int mid = (lo + hi) / 2;',
  '        return query(2 * v, lo, mid, l, r) +',
  '               query(2 * v + 1, mid + 1, hi, l, r);',
  '    }',
  '    void update(int v, int lo, int hi, int i, int x) {',
  '        if (lo == hi) { t[v] = x; return; }',
  '        int mid = (lo + hi) / 2;',
  '        if (i <= mid) update(2 * v, lo, mid, i, x);',
  '        else update(2 * v + 1, mid + 1, hi, i, x);',
  '        t[v] = t[2 * v] + t[2 * v + 1];',
  '    }',
  '};',
];
export const SEG_OPS = { sum: 2, set: 2 } as const;

export interface Cmd { op: string; args: number[] }
export function parseCmds(text: string, arity: Readonly<Record<string, number>>, example: string, lo: number, hi: number, what: string): Cmd[] {
  const parts = text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Enter at least one command');
  if (parts.length > MAX_COMMANDS) throw new RangeError(`Please use at most ${MAX_COMMANDS} commands (you entered ${parts.length})`);
  const names = Object.keys(arity);
  return parts.map((p, i) => {
    const [word, ...rest] = p.split(/\s+/);
    const op = names.find((n) => n.toLowerCase() === word.toLowerCase());
    const where = `Command ${i + 1} ("${p}")`;
    if (!op) throw new Error(`${where} is not known. Use ${names.join(' or ')} (for example "${example}")`);
    if (rest.length !== arity[op]) throw new Error(`${where}: ${op} needs ${arity[op] === 1 ? 'one number' : `${arity[op]} numbers`}, for example "${example}"`);
    const args = rest.map(Number);
    const bad = rest.findIndex((_, k) => !Number.isInteger(args[k]));
    if (bad >= 0) throw new Error(`${where}: "${rest[bad]}" is not a whole number`);
    if (args.some((a) => Math.abs(a) > 9999)) throw new RangeError(`${where}: use smaller numbers`);
    void lo; void hi; void what;
    return { op, args };
  });
}

interface SNode { v: number; lo: number; hi: number; left: number | null; right: number | null }

export function traceSegment(a: readonly number[], cmds: readonly Cmd[]): ExecutionTrace<TreeMethodState, TreeMethodResult> {
  if (a.length === 0) throw new Error('Array: enter at least one whole number');
  const n = a.length;
  for (const c of cmds) {
    if (c.op === 'sum') { const [l, r] = c.args; if (l < 0 || r > n - 1 || l > r) throw new Error(`sum ${l} ${r}: use 0 ≤ l ≤ r ≤ ${n - 1} (positions start at 0)`); }
    else { const [i, x] = c.args; if (i < 0 || i > n - 1) throw new Error(`set ${i} ${x}: the position must be 0 to ${n - 1}`); if (Math.abs(x) > MAX_VALUE) throw new RangeError(`set ${i} ${x}: use values from -${MAX_VALUE} to ${MAX_VALUE}`); }
  }
  const L = { leaf: at(SEG_CODE, 'if (lo == hi) { t[v] = a[lo]'), mid: at(SEG_CODE, 'int mid = (lo + hi) / 2', 1), sum: at(SEG_CODE, 't[v] = t[2 * v] + t[2 * v + 1]', 1),
    qout: at(SEG_CODE, 'if (r < lo || hi < l) return 0'), qin: at(SEG_CODE, 'if (l <= lo && hi <= r) return t[v]'), qsplit: at(SEG_CODE, 'return query(2 * v, lo, mid, l, r)'),
    uleaf: at(SEG_CODE, 'if (lo == hi) { t[v] = x'), uleft: at(SEG_CODE, 'if (i <= mid) update'), uright: at(SEG_CODE, 'else update'), usum: at(SEG_CODE, 't[v] = t[2 * v] + t[2 * v + 1]', 2) };
  const w = new World();
  w.hasTree = true;
  const nodes: SNode[] = [];
  const mk = (v: number, lo: number, hi: number): number => {
    const id = nodes.length; nodes.push({ v, lo, hi, left: null, right: null }); w.node(0);
    if (lo < hi) { const mid = (lo + hi) >> 1; nodes[id].left = mk(2 * v, lo, mid); nodes[id].right = mk(2 * v + 1, mid + 1, hi); w.left[id] = nodes[id].left; w.right[id] = nodes[id].right; }
    return id;
  };
  w.root = mk(1, 0, n - 1);
  const built = new Array<boolean>(nodes.length).fill(false);
  const arr = [...a];
  const labels = (): string[] => nodes.map((_, i) => (built[i] ? String(w.values[i]) : '?'));
  const range = (i: number) => (nodes[i].lo === nodes[i].hi ? `[${nodes[i].lo}]` : `[${nodes[i].lo}..${nodes[i].hi}]`);
  const table = (hot: number[] = []): Table => ({ title: 'Segment tree nodes (v is the heap index in the C++ array)', head: ['Node v', 'Covers', 'Sum'], rows: nodes.map((nd, i) => [String(nd.v), range(i), built[i] ? String(w.values[i]) : '?']), hot });
  const arrStrip = (tones: Record<number, CellTone> = {}) => strip('Array', arr, tones);
  const P = (extra: Patch = {}): Patch => ({ labels: labels(), showHeights: false, table: table(extra.current !== undefined && extra.current !== null ? [extra.current] : []), strips: [arrStrip()], ...extra });
  const facts = (): Fact[] => [{ label: 'Items', value: String(n) }];
  w.snap(undefined, `Array: ${arr.join(', ')}`, `A segment tree stores the sum of every range that a halving of the array produces. The root covers everything, each node splits its range in two, and each leaf covers one item. A "?" means the sum is not computed yet.`, P({ facts: facts() }));
  const build = (id: number) => {
    const nd = nodes[id];
    if (nd.lo === nd.hi) {
      w.values[id] = arr[nd.lo]; built[id] = true;
      w.snap(L.leaf, `Leaf ${range(id)} = ${arr[nd.lo]}`, `A range with one item is a leaf: its sum is that item, ${arr[nd.lo]}.`, P({ current: id, tone: { [id]: 'found' }, strips: [arrStrip({ [nd.lo]: 'active' })], facts: facts() }));
      return;
    }
    w.snap(L.mid, `Split ${range(id)} at the middle`, `The range ${range(id)} is split into ${range(nd.left as number)} and ${range(nd.right as number)}. Build both halves first.`, P({ current: id, tone: { [id]: 'visited' }, strips: [arrStrip(Object.fromEntries(Array.from({ length: nd.hi - nd.lo + 1 }, (_, k) => [nd.lo + k, 'active' as CellTone])))], facts: facts() }));
    build(nd.left as number); build(nd.right as number);
    w.values[id] = w.values[nd.left as number] + w.values[nd.right as number]; built[id] = true;
    w.snap(L.sum, `Node ${range(id)} = ${w.values[nd.left as number]} + ${w.values[nd.right as number]} = ${w.values[id]}`, `Once both halves are known, this node's sum is the sum of the two halves.`, P({ current: id, tone: { [id]: 'found' }, facts: facts() }));
  };
  build(w.root);
  w.tone.fill('idle');
  const output: string[] = [];
  for (const c of cmds) {
    if (c.op === 'sum') {
      const [l, r] = c.args; let total = 0;
      w.snap(at(SEG_CODE, 'int query('), `sum ${l} ${r}`, `Find the sum of items ${l} to ${r}. Nodes fully inside are used whole, nodes fully outside are skipped, and the rest are split.`, P({ current: w.root, strips: [arrStrip(Object.fromEntries(Array.from({ length: r - l + 1 }, (_, k) => [l + k, 'active' as CellTone])))], facts: facts() }));
      const q = (id: number): number => {
        const nd = nodes[id];
        if (r < nd.lo || nd.hi < l) { w.snap(L.qout, `${range(id)} is outside ${l}..${r}`, `This node covers ${range(id)}, which does not touch ${l}..${r}. It adds 0.`, P({ current: id, tone: { [id]: 'removed' }, facts: [...facts(), { label: 'Total so far', value: String(total) }] })); return 0; }
        if (l <= nd.lo && nd.hi <= r) { total += w.values[id]; w.snap(L.qin, `${range(id)} is inside: use ${w.values[id]}`, `This node covers ${range(id)}, entirely inside ${l}..${r}, so its stored sum ${w.values[id]} is used without looking further down.`, P({ current: id, tone: { [id]: 'found' }, facts: [...facts(), { label: 'Total so far', value: String(total) }] })); return w.values[id]; }
        w.snap(L.qsplit, `${range(id)} overlaps partly: split`, `This node covers ${range(id)}, which is only partly inside ${l}..${r}. Ask both children.`, P({ current: id, tone: { [id]: 'visited' }, facts: [...facts(), { label: 'Total so far', value: String(total) }] }));
        return q(nd.left as number) + q(nd.right as number);
      };
      const res = q(w.root as number);
      output.push(String(res)); w.output.push(String(res));
      w.snap(L.qsplit, `sum ${l} ${r} = ${res}`, `Adding the used nodes gives ${res}. Only about 2 log n nodes were looked at, not every item.`, P({ facts: [...facts(), { label: 'Result', value: String(res) }] }));
      w.tone.fill('idle');
    } else {
      const [i, x] = c.args;
      w.snap(at(SEG_CODE, 'void update('), `set ${i} ${x}`, `Change item ${i} from ${arr[i]} to ${x}. Only the nodes on the path from that leaf up to the root need new sums.`, P({ current: w.root, strips: [arrStrip({ [i]: 'active' })], facts: facts() }));
      const path: number[] = [];
      const u = (id: number) => {
        const nd = nodes[id]; path.push(id);
        if (nd.lo === nd.hi) { arr[i] = x; w.values[id] = x; w.snap(L.uleaf, `Leaf ${range(id)} = ${x}`, `Reached the leaf for item ${i}. Store ${x}.`, P({ current: id, tone: { [id]: 'new' }, strips: [arrStrip({ [i]: 'done' })], facts: facts() })); return; }
        const mid = (nd.lo + nd.hi) >> 1;
        w.snap(i <= mid ? L.uleft : L.uright, `Item ${i} is in the ${i <= mid ? 'left' : 'right'} half of ${range(id)}`, `${i} is ${i <= mid ? 'at most' : 'greater than'} the middle (${mid}), so only the ${i <= mid ? 'left' : 'right'} child changes.`, P({ current: id, tone: { [id]: 'visited' }, facts: facts() }));
        u(i <= mid ? (nd.left as number) : (nd.right as number));
        w.values[id] = w.values[nd.left as number] + w.values[nd.right as number];
        w.snap(L.usum, `Node ${range(id)} = ${w.values[id]}`, `On the way back up, this node's sum is recomputed from its two children: ${w.values[nd.left as number]} + ${w.values[nd.right as number]} = ${w.values[id]}.`, P({ current: id, tone: { [id]: 'new' }, facts: facts() }));
      };
      u(w.root as number);
      w.tone.fill('idle');
    }
  }
  w.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run. The array is now ${arr.join(', ')} and the whole sum is ${w.values[w.root as number]}.`, P({ end: true, facts: facts() }));
  return { steps: w.steps, result: { answer: `Array: ${arr.join(', ')}. Whole sum: ${w.values[w.root as number]}${output.length ? `. Results: ${output.join(', ')}` : ''}`, final: arr.map(String), output } };
}

/* ------------------------------------------------------------- Fenwick */

export const FEN_CODE = [
  'struct Fenwick {',
  '    int n;',
  '    vector<int> t;',
  '    Fenwick(int n) : n(n), t(n + 1, 0) {}',
  '    void add(int i, int x) {',
  '        for (; i <= n; i += i & -i) t[i] += x;',
  '    }',
  '    int sum(int i) {',
  '        int s = 0;',
  '        for (; i > 0; i -= i & -i) s += t[i];',
  '        return s;',
  '    }',
  '};',
];
export const FEN_OPS = { add: 2, sum: 1 } as const;

export function traceFenwick(a: readonly number[], cmds: readonly Cmd[]): ExecutionTrace<TreeMethodState, TreeMethodResult> {
  if (a.length === 0) throw new Error('Array: enter at least one whole number');
  const n = a.length;
  for (const c of cmds) {
    if (c.op === 'add') { const [i, x] = c.args; if (i < 1 || i > n) throw new Error(`add ${i} ${x}: positions start at 1 and go up to ${n}`); if (Math.abs(x) > MAX_VALUE) throw new RangeError(`add ${i} ${x}: use values from -${MAX_VALUE} to ${MAX_VALUE}`); }
    else if (c.args[0] < 0 || c.args[0] > n) throw new Error(`sum ${c.args[0]}: use a position from 0 to ${n}`);
  }
  const L = { add: at(FEN_CODE, 'for (; i <= n; i += i & -i) t[i] += x'), sum: at(FEN_CODE, 's += t[i]'), ret: at(FEN_CODE, 'return s;') };
  const w = new World(); w.hasTree = false;
  const t: number[] = new Array<number>(n + 1).fill(0);
  const arr: number[] = new Array<number>(n + 1).fill(0);
  const low = (i: number) => i & -i;
  const bin = (i: number) => i.toString(2);
  const cover = (i: number) => (low(i) === 1 ? `${i}` : `${i - low(i) + 1}..${i}`);
  const view = (hot: Record<number, CellTone> = {}, ptr: Record<number, string> = {}, arrHot: Record<number, CellTone> = {}): Strip[] => [
    strip('Array a (position 1 to n)', ['', ...arr.slice(1)], { 0: 'dim', ...arrHot }),
    strip('Tree t (t[i] is the sum of the positions it covers)', ['', ...t.slice(1)], { 0: 'dim', ...hot }, ptr),
    strip('t[i] covers positions', ['', ...t.slice(1).map((_, k) => cover(k + 1))], { 0: 'dim' }),
  ];
  const facts = (): Fact[] => [{ label: 'n', value: String(n) }];
  w.snap(undefined, 'Start with a tree of zeros', `A Fenwick tree (binary indexed tree) keeps n sums. t[i] holds the sum of the last lowbit(i) positions ending at i, where lowbit(i) is the lowest 1 bit of i. For example t[6] covers 5..6 and t[8] covers 1..8. Updates and prefix sums both walk about log n cells.`, { strips: view(), facts: facts() });
  const add = (i0: number, x: number, show: boolean) => {
    arr[i0] += x;
    let i = i0;
    for (; i <= n; i += low(i)) {
      t[i] += x;
      if (show) w.snap(L.add, `t[${i}] += ${x}`, `Position ${i0} lies inside the range that t[${i}] covers (${cover(i)}), so t[${i}] changes by ${x}. Next position: ${i} + lowbit(${i}) = ${i} + ${low(i)} = ${i + low(i)}${i + low(i) > n ? ', which is past the end, so stop' : ''}. (${bin(i)}₂ + ${bin(low(i))}₂)`, { strips: view({ [i]: 'active' }, { [i]: 'i' }, { [i0]: 'active' }), facts: facts() });
    }
  };
  a.forEach((v, k) => add(k + 1, v, false));
  w.snap(L.add, `Built from ${a.join(', ')}`, `Each item was added with add(position, value). Row 3 shows which positions each cell of t covers. t[8], for example, would hold the sum of all of 1..8 when n is 8 or more.`, { strips: view(), facts: facts() });
  const output: string[] = [];
  for (const c of cmds) {
    if (c.op === 'add') {
      const [i0, x] = c.args;
      w.snap(at(FEN_CODE, 'void add('), `add ${i0} ${x}`, `Add ${x} to position ${i0}. Starting at i = ${i0}, add to t[i] and jump i += lowbit(i) until i passes n.`, { strips: view({}, {}, { [i0]: 'active' }), facts: facts() });
      add(i0, x, true);
      w.snap(L.add, 'add finished', `Every cell whose range includes position ${i0} was updated.`, { strips: view({}, {}, { [i0]: 'done' }), facts: facts() });
    } else {
      const i0 = c.args[0];
      w.snap(at(FEN_CODE, 'int sum('), `sum ${i0}`, `Find the sum of positions 1 to ${i0}. Starting at i = ${i0}, add t[i] and jump i -= lowbit(i) (clear the lowest 1 bit) until i reaches 0.`, { strips: view(), facts: facts() });
      let s = 0; let i = i0;
      const used: Record<number, CellTone> = {};
      for (; i > 0; i -= low(i)) {
        s += t[i]; used[i] = 'done';
        w.snap(L.sum, `s += t[${i}] = ${t[i]}, so s = ${s}`, `t[${i}] covers positions ${cover(i)}, worth ${t[i]}. Next: ${i} − lowbit(${i}) = ${i} − ${low(i)} = ${i - low(i)}. (${bin(i)}₂ with the lowest 1 cleared)`, { strips: view({ ...used, [i]: 'active' }, { [i]: 'i' }), facts: [...facts(), { label: 'Sum so far', value: String(s) }] });
      }
      output.push(String(s)); w.output.push(String(s));
      w.snap(L.ret, `sum ${i0} = ${s}`, `i reached 0, so the prefix sum of positions 1 to ${i0} is ${s}, from ${plural(Object.keys(used).length, 'cell')} instead of ${i0} items.`, { strips: view(used), facts: [...facts(), { label: 'Result', value: String(s) }] });
    }
  }
  w.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run. The array is now ${arr.slice(1).join(', ')}.`, { strips: view(), facts: facts(), end: true });
  return { steps: w.steps, result: { answer: `Array: ${arr.slice(1).join(', ')}${output.length ? `. Prefix sums: ${output.join(', ')}` : ''}`, final: arr.slice(1).map(String), output } };
}

/* -------------------------------------------------------------- registry */

export interface TreeMethodInfo {
  id: TreeMethodId; name: string; code: readonly string[];
  label: string; hint: string; extraLabel?: string; extraHint?: string; commandsLabel?: string;
  time: string; summary: string; rule: string; shortcut: string; mistake: string;
}
export const TREE_METHODS: Record<TreeMethodId, TreeMethodInfo> = {
  'bst-to-avl': { id: 'bst-to-avl', name: 'BST to AVL tree', code: BST2AVL_CODE, label: 'Insertion order', hint: `up to ${MAX_TREE} different whole numbers, inserted left to right`, time: 'O(n) time and O(n) space',
    summary: 'Turn any binary search tree into a balanced AVL tree: read the values in sorted order, then rebuild with the middle value as the root.',
    rule: 'An in-order walk lists a BST in sorted order. build(lo, hi) picks the middle of the range as the root and builds the left and right halves the same way. Sizes differ by at most 1 on every side, so heights differ by at most 1.',
    shortcut: 'A sorted insertion order gives a stick (height n). After the conversion the height is about log₂ n. This is O(n); inserting the values one by one into an AVL tree costs O(n log n).', mistake: 'The middle must be chosen for every sub-range, not only the first one, or only the top of the tree is balanced.' },
  'avl-delete': { id: 'avl-delete', name: 'AVL delete', code: AVLDEL_CODE, label: 'Tree values', hint: `up to ${MAX_TREE} different whole numbers, built by AVL inserts`, extraLabel: 'Delete', extraHint: 'values, in order', time: 'O(log n) per delete',
    summary: 'Remove a value from an AVL tree, then repair the balance on the way back up with rotations. Unlike insert, a delete can need a rotation at several levels.',
    rule: 'Delete like a plain BST (a node with two children takes its in-order successor\'s value). Then on the way back up recompute heights and, wherever the balance is beyond ±1, rotate: LL and RR need one rotation, LR and RL need two.',
    shortcut: 'Use the taller child\'s balance to choose the case. When that child is perfectly balanced (balance 0), one rotation is enough.', mistake: 'After a rotation the parents above still need checking, because the subtree may have become shorter.' },
  segment: { id: 'segment', name: 'Segment tree', code: SEG_CODE, label: 'Array', hint: `up to ${MAX_ARRAY} whole numbers`, extraLabel: 'Commands', extraHint: `up to ${MAX_COMMANDS}: sum l r, set i x (positions start at 0)`, time: 'O(n) build, O(log n) query and update',
    summary: 'A tree of range sums. Any range sum is made from about 2 log n stored nodes, and changing one item only touches the nodes above it.',
    rule: 'Each node stores the sum of its range. A query uses a node whole if it is inside the range, skips it if it is outside, and splits it if it overlaps. An update changes the leaf and recomputes its ancestors.',
    shortcut: 'Compared with adding items one by one, a query costs O(log n) instead of O(n), and unlike prefix sums, updates are cheap too.', mistake: 'Allocate 4n cells for the array version, and remember positions in the C++ array start at v = 1 for the root.' },
  fenwick: { id: 'fenwick', name: 'Fenwick tree', code: FEN_CODE, label: 'Array', hint: `up to ${MAX_FEN} whole numbers`, extraLabel: 'Commands', extraHint: `up to ${MAX_COMMANDS}: add i x, sum i (positions start at 1)`, time: 'O(log n) per add and per sum',
    summary: 'A compact array that gives prefix sums and point updates in O(log n), using the binary form of the index.',
    rule: 'lowbit(i) = i & −i. add: i += lowbit(i) until past n. sum: i −= lowbit(i) until 0. t[i] covers the lowbit(i) positions that end at i.',
    shortcut: 'No pointers and only n + 1 numbers, so it is shorter and faster to write than a segment tree when you only need prefix sums.', mistake: 'It is 1-indexed. Position 0 does not exist, because lowbit(0) is 0 and the loops would never end.' },
};
export const TREE_METHOD_IDS = Object.keys(TREE_METHODS) as TreeMethodId[];

export function traceTreeMethod(id: TreeMethodId, text: string, extra: string): ExecutionTrace<TreeMethodState, TreeMethodResult> {
  switch (id) {
    case 'bst-to-avl': return traceBstToAvl(parseDistinct(text, 'Insertion order', MAX_TREE));
    case 'avl-delete': return traceAvlDelete(parseDistinct(text, 'Tree values', MAX_TREE), parseDistinct(extra, 'Delete', 4));
    case 'segment': return traceSegment(parseDistinct(text, 'Array', MAX_ARRAY), parseCmds(extra, SEG_OPS, 'sum 1 3, set 2 9', 0, 0, 'segment'));
    case 'fenwick': return traceFenwick(parseDistinct(text, 'Array', MAX_FEN), parseCmds(extra, FEN_OPS, 'add 3 5, sum 4', 1, 1, 'fenwick'));
    default: throw new RangeError(`Unknown method: ${String(id)}`);
  }
}
