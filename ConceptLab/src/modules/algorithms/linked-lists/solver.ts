import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Singly linked lists: insert, delete, reverse, middle (slow and fast pointers), cycle detection (Floyd) and merge of two sorted lists.
 * Pure TypeScript. Every node has a fixed id, and the trace records the real `next` pointers after each step, so the
 * picture can show arrows being rewired exactly as the C++ code does it.
 *
 * Conventions (stated on the page too):
 *  - values are whole numbers from -99 to 99; a list holds at most 10 nodes (merge: 8 in each list);
 *  - positions are counted from 0;
 *  - delete removes the first node that holds the value; merge takes from the first list when values are equal;
 *  - for an even length the middle is the second of the two middle nodes.
 */
export const MAX_LIST = 10;
export const MAX_MERGE = 8;
export const MAX_VALUE = 99;

export type ListId = 'insert' | 'delete' | 'reverse' | 'middle' | 'cycle' | 'merge';
export const ALGORITHM_IDS: readonly ListId[] = ['insert', 'delete', 'reverse', 'middle', 'cycle', 'merge'];

export type ListTone = 'idle' | 'new' | 'found' | 'done' | 'removed';
export interface ListPtr { name: string; at: number | null }

export interface ListState {
  /** Value of each node, by node id. */
  values: number[];
  /** `next` pointer of each node, by node id (null = nullptr). */
  next: (number | null)[];
  /** Where each node is drawn: one array of node ids per row. */
  rows: number[][];
  rowLabels: string[];
  tone: ListTone[];
  /** Named pointers (head, cur, slow ...) in the order they are shown. */
  ptrs: ListPtr[];
  moves: number;
  status: 'running' | 'done';
}

export interface ListResult {
  /** The list reached from the final head, in order (a cycle is followed once round). */
  values: number[];
  /** Middle node, or start of the cycle, as a position in the original list (null when there is none). */
  index: number | null;
  /** delete: a node was removed. cycle: a cycle exists. */
  flag: boolean;
  moves: number;
}

