import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Five more linked-list topics: remove the n-th node from the end, palindrome check, a doubly linked
 * list, a circular linked list and an LRU cache. Pure TypeScript with recorded traces.
 */
export const MAX_NODES = 10;
export const MAX_COMMANDS = 25;
export const MAX_VALUE = 99;

export type ListMethodId = 'nth' | 'palindrome' | 'doubly' | 'circular' | 'lru';
export type LTone = 'idle' | 'new' | 'found' | 'done' | 'removed';
export interface Ptr { name: string; at: number | null }
export interface Fact { label: string; value: string }
export interface Table { title: string; head: readonly string[]; rows: readonly (readonly string[])[] }
export interface CacheStrip { label: string; items: readonly string[]; tones: Readonly<Record<number, 'default' | 'done' | 'active' | 'bad' | 'dim'>>; pointers: Readonly<Record<number, string>> }
export interface ListMethodState {
  values: number[]; next: (number | null)[]; rows: number[][]; tone: LTone[]; ptrs: Ptr[];
  table: Table | null; strip: CacheStrip | null; facts: Fact[]; output: string[]; status: 'running' | 'done';
}
export interface ListMethodResult { answer: string; final: string[]; output: string[] }
type Patch = { rows?: number[]; ptrs?: Ptr[]; table?: Table | null; strip?: CacheStrip | null; facts?: Fact[]; tone?: Record<number, LTone>; end?: boolean };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const at = (code: readonly string[], frag: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(frag) && ++seen === nth) return i + 1;
  throw new Error(`listing line not found: ${frag}`);
};

class World {
  values: number[] = []; next: (number | null)[] = []; prev: (number | null)[] = []; tone: LTone[] = [];
  steps: ExecutionStep<ListMethodState>[] = [];
  output: string[] = [];
  rows: number[] = [];
  node(v: number): number { this.values.push(v); this.next.push(null); this.prev.push(null); this.tone.push('idle'); return this.values.length - 1; }
  snap(line: number | undefined, action: string, explanation: string, p: Patch = {}) {
    const tone = this.tone.slice();
    for (const [k, v] of Object.entries(p.tone ?? {})) tone[Number(k)] = v;
    this.steps.push({
      line, action, explanation,
      state: {
        values: this.values.slice(), next: this.next.slice(), rows: [p.rows ?? this.rows.slice()], tone, ptrs: p.ptrs ?? [],
        table: p.table ?? null, strip: p.strip ?? null, facts: p.facts ?? [], output: [...this.output], status: p.end ? 'done' : 'running',
      },
    });
  }
}

export function parseValues(text: string, label: string, max: number): number[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) throw new Error(`${label}: enter at least one whole number`);
  if (parts.length > max) throw new RangeError(`${label}: please use at most ${max} numbers (you entered ${parts.length})`);
  return parts.map((p) => {
    const v = Number(p);
    if (!Number.isInteger(v)) throw new Error(`${label}: "${p}" is not a whole number`);
    if (Math.abs(v) > MAX_VALUE) throw new RangeError(`${label}: use numbers from -${MAX_VALUE} to ${MAX_VALUE}`);
    return v;
  });
}

export interface Cmd { op: string; args: number[] }
export function parseCmds(text: string, arity: Readonly<Record<string, number>>, example: string): Cmd[] {
  const parts = text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Enter at least one command');
  if (parts.length > MAX_COMMANDS) throw new RangeError(`Please use at most ${MAX_COMMANDS} commands (you entered ${parts.length})`);
  const names = Object.keys(arity);
  return parts.map((p, i) => {
    const [word, ...rest] = p.split(/\s+/);
    const op = names.find((n) => n.toLowerCase() === word.toLowerCase());
    const where = `Command ${i + 1} ("${p}")`;
    if (!op) throw new Error(`${where} is not known. Use ${names.join(', ')} (for example "${example}")`);
    if (rest.length !== arity[op]) throw new Error(arity[op] === 0 ? `${where}: ${op} does not take a value` : `${where}: ${op} needs ${arity[op] === 1 ? 'one number' : `${arity[op]} numbers`}, for example "${example}"`);
    const args = rest.map(Number);
    const bad = rest.findIndex((_, k) => !Number.isInteger(args[k]));
    if (bad >= 0) throw new Error(`${where}: "${rest[bad]}" is not a whole number`);
    if (args.some((a) => Math.abs(a) > MAX_VALUE)) throw new RangeError(`${where}: use numbers from -${MAX_VALUE} to ${MAX_VALUE}`);
    return { op, args };
  });
}

/* ---------------------------------------------------------- nth from end */

export const NTH_CODE = [
  'struct Node { int val; Node* next; };',
  '',
  'Node* removeNthFromEnd(Node* head, int n) {',
  '    Node* fast = head;',
  '    for (int i = 0; i < n; i++) fast = fast->next;',
  '    if (!fast) return head->next;',
  '    Node* slow = head;',
  '    while (fast->next) {',
  '        fast = fast->next;',
  '        slow = slow->next;',
  '    }',
  '    slow->next = slow->next->next;',
  '    return head;',
  '}',
];

