import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Binary trees: the four traversals, and on a binary search tree: search, insert, delete, plus AVL insertion with rotations.
 * Pure TypeScript. The recursive algorithms are written as recursive functions, like the C++ listings, so the order of the steps
 * is the order in which the real code runs.
 *
 * Conventions (stated on the page too):
 *  - the tree is built by inserting the values in the order written, with no rebalancing (except the AVL algorithm);
 *  - values are whole numbers from -99 to 99, at most 12, and duplicates are not allowed;
 *  - deleting a node with two children copies the smallest value of its right subtree (the in-order successor) into it;
 *  - AVL: heights count nodes (a leaf has height 1), balance = height(left) - height(right).
 */
export const MAX_NODES = 12;
export const MAX_VALUE = 99;

export type TreeId = 'inorder' | 'preorder' | 'postorder' | 'levelorder' | 'search' | 'insert' | 'delete' | 'avl';
export const ALGORITHM_IDS: readonly TreeId[] = ['inorder', 'preorder', 'postorder', 'levelorder', 'search', 'insert', 'delete', 'avl'];

export type TreeTone = 'idle' | 'visited' | 'found' | 'new' | 'removed' | 'unbalanced';

export interface TreeState {
  /** Value of each node, by node id (ids are in the order the values were written). */
  values: number[];
  left: (number | null)[];
  right: (number | null)[];
  /** Height of each node (a leaf is 1). Only meaningful for AVL. */
  h: number[];
  root: number | null;
  tone: TreeTone[];
  /** The recursion path (outermost call first), or the nodes waiting in the queue for level order. */
  stack: number[];
  /** Nodes in the order they were output. */
  out: number[];
  current: number | null;
  compares: number;
  rotations: number;
  showHeights: boolean;
  status: 'running' | 'done';
}

export interface TreeSnapshot { value: number; h: number; left: TreeSnapshot | null; right: TreeSnapshot | null }
export interface TreeResult {
  /** traversals: the output. search: the values compared. Otherwise empty. */
  order: number[];
  found: boolean;
  compares: number;
  rotations: number;
  tree: TreeSnapshot | null;
}

// ---------------------------------------------------------------------------------------------
// C++ listings. Line numbers are found by searching the text, so they cannot drift from the code.

const lineOf = (code: readonly string[], text: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) {
    if (code[i].includes(text) && ++seen === nth) return i + 1;
  }
  throw new Error(`listing has no line ${nth} containing "${text}"`);
};

const NODE = 'struct Node { int val; Node *left, *right; };';

export const INORDER_CODE: readonly string[] = [
  NODE,
  '',
  'void inorder(Node* t, vector<int>& out) {',
  '    if (!t) return;',
  '    inorder(t->left, out);',
  '    out.push_back(t->val);',
  '    inorder(t->right, out);',
  '}',
];

export const PREORDER_CODE: readonly string[] = [
  NODE,
  '',
  'void preorder(Node* t, vector<int>& out) {',
  '    if (!t) return;',
  '    out.push_back(t->val);',
  '    preorder(t->left, out);',
  '    preorder(t->right, out);',
  '}',
];

export const POSTORDER_CODE: readonly string[] = [
  NODE,
  '',
  'void postorder(Node* t, vector<int>& out) {',
  '    if (!t) return;',
  '    postorder(t->left, out);',
  '    postorder(t->right, out);',
  '    out.push_back(t->val);',
  '}',
];

export const LEVELORDER_CODE: readonly string[] = [
  NODE,
  '',
  'vector<int> levelOrder(Node* root) {',
  '    vector<int> out;',
  '    if (!root) return out;',
  '    queue<Node*> q;',
  '    q.push(root);',
  '    while (!q.empty()) {',
  '        Node* t = q.front();',
  '        q.pop();',
  '        out.push_back(t->val);',
  '        if (t->left) q.push(t->left);',
  '        if (t->right) q.push(t->right);',
  '    }',
  '    return out;',
  '}',
];

export const SEARCH_CODE: readonly string[] = [
  NODE,
  '',
  'Node* search(Node* t, int x) {',
  '    while (t && t->val != x)',
  '        t = x < t->val ? t->left : t->right;',
  '    return t;',
  '}',
];

export const INSERT_CODE: readonly string[] = [
  NODE,
  '',
  'Node* insert(Node* t, int x) {',
  '    if (!t) return new Node{x, nullptr, nullptr};',
  '    if (x < t->val) t->left = insert(t->left, x);',
  '    else if (x > t->val) t->right = insert(t->right, x);',
  '    return t;',
  '}',
];