export interface ListInput {
  values: number[];
  second: number[];
  /** insert and delete: the value. */
  value: number;
  /** insert: the position, 0 to length. */
  pos: number;
  /** cycle: the position the last node points back to, or null for no cycle. */
  cycleAt: number | null;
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

export const INSERT_CODE: readonly string[] = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* insertAt(Node* head, int pos, int val) {',
  '    Node* node = new Node{val, nullptr};',
  '    if (pos == 0) {',
  '        node->next = head;',
  '        return node;',
  '    }',
  '    Node* cur = head;',
  '    for (int i = 0; i < pos - 1; i++)',
  '        cur = cur->next;',
  '    node->next = cur->next;',
  '    cur->next = node;',
  '    return head;',
  '}',
];

export const DELETE_CODE: readonly string[] = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* removeValue(Node* head, int val) {',
  '    if (!head) return head;',
  '    if (head->val == val) {',
  '        Node* old = head;',
  '        head = head->next;',
  '        delete old;',
  '        return head;',
  '    }',
  '    Node* cur = head;',
  '    while (cur->next && cur->next->val != val)',
  '        cur = cur->next;',
  '    if (cur->next) {',
  '        Node* old = cur->next;',
  '        cur->next = old->next;',
  '        delete old;',
  '    }',
  '    return head;',
  '}',
];

export const REVERSE_CODE: readonly string[] = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* reverseList(Node* head) {',
  '    Node* prev = nullptr;',
  '    Node* cur = head;',
  '    while (cur) {',
  '        Node* next = cur->next;',
  '        cur->next = prev;',
  '        prev = cur;',
  '        cur = next;',
  '    }',
  '    return prev;',
  '}',
];

export const MIDDLE_CODE: readonly string[] = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* middle(Node* head) {',
  '    Node* slow = head;',
  '    Node* fast = head;',
  '    while (fast && fast->next) {',
  '        slow = slow->next;',
  '        fast = fast->next->next;',
  '    }',
  '    return slow;',
  '}',
];

export const CYCLE_CODE: readonly string[] = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* cycleStart(Node* head) {',
  '    Node* slow = head;',
  '    Node* fast = head;',
  '    while (fast && fast->next) {',
  '        slow = slow->next;',
  '        fast = fast->next->next;',
  '        if (slow == fast) {',
  '            slow = head;',
  '            while (slow != fast) {',
  '                slow = slow->next;',
  '                fast = fast->next;',
  '            }',
  '            return slow;',
  '        }',
  '    }',
  '    return nullptr;',
  '}',
];

export const MERGE_CODE: readonly string[] = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* mergeLists(Node* a, Node* b) {',
  '    if (!a) return b;',
  '    if (!b) return a;',
  '    Node* head;',
  '    if (a->val <= b->val) {',
  '        head = a;',
  '        a = a->next;',
  '    } else {',
  '        head = b;',
  '        b = b->next;',
  '    }',
  '    Node* tail = head;',
  '    while (a && b) {',
  '        if (a->val <= b->val) {',
  '            tail->next = a;',
  '            a = a->next;',
  '        } else {',
  '            tail->next = b;',
  '            b = b->next;',
  '        }',
  '        tail = tail->next;',
  '    }',
  '    tail->next = a ? a : b;',
  '    return head;',
  '}',
];

export const LINES = {
  insert: {
    call: lineOf(INSERT_CODE, 'Node* insertAt('),
    make: lineOf(INSERT_CODE, 'Node* node = new Node'),
    atHead: lineOf(INSERT_CODE, 'if (pos == 0) {'),
    headLink: lineOf(INSERT_CODE, 'node->next = head;'),
    headRet: lineOf(INSERT_CODE, 'return node;'),
    start: lineOf(INSERT_CODE, 'Node* cur = head;'),
    walk: lineOf(INSERT_CODE, 'cur = cur->next;'),
    link: lineOf(INSERT_CODE, 'node->next = cur->next;'),
    attach: lineOf(INSERT_CODE, 'cur->next = node;'),
    done: lineOf(INSERT_CODE, 'return head;'),
  },
  delete: {
    call: lineOf(DELETE_CODE, 'Node* removeValue('),
    empty: lineOf(DELETE_CODE, 'if (!head) return head;'),
    atHead: lineOf(DELETE_CODE, 'if (head->val == val) {'),
    headOld: lineOf(DELETE_CODE, 'Node* old = head;'),
    headMove: lineOf(DELETE_CODE, 'head = head->next;'),
    headDelete: lineOf(DELETE_CODE, 'delete old;'),
    headRet: lineOf(DELETE_CODE, 'return head;'),
    start: lineOf(DELETE_CODE, 'Node* cur = head;'),
    search: lineOf(DELETE_CODE, 'while (cur->next && cur->next->val != val)'),
    walk: lineOf(DELETE_CODE, 'cur = cur->next;'),
    found: lineOf(DELETE_CODE, 'if (cur->next) {'),
    old: lineOf(DELETE_CODE, 'Node* old = cur->next;'),
    bypass: lineOf(DELETE_CODE, 'cur->next = old->next;'),
    delete: lineOf(DELETE_CODE, 'delete old;', 2),
    done: lineOf(DELETE_CODE, 'return head;', 2),
  },
  reverse: {
    call: lineOf(REVERSE_CODE, 'Node* reverseList('),
    prev: lineOf(REVERSE_CODE, 'Node* prev = nullptr;'),
    cur: lineOf(REVERSE_CODE, 'Node* cur = head;'),
    loop: lineOf(REVERSE_CODE, 'while (cur) {'),
    next: lineOf(REVERSE_CODE, 'Node* next = cur->next;'),
    flip: lineOf(REVERSE_CODE, 'cur->next = prev;'),
    prevMove: lineOf(REVERSE_CODE, 'prev = cur;'),
    curMove: lineOf(REVERSE_CODE, 'cur = next;'),
    done: lineOf(REVERSE_CODE, 'return prev;'),
  },
  middle: {
    call: lineOf(MIDDLE_CODE, 'Node* middle('),
    slow: lineOf(MIDDLE_CODE, 'Node* slow = head;'),
    fast: lineOf(MIDDLE_CODE, 'Node* fast = head;'),
    loop: lineOf(MIDDLE_CODE, 'while (fast && fast->next) {'),
    slowMove: lineOf(MIDDLE_CODE, 'slow = slow->next;'),
    fastMove: lineOf(MIDDLE_CODE, 'fast = fast->next->next;'),
    done: lineOf(MIDDLE_CODE, 'return slow;'),
  },
  cycle: {
    call: lineOf(CYCLE_CODE, 'Node* cycleStart('),
    slow: lineOf(CYCLE_CODE, 'Node* slow = head;'),
    fast: lineOf(CYCLE_CODE, 'Node* fast = head;'),
    loop: lineOf(CYCLE_CODE, 'while (fast && fast->next) {'),
    slowMove: lineOf(CYCLE_CODE, 'slow = slow->next;'),
    fastMove: lineOf(CYCLE_CODE, 'fast = fast->next->next;'),
    meet: lineOf(CYCLE_CODE, 'if (slow == fast) {'),
    restart: lineOf(CYCLE_CODE, 'slow = head;'),
    loop2: lineOf(CYCLE_CODE, 'while (slow != fast) {'),
    slowMove2: lineOf(CYCLE_CODE, 'slow = slow->next;', 2),
    fastMove2: lineOf(CYCLE_CODE, 'fast = fast->next;'),
    found: lineOf(CYCLE_CODE, 'return slow;'),
    none: lineOf(CYCLE_CODE, 'return nullptr;'),
  },
  merge: {
    call: lineOf(MERGE_CODE, 'Node* mergeLists('),
    emptyA: lineOf(MERGE_CODE, 'if (!a) return b;'),
    emptyB: lineOf(MERGE_CODE, 'if (!b) return a;'),
    first: lineOf(MERGE_CODE, 'if (a->val <= b->val) {'),
    headA: lineOf(MERGE_CODE, 'head = a;'),
    moveA0: lineOf(MERGE_CODE, 'a = a->next;'),
    headB: lineOf(MERGE_CODE, 'head = b;'),
    moveB0: lineOf(MERGE_CODE, 'b = b->next;'),
    tail: lineOf(MERGE_CODE, 'Node* tail = head;'),
    loop: lineOf(MERGE_CODE, 'while (a && b) {'),
    compare: lineOf(MERGE_CODE, 'if (a->val <= b->val) {', 2),
    linkA: lineOf(MERGE_CODE, 'tail->next = a;'),
    moveA: lineOf(MERGE_CODE, 'a = a->next;', 2),
    linkB: lineOf(MERGE_CODE, 'tail->next = b;'),
    moveB: lineOf(MERGE_CODE, 'b = b->next;', 2),
    tailMove: lineOf(MERGE_CODE, 'tail = tail->next;'),
    rest: lineOf(MERGE_CODE, 'tail->next = a ? a : b;'),
    done: lineOf(MERGE_CODE, 'return head;'),
  },
} as const;

// ---------------------------------------------------------------------------------------------
// Parsing

/** Whole numbers from -99 to 99, separated by spaces or commas. An empty text is an empty list. */
export function parseValues(text: string, label: string, max: number): number[] {
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  if (tokens.length > max) throw new RangeError(`${label}: please use at most ${max} values`);
  return tokens.map((t) => {
    if (!/^[+-]?\d+$/.test(t)) throw new Error(`${label}: "${t}" is not a whole number`);
    const v = Number(t);
    if (Math.abs(v) > MAX_VALUE) throw new RangeError(`${label}: values must be between -${MAX_VALUE} and ${MAX_VALUE} ("${t}" is not)`);
    return v;
  });
}

export function parseWhole(text: string, label: string, lo: number, hi: number): number {
  const t = text.trim();
  if (!/^[+-]?\d+$/.test(t)) throw new Error(`${label} must be a whole number`);
  const v = Number(t);
  if (v < lo || v > hi) throw new RangeError(`${label} must be between ${lo} and ${hi}`);
  return v;
}

// ---------------------------------------------------------------------------------------------
// Tracing

export function traceList(id: ListId, input: ListInput): ExecutionTrace<ListState, ListResult> {
  const { values: orig } = input;
  const n = orig.length;
  if (n > (id === 'merge' ? MAX_MERGE : MAX_LIST)) throw new RangeError(`Please use at most ${id === 'merge' ? MAX_MERGE : MAX_LIST} nodes`);
  if (id === 'insert' && (!Number.isInteger(input.pos) || input.pos < 0 || input.pos > n)) throw new RangeError(`The position must be from 0 to ${n}`);
  if (id === 'cycle' && input.cycleAt !== null) {
    if (n === 0) throw new Error('An empty list cannot have a cycle');
    if (!Number.isInteger(input.cycleAt) || input.cycleAt < 0 || input.cycleAt >= n) throw new RangeError(`The cycle position must be from 0 to ${n - 1}`);
  }
  if (id === 'merge') {
    if (input.second.length > MAX_MERGE) throw new RangeError(`Please use at most ${MAX_MERGE} nodes`);
    for (const [name, list] of [['First list', orig], ['Second list', input.second]] as const) {
      for (let i = 1; i < list.length; i++) if (list[i] < list[i - 1]) throw new Error(`${name} must be in ascending order (${list[i - 1]} is followed by ${list[i]})`);
    }
  }

  // Node ids: the original list 0..n-1, then (insert) the new node, or (merge) the second list.
  const values: number[] = [...orig];
  const next: (number | null)[] = orig.map((_, i) => (i + 1 < n ? i + 1 : null));
  if (id === 'cycle' && input.cycleAt !== null) next[n - 1] = input.cycleAt;
  let rows: number[][] = [orig.map((_, i) => i)];
  let rowLabels = ['List'];
  if (id === 'insert') {
    values.push(input.value);
    next.push(null);
    rows = [[...rows[0].slice(0, input.pos), n, ...rows[0].slice(input.pos)]];
  }
  if (id === 'merge') {
    input.second.forEach((v, i) => { values.push(v); next.push(i + 1 < input.second.length ? n + i + 1 : null); });
    rows = [orig.map((_, i) => i), input.second.map((_, i) => n + i)];
    rowLabels = ['List A', 'List B'];
  }
  const tone: ListTone[] = values.map(() => 'idle');
  const ptrs: ListPtr[] = [];
  let moves = 0;
  const steps: ExecutionStep<ListState>[] = [];

  const setPtr = (name: string, at: number | null) => {
    const p = ptrs.find((q) => q.name === name);
    if (p) p.at = at; else ptrs.push({ name, at });
  };
  const get = (name: string): number | null => ptrs.find((q) => q.name === name)!.at;
  const snap = (line: number | undefined, action: string, explanation: string, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: {
        values: [...values], next: [...next], rows: rows.map((r) => [...r]), rowLabels: [...rowLabels], tone: [...tone],
        ptrs: ptrs.map((p) => ({ ...p })), moves, status,
      },
    });
  const val = (v: number | null) => (v === null ? 'null' : `the node holding ${values[v]}`);
  const nxt = (v: number): number | null => next[v];