export function traceNth(values: readonly number[], n: number): ExecutionTrace<ListMethodState, ListMethodResult> {
  if (values.length === 0) throw new Error('List: enter at least one whole number');
  if (!Number.isInteger(n) || n < 1 || n > values.length) throw new Error(`n must be a whole number from 1 to ${values.length} (the list length)`);
  const L = { init: at(NTH_CODE, 'Node* fast = head'), gap: at(NTH_CODE, 'for (int i'), head: at(NTH_CODE, 'if (!fast)'), slow: at(NTH_CODE, 'Node* slow = head'), cond: at(NTH_CODE, 'while (fast->next)'), f: at(NTH_CODE, 'fast = fast->next;', 2), s: at(NTH_CODE, 'slow = slow->next;'), cut: at(NTH_CODE, 'slow->next = slow->next->next'), ret: at(NTH_CODE, 'return head;') };
  const w = new World(), len = values.length;
  values.forEach((v) => w.node(v));
  for (let i = 0; i + 1 < len; i++) w.next[i] = i + 1;
  w.rows = values.map((_, i) => i);
  const P = (o: Record<string, number | null>): Ptr[] => Object.entries(o).map(([name, a]) => ({ name, at: a }));
  const target = len - n;
  w.snap(L.init, 'fast starts at head', `The goal is to remove the node ${n === 1 ? 'last' : `number ${n} counting from the end`} in one pass, without first counting the list. Two pointers will keep a gap of ${n} nodes between them.`, { ptrs: P({ head: 0, fast: 0 }) });
  let fast: number | null = 0;
  for (let i = 0; i < n; i++) {
    fast = w.next[fast as number];
    w.snap(L.gap, `Move fast ahead (${i + 1} of ${n})`, fast === null ? `fast has moved off the end of the list (null). It took exactly ${n} moves, the length of the list.` : `fast moves to the node holding ${w.values[fast]}. After ${n} moves it will be ${n} nodes ahead of head.`, { ptrs: P({ head: 0, fast }) });
  }
  if (fast === null) {
    w.tone[0] = 'removed';
    w.snap(L.head, 'fast is null: remove the head', `fast ran off the end after exactly ${n} moves, so the node to remove is the first one (${w.values[0]}). Return head->next.`, { ptrs: P({ head: 1 < len ? 1 : null }), tone: { 0: 'removed' } });
    const final = values.slice(1);
    w.snap(L.head, 'Done', `The list is now ${final.length ? final.join(', ') : 'empty'}.`, { ptrs: P({ head: 1 < len ? 1 : null }), end: true });
    return { steps: w.steps, result: { answer: `Removed ${values[0]}. List: ${final.length ? final.join(', ') : 'empty'}`, final: final.map(String), output: [] } };
  }
  w.snap(L.head, 'fast is not null', 'The node to remove is not the head. Keep walking.', { ptrs: P({ head: 0, fast }) });
  let slow = 0;
  w.snap(L.slow, 'slow starts at head', `Now fast is ${n} nodes ahead of slow. Move both one step at a time until fast reaches the last node: then slow is just before the node to remove.`, { ptrs: P({ slow, fast }) });
  while (w.next[fast as number] !== null) {
    w.snap(L.cond, `fast->next exists: keep going`, `fast (${w.values[fast as number]}) is not the last node yet.`, { ptrs: P({ slow, fast }) });
    fast = w.next[fast as number];
    w.snap(L.f, `fast moves to ${w.values[fast as number]}`, 'fast steps forward.', { ptrs: P({ slow, fast }) });
    slow = w.next[slow] as number;
    w.snap(L.s, `slow moves to ${w.values[slow]}`, 'slow steps forward too, so the gap stays the same.', { ptrs: P({ slow, fast }) });
  }
  w.snap(L.cond, 'fast is the last node', `fast->next is null, so fast is the last node. slow (${w.values[slow]}) is the node just before the one to remove.`, { ptrs: P({ slow, fast }) });
  const gone = w.next[slow] as number;
  w.snap(L.cut, `Skip over ${w.values[gone]}`, `Set slow->next to slow->next->next, so ${w.values[slow]} now points past ${w.values[gone]} and the node drops out of the list.`, { ptrs: P({ slow, fast }), tone: { [gone]: 'removed' } });
  w.next[slow] = w.next[gone]; w.tone[gone] = 'removed';
  w.snap(L.cut, `Skip over ${w.values[gone]}`, `Set slow->next to slow->next->next, so ${w.values[slow]} now points past ${w.values[gone]} and the node drops out of the list.`, { ptrs: P({ slow }) });
  const final = values.filter((_, i) => i !== target);
  w.snap(L.ret, 'Return head', `Done. The list is now ${final.join(', ')}.`, { ptrs: P({ head: 0 }), end: true });
  return { steps: w.steps, result: { answer: `Removed ${values[target]}. List: ${final.join(', ')}`, final: final.map(String), output: [] } };
}

/* ------------------------------------------------------------ palindrome */

export const PAL_CODE = [
  'struct Node { int val; Node* next; };',
  '',
  'bool isPalindrome(Node* head) {',
  '    Node* slow = head;',
  '    Node* fast = head;',
  '    while (fast && fast->next) {',
  '        slow = slow->next;',
  '        fast = fast->next->next;',
  '    }',
  '    Node* prev = nullptr;',
  '    while (slow) {',
  '        Node* next = slow->next;',
  '        slow->next = prev;',
  '        prev = slow;',
  '        slow = next;',
  '    }',
  '    Node* a = head;',
  '    Node* b = prev;',
  '    while (b) {',
  '        if (a->val != b->val) return false;',
  '        a = a->next;',
  '        b = b->next;',
  '    }',
  '    return true;',
  '}',
];