export const DELETE_CODE: readonly string[] = [
  NODE,
  '',
  'Node* minNode(Node* t) {',
  '    while (t->left) t = t->left;',
  '    return t;',
  '}',
  '',
  'Node* removeNode(Node* t, int x) {',
  '    if (!t) return nullptr;',
  '    if (x < t->val) t->left = removeNode(t->left, x);',
  '    else if (x > t->val) t->right = removeNode(t->right, x);',
  '    else {',
  '        if (!t->left) {',
  '            Node* r = t->right;',
  '            delete t;',
  '            return r;',
  '        }',
  '        if (!t->right) {',
  '            Node* l = t->left;',
  '            delete t;',
  '            return l;',
  '        }',
  '        Node* m = minNode(t->right);',
  '        t->val = m->val;',
  '        t->right = removeNode(t->right, m->val);',
  '    }',
  '    return t;',
  '}',
];

export const AVL_CODE: readonly string[] = [
  'struct Node { int val; Node *left, *right; int h; };',
  '',
  'int height(Node* t) { return t ? t->h : 0; }',
  '',
  'void update(Node* t) {',
  '    t->h = 1 + max(height(t->left), height(t->right));',
  '}',
  '',
  'Node* rotateRight(Node* y) {',
  '    Node* x = y->left;',
  '    y->left = x->right;',
  '    x->right = y;',
  '    update(y);',
  '    update(x);',
  '    return x;',
  '}',
  '',
  'Node* rotateLeft(Node* x) {',
  '    Node* y = x->right;',
  '    x->right = y->left;',
  '    y->left = x;',
  '    update(x);',
  '    update(y);',
  '    return y;',
  '}',
  '',
  'Node* insert(Node* t, int v) {',
  '    if (!t) return new Node{v, nullptr, nullptr, 1};',
  '    if (v < t->val) t->left = insert(t->left, v);',
  '    else if (v > t->val) t->right = insert(t->right, v);',
  '    else return t;',
  '    update(t);',
  '    int b = height(t->left) - height(t->right);',
  '    if (b > 1 && v < t->left->val) return rotateRight(t);',
  '    if (b < -1 && v > t->right->val) return rotateLeft(t);',
  '    if (b > 1) {',
  '        t->left = rotateLeft(t->left);',
  '        return rotateRight(t);',
  '    }',
  '    if (b < -1) {',
  '        t->right = rotateRight(t->right);',
  '        return rotateLeft(t);',
  '    }',
  '    return t;',
  '}',
];