  /** Walk from a node, following next, and stop after one trip round a cycle. */
  const chain = (from: number | null): number[] => {
    const out: number[] = [];
    const seen = new Set<number>();
    for (let v = from; v !== null && !seen.has(v); v = next[v]) { seen.add(v); out.push(v); }
    return out;
  };
  let index: number | null = null;
  let flag = false;
  let resultHead: number | null = null;

  const finish = (): ExecutionTrace<ListState, ListResult> => ({
    steps,
    result: { values: chain(resultHead).map((v) => values[v]), index, flag, moves },
  });

  // ------------------------------------------------------------------ insert
  if (id === 'insert') {
    const L = LINES.insert;
    const pos = input.pos;
    const node = n;
    setPtr('head', n === 0 ? null : 0);
    snap(L.call, 'The list before the insert', `The list has ${n} node${n === 1 ? '' : 's'}. We will insert ${input.value} at position ${pos} (positions start at 0).`);
    tone[node] = 'new';
    setPtr('node', node);
    snap(L.make, `Create a node holding ${input.value}`, 'The new node exists but nothing points to it yet, so it is not part of the list.');
    if (pos === 0) {
      snap(L.atHead, 'pos is 0: the new node goes in front', 'Inserting at the front is a special case: there is no node before it to change.');
      next[node] = get('head');
      snap(L.headLink, 'The new node points at the old head', n === 0 ? 'The list was empty, so the new node points at null.' : `node->next now points to ${val(get('head'))}.`);
      setPtr('head', node);
      tone[node] = 'found';
      snap(L.headRet, 'The new node becomes the head', 'Returning node makes it the head of the list.', 'done');
      resultHead = node;
      return finish();
    }
    snap(L.atHead, `pos is ${pos}, not 0`, `We must stop at the node just before position ${pos}, which is the node at position ${pos - 1}.`);
    setPtr('cur', get('head'));
    snap(L.start, 'cur starts at the head', 'cur will walk along the list until it reaches the node before the insert position.');
    for (let i = 0; i < pos - 1; i++) {
      setPtr('cur', nxt(get('cur')!));
      moves++;
      snap(L.walk, `Move cur forward (step ${i + 1} of ${pos - 1})`, `cur moves to ${val(get('cur'))}.`);
    }
    const cur = get('cur')!;
    next[node] = nxt(cur);
    snap(L.link, 'The new node points at what cur pointed at', `node->next = cur->next, so the new node points to ${val(next[node])}. The rest of the list is still reachable.`);
    next[cur] = node;
    tone[node] = 'found';
    snap(L.attach, 'cur points at the new node', 'Now the new node is part of the list. The order of these two steps matters: doing them the other way round would lose the rest of the list.');
    snap(L.done, 'Done', 'The head did not change, so it is returned as it was.', 'done');
    resultHead = get('head');
    return finish();
  }