export function tracePalindrome(values: readonly number[]): ExecutionTrace<ListMethodState, ListMethodResult> {
  if (values.length === 0) throw new Error('List: enter at least one whole number');
  const L = { s0: at(PAL_CODE, 'Node* slow = head'), cond: at(PAL_CODE, 'while (fast && fast->next)'), s: at(PAL_CODE, 'slow = slow->next;'), f: at(PAL_CODE, 'fast = fast->next->next'), pv: at(PAL_CODE, 'Node* prev = nullptr'), flip: at(PAL_CODE, 'slow->next = prev'), ab: at(PAL_CODE, 'Node* b = prev'), cmp: at(PAL_CODE, 'if (a->val != b->val)'), ok: at(PAL_CODE, 'return true') };
  const w = new World(), len = values.length;
  values.forEach((v) => w.node(v));
  for (let i = 0; i + 1 < len; i++) w.next[i] = i + 1;
  w.rows = values.map((_, i) => i);
  const P = (o: Record<string, number | null>): Ptr[] => Object.entries(o).map(([name, a]) => ({ name, at: a }));
  w.snap(L.s0, 'slow and fast start at head', 'Plan: find the middle, reverse the second half, then compare the two halves from both ends. A linked list cannot be read backwards, so reversing half of it is the trick.', { ptrs: P({ head: 0, slow: 0, fast: 0 }) });
  let slow: number | null = 0, fast: number | null = 0;
  while (fast !== null && w.next[fast] !== null) {
    w.snap(L.cond, 'fast can jump two nodes', `fast (${w.values[fast]}) has a next node, so keep going.`, { ptrs: P({ head: 0, slow, fast }) });
    slow = w.next[slow as number];
    w.snap(L.s, `slow moves to ${w.values[slow as number]}`, 'slow takes one step.', { ptrs: P({ head: 0, slow, fast }) });
    fast = w.next[w.next[fast] as number];
    w.snap(L.f, fast === null ? 'fast jumps to the end (null)' : `fast moves to ${w.values[fast]}`, 'fast takes two steps, so slow reaches the middle when fast reaches the end.', { ptrs: P({ head: 0, slow, fast }) });
  }
  w.snap(L.cond, 'fast is at the end', `slow is at the middle node (${w.values[slow as number]}). The second half starts here.`, { ptrs: P({ head: 0, slow, fast }) });
  let prev: number | null = null;
  w.snap(L.pv, 'prev = null', 'Now reverse the list from slow to the end, one node at a time.', { ptrs: P({ head: 0, prev, slow }) });
  while (slow !== null) {
    const nx = w.next[slow];
    w.next[slow] = prev;
    w.tone[slow] = 'found';
    w.snap(L.flip, `Flip node ${w.values[slow]}`, `Let ${w.values[slow]} point back at ${prev === null ? 'null' : w.values[prev]} instead of forward. Then prev moves to ${w.values[slow]} and slow moves on to ${nx === null ? 'null' : w.values[nx]}.`, { ptrs: P({ head: 0, prev: slow, slow: nx }) });
    prev = slow; slow = nx;
  }
  let a: number | null = 0, b: number | null = prev;
  w.snap(L.ab, `Compare from both ends`, `a starts at the first node (${w.values[0]}) and b at the new start of the reversed half (${w.values[prev as number]}). If every pair matches, the list reads the same both ways.`, { ptrs: P({ a, b }) });
  let pairs = 0;
  while (b !== null) {
    const same = w.values[a as number] === w.values[b];
    pairs++;
    if (!same) {
      w.snap(L.cmp, `${w.values[a as number]} ≠ ${w.values[b]}: not a palindrome`, `The pair differs, so the list is not the same read backwards.`, { ptrs: P({ a, b }), tone: { [a as number]: 'removed', [b]: 'removed' }, end: true });
      return { steps: w.steps, result: { answer: `Not a palindrome (${w.values[a as number]} ≠ ${w.values[b]})`, final: [], output: ['false'] } };
    }
    w.snap(L.cmp, `${w.values[a as number]} = ${w.values[b]}`, 'The pair matches. Move both pointers inwards.', { ptrs: P({ a, b }), tone: { [a as number]: 'done', [b]: 'done' } });
    w.tone[a as number] = 'done'; w.tone[b] = 'done';
    a = w.next[a as number]; b = w.next[b];
  }
  w.snap(L.ok, 'return true', `All ${plural(pairs, 'pair')} matched, so the list is a palindrome.`, { ptrs: P({ a, b }), end: true });
  return { steps: w.steps, result: { answer: `Palindrome (${plural(pairs, 'pair')} compared)`, final: [], output: ['true'] } };
}

/* ---------------------------------------------------------------- doubly */