export const LINES = {
  inorder: { call: lineOf(INORDER_CODE, 'void inorder('), check: lineOf(INORDER_CODE, 'if (!t) return;'), visit: lineOf(INORDER_CODE, 'out.push_back(t->val);') },
  preorder: { call: lineOf(PREORDER_CODE, 'void preorder('), check: lineOf(PREORDER_CODE, 'if (!t) return;'), visit: lineOf(PREORDER_CODE, 'out.push_back(t->val);') },
  postorder: { call: lineOf(POSTORDER_CODE, 'void postorder('), check: lineOf(POSTORDER_CODE, 'if (!t) return;'), visit: lineOf(POSTORDER_CODE, 'out.push_back(t->val);') },
  levelorder: {
    call: lineOf(LEVELORDER_CODE, 'vector<int> levelOrder('),
    empty: lineOf(LEVELORDER_CODE, 'if (!root) return out;'),
    start: lineOf(LEVELORDER_CODE, 'q.push(root);'),
    loop: lineOf(LEVELORDER_CODE, 'while (!q.empty()) {'),
    take: lineOf(LEVELORDER_CODE, 'Node* t = q.front();'),
    visit: lineOf(LEVELORDER_CODE, 'out.push_back(t->val);'),
    pushLeft: lineOf(LEVELORDER_CODE, 'if (t->left) q.push(t->left);'),
    pushRight: lineOf(LEVELORDER_CODE, 'if (t->right) q.push(t->right);'),
    done: lineOf(LEVELORDER_CODE, 'return out;'),
  },
  search: {
    call: lineOf(SEARCH_CODE, 'Node* search('),
    check: lineOf(SEARCH_CODE, 'while (t && t->val != x)'),
    move: lineOf(SEARCH_CODE, 't = x < t->val ? t->left : t->right;'),
    done: lineOf(SEARCH_CODE, 'return t;'),
  },
  insert: {
    call: lineOf(INSERT_CODE, 'Node* insert('),
    create: lineOf(INSERT_CODE, 'if (!t) return new Node'),
    left: lineOf(INSERT_CODE, 'if (x < t->val)'),
    right: lineOf(INSERT_CODE, 'else if (x > t->val)'),
    done: lineOf(INSERT_CODE, 'return t;'),
  },
  delete: {
    call: lineOf(DELETE_CODE, 'Node* removeNode('),
    empty: lineOf(DELETE_CODE, 'if (!t) return nullptr;'),
    left: lineOf(DELETE_CODE, 'if (x < t->val)'),
    right: lineOf(DELETE_CODE, 'else if (x > t->val)'),
    noLeft: lineOf(DELETE_CODE, 'if (!t->left) {'),
    noLeftDelete: lineOf(DELETE_CODE, 'delete t;', 1),
    noRight: lineOf(DELETE_CODE, 'if (!t->right) {'),
    noRightDelete: lineOf(DELETE_CODE, 'delete t;', 2),
    successor: lineOf(DELETE_CODE, 'Node* m = minNode(t->right);'),
    copy: lineOf(DELETE_CODE, 't->val = m->val;'),
    recurse: lineOf(DELETE_CODE, 't->right = removeNode(t->right, m->val);'),
    done: lineOf(DELETE_CODE, '    return t;', 2),
  },
  avl: {
    call: lineOf(AVL_CODE, 'Node* insert('),
    create: lineOf(AVL_CODE, 'if (!t) return new Node'),
    left: lineOf(AVL_CODE, 'if (v < t->val)'),
    right: lineOf(AVL_CODE, 'else if (v > t->val)'),
    update: lineOf(AVL_CODE, '    update(t);'),
    balance: lineOf(AVL_CODE, 'int b = height(t->left) - height(t->right);'),
    caseLL: lineOf(AVL_CODE, 'if (b > 1 && v < t->left->val)'),
    caseRR: lineOf(AVL_CODE, 'if (b < -1 && v > t->right->val)'),
    caseLR: lineOf(AVL_CODE, '    if (b > 1) {'),
    lrFirst: lineOf(AVL_CODE, 't->left = rotateLeft(t->left);'),
    lrSecond: lineOf(AVL_CODE, '        return rotateRight(t);'),
    caseRL: lineOf(AVL_CODE, '    if (b < -1) {'),
    rlFirst: lineOf(AVL_CODE, 't->right = rotateRight(t->right);'),
    rlSecond: lineOf(AVL_CODE, '        return rotateLeft(t);'),
    rotatedRight: lineOf(AVL_CODE, 'return x;'),
    rotatedLeft: lineOf(AVL_CODE, 'return y;'),
    done: lineOf(AVL_CODE, '    return t;'),
  },
} as const;

// ---------------------------------------------------------------------------------------------
// Parsing

/** Whole numbers from -99 to 99 separated by spaces or commas; no duplicates; an empty text is an empty tree. */
export function parseTreeValues(text: string): number[] {
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  if (tokens.length > MAX_NODES) throw new RangeError(`Please use at most ${MAX_NODES} values`);
  const out: number[] = [];
  for (const t of tokens) {
    if (!/^[+-]?\d+$/.test(t)) throw new Error(`"${t}" is not a whole number`);
    const v = Number(t);
    if (Math.abs(v) > MAX_VALUE) throw new RangeError(`Values must be between -${MAX_VALUE} and ${MAX_VALUE} ("${t}" is not)`);
    if (out.includes(v)) throw new Error(`The value ${v} appears twice. This page does not store duplicate values`);
    out.push(v);
  }
  return out;
}

export function parseTarget(text: string): number {
  const t = text.trim();
  if (!/^[+-]?\d+$/.test(t)) throw new Error('The value must be a whole number');
  const v = Number(t);
  if (Math.abs(v) > MAX_VALUE) throw new RangeError(`The value must be between -${MAX_VALUE} and ${MAX_VALUE}`);
  return v;
}

export const needsTarget = (id: TreeId): boolean => id === 'search' || id === 'delete';

// ---------------------------------------------------------------------------------------------
// Tracing