  // ------------------------------------------------------------------ delete
  if (id === 'delete') {
    const L = LINES.delete;
    const x = input.value;
    setPtr('head', n === 0 ? null : 0);
    snap(L.call, 'The list before the delete', `We will remove the first node that holds ${x}.`);
    if (n === 0) {
      snap(L.empty, 'The list is empty', 'There is nothing to remove, so the head (null) is returned.', 'done');
      return finish();
    }
    snap(L.empty, 'The list is not empty', 'The head is not null, so we can look at its value.');
    if (values[0] === x) {
      snap(L.atHead, `The head holds ${x}`, 'The node to remove is the first one, so the head itself has to move.');
      setPtr('old', 0);
      snap(L.headOld, 'old remembers the head', 'We need old so we can free the node after the head moves on.');
      setPtr('head', nxt(0));
      moves++;
      snap(L.headMove, 'The head moves to the next node', `head = head->next, so head is now ${val(get('head'))}.`);
      tone[0] = 'removed';
      snap(L.headDelete, 'Delete the old head', 'The old head is freed. Nothing points to it any more.');
      resultHead = get('head');
      flag = true;
      index = 0;
      snap(L.headRet, 'Done', 'Return the new head.', 'done');
      return finish();
    }
    snap(L.atHead, `The head does not hold ${x}`, `${values[0]} is not ${x}, so we look further along the list.`);
    setPtr('cur', get('head'));
    snap(L.start, 'cur starts at the head', 'cur stays one node behind the node we are testing, because we need cur to change its pointer.');
    let pos = 0;
    for (;;) {
      const c = get('cur')!;
      const nn = nxt(c);
      if (nn === null) {
        snap(L.search, 'cur->next is null', `We reached the end without finding ${x}.`);
        break;
      }
      if (values[nn] === x) {
        snap(L.search, `cur->next holds ${x}`, `The node after cur holds ${x}, so the loop stops. cur is the node just before it.`);
        break;
      }
      snap(L.search, `cur->next holds ${values[nn]}, not ${x}`, 'Not the node we want, so cur moves forward.');
      setPtr('cur', nn);
      moves++;
      pos++;
      snap(L.walk, 'Move cur forward', `cur moves to ${val(nn)}.`);
    }
    const c = get('cur')!;
    if (nxt(c) === null) {
      snap(L.found, `${x} is not in the list`, 'cur->next is null, so there is nothing to remove.');
      snap(L.done, 'Done', 'The list is unchanged.', 'done');
      resultHead = get('head');
      return finish();
    }
    snap(L.found, 'cur->next is the node to remove', `The node holding ${x} comes right after cur.`);
    const old = nxt(c)!;
    setPtr('old', old);
    snap(L.old, 'old points at the node to remove', 'We keep a second pointer to it, because the next step will make cur skip over it.');
    next[c] = nxt(old);
    snap(L.bypass, 'cur skips over old', `cur->next = old->next, so cur now points to ${val(next[c])}. The list no longer includes the node holding ${x}.`);
    tone[old] = 'removed';
    snap(L.delete, 'Delete old', 'The skipped node is freed.');
    flag = true;
    index = pos + 1;
    snap(L.done, 'Done', 'The head did not change.', 'done');
    resultHead = get('head');
    return finish();
  }