export const DOUBLY_CODE = [
  'struct Node { int val; Node* prev; Node* next; };',
  '',
  'struct DList {',
  '    Node* head = nullptr;',
  '    Node* tail = nullptr;',
  '    void insertFront(int x) {',
  '        Node* n = new Node{x, nullptr, head};',
  '        if (head) head->prev = n; else tail = n;',
  '        head = n;',
  '    }',
  '    void insertBack(int x) {',
  '        Node* n = new Node{x, tail, nullptr};',
  '        if (tail) tail->next = n; else head = n;',
  '        tail = n;',
  '    }',
  '    void unlink(Node* n) {',
  '        if (n->prev) n->prev->next = n->next; else head = n->next;',
  '        if (n->next) n->next->prev = n->prev; else tail = n->prev;',
  '        delete n;',
  '    }',
  '    void removeFront() { if (head) unlink(head); }',
  '    void removeBack() { if (tail) unlink(tail); }',
  '    bool remove(int x) {',
  '        for (Node* n = head; n; n = n->next)',
  '            if (n->val == x) { unlink(n); return true; }',
  '        return false;',
  '    }',
  '};',
];
export const DOUBLY_OPS = { insertFront: 1, insertBack: 1, removeFront: 0, removeBack: 0, remove: 1 } as const;