export function traceTree(id: TreeId, values: readonly number[], target = 0): ExecutionTrace<TreeState, TreeResult> {
  const n = values.length;
  if (n > MAX_NODES) throw new RangeError(`Please use at most ${MAX_NODES} values`);
  const vals = [...values];
  const left: (number | null)[] = Array(n).fill(null);
  const right: (number | null)[] = Array(n).fill(null);
  const h: number[] = Array(n).fill(1);
  let root = null as number | null;
  const tone: TreeTone[] = Array(n).fill('idle');
  let stack: number[] = [];
  const out: number[] = [];
  let current: number | null = null;
  let compares = 0;
  let rotations = 0;
  let found = false;
  const order: number[] = [];
  const steps: ExecutionStep<TreeState>[] = [];

  const snap = (line: number | undefined, action: string, explanation: string, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: {
        values: [...vals], left: [...left], right: [...right], h: [...h], root, tone: [...tone], stack: [...stack], out: [...out],
        current, compares, rotations, showHeights: id === 'avl', status,
      },
    });
  const v = (t: number | null) => (t === null ? 'null' : String(vals[t]));
  const height = (t: number | null) => (t === null ? 0 : h[t]);

  // The tree the algorithm starts from, built by plain insertion (the same rule as the insert algorithm).
  const buildSilently = () => {
    for (let i = 0; i < n; i++) {
      if (root === null) { root = i; continue; }
      let t = root;
      for (;;) {
        const side = vals[i] < vals[t] ? left : right;
        if (side[t] === null) { side[t] = i; break; }
        t = side[t]!;
      }
    }
  };
  const snapshot = (t: number | null): TreeSnapshot | null => {
    if (t === null) return null;
    const hh = (x: number | null): number => (x === null ? 0 : 1 + Math.max(hh(left[x]), hh(right[x])));
    return { value: vals[t], h: hh(t), left: snapshot(left[t]), right: snapshot(right[t]) };
  };
  const finish = (): ExecutionTrace<TreeState, TreeResult> => ({
    steps,
    result: { order: [...order], found, compares, rotations, tree: snapshot(root) },
  });

  // ------------------------------------------------------------------ the three recursive traversals
  if (id === 'inorder' || id === 'preorder' || id === 'postorder') {
    buildSilently();
    const L = LINES[id];
    const kind = id === 'inorder' ? 'in-order (left, node, right)' : id === 'preorder' ? 'pre-order (node, left, right)' : 'post-order (left, right, node)';
    snap(L.call, 'The tree', `We will visit every node in ${kind} order. Each call of the function handles one node and calls itself on its children.`);
    const visit = (t: number) => {
      out.push(t);
      order.push(vals[t]);
      tone[t] = 'visited';
      current = t;
      snap(L.visit, `Visit ${vals[t]}`, `out.push_back(t->val) writes ${vals[t]} to the output. The output so far is ${order.join(', ')}.`);
    };
    const go = (t: number | null) => {
      if (t === null) {
        snap(L.check, 'null: return', 'There is no node here (t is null), so this call returns at once and the caller carries on.');
        return;
      }
      stack.push(t);
      current = t;
      snap(L.check, `Call on ${vals[t]}`, `t is the node holding ${vals[t]}, which is not null, so the function continues.`);
      if (id === 'preorder') visit(t);
      go(left[t]);
      current = t;
      if (id === 'inorder') visit(t);
      go(right[t]);
      current = t;
      if (id === 'postorder') visit(t);
      stack.pop();
      current = stack.length ? stack[stack.length - 1] : null;
    };
    go(root);
    current = null;
    snap(L.check, 'Done', `The traversal is complete: ${order.length === 0 ? 'the tree is empty' : order.join(', ')}.`, 'done');
    return finish();
  }

  // ------------------------------------------------------------------ level order
  if (id === 'levelorder') {
    buildSilently();
    const L = LINES.levelorder;
    snap(L.call, 'The tree', 'Level order visits the tree one row at a time, from the root down, left to right. A queue remembers which nodes are waiting.');
    if (root === null) {
      snap(L.empty, 'The tree is empty', 'There is no root, so the output is empty.', 'done');
      return finish();
    }
    snap(L.empty, 'The tree is not empty', 'There is a root to start from.');
    stack = [root];
    snap(L.start, `Put the root (${vals[root]}) in the queue`, 'The queue now holds the root.');
    while (stack.length > 0) {
      snap(L.loop, 'The queue is not empty', `${stack.length} node${stack.length === 1 ? ' is' : 's are'} waiting.`);
      const t = stack.shift()!;
      current = t;
      snap(L.take, `Take ${vals[t]} from the front`, `The front of the queue is the node holding ${vals[t]}; it is removed from the queue.`);
      out.push(t);
      order.push(vals[t]);
      tone[t] = 'visited';
      snap(L.visit, `Visit ${vals[t]}`, `The output so far is ${order.join(', ')}.`);
      if (left[t] !== null) {
        stack.push(left[t]!);
        snap(L.pushLeft, `Queue the left child (${vals[left[t]!]})`, 'It goes to the back of the queue, behind the nodes already waiting.');
      }
      if (right[t] !== null) {
        stack.push(right[t]!);
        snap(L.pushRight, `Queue the right child (${vals[right[t]!]})`, 'It also goes to the back of the queue.');
      }
    }
    current = null;
    snap(L.loop, 'The queue is empty', 'Every node has been visited.');
    snap(L.done, 'Done', `Level order: ${order.join(', ')}.`, 'done');
    return finish();
  }

  // ------------------------------------------------------------------ search
  if (id === 'search') {
    buildSilently();
    const L = LINES.search;
    const x = target;
    snap(L.call, `Search for ${x}`, 'Because a binary search tree keeps smaller values on the left and larger on the right, one comparison tells us which half to ignore.');
    let t = root;
    for (;;) {
      current = t;
      if (t === null) {
        snap(L.check, 't is null', `We ran off the bottom of the tree, so ${x} is not in it.`);
        break;
      }
      order.push(vals[t]);
      compares++;
      stack = [...stack, t];
      if (vals[t] === x) {
        tone[t] = 'found';
        found = true;
        snap(L.check, `${vals[t]} equals ${x}`, 'The loop stops because t->val == x. Found it.');
        break;
      }
      snap(L.check, `Compare ${x} with ${vals[t]}`, `${vals[t]} is not ${x}, so the loop continues. ${x} is ${x < vals[t] ? 'smaller, so it can only be in the left subtree' : 'larger, so it can only be in the right subtree'}.`);
      t = x < vals[t] ? left[t] : right[t];
      current = t;
      snap(L.move, `Go ${x < vals[stack[stack.length - 1]] ? 'left' : 'right'}`, t === null ? 'There is no child on that side, so t becomes null.' : `t is now the node holding ${vals[t]}.`);
    }
    snap(L.done, found ? `Found ${x}` : `${x} is not in the tree`, found ? `It took ${compares} comparison${compares === 1 ? '' : 's'}.` : `We made ${compares} comparison${compares === 1 ? '' : 's'}. The function returns null.`, 'done');
    return finish();
  }

  // ------------------------------------------------------------------ insert (plain BST), building the whole tree
  if (id === 'insert') {
    const L = LINES.insert;
    snap(L.call, 'An empty tree', n === 0 ? 'There are no values to insert.' : `We will insert ${vals.join(', ')} one at a time, in this order. The first value becomes the root.`);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < i; k++) if (tone[k] === 'new') tone[k] = 'idle';
      const x = vals[i];
      const rec = (t: number | null, link: (id: number) => void) => {
        if (t === null) {
          link(i);
          tone[i] = 'new';
          current = i;
          snap(L.create, `Create a node for ${x}`, root === i ? `The tree is empty, so ${x} becomes the root.` : `We reached an empty place, so the new node for ${x} goes here.`);
          return;
        }
        stack.push(t);
        current = t;
        compares++;
        if (x < vals[t]) {
          snap(L.left, `${x} < ${vals[t]}: go left`, `${x} is smaller than ${vals[t]}, so it belongs in the left subtree.`);
          rec(left[t], (c) => { left[t] = c; });
        } else {
          snap(L.right, `${x} > ${vals[t]}: go right`, `${x} is larger than ${vals[t]}, so it belongs in the right subtree.`);
          rec(right[t], (c) => { right[t] = c; });
        }
        stack.pop();
      };
      rec(root, (c) => { root = c; });
      stack = [];
    }
    current = null;
    snap(L.done, 'Done', n === 0 ? 'The tree is empty.' : `All ${n} values are in. The tree has height ${heightOf(root, left, right)}.`, 'done');
    return finish();
  }

  // ------------------------------------------------------------------ delete
  if (id === 'delete') {
    buildSilently();
    const L = LINES.delete;
    const x = target;
    snap(L.call, `Delete ${x}`, 'First find the node, then remove it. How it is removed depends on how many children it has.');
    const deleteRec = (t: number | null, y: number): number | null => {
      if (t === null) {
        current = null;
        snap(L.empty, 'null: nothing to delete', `We ran off the bottom of the tree, so ${y} is not in it. Nothing changes.`);
        return null;
      }
      stack.push(t);
      current = t;
      compares++;
      let result: number = t;
      if (y < vals[t]) {
        snap(L.left, `${y} < ${vals[t]}: go left`, `${y} is smaller, so it can only be in the left subtree.`);
        const r = deleteRec(left[t], y);
        if (r !== left[t]) { left[t] = r; current = t; snap(L.left, 'Link the left child', `t->left is assigned the result of the call, so ${vals[t]} now points to ${v(r)}.`); }
      } else if (y > vals[t]) {
        snap(L.right, `${y} > ${vals[t]}: go right`, `${y} is larger, so it can only be in the right subtree.`);
        const r = deleteRec(right[t], y);
        if (r !== right[t]) { right[t] = r; current = t; snap(L.right, 'Link the right child', `t->right is assigned the result of the call, so ${vals[t]} now points to ${v(r)}.`); }
      } else {
        found = true;
        if (left[t] === null) {
          tone[t] = 'removed';
          snap(L.noLeft, `${vals[t]} has no left child`, `The node is replaced by its right child (${v(right[t])}). If that is null, the node was a leaf and simply disappears.`);
          snap(L.noLeftDelete, `Delete ${vals[t]}`, 'The node is freed and the function returns its right child, so the caller can link to it.');
          result = right[t] as number;
        } else if (right[t] === null) {
          tone[t] = 'removed';
          snap(L.noRight, `${vals[t]} has no right child`, `The node is replaced by its left child (${v(left[t])}).`);
          snap(L.noRightDelete, `Delete ${vals[t]}`, 'The node is freed and the function returns its left child, so the caller can link to it.');
          result = left[t] as number;
        } else {
          let m = right[t]!;
          while (left[m] !== null) m = left[m]!;
          tone[m] = 'found';
          snap(L.successor, `Find the successor (${vals[m]})`, `${vals[t]} has two children, so it cannot just disappear. Instead we take the smallest value in its right subtree, ${vals[m]} (the in-order successor), which has no left child.`);
          const old = vals[t];
          vals[t] = vals[m];
          snap(L.copy, `Copy ${vals[m]} into the node`, `The node that held ${old} now holds ${vals[m]}. The tree is still in order, but ${vals[m]} appears twice for a moment.`);
          const r = deleteRec(right[t], vals[m]);
          if (r !== right[t]) { right[t] = r; current = t; snap(L.recurse, 'Link the right child', `The duplicate ${vals[m]} was removed from the right subtree, so t->right is updated.`); }
          tone[m] = 'idle';
        }
      }
      stack.pop();
      current = stack.length ? stack[stack.length - 1] : null;
      return result;
    };
    root = deleteRec(root, x);
    current = null;
    stack = [];
    snap(L.done, found ? `${x} was deleted` : `${x} is not in the tree`, found ? 'The function returns the root of the tree that is left.' : 'The tree is unchanged.', 'done');
    return finish();
  }

  // ------------------------------------------------------------------ AVL insert, building the whole tree
  const L = LINES.avl;
  snap(L.call, 'An empty tree', n === 0 ? 'There are no values to insert.' : `We will insert ${vals.join(', ')} one at a time. After each insert the tree repairs itself so that the two sides of every node differ in height by at most 1.`);
  const update = (t: number) => { h[t] = 1 + Math.max(height(left[t]), height(right[t])); };
  const rotateRight = (y: number): number => {
    const x = left[y]!;
    left[y] = right[x];
    right[x] = y;
    update(y);
    update(x);
    return x;
  };
  const rotateLeft = (x: number): number => {
    const y = right[x]!;
    right[x] = left[y];
    left[y] = x;
    update(x);
    update(y);
    return y;
  };
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) if (tone[k] === 'new') tone[k] = 'idle';
    const x = vals[i];
    const rec = (t: number | null, link: (id: number) => void): number => {
      if (t === null) {
        link(i);
        tone[i] = 'new';
        current = i;
        snap(L.create, `Create a node for ${x}`, root === i ? `The tree is empty, so ${x} becomes the root.` : `We reached an empty place, so the new node for ${x} goes here. Its height is 1.`);
        return i;
      }
      stack.push(t);
      current = t;
      compares++;
      if (x < vals[t]) {
        snap(L.left, `${x} < ${vals[t]}: go left`, `${x} is smaller than ${vals[t]}, so it goes in the left subtree.`);
        left[t] = rec(left[t], (c) => { left[t] = c; });
      } else {
        snap(L.right, `${x} > ${vals[t]}: go right`, `${x} is larger than ${vals[t]}, so it goes in the right subtree.`);
        right[t] = rec(right[t], (c) => { right[t] = c; });
      }
      // The recursive call has returned: repair the tree on the way back up.
      current = t;
      update(t);
      snap(L.update, `Update the height of ${vals[t]}`, `height = 1 + max(${height(left[t])}, ${height(right[t])}) = ${h[t]}.`);
      const b = height(left[t]) - height(right[t]);
      snap(L.balance, `Balance of ${vals[t]} is ${b > 0 ? '+' : ''}${b}`, `Balance = height of left (${height(left[t])}) minus height of right (${height(right[t])}). ${Math.abs(b) <= 1 ? 'It is between -1 and 1, so this node is fine.' : 'It is outside -1 to 1, so this node is out of balance and a rotation is needed.'}`);
      if (Math.abs(b) <= 1) {
        stack.pop();
        current = stack.length ? stack[stack.length - 1] : null;
        return t;
      }
      tone[t] = 'unbalanced';
      let top: number;
      if (b > 1 && x < vals[left[t]!]) {
        snap(L.caseLL, 'Left-left case: rotate right', `The new value went into the left subtree of the left child, so the left side is too tall in a straight line. One right rotation around ${vals[t]} fixes it.`);
        top = rotateRight(t);
        rotations++;
        tone[t] = 'idle';
        link(top);
        current = top;
        snap(L.rotatedRight, `${vals[top]} is the new top`, `The left child ${vals[top]} moved up, ${vals[t]} became its right child, and the heights were recomputed.`);
      } else if (b < -1 && x > vals[right[t]!]) {
        snap(L.caseRR, 'Right-right case: rotate left', `The new value went into the right subtree of the right child, so the right side is too tall in a straight line. One left rotation around ${vals[t]} fixes it.`);
        top = rotateLeft(t);
        rotations++;
        tone[t] = 'idle';
        link(top);
        current = top;
        snap(L.rotatedLeft, `${vals[top]} is the new top`, `The right child ${vals[top]} moved up, ${vals[t]} became its left child, and the heights were recomputed.`);
      } else if (b > 1) {
        snap(L.caseLR, 'Left-right case: two rotations', `The new value went into the right subtree of the left child, so the left side bends. First rotate the left child to the left to straighten it, then rotate ${vals[t]} to the right.`);
        const child = left[t]!;
        const nc = rotateLeft(child);
        left[t] = nc;
        rotations++;
        snap(L.lrFirst, `Rotate ${vals[child]} left`, `The left child is rotated left, so ${vals[nc]} moves up. Now the left side is a straight line.`);
        snap(L.lrSecond, `Rotate ${vals[t]} right`, `Now the case is left-left: one right rotation around ${vals[t]}.`);
        top = rotateRight(t);
        rotations++;
        tone[t] = 'idle';
        link(top);
        current = top;
        snap(L.rotatedRight, `${vals[top]} is the new top`, `${vals[top]} moved up to the top of this subtree and the heights were recomputed.`);
      } else {
        snap(L.caseRL, 'Right-left case: two rotations', `The new value went into the left subtree of the right child, so the right side bends. First rotate the right child to the right to straighten it, then rotate ${vals[t]} to the left.`);
        const child = right[t]!;
        const nc = rotateRight(child);
        right[t] = nc;
        rotations++;
        snap(L.rlFirst, `Rotate ${vals[child]} right`, `The right child is rotated right, so ${vals[nc]} moves up. Now the right side is a straight line.`);
        snap(L.rlSecond, `Rotate ${vals[t]} left`, `Now the case is right-right: one left rotation around ${vals[t]}.`);
        top = rotateLeft(t);
        rotations++;
        tone[t] = 'idle';
        link(top);
        current = top;
        snap(L.rotatedLeft, `${vals[top]} is the new top`, `${vals[top]} moved up to the top of this subtree and the heights were recomputed.`);
      }
      stack.pop();
      current = stack.length ? stack[stack.length - 1] : null;
      return top;
    };
    root = rec(root, (c) => { root = c; });
    stack = [];
  }
  current = null;
  snap(L.done, 'Done', n === 0 ? 'The tree is empty.' : `All ${n} values are in. The tree has height ${root === null ? 0 : h[root]} and needed ${rotations} rotation${rotations === 1 ? '' : 's'}.`, 'done');
  return finish();
}