  // ------------------------------------------------------------------ reverse
  if (id === 'reverse') {
    const L = LINES.reverse;
    setPtr('head', n === 0 ? null : 0);
    snap(L.call, 'The list before reversing', 'Reversing turns every arrow round, so the old last node becomes the head.');
    setPtr('prev', null);
    snap(L.prev, 'prev starts as null', 'prev will always be the node just behind cur. The first node has nothing behind it, and it will end as the last node, pointing to null.');
    setPtr('cur', get('head'));
    snap(L.cur, 'cur starts at the head', 'cur is the node we are turning round now.');
    for (;;) {
      const c = get('cur');
      snap(L.loop, c === null ? 'cur is null: the loop ends' : 'cur is not null', c === null ? 'We have gone past the last node, so every arrow has been turned.' : `cur is ${val(c)}, so there is still a node to turn.`);
      if (c === null) break;
      setPtr('next', nxt(c));
      snap(L.next, 'Remember the next node', `The arrow of ${val(c)} is about to change, so we save where it pointed in "next". Otherwise the rest of the list would be lost.`);
      next[c] = get('prev');
      snap(L.flip, 'Turn the arrow round', `cur->next = prev, so ${val(c)} now points ${get('prev') === null ? 'to null' : `back to ${val(get('prev'))}`}.`);
      setPtr('prev', c);
      moves++;
      snap(L.prevMove, 'prev moves to cur', 'prev steps forward to the node we just turned.');
      setPtr('cur', get('next'));
      snap(L.curMove, 'cur moves to next', `cur continues with ${val(get('cur'))}.`);
    }
    setPtr('head', get('prev'));
    resultHead = get('prev');
    for (const v of chain(resultHead)) tone[v] = 'found';
    snap(L.done, 'Done', 'prev is the old last node, which is the new head.', 'done');
    return finish();
  }