export function traceDoubly(cmds: readonly Cmd[]): ExecutionTrace<ListMethodState, ListMethodResult> {
  const L = {
    nf: at(DOUBLY_CODE, 'Node* n = new Node{x, nullptr, head}'), pf: at(DOUBLY_CODE, 'if (head) head->prev = n'), hf: at(DOUBLY_CODE, 'head = n;'),
    nb: at(DOUBLY_CODE, 'Node* n = new Node{x, tail, nullptr}'), pb: at(DOUBLY_CODE, 'if (tail) tail->next = n'), tb: at(DOUBLY_CODE, 'tail = n;'),
    u1: at(DOUBLY_CODE, 'if (n->prev) n->prev->next'), u2: at(DOUBLY_CODE, 'if (n->next) n->next->prev'), del: at(DOUBLY_CODE, 'delete n;'),
    rf: at(DOUBLY_CODE, 'void removeFront()'), rb: at(DOUBLY_CODE, 'void removeBack()'), scan: at(DOUBLY_CODE, 'if (n->val == x)'), nope: at(DOUBLY_CODE, 'return false;'),
  };
  const w = new World();
  let head: number | null = null, tail: number | null = null;
  const alive = new Set<number>();
  const order = (): number[] => { const o: number[] = []; for (let n = head; n !== null; n = w.next[n]) o.push(n); return o; };
  const lbl = (n: number | null) => (n === null ? '∅' : String(w.values[n]));
  const table = (): Table => ({ title: 'prev and next of each node', head: ['Value', 'prev', 'next'], rows: order().map((n) => [String(w.values[n]), lbl(w.prev[n]), lbl(w.next[n])]) });
  const view = (extra: Record<string, number | null> = {}, p: Patch = {}): Patch => ({ rows: [...order(), ...[...alive].filter((n) => !order().includes(n))], ptrs: [{ name: 'head', at: head }, { name: 'tail', at: tail }, ...Object.entries(extra).map(([name, a]) => ({ name, at: a }))], table: table(), facts: [{ label: 'Nodes', value: String(order().length) }], ...p });
  const grow = () => { if (alive.size >= MAX_NODES) throw new RangeError(`The picture holds at most ${MAX_NODES} nodes at a time. Remove some before adding more`); };
  w.snap(undefined, 'Start with an empty list', 'Each node of a doubly linked list has two pointers: next (forward) and prev (backward). head is the first node and tail is the last, so both ends are easy to reach.', view());
  const unlink = (n: number) => {
    w.tone[n] = 'removed';
    const before = order();
    if (w.prev[n] !== null) { w.next[w.prev[n] as number] = w.next[n]; w.snap(L.u1, `Bypass ${w.values[n]} going forward`, `The node before ${w.values[n]} (${lbl(w.prev[n])}) now points forward past it, to ${lbl(w.next[n])}.`, view({ n }, { rows: before })); }
    else { head = w.next[n]; w.snap(L.u1, `${w.values[n]} was the head: move head`, `There is no node before ${w.values[n]}, so head moves to ${lbl(w.next[n])}.`, view({ n }, { rows: before })); }
    if (w.next[n] !== null) { w.prev[w.next[n] as number] = w.prev[n]; w.snap(L.u2, `Bypass ${w.values[n]} going backward`, `The node after ${w.values[n]} (${lbl(w.next[n])}) now points back past it, to ${lbl(w.prev[n])}.`, view({ n }, { rows: before })); }
    else { tail = w.prev[n]; w.snap(L.u2, `${w.values[n]} was the tail: move tail`, `There is no node after ${w.values[n]}, so tail moves to ${lbl(w.prev[n])}.`, view({ n }, { rows: before })); }
    alive.delete(n);
    w.snap(L.del, `Delete ${w.values[n]}`, `Nothing points to ${w.values[n]} any more, so it is freed and disappears from the picture.`, view());
  };
  for (const c of cmds) {
    if (c.op === 'insertFront') {
      grow();
      const n = w.node(c.args[0]); alive.add(n); w.next[n] = head; w.tone[n] = 'new';
      w.snap(L.nf, `Make a node ${c.args[0]} that points to the old head`, `Create a node for ${c.args[0]} whose next is the current head (${lbl(head)}) and whose prev is null.`, view({ n }, { rows: [n, ...order()] }));
      if (head !== null) w.prev[head] = n; else tail = n;
      w.snap(L.pf, head !== null ? `The old head's prev points back to ${c.args[0]}` : `The list was empty: tail = ${c.args[0]}`, head !== null ? `Now the old head (${lbl(head)}) points back at the new node, so both directions are linked.` : 'The new node is also the last node.', view({ n }, { rows: [n, ...order()] }));
      head = n; w.tone[n] = 'done';
      w.snap(L.hf, `head = ${c.args[0]}`, `${c.args[0]} is now the first node.`, view());
    } else if (c.op === 'insertBack') {
      grow();
      const n = w.node(c.args[0]); alive.add(n); w.prev[n] = tail; w.tone[n] = 'new';
      w.snap(L.nb, `Make a node ${c.args[0]} that points back to the old tail`, `Create a node for ${c.args[0]} whose prev is the current tail (${lbl(tail)}) and whose next is null.`, view({ n }, { rows: [...order(), n] }));
      if (tail !== null) w.next[tail] = n; else head = n;
      w.snap(L.pb, tail !== null ? `The old tail's next points to ${c.args[0]}` : `The list was empty: head = ${c.args[0]}`, tail !== null ? `Now the old tail (${lbl(tail)}) points forward at the new node.` : 'The new node is also the first node.', view({ n }));
      tail = n; w.tone[n] = 'done';
      w.snap(L.tb, `tail = ${c.args[0]}`, `${c.args[0]} is now the last node.`, view());
    } else if (c.op === 'removeFront' || c.op === 'removeBack') {
      const n = c.op === 'removeFront' ? head : tail;
      if (n === null) { w.output.push('empty'); w.snap(c.op === 'removeFront' ? L.rf : L.rb, `${c.op}: the list is empty`, 'There is nothing to remove, so nothing happens.', view()); continue; }
      w.snap(c.op === 'removeFront' ? L.rf : L.rb, `${c.op}: unlink ${w.values[n]}`, `${w.values[n]} is the ${c.op === 'removeFront' ? 'first' : 'last'} node. Unlink it by fixing its neighbours.`, view({ n }));
      unlink(n);
    } else {
      let found: number | null = null;
      for (let n = head; n !== null; n = w.next[n]) {
        const hit = w.values[n] === c.args[0];
        w.snap(L.scan, `Is ${w.values[n]} equal to ${c.args[0]}?`, hit ? 'Yes, this is the first node holding the value.' : 'No, look at the next node.', view({ n }, { tone: { [n]: hit ? 'found' : 'idle' } }));
        if (hit) { found = n; break; }
      }
      if (found === null) { w.output.push('not found'); w.snap(L.nope, `${c.args[0]} is not in the list`, 'Every node was checked and none holds the value, so nothing is removed.', view()); }
      else unlink(found);
    }
  }
  const fin = order().map((n) => String(w.values[n]));
  const back: string[] = []; for (let n = tail; n !== null; n = w.prev[n]) back.push(String(w.values[n]));
  w.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run. Forward: ${fin.join(', ') || 'empty'}. Backward: ${back.join(', ') || 'empty'}.`, view(), );
  w.steps[w.steps.length - 1].state.status = 'done';
  return { steps: w.steps, result: { answer: fin.length ? `Forward: ${fin.join(', ')}. Backward: ${back.join(', ')}` : 'The list is empty', final: fin, output: [...w.output] } };
}

/* -------------------------------------------------------------- circular */

export const CIRC_CODE = [
  'struct CNode { int val; CNode* next; };',
  '',
  'struct CircularList {',
  '    CNode* tail = nullptr;   // tail->next is the head',
  '    void addFront(int x) {',
  '        CNode* n = new CNode{x, nullptr};',
  '        if (!tail) { n->next = n; tail = n; }',
  '        else { n->next = tail->next; tail->next = n; }',
  '    }',
  '    void addBack(int x) {',
  '        addFront(x);',
  '        tail = tail->next;',
  '    }',
  '    void removeFront() {',
  '        if (!tail) return;',
  '        CNode* h = tail->next;',
  '        if (h == tail) tail = nullptr;',
  '        else tail->next = h->next;',
  '        delete h;',
  '    }',
  '    void rotate() { if (tail) tail = tail->next; }',
  '};',
];
export const CIRC_OPS = { addFront: 1, addBack: 1, removeFront: 0, rotate: 0 } as const;

export function traceCircularList(cmds: readonly Cmd[]): ExecutionTrace<ListMethodState, ListMethodResult> {
  const L = { make: at(CIRC_CODE, 'CNode* n = new CNode{x, nullptr}'), first: at(CIRC_CODE, 'if (!tail) { n->next = n'), link: at(CIRC_CODE, 'else { n->next = tail->next'), tail: at(CIRC_CODE, 'tail = tail->next;'), none: at(CIRC_CODE, 'if (!tail) return'), h: at(CIRC_CODE, 'CNode* h = tail->next'), cut: at(CIRC_CODE, 'if (h == tail) tail = nullptr'), cut2: at(CIRC_CODE, 'else tail->next = h->next'), del: at(CIRC_CODE, 'delete h;'), rot: at(CIRC_CODE, 'void rotate()') };
  const w = new World();
  let tail: number | null = null;
  const alive = new Set<number>();
  const order = (): number[] => { if (tail === null) return []; const o: number[] = []; let n = w.next[tail] as number; do { o.push(n); n = w.next[n] as number; } while (n !== (w.next[tail] as number) && o.length <= alive.size); return o; };
  const view = (extra: Record<string, number | null> = {}, p: Patch = {}): Patch => {
    const ord = order();
    const head = tail === null ? null : (w.next[tail] as number);
    return { rows: [...ord, ...[...alive].filter((n) => !ord.includes(n))], ptrs: [{ name: 'head', at: head }, { name: 'tail', at: tail }, ...Object.entries(extra).map(([name, a]) => ({ name, at: a }))], facts: [{ label: 'Nodes', value: String(ord.length) }], ...p };
  };
  const addFront = (x: number, lines: { make: number; first: number; link: number }) => {
    if (alive.size >= MAX_NODES) throw new RangeError(`The picture holds at most ${MAX_NODES} nodes at a time. Remove some before adding more`);
    const n = w.node(x); alive.add(n); w.tone[n] = 'new';
    w.snap(lines.make, `Make a node ${x}`, `Create a new node holding ${x}. It is not linked in yet.`, view({ n }));
    if (tail === null) { w.next[n] = n; tail = n; w.tone[n] = 'done'; w.snap(lines.first, `First node: it points to itself`, `The list was empty. A single node in a circular list points back at itself, and it is both head and tail.`, view()); }
    else { const h = w.next[tail] as number; w.next[n] = h; w.next[tail] = n; w.tone[n] = 'done'; w.snap(lines.link, `Link ${x} in after the tail`, `The new node's next becomes the old head (${w.values[h]}), and the tail's next becomes the new node. tail->next is the head, so ${x} is now the head.`, view()); }
    return n;
  };
  w.snap(undefined, 'Start with an empty list', 'In a circular list the last node points back to the first instead of to null. Keeping only a tail pointer is enough: the head is always tail->next, so both ends are reachable in one step.', view());
  for (const c of cmds) {
    if (c.op === 'addFront') addFront(c.args[0], L);
    else if (c.op === 'addBack') {
      addFront(c.args[0], L);
      tail = w.next[tail as number];
      w.snap(L.tail, `tail moves to ${c.args[0]}`, `addBack is addFront followed by moving the tail forward one node. The new node (${c.args[0]}) becomes the tail and the old head is the head again.`, view());
    } else if (c.op === 'removeFront') {
      if (tail === null) { w.output.push('empty'); w.snap(L.none, 'removeFront: the list is empty', 'tail is null, so there is nothing to remove.', view()); continue; }
      const h = w.next[tail] as number;
      w.snap(L.h, `h = the head (${w.values[h]})`, `The head is tail->next, the node holding ${w.values[h]}.`, view({ h }));
      w.tone[h] = 'removed';
      if (h === tail) { tail = null; w.snap(L.cut, `Only one node: the list becomes empty`, `h is also the tail, so it was the only node. Set tail to null.`, view({ h }, { rows: [h], ptrs: [{ name: 'h', at: h }, { name: 'tail', at: null }] })); }
      else { w.next[tail] = w.next[h]; w.snap(L.cut2, `tail now points past ${w.values[h]}`, `tail->next becomes h->next (${w.values[w.next[h] as number]}), so ${w.values[w.next[h] as number]} is the new head.`, view({ h }, { rows: [h, ...order()] })); }
      alive.delete(h);
      w.snap(L.del, `Delete ${w.values[h]}`, `${w.values[h]} is no longer linked, so it is freed.`, view());
    } else {
      if (tail === null) { w.output.push('empty'); w.snap(L.rot, 'rotate: the list is empty', 'There is nothing to rotate.', view()); continue; }
      tail = w.next[tail];
      w.snap(L.rot, `tail moves to ${w.values[tail as number]}`, `Moving the tail one step turns the whole circle: the old head is now the tail, and the list starts at ${w.values[w.next[tail as number] as number]}. No node was copied or moved.`, view());
    }
  }
  const fin = order().map((n) => String(w.values[n]));
  w.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run. The list, starting at the head: ${fin.join(', ') || 'empty'}.`, view());
  w.steps[w.steps.length - 1].state.status = 'done';
  return { steps: w.steps, result: { answer: fin.length ? `List from the head: ${fin.join(', ')}` : 'The list is empty', final: fin, output: [...w.output] } };
}