function heightOf(t: number | null, left: readonly (number | null)[], right: readonly (number | null)[]): number {
  return t === null ? 0 : 1 + Math.max(heightOf(left[t], left, right), heightOf(right[t], left, right));
}

// ---------------------------------------------------------------------------------------------
// Text for the answer line and the registry

const list = (xs: readonly number[]) => (xs.length === 0 ? 'empty tree' : xs.join(', '));
export const treeHeight = (t: TreeSnapshot | null): number => (t === null ? 0 : 1 + Math.max(treeHeight(t.left), treeHeight(t.right)));
export const treeSize = (t: TreeSnapshot | null): number => (t === null ? 0 : 1 + treeSize(t.left) + treeSize(t.right));
export const inorderValues = (t: TreeSnapshot | null): number[] => (t === null ? [] : [...inorderValues(t.left), t.value, ...inorderValues(t.right)]);

export function describeTree(id: TreeId, r: TreeResult, target: number): string {
  switch (id) {
    case 'inorder': return `In-order: ${list(r.order)}`;
    case 'preorder': return `Pre-order: ${list(r.order)}`;
    case 'postorder': return `Post-order: ${list(r.order)}`;
    case 'levelorder': return `Level order: ${list(r.order)}`;
    case 'search': return r.found ? `Found ${target} after ${r.compares} comparison${r.compares === 1 ? '' : 's'}` : `${target} is not in the tree (${r.compares} comparison${r.compares === 1 ? '' : 's'})`;
    case 'insert': return `Tree with ${treeSize(r.tree)} node${treeSize(r.tree) === 1 ? '' : 's'} and height ${treeHeight(r.tree)}`;
    case 'delete': return r.found ? `Deleted ${target}. In-order after: ${list(inorderValues(r.tree))}` : `${target} is not in the tree. The tree is unchanged`;
    case 'avl': return `AVL tree with ${treeSize(r.tree)} node${treeSize(r.tree) === 1 ? '' : 's'}, height ${treeHeight(r.tree)}, ${r.rotations} rotation${r.rotations === 1 ? '' : 's'}`;
  }
}

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  code: readonly string[];
  usesTarget: boolean;
}