  // ------------------------------------------------------------------ middle
  if (id === 'middle') {
    const L = LINES.middle;
    setPtr('head', n === 0 ? null : 0);
    snap(L.call, 'The list', 'slow moves one node at a time and fast moves two. When fast reaches the end, slow is halfway.');
    setPtr('slow', get('head'));
    snap(L.slow, 'slow starts at the head', 'slow will move one node per round.');
    setPtr('fast', get('head'));
    snap(L.fast, 'fast starts at the head', 'fast will move two nodes per round.');
    for (;;) {
      const f = get('fast');
      const ok = f !== null && nxt(f) !== null;
      snap(L.loop, ok ? 'fast and fast->next both exist' : f === null ? 'fast is null: stop' : 'fast->next is null: stop', ok ? 'There are at least two nodes left for fast, so both pointers can move.' : 'fast cannot take another full step, so slow is at the middle.');
      if (!ok) break;
      setPtr('slow', nxt(get('slow')!));
      moves++;
      snap(L.slowMove, 'slow moves one node', `slow is now ${val(get('slow'))}.`);
      setPtr('fast', nxt(nxt(f!)!));
      moves++;
      snap(L.fastMove, 'fast moves two nodes', get('fast') === null ? 'fast has run off the end of the list.' : `fast is now ${val(get('fast'))}.`);
    }
    const s = get('slow');
    if (s !== null) { tone[s] = 'found'; index = s; }
    snap(L.done, s === null ? 'The list is empty' : 'slow is the middle', s === null ? 'There is no middle node in an empty list.' : `The middle node holds ${values[s]}.`, 'done');
    resultHead = get('head');
    return finish();
  }

  // ------------------------------------------------------------------ cycle
  if (id === 'cycle') {
    const L = LINES.cycle;
    setPtr('head', n === 0 ? null : 0);
    snap(L.call, 'The list', input.cycleAt === null ? 'This list ends in null, so it has no cycle. Watch fast reach the end.' : `The last node points back to position ${input.cycleAt}, so the list loops. A loop has no end, so a plain walk would never stop.`);
    setPtr('slow', get('head'));
    snap(L.slow, 'slow starts at the head', 'slow moves one node per round.');
    setPtr('fast', get('head'));
    snap(L.fast, 'fast starts at the head', 'fast moves two nodes per round. In a loop, fast must eventually catch up with slow.');
    for (;;) {
      const f = get('fast');
      const ok = f !== null && nxt(f) !== null;
      snap(L.loop, ok ? 'fast and fast->next both exist' : 'fast reached the end', ok ? 'fast can still move two nodes.' : 'fast ran off the end, which only happens when the list has no cycle.');
      if (!ok) break;
      setPtr('slow', nxt(get('slow')!));
      snap(L.slowMove, 'slow moves one node', `slow is now ${val(get('slow'))}.`);
      setPtr('fast', nxt(nxt(f!)!));
      moves++;
      snap(L.fastMove, 'fast moves two nodes', `fast is now ${val(get('fast'))}.`);
      const meet = get('slow') === get('fast');
      snap(L.meet, meet ? 'slow and fast meet' : 'slow and fast are on different nodes', meet ? 'They are on the same node, so the list must contain a cycle.' : 'Not met yet, keep going.');
      if (meet) {
        setPtr('slow', get('head'));
        snap(L.restart, 'Move slow back to the head', 'Now we find where the cycle starts. If slow starts at the head and fast stays at the meeting point, and both move one node at a time, they meet exactly at the start of the cycle.');
        for (;;) {
          const same = get('slow') === get('fast');
          snap(L.loop2, same ? 'slow and fast are on the same node' : 'slow and fast are on different nodes', same ? 'This node is the start of the cycle.' : 'Both take one step.');
          if (same) break;
          setPtr('slow', nxt(get('slow')!));
          snap(L.slowMove2, 'slow moves one node', `slow is now ${val(get('slow'))}.`);
          setPtr('fast', nxt(get('fast')!));
          moves++;
          snap(L.fastMove2, 'fast moves one node', `fast is now ${val(get('fast'))}.`);
        }
        const s = get('slow')!;
        tone[s] = 'found';
        index = s;
        flag = true;
        snap(L.found, 'The cycle starts here', `The cycle starts at position ${s}, the node holding ${values[s]}.`, 'done');
        resultHead = get('head');
        return finish();
      }
    }
    snap(L.none, 'No cycle', 'The list has an end, so there is no cycle.', 'done');
    resultHead = get('head');
    return finish();
  }