/* ------------------------------------------------------------------- LRU */

export const LRU_CODE = [
  'struct LRU {',
  '    int cap;',
  '    list<pair<int, int>> order;',
  '    unordered_map<int, list<pair<int, int>>::iterator> pos;',
  '    LRU(int c) : cap(c) {}',
  '    int get(int k) {',
  '        auto it = pos.find(k);',
  '        if (it == pos.end()) return -1;',
  '        order.splice(order.begin(), order, it->second);',
  '        return it->second->second;',
  '    }',
  '    void put(int k, int v) {',
  '        auto it = pos.find(k);',
  '        if (it != pos.end()) {',
  '            it->second->second = v;',
  '            order.splice(order.begin(), order, it->second);',
  '            return;',
  '        }',
  '        if ((int)order.size() == cap) {',
  '            pos.erase(order.back().first);',
  '            order.pop_back();',
  '        }',
  '        order.emplace_front(k, v);',
  '        pos[k] = order.begin();',
  '    }',
  '};',
];
export const LRU_OPS = { get: 1, put: 2 } as const;
export const MIN_CAP = 1, MAX_CAP = 5;

export function traceLru(cmds: readonly Cmd[], cap: number): ExecutionTrace<ListMethodState, ListMethodResult> {
  if (!Number.isInteger(cap) || cap < MIN_CAP || cap > MAX_CAP) throw new Error(`The capacity must be a whole number from ${MIN_CAP} to ${MAX_CAP}`);
  for (const c of cmds) if (c.args[0] < 0) throw new RangeError('Keys must be 0 to 99');
  const L = { find: at(LRU_CODE, 'auto it = pos.find(k)'), miss: at(LRU_CODE, 'if (it == pos.end()) return -1'), mv: at(LRU_CODE, 'order.splice', 1), ret: at(LRU_CODE, 'return it->second->second'), upd: at(LRU_CODE, 'it->second->second = v'), mv2: at(LRU_CODE, 'order.splice', 2), full: at(LRU_CODE, 'if ((int)order.size() == cap)'), ev: at(LRU_CODE, 'pos.erase'), ev2: at(LRU_CODE, 'order.pop_back'), add: at(LRU_CODE, 'order.emplace_front'), map: at(LRU_CODE, 'pos[k] = order.begin()') };
  const w = new World();
  const order: [number, number][] = [];
  const hits = { hit: 0, miss: 0, evict: 0 };
  const show = (hot: number | null = null, tone: 'active' | 'done' | 'bad' = 'active'): CacheStrip => ({ label: 'Cache, newest first', items: order.map(([k, v]) => `${k}:${v}`), tones: hot === null ? {} : { [hot]: tone }, pointers: order.length ? (order.length === 1 ? { 0: 'newest = oldest' } : { 0: 'newest', [order.length - 1]: 'oldest' }) : {} });
  const facts = (): Fact[] => [{ label: 'Capacity', value: `${order.length} of ${cap}` }, { label: 'Hits', value: String(hits.hit) }, { label: 'Misses', value: String(hits.miss) }];
  w.snap(undefined, `Start: empty cache, capacity ${cap}`, `An LRU (least recently used) cache keeps at most ${cap} key:value pairs. A list keeps them in order of use, newest at the front. A map from key to list position finds any pair in one step. When the cache is full, the pair at the back (used longest ago) is dropped.`, { strip: show(), facts: facts() });
  for (const c of cmds) {
    const k = c.args[0], idx = order.findIndex(([key]) => key === k);
    if (c.op === 'get') {
      w.snap(L.find, `get ${k}: look in the map`, `The map says whether key ${k} is in the cache, without scanning the list.`, { strip: show(idx >= 0 ? idx : null), facts: facts() });
      if (idx < 0) { hits.miss++; w.output.push('-1'); w.snap(L.miss, `get ${k}: not in the cache`, `Key ${k} is missing, so the answer is -1 and nothing changes.`, { strip: show(), facts: facts() }); continue; }
      hits.hit++;
      const [pair] = order.splice(idx, 1); order.unshift(pair);
      w.snap(L.mv, `Move ${k}:${pair[1]} to the front`, `Using key ${k} makes it the most recently used, so splice moves its node to the front of the list in O(1).`, { strip: show(0, 'done'), facts: facts() });
      w.output.push(String(pair[1]));
      w.snap(L.ret, `get ${k} returns ${pair[1]}`, `The value ${pair[1]} is returned and printed.`, { strip: show(0, 'done'), facts: facts() });
    } else {
      const v = c.args[1];
      w.snap(L.find, `put ${k} ${v}: look in the map`, idx >= 0 ? `Key ${k} is already in the cache (value ${order[idx][1]}).` : `Key ${k} is not in the cache yet.`, { strip: show(idx >= 0 ? idx : null), facts: facts() });
      if (idx >= 0) {
        order[idx][1] = v;
        w.snap(L.upd, `Update ${k} to ${v}`, `Overwrite the old value with ${v}.`, { strip: show(idx), facts: facts() });
        const [pair] = order.splice(idx, 1); order.unshift(pair);
        w.snap(L.mv2, `Move ${k}:${v} to the front`, `Writing counts as a use, so ${k} becomes the newest.`, { strip: show(0, 'done'), facts: facts() });
        continue;
      }
      if (order.length === cap) {
        const [ek, ev] = order[order.length - 1];
        w.snap(L.full, `The cache is full (${cap} of ${cap})`, `There is no room for ${k}. The oldest pair, ${ek}:${ev}, must go.`, { strip: show(order.length - 1, 'bad'), facts: facts() });
        w.snap(L.ev, `Forget key ${ek} in the map`, `Remove key ${ek} from the map first, using the key stored in the last list node.`, { strip: show(order.length - 1, 'bad'), facts: facts() });
        order.pop(); hits.evict++;
        w.snap(L.ev2, `Remove ${ek}:${ev} from the list`, `The back node is dropped. The cache now has room.`, { strip: show(), facts: facts() });
      }
      order.unshift([k, v]);
      w.snap(L.add, `Add ${k}:${v} at the front`, `The new pair is the newest, so it goes at the front.`, { strip: show(0, 'done'), facts: facts() });
      w.snap(L.map, `Record key ${k} in the map`, `The map now points key ${k} at its list node, so later lookups are O(1).`, { strip: show(0, 'done'), facts: facts() });
    }
  }
  const fin = order.map(([k, v]) => `${k}:${v}`);
  w.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run: ${plural(hits.hit, 'hit')}, ${plural(hits.miss, 'miss')}, ${plural(hits.evict, 'eviction')}. Cache, newest first: ${fin.join(', ') || 'empty'}.`, { strip: show(), facts: facts() });
  w.steps[w.steps.length - 1].state.status = 'done';
  return { steps: w.steps, result: { answer: `Cache (newest first): ${fin.join(', ') || 'empty'}. ${plural(hits.hit, 'hit')}, ${plural(hits.miss, 'miss')}, ${plural(hits.evict, 'eviction')}`, final: fin, output: [...w.output] } };
}

/* -------------------------------------------------------------- registry */

export interface ListMethodInfo {
  id: ListMethodId; name: string; code: readonly string[];
  label: string; hint: string; extraLabel?: string; extraHint?: string;
  time: string; summary: string; rule: string; shortcut: string; mistake: string;
}
export const LIST_METHODS: Record<ListMethodId, ListMethodInfo> = {
  nth: { id: 'nth', name: 'Remove n-th from the end', code: NTH_CODE, label: 'List', hint: `up to ${MAX_NODES} whole numbers`, extraLabel: 'n', extraHint: '1 = the last node', time: 'O(n) time, O(1) space, one pass',
    summary: 'Remove the n-th node counting from the end in a single pass, using two pointers that keep a gap of n nodes.', rule: 'Move fast n nodes ahead. Then move fast and slow together until fast is at the last node. slow is then just before the node to remove.', shortcut: 'No need to count the list first: the gap between the pointers measures the distance from the end.', mistake: 'If fast is null after the first n moves, the node to remove is the head itself.' },
  palindrome: { id: 'palindrome', name: 'Palindrome check', code: PAL_CODE, label: 'List', hint: `up to ${MAX_NODES} whole numbers`, time: 'O(n) time, O(1) space',
    summary: 'Decide whether a list reads the same forwards and backwards, by reversing its second half and comparing.', rule: 'Find the middle with slow and fast pointers. Reverse from the middle to the end. Compare the first half with the reversed half from both ends.', shortcut: 'Reversing half of the list in place needs no extra memory, unlike copying the values into an array.', mistake: 'Reversing changes the list. A real program should reverse the second half back afterwards.' },
  doubly: { id: 'doubly', name: 'Doubly linked list', code: DOUBLY_CODE, label: 'Commands', hint: `up to ${MAX_COMMANDS}: insertFront x, insertBack x, removeFront, removeBack, remove x`, time: 'O(1) at the ends, O(n) to find a value',
    summary: 'Every node points both forward (next) and backward (prev), so a node can be removed without searching for the one before it.', rule: 'To insert, set the new node\'s two pointers, then fix the neighbour\'s pointer, then head or tail. To unlink a node, connect its two neighbours to each other.', shortcut: 'With head and tail both stored, both ends cost O(1), including removing the last node.', mistake: 'Forgetting the prev side: every change to a next pointer usually needs a matching change to a prev pointer.' },
  circular: { id: 'circular', name: 'Circular linked list', code: CIRC_CODE, label: 'Commands', hint: `up to ${MAX_COMMANDS}: addFront x, addBack x, removeFront, rotate`, time: 'O(1) for every command',
    summary: 'The last node points back to the first, so there is no null at the end. Keeping only the tail pointer reaches both ends.', rule: 'head = tail->next. To add at the back, add at the front and then move the tail one node forward. To rotate, just move the tail.', shortcut: 'Rotating a circle by any amount is just moving the tail pointer. No node is copied.', mistake: 'A loop over the list must stop when it comes back to the start, not when it reaches null, or it never ends.' },
  lru: { id: 'lru', name: 'LRU cache', code: LRU_CODE, label: 'Commands', hint: `up to ${MAX_COMMANDS}: get k, put k v (keys 0 to 99)`, extraLabel: 'Capacity', extraHint: '1 to 5', time: 'O(1) per get or put',
    summary: 'A cache that throws away the least recently used pair when full. A linked list keeps the order of use and a map finds any pair directly.', rule: 'Every get or put moves its pair to the front. When a new key arrives and the cache is full, remove the pair at the back first.', shortcut: 'The list gives O(1) move-to-front and remove-from-back. The map gives O(1) lookup. Neither alone is enough.', mistake: 'Remember to remove the evicted key from the map as well as from the list, or old keys appear to be in the cache.' },
};
export const LIST_METHOD_IDS = Object.keys(LIST_METHODS) as ListMethodId[];

export function traceListMethod(id: ListMethodId, text: string, extra: string): ExecutionTrace<ListMethodState, ListMethodResult> {
  const num = (s: string, what: string) => { if (s.trim() === '') throw new Error(`${what}: enter a whole number`); const v = Number(s); if (!Number.isInteger(v)) throw new Error(`${what}: "${s.trim()}" is not a whole number`); return v; };
  switch (id) {
    case 'nth': return traceNth(parseValues(text, 'List', MAX_NODES), num(extra, 'n'));
    case 'palindrome': return tracePalindrome(parseValues(text, 'List', MAX_NODES));
    case 'doubly': return traceDoubly(parseCmds(text, DOUBLY_OPS, 'insertBack 5, removeFront'));
    case 'circular': return traceCircularList(parseCmds(text, CIRC_OPS, 'addBack 5, rotate'));
    case 'lru': return traceLru(parseCmds(text, LRU_OPS, 'put 1 10, get 1'), num(extra, 'Capacity'));
    default: throw new RangeError(`Unknown method: ${String(id)}`);
  }
}