export const ALGORITHMS: Record<TreeId, AlgorithmInfo> = {
  inorder: {
    name: 'In-order',
    summary: 'Visits the left subtree, then the node, then the right subtree.',
    rule: 'Left, node, right. On a binary search tree this visits the values in increasing order.',
    shortcut: 'Imagine squashing the tree flat: in-order reads the nodes from left to right.',
    mistake: 'Writing the node first or last. That is pre-order or post-order.',
    time: 'O(n) time, O(h) stack space for a tree of height h',
    code: INORDER_CODE,
    usesTarget: false,
  },
  preorder: {
    name: 'Pre-order',
    summary: 'Visits the node first, then the left subtree, then the right subtree.',
    rule: 'Node, left, right. The first value is always the root.',
    shortcut: 'Pre-order is how you copy a tree: the parent is always written before its children.',
    mistake: 'Visiting the right subtree before the left one.',
    time: 'O(n) time, O(h) stack space',
    code: PREORDER_CODE,
    usesTarget: false,
  },
  postorder: {
    name: 'Post-order',
    summary: 'Visits the left subtree, then the right subtree, then the node.',
    rule: 'Left, right, node. The last value is always the root.',
    shortcut: 'Children come before their parent, which is how you delete a tree safely.',
    mistake: 'Mixing it up with in-order. Post-order puts the node last, not in the middle.',
    time: 'O(n) time, O(h) stack space',
    code: POSTORDER_CODE,
    usesTarget: false,
  },
  levelorder: {
    name: 'Level order',
    summary: 'Visits the tree one row at a time, from the root down, using a queue.',
    rule: 'Take a node from the front of the queue, visit it, and put its children at the back.',
    shortcut: 'It is breadth-first search on a tree.',
    mistake: 'Using a stack instead of a queue. That gives a depth-first order.',
    time: 'O(n) time, O(w) space for a tree of width w',
    code: LEVELORDER_CODE,
    usesTarget: false,
  },
  search: {
    name: 'BST search',
    summary: 'Finds a value in a binary search tree by going left or right at each node.',
    rule: 'If x is smaller than the node go left, if larger go right, and stop when you find x or reach null.',
    shortcut: 'Every comparison throws away one whole subtree.',
    mistake: 'Searching both subtrees. In a search tree only one side can contain the value.',
    time: 'O(h): O(log n) for a balanced tree, O(n) for a tree that is a straight line',
    code: SEARCH_CODE,
    usesTarget: true,
  },
  insert: {
    name: 'BST insert',
    summary: 'Builds a binary search tree by inserting the values in the order written, without rebalancing.',
    rule: 'Go left if the new value is smaller and right if it is larger, until you reach an empty place. Put the new node there.',
    shortcut: 'New nodes are always added as leaves, so earlier nodes never move.',
    mistake: 'Inserting sorted values. The tree becomes a straight line, and every operation is then slow.',
    time: 'O(h) per insert',
    code: INSERT_CODE,
    usesTarget: false,
  },
  delete: {
    name: 'BST delete',
    summary: 'Removes a value from a binary search tree and keeps the tree in order.',
    rule: 'A leaf just disappears. A node with one child is replaced by that child. A node with two children takes the value of its in-order successor (the smallest value on its right), and that successor is removed instead.',
    shortcut: 'The successor never has a left child, so removing it is one of the easy cases.',
    mistake: 'Removing a node with two children by deleting its whole subtree.',
    time: 'O(h)',
    code: DELETE_CODE,
    usesTarget: true,
  },
  avl: {
    name: 'AVL insert',
    summary: 'Builds a binary search tree that repairs itself with rotations, so it never becomes lopsided.',
    rule: 'After each insert, on the way back up, recompute heights. If a node has balance above 1 or below -1, rotate: one rotation for a straight line (left-left, right-right), two for a bend (left-right, right-left).',
    shortcut: 'A rotation keeps the in-order sequence unchanged. It only changes the shape.',
    mistake: 'Using a single rotation for a bend. A left-right case needs two rotations.',
    time: 'O(log n) per insert, because the height is always O(log n)',
    code: AVL_CODE,
    usesTarget: false,
  },
};