  // ------------------------------------------------------------------ merge
  const L = LINES.merge;
  const a0 = n === 0 ? null : 0;
  const b0 = input.second.length === 0 ? null : n;
  setPtr('a', a0);
  setPtr('b', b0);
  snap(L.call, 'Two sorted lists', 'We will relink the nodes of both lists into one sorted list. No new nodes are made.');
  const pick = (which: 'a' | 'b') => {
    const v = get(which)!;
    tone[v] = 'done';
  };
  if (a0 === null) {
    snap(L.emptyA, 'The first list is empty', 'The answer is the second list as it is.', 'done');
    resultHead = b0;
    return finish();
  }
  snap(L.emptyA, 'The first list is not empty', 'Keep going.');
  if (b0 === null) {
    snap(L.emptyB, 'The second list is empty', 'The answer is the first list as it is.', 'done');
    resultHead = a0;
    return finish();
  }
  snap(L.emptyB, 'The second list is not empty', 'Both lists have nodes, so we can compare their first values.');
  const takeFirst = () => values[get('a')!] <= values[get('b')!];
  const cmpText = () => `a holds ${values[get('a')!]} and b holds ${values[get('b')!]}.`;
  if (takeFirst()) {
    snap(L.first, 'a is smaller or equal', `${cmpText()} The smaller one (a, on a tie) starts the merged list.`);
    setPtr('head', get('a'));
    pick('a');
    snap(L.headA, 'head is a', 'The merged list starts with this node.');
    setPtr('a', nxt(get('a')!));
    moves++;
    snap(L.moveA0, 'a moves on', `a is now ${val(get('a'))}.`);
  } else {
    snap(L.first, 'b is smaller', `${cmpText()} The smaller one starts the merged list.`);
    setPtr('head', get('b'));
    pick('b');
    snap(L.headB, 'head is b', 'The merged list starts with this node.');
    setPtr('b', nxt(get('b')!));
    moves++;
    snap(L.moveB0, 'b moves on', `b is now ${val(get('b'))}.`);
  }
  setPtr('tail', get('head'));
  snap(L.tail, 'tail is the head', 'tail is the last node of the merged list so far. New nodes are attached after it.');
  for (;;) {
    const ok = get('a') !== null && get('b') !== null;
    snap(L.loop, ok ? 'Both lists still have nodes' : get('a') === null ? 'a is null: the first list is used up' : 'b is null: the second list is used up', ok ? 'Compare the two front nodes.' : 'Nothing left to compare. The rest of the other list can be attached in one go.');
    if (!ok) break;
    if (takeFirst()) {
      snap(L.compare, 'a is smaller or equal', cmpText());
      next[get('tail')!] = get('a');
      pick('a');
      snap(L.linkA, 'Attach a after tail', 'tail->next = a. The merged list grows by one node.');
      setPtr('a', nxt(get('a')!));
      moves++;
      snap(L.moveA, 'a moves on', `a is now ${val(get('a'))}.`);
    } else {
      snap(L.compare, 'b is smaller', cmpText());
      next[get('tail')!] = get('b');
      pick('b');
      snap(L.linkB, 'Attach b after tail', 'tail->next = b. The merged list grows by one node.');
      setPtr('b', nxt(get('b')!));
      moves++;
      snap(L.moveB, 'b moves on', `b is now ${val(get('b'))}.`);
    }
    setPtr('tail', nxt(get('tail')!));
    snap(L.tailMove, 'tail moves to the new last node', 'tail is again the last node of the merged list.');
  }
  const rest = get('a') !== null ? get('a') : get('b');
  next[get('tail')!] = rest;
  for (const v of chain(rest)) tone[v] = 'done';
  snap(L.rest, 'Attach what is left', rest === null ? 'Both lists are used up.' : 'One list still has nodes, and they are already in order, so tail points at them.');
  resultHead = get('head');
  snap(L.done, 'Done', 'head is the first node of the merged list.', 'done');
  return finish();
}

// ---------------------------------------------------------------------------------------------
// Text for the answer line and the registry

const join = (xs: readonly number[]) => (xs.length === 0 ? 'empty list' : xs.join(' → '));

export function describeList(id: ListId, r: ListResult, input: ListInput): string {
  switch (id) {
    case 'insert': return `List after inserting ${input.value} at position ${input.pos}: ${join(r.values)}`;
    case 'delete': return r.flag ? `Removed the first ${input.value}. List after: ${join(r.values)}` : `${input.value} is not in the list. The list is unchanged: ${join(r.values)}`;
    case 'reverse': return `Reversed list: ${join(r.values)}`;
    case 'middle': return r.index === null ? 'The list is empty, so there is no middle node' : `Middle node: ${input.values[r.index]} (position ${r.index}${input.values.length % 2 === 0 ? ', the second of the two middle nodes' : ''})`;
    case 'cycle': return r.flag ? `Cycle found. It starts at position ${r.index} (value ${input.values[r.index!]})` : 'No cycle';
    case 'merge': return `Merged list: ${join(r.values)}`;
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
}

export const ALGORITHMS: Record<ListId, AlgorithmInfo> = {
  insert: {
    name: 'Insert',
    summary: 'Puts a new node at a chosen position by changing two pointers.',
    rule: 'Walk to the node just before the position. Make the new node point to what that node pointed to, then make that node point to the new node.',
    shortcut: 'Inserting at the front changes only the head. Link the new node forward first, then link the old node to it.',
    mistake: 'Changing cur->next first. Then nothing points to the rest of the list any more and it is lost.',
    time: 'O(n) to reach the position, O(1) for the pointer changes',
    code: INSERT_CODE,
  },
  delete: {
    name: 'Delete',
    summary: 'Removes the first node that holds a value by making the node before it skip over it.',
    rule: 'Find the node before the one to remove. Point it at the node after. Free the removed node.',
    shortcut: 'The head has no node before it, so it is a special case: the head itself moves to the next node.',
    mistake: 'Stopping cur on the node to delete. You then cannot change the pointer of the node before it.',
    time: 'O(n)',
    code: DELETE_CODE,
  },
  reverse: {
    name: 'Reverse',
    summary: 'Turns every arrow round in one pass using three pointers.',
    rule: 'For each node: save its next, point it at prev, then move prev and cur one step on.',
    shortcut: 'Three pointers are enough: prev, cur and next. At the end prev is the new head.',
    mistake: 'Forgetting to save cur->next before changing it. The rest of the list is then lost.',
    time: 'O(n) time, O(1) extra space',
    code: REVERSE_CODE,
  },
  middle: {
    name: 'Middle',
    summary: 'Finds the middle node in one pass with a slow and a fast pointer.',
    rule: 'Move slow one node and fast two nodes per round. When fast cannot move, slow is at the middle.',
    shortcut: 'fast covers the list twice as quickly, so slow is half way when fast is done.',
    mistake: 'Counting the length first and walking twice. It works, but one pass is enough.',
    time: 'O(n) time, O(1) extra space',
    code: MIDDLE_CODE,
  },
  cycle: {
    name: 'Cycle detection',
    summary: "Floyd's tortoise and hare: find out whether the list loops, and where the loop starts.",
    rule: 'Move slow one node and fast two. If they ever meet there is a cycle. Then restart slow at the head and move both one node at a time: they meet at the start of the cycle.',
    shortcut: 'If fast reaches null the list has an end, so there is no cycle.',
    mistake: 'Remembering every visited node in a set. It works, but needs O(n) extra memory.',
    time: 'O(n) time, O(1) extra space',
    code: CYCLE_CODE,
  },
  merge: {
    name: 'Merge sorted lists',
    summary: 'Joins two sorted lists into one sorted list by relinking their nodes.',
    rule: 'Compare the two front nodes, attach the smaller after tail, and move that list on. When one list is used up, attach the other.',
    shortcut: 'No node is copied. Only next pointers change.',
    mistake: 'Losing the head of the merged list. Keep a head pointer fixed at the first node chosen.',
    time: 'O(a + b)',
    code: MERGE_CODE,
  },
};
