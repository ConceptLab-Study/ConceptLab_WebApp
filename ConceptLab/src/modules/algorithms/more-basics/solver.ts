import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { fmt } from '../../../utils/format';

/**
 * Five more basics: a double-ended queue, a circular queue, a priority queue (min-heap), a monotonic
 * stack (next greater item) and fast-doubling Fibonacci. Pure TypeScript with recorded traces.
 */
export const MAX_COMMANDS = 40;
export const MAX_ITEMS = 30;
export const MAX_FIB = 90;

export type MoreId = 'deque' | 'circular' | 'heap' | 'monotonic' | 'fastfib';
export type MTone = 'default' | 'done' | 'active' | 'bad' | 'dim';
export interface Fact { label: string; value: string }
export interface Strip { label: string; items: readonly string[]; tones: Readonly<Record<number, MTone>>; pointers: Readonly<Record<number, string>> }
export interface MoreState { strips: readonly Strip[]; facts: readonly Fact[]; output: readonly string[]; status: 'running' | 'done' }
export type MoreStep = ExecutionStep<MoreState>;
export interface MoreResult { answer: string; output: string[]; final: string[] }

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const at = (code: readonly string[], frag: string): number => {
  const i = code.findIndex((l) => l.includes(frag));
  if (i < 0) throw new Error(`listing line not found: ${frag}`);
  return i + 1;
};
const strip = (label: string, items: readonly (string | number)[], tones: Record<number, MTone> = {}, pointers: Record<number, string> = {}): Strip => ({ label, items: items.map((x) => (typeof x === 'number' ? fmt(x) : x)), tones, pointers });

class Rec {
  steps: MoreStep[] = [];
  output: string[] = [];
  snap(line: number | undefined, action: string, explanation: string, strips: Strip[], facts: Fact[] = [], status: MoreState['status'] = 'running') {
    this.steps.push({ line, action, explanation, state: { strips, facts, output: [...this.output], status } });
  }
}

/* --------------------------------------------------------------- commands */

export interface Cmd { op: string; value?: number }
export function parseOps(text: string, ops: Readonly<Record<string, boolean>>, example: string): Cmd[] {
  const parts = text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Enter at least one command');
  if (parts.length > MAX_COMMANDS) throw new RangeError(`Please use at most ${MAX_COMMANDS} commands (you entered ${parts.length})`);
  const names = Object.keys(ops);
  return parts.map((p, i) => {
    const [word, ...rest] = p.split(/\s+/);
    const op = names.find((n) => n.toLowerCase() === word.toLowerCase());
    const where = `Command ${i + 1} ("${p}")`;
    if (!op) throw new Error(`${where} is not known. Use ${names.join(', ')} (for example "${example}")`);
    if (ops[op]) {
      if (rest.length !== 1) throw new Error(`${where}: ${op} needs one number, for example "${op} 5"`);
      const value = Number(rest[0]);
      if (!Number.isFinite(value)) throw new Error(`${where}: "${rest[0]}" is not a number`);
      return { op, value };
    }
    if (rest.length) throw new Error(`${where}: ${op} does not take a value`);
    return { op };
  });
}

/* ------------------------------------------------------------------ deque */

export const DEQUE_CODE = [
  'void run(deque<int>& d, const string& op, int x) {',
  '    if (op == "pushFront") d.push_front(x);',
  '    else if (op == "pushBack") d.push_back(x);',
  '    else if (d.empty()) cout << "underflow\\n";',
  '    else if (op == "popFront") d.pop_front();',
  '    else if (op == "popBack") d.pop_back();',
  '    else if (op == "front") cout << d.front() << "\\n";',
  '    else if (op == "back") cout << d.back() << "\\n";',
  '}',
];
export const DEQUE_OPS = { pushFront: true, pushBack: true, popFront: false, popBack: false, front: false, back: false } as const;

export function traceDeque(cmds: readonly Cmd[]): ExecutionTrace<MoreState, MoreResult> {
  const L = { pf: at(DEQUE_CODE, 'push_front'), pb: at(DEQUE_CODE, 'push_back'), under: at(DEQUE_CODE, 'underflow'), rf: at(DEQUE_CODE, 'pop_front'), rb: at(DEQUE_CODE, 'pop_back'), f: at(DEQUE_CODE, 'd.front()'), b: at(DEQUE_CODE, 'd.back()') };
  const d: number[] = [], r = new Rec();
  const view = (hot: 'front' | 'back' | null, tone: MTone = 'active'): Strip[] => [strip('Deque, front to back', d, hot === 'front' && d.length ? { 0: tone } : hot === 'back' && d.length ? { [d.length - 1]: tone } : {}, d.length ? (d.length === 1 ? { 0: 'front = back' } : { 0: 'front', [d.length - 1]: 'back' }) : {})];
  const facts = (): Fact[] => [{ label: 'Items', value: String(d.length) }];
  r.snap(undefined, 'Start with an empty deque', 'A deque (double-ended queue) lets you add and remove at both ends, so it works as a stack, a queue, or both at once.', view(null), facts());
  cmds.forEach((c) => {
    if (c.op === 'pushFront') { d.unshift(c.value!); r.snap(L.pf, `pushFront ${fmt(c.value!)}`, `Add ${fmt(c.value!)} at the front. It is now the first item.`, view('front'), facts()); }
    else if (c.op === 'pushBack') { d.push(c.value!); r.snap(L.pb, `pushBack ${fmt(c.value!)}`, `Add ${fmt(c.value!)} at the back. It is now the last item.`, view('back'), facts()); }
    else if (d.length === 0) { r.output.push('underflow'); r.snap(L.under, `${c.op}: the deque is empty`, 'There is nothing to take or look at, so it prints "underflow".', view(null), facts()); }
    else if (c.op === 'popFront') { const v = d.shift()!; r.snap(L.rf, 'popFront', `Remove ${fmt(v)} from the front.`, view('front', 'done'), [...facts(), { label: 'Removed', value: fmt(v) }]); }
    else if (c.op === 'popBack') { const v = d.pop()!; r.snap(L.rb, 'popBack', `Remove ${fmt(v)} from the back.`, view('back', 'done'), [...facts(), { label: 'Removed', value: fmt(v) }]); }
    else if (c.op === 'front') { r.output.push(fmt(d[0])); r.snap(L.f, 'front', `The front item is ${fmt(d[0])}. It is printed and stays.`, view('front'), facts()); }
    else { r.output.push(fmt(d[d.length - 1])); r.snap(L.b, 'back', `The back item is ${fmt(d[d.length - 1])}. It is printed and stays.`, view('back'), facts()); }
  });
  r.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run. The deque ends with ${plural(d.length, 'item')}.`, view(null), facts(), 'done');
  return { steps: r.steps, result: { answer: `Final deque: ${d.length ? d.map(fmt).join(', ') + ' (front first)' : 'empty'}`, output: [...r.output], final: d.map(fmt) } };
}

/* --------------------------------------------------------------- circular */

export const CIRC_CODE = [
  'struct CircularQueue {',
  '    vector<int> a;',
  '    int head = 0, count = 0;',
  '    CircularQueue(int cap) : a(cap) {}',
  '    bool enqueue(int x) {',
  '        if (count == (int)a.size()) return false;',
  '        a[(head + count) % a.size()] = x;',
  '        count++;',
  '        return true;',
  '    }',
  '    bool dequeue(int& x) {',
  '        if (count == 0) return false;',
  '        x = a[head];',
  '        head = (head + 1) % a.size();',
  '        count--;',
  '        return true;',
  '    }',
  '};',
];
export const CIRC_OPS = { enqueue: true, dequeue: false } as const;
export const MIN_CAP = 2, MAX_CAP = 8;

export function traceCircular(cmds: readonly Cmd[], cap: number): ExecutionTrace<MoreState, MoreResult> {
  if (!Number.isInteger(cap) || cap < MIN_CAP || cap > MAX_CAP) throw new Error(`The size must be a whole number from ${MIN_CAP} to ${MAX_CAP}`);
  const L = { full: at(CIRC_CODE, 'if (count == (int)'), put: at(CIRC_CODE, 'a[(head + count)'), inc: at(CIRC_CODE, 'count++'), empty: at(CIRC_CODE, 'if (count == 0)'), take: at(CIRC_CODE, 'x = a[head]'), move: at(CIRC_CODE, 'head = (head + 1)'), dec: at(CIRC_CODE, 'count--') };
  const a: (number | null)[] = new Array<number | null>(cap).fill(null);
  let head = 0, count = 0;
  const r = new Rec();
  const view = (tones: Record<number, MTone> = {}): Strip[] => {
    const tail = (head + count) % cap;
    const pointers: Record<number, string> = {};
    pointers[head] = 'head';
    pointers[tail] = tail === head ? 'head = next' : 'next';
    const t: Record<number, MTone> = {};
    a.forEach((v, i) => { t[i] = v === null ? 'dim' : 'default'; });
    return [strip(`Circular queue, ${cap} slots`, a.map((v) => (v === null ? '' : fmt(v))), { ...t, ...tones }, pointers)];
  };
  const facts = (): Fact[] => [{ label: 'Head', value: String(head) }, { label: 'Count', value: `${count} of ${cap}` }];
  r.snap(undefined, `Start: ${cap} empty slots`, `The queue lives in a fixed array of ${cap} slots. "head" is the front item's slot, and the next free slot is (head + count) mod ${cap}. When an index reaches the end it wraps round to 0, so freed slots at the start get reused.`, view(), facts());
  let full = 0, empty = 0;
  cmds.forEach((c) => {
    if (c.op === 'enqueue') {
      if (count === cap) { full++; r.output.push('full'); r.snap(L.full, `enqueue ${fmt(c.value!)}: the queue is full`, `All ${cap} slots hold items (count = ${cap}), so ${fmt(c.value!)} is refused and the program prints "full".`, view(), facts()); return; }
      const slot = (head + count) % cap;
      a[slot] = c.value!; r.snap(L.put, `enqueue ${fmt(c.value!)}: slot (${head} + ${count}) mod ${cap} = ${slot}`, `The next free slot is (head + count) mod ${cap} = (${head} + ${count}) mod ${cap} = ${slot}${head + count >= cap ? ', which wrapped round past the end' : ''}. Put ${fmt(c.value!)} there.`, view({ [slot]: 'active' }), facts());
      count++; r.snap(L.inc, `count = ${count}`, `The queue now holds ${plural(count, 'item')}.`, view({ [slot]: 'done' }), facts());
    } else {
      if (count === 0) { empty++; r.output.push('empty'); r.snap(L.empty, 'dequeue: the queue is empty', 'count is 0, so there is nothing to take and the program prints "empty".', view(), facts()); return; }
      const v = a[head]!;
      r.snap(L.take, `dequeue: take ${fmt(v)} from slot ${head}`, `The front item is at slot ${head}. Take ${fmt(v)}.`, view({ [head]: 'active' }), [...facts(), { label: 'Taken', value: fmt(v) }]);
      const old = head;
      a[old] = null; head = (head + 1) % cap;
      r.snap(L.move, `head = (${old} + 1) mod ${cap} = ${head}`, `Move head one slot on${old + 1 >= cap ? ', wrapping round to 0' : ''}. The old slot ${old} is free again.`, view({ [old]: 'dim' }), facts());
      count--; r.snap(L.dec, `count = ${count}`, `The queue now holds ${plural(count, 'item')}.`, view(), facts());
    }
  });
  const items = Array.from({ length: count }, (_, k) => fmt(a[(head + k) % cap]!));
  r.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run, ${full} refused as full and ${empty} on an empty queue.`, view(), facts(), 'done');
  return { steps: r.steps, result: { answer: `Final queue: ${items.length ? items.join(', ') + ' (front first)' : 'empty'}${full || empty ? `. ${full} full, ${empty} empty` : ''}`, output: [...r.output], final: items } };
}

/* ------------------------------------------------------------------- heap */

export const HEAP_CODE = [
  'struct MinHeap {',
  '    vector<int> h;',
  '    void insert(int x) {',
  '        h.push_back(x);',
  '        int i = h.size() - 1;',
  '        while (i > 0 && h[(i - 1) / 2] > h[i]) {',
  '            swap(h[(i - 1) / 2], h[i]);',
  '            i = (i - 1) / 2;',
  '        }',
  '    }',
  '    int extractMin() {',
  '        int top = h[0];',
  '        h[0] = h.back();',
  '        h.pop_back();',
  '        int i = 0, n = h.size();',
  '        while (true) {',
  '            int l = 2 * i + 1, r = l + 1, m = i;',
  '            if (l < n && h[l] < h[m]) m = l;',
  '            if (r < n && h[r] < h[m]) m = r;',
  '            if (m == i) break;',
  '            swap(h[i], h[m]);',
  '            i = m;',
  '        }',
  '        return top;',
  '    }',
  '};',
];
export const HEAP_OPS = { insert: true, extractMin: false, peek: false } as const;

export function traceHeap(cmds: readonly Cmd[]): ExecutionTrace<MoreState, MoreResult> {
  const L = { push: at(HEAP_CODE, 'h.push_back(x)'), up: at(HEAP_CODE, 'while (i > 0'), swapUp: at(HEAP_CODE, 'swap(h[(i - 1)'), top: at(HEAP_CODE, 'int top = h[0]'), mv: at(HEAP_CODE, 'h[0] = h.back()'), pop: at(HEAP_CODE, 'h.pop_back()'), kids: at(HEAP_CODE, 'if (r < n && h[r]'), stop: at(HEAP_CODE, 'if (m == i) break'), swapDown: at(HEAP_CODE, 'swap(h[i], h[m])'), ret: at(HEAP_CODE, 'return top') };
  const h: number[] = [], r = new Rec();
  const view = (tones: Record<number, MTone> = {}, pointers: Record<number, string> = {}): Strip[] => [strip('Heap array (children of i are 2i+1 and 2i+2)', h, tones, h.length && !Object.keys(pointers).includes('0') ? { 0: 'min', ...pointers } : pointers)];
  const facts = (): Fact[] => [{ label: 'Items', value: String(h.length) }, { label: 'Smallest', value: h.length ? fmt(h[0]) : '-' }];
  r.snap(undefined, 'Start with an empty heap', 'A min-heap keeps the smallest item at index 0. Every item is at most as big as its two children, so the parent of index i is (i − 1) / 2 rounded down.', view(), facts());
  let under = 0;
  cmds.forEach((c) => {
    if (c.op === 'insert') {
      h.push(c.value!);
      let i = h.length - 1;
      r.snap(L.push, `insert ${fmt(c.value!)}: add at index ${i}`, `Put ${fmt(c.value!)} in the first free place, the end of the array (index ${i}). It may be too small for its spot, so it will move up.`, view({ [i]: 'active' }, { [i]: 'new' }), facts());
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (h[p] > h[i]) {
          const pv = h[p], iv = h[i];
          [h[p], h[i]] = [h[i], h[p]];
          r.snap(L.swapUp, `Swap: ${fmt(pv)} > ${fmt(iv)}`, `The parent at index ${p} is ${fmt(pv)}, larger than ${fmt(iv)} at index ${i}. Swap them so the smaller one is above.`, view({ [p]: 'active', [i]: 'done' }, { [p]: 'up' }), facts());
          i = p;
        } else {
          r.snap(L.up, `Stop: ${fmt(h[p])} ≤ ${fmt(h[i])}`, `The parent at index ${p} is ${fmt(h[p])}, not larger than ${fmt(h[i])}, so the item is in the right place.`, view({ [i]: 'done', [p]: 'default' }), facts());
          break;
        }
      }
      if (i === 0 && h.length > 1) r.snap(L.up, 'Reached the top', 'The item is at index 0, the root, so there is no parent left to compare with.', view({ 0: 'done' }), facts());
    } else if (h.length === 0) { under++; r.output.push('underflow'); r.snap(L.top, `${c.op}: the heap is empty`, 'There is nothing to look at or remove, so it prints "underflow".', view(), facts()); }
    else if (c.op === 'peek') { r.output.push(fmt(h[0])); r.snap(L.top, 'peek', `The smallest item is ${fmt(h[0])} at index 0. It is printed and stays.`, view({ 0: 'active' }), facts()); }
    else {
      const top = h[0];
      r.snap(L.top, `extractMin: the smallest is ${fmt(top)}`, `The answer is always the root, ${fmt(top)}. Remove it, then repair the gap.`, view({ 0: 'active' }), [...facts(), { label: 'Removing', value: fmt(top) }]);
      h[0] = h[h.length - 1];
      r.snap(L.mv, `Move the last item (${fmt(h[0])}) to the root`, `Fill the hole at the top with the last item of the array, ${fmt(h[0])}. It is probably too big, so it will sink.`, view({ 0: 'active', [h.length - 1]: 'dim' }, { [h.length - 1]: 'last' }), facts());
      h.pop();
      r.snap(L.pop, 'Remove the last place', `The array is one shorter. Now ${plural(h.length, 'item')} remain.`, view(h.length ? { 0: 'active' } : {}), facts());
      let i = 0;
      const n = h.length;
      for (;;) {
        const l = 2 * i + 1, rr = l + 1;
        let m = i;
        if (l < n && h[l] < h[m]) m = l;
        if (rr < n && h[rr] < h[m]) m = rr;
        const kids = [l, rr].filter((k) => k < n);
        if (m === i) {
          r.snap(L.stop, kids.length ? `Stop: ${fmt(h[i])} ≤ its ${kids.length === 1 ? 'child' : 'children'}` : `Stop: index ${i} has no children`, kids.length ? `${fmt(h[i])} is not larger than ${kids.map((k) => fmt(h[k])).join(' or ')}, so it is in the right place.` : `Index ${i} has no children (they would be at ${l} and ${rr}, past the end), so it stays.`, view({ [i]: 'done' }), facts());
          break;
        }
        r.snap(L.kids, `The smaller child is ${fmt(h[m])} at index ${m}`, `Compare ${fmt(h[i])} at index ${i} with its ${kids.length === 1 ? 'child' : 'children'} ${kids.map((k) => `${fmt(h[k])} (index ${k})`).join(' and ')}. The smallest is ${fmt(h[m])}, so it must move up.`, view({ [i]: 'active', [m]: 'bad' }), facts());
        const iv = h[i], mv = h[m];
        [h[i], h[m]] = [h[m], h[i]];
        r.snap(L.swapDown, `Swap ${fmt(iv)} with ${fmt(mv)}`, `Swap so ${fmt(mv)} moves up to index ${i} and ${fmt(iv)} sinks to index ${m}.`, view({ [i]: 'done', [m]: 'active' }), facts());
        i = m;
      }
      r.output.push(fmt(top));
      r.snap(L.ret, `Return ${fmt(top)}`, `The heap is repaired. ${fmt(top)} is printed.`, view(), facts());
    }
  });
  r.snap(undefined, 'All commands done', `${plural(cmds.length, 'command')} run${under ? `, ${plural(under, 'underflow')}` : ''}. Items would come out in this order: ${[...h].sort((x, y) => x - y).map(fmt).join(', ') || 'none left'}.`, view(), facts(), 'done');
  return { steps: r.steps, result: { answer: `Heap array: ${h.length ? h.map(fmt).join(', ') : 'empty'}. Smallest: ${h.length ? fmt(h[0]) : 'none'}`, output: [...r.output], final: h.map(fmt) } };
}

/* -------------------------------------------------------------- monotonic */

export const MONO_CODE = [
  'vector<int> nextGreater(const vector<int>& a) {',
  '    int n = a.size();',
  '    vector<int> res(n, -1);',
  '    stack<int> st;',
  '    for (int i = 0; i < n; i++) {',
  '        while (!st.empty() && a[st.top()] < a[i]) {',
  '            res[st.top()] = a[i];',
  '            st.pop();',
  '        }',
  '        st.push(i);',
  '    }',
  '    return res;',
  '}',
];

export function traceMonotonic(values: readonly number[]): ExecutionTrace<MoreState, MoreResult> {
  if (values.length === 0) throw new Error('Enter at least one number');
  if (values.length > MAX_ITEMS) throw new RangeError(`Please use at most ${MAX_ITEMS} numbers (you entered ${values.length})`);
  if (values.some((v) => !Number.isFinite(v))) throw new Error('Every item must be a number');
  const L = { loop: at(MONO_CODE, 'for (int i'), pop: at(MONO_CODE, 'while (!st.empty()'), set: at(MONO_CODE, 'res[st.top()]'), pop2: at(MONO_CODE, 'st.pop()'), push: at(MONO_CODE, 'st.push(i)'), ret: at(MONO_CODE, 'return res') };
  const a = values, n = a.length, res: (number | null)[] = new Array<number | null>(n).fill(null), st: number[] = [], r = new Rec();
  const shown = (done: boolean) => res.map((v) => (v !== null ? fmt(v) : done ? '-1' : '?'));
  const view = (i: number | null, tones: Record<number, MTone> = {}, done = false): Strip[] => [
    strip('Items', a, { ...(i !== null ? { [i]: 'active' as MTone } : {}), ...tones }, i !== null ? { [i]: 'i' } : {}),
    strip('Stack (bottom to top), shown as the items it holds', st.map((k) => fmt(a[k])), st.length ? { [st.length - 1]: 'active' } : {}, st.length ? { [st.length - 1]: 'top' } : {}),
    strip('Next greater item (? = not known yet)', shown(done), Object.fromEntries(res.map((v, k) => [k, (v !== null ? 'done' : done ? 'dim' : 'default') as MTone])) as Record<number, MTone>),
  ];
  r.snap(L.loop, 'Start', 'For each item we want the first item to its right that is bigger. The stack holds items still waiting for that. Their values always go down from bottom to top, which is why it is called monotonic.', view(null));
  for (let i = 0; i < n; i++) {
    r.snap(L.loop, `Read a[${i}] = ${fmt(a[i])}`, st.length ? `The top of the stack waits for something bigger. Is ${fmt(a[st[st.length - 1]])} smaller than ${fmt(a[i])}?` : 'The stack is empty, so nothing is waiting.', view(i));
    while (st.length && a[st[st.length - 1]] < a[i]) {
      const k = st[st.length - 1];
      res[k] = a[i];
      r.snap(L.set, `${fmt(a[k])} < ${fmt(a[i])}: answer for index ${k} is ${fmt(a[i])}`, `${fmt(a[i])} is the first bigger item after ${fmt(a[k])}, so its answer is ${fmt(a[i])}.`, view(i, { [k]: 'done' }));
      st.pop();
      r.snap(L.pop2, `Pop index ${k}`, `${fmt(a[k])} has its answer, so it leaves the stack.`, view(i));
    }
    if (st.length) r.snap(L.pop, `${fmt(a[st[st.length - 1]])} is not smaller than ${fmt(a[i])}`, 'The top item is at least as big, so nothing more is answered by this item.', view(i));
    st.push(i);
    r.snap(L.push, `Push index ${i}`, `${fmt(a[i])} now waits for a bigger item to its right.`, view(i));
  }
  const final = res.map((v) => (v === null ? -1 : v));
  r.snap(L.ret, 'Done', `Items still on the stack (${st.map((k) => fmt(a[k])).join(', ') || 'none'}) never found a bigger one, so their answer stays −1.`, view(null, {}, true), [], 'done');
  return { steps: r.steps, result: { answer: `Next greater: ${final.map(fmt).join(', ')}`, output: [], final: final.map(fmt) } };
}

/* ------------------------------------------------------------- fast fib */

export const FASTFIB_CODE = [
  'long long fastFib(long long n) {',
  '    long long a = 0, b = 1;',
  '    for (int bit = 62; bit >= 0; bit--) {',
  '        long long c = a * (2 * b - a);',
  '        long long d = a * a + b * b;',
  '        if ((n >> bit) & 1) { a = d; b = c + d; }',
  '        else { a = c; b = d; }',
  '    }',
  '    return a;',
  '}',
];

export function traceFastFib(n: number): ExecutionTrace<MoreState, MoreResult> {
  if (!Number.isInteger(n) || n < 0) throw new Error('n must be a whole number, 0 or more');
  if (n > MAX_FIB) throw new RangeError(`n can be at most ${MAX_FIB} (larger values no longer fit in a 64-bit number)`);
  const L = { init: at(FASTFIB_CODE, 'long long a = 0'), loop: at(FASTFIB_CODE, 'for (int bit'), cd: at(FASTFIB_CODE, 'long long d ='), one: at(FASTFIB_CODE, 'if ((n >> bit)'), zero: at(FASTFIB_CODE, 'else { a = c'), ret: at(FASTFIB_CODE, 'return a') };
  const bits = n === 0 ? [] : n.toString(2).split('');
  const r = new Rec();
  let a = 0n, b = 1n, k = 0;
  const view = (upto: number, tones: Record<number, MTone> = {}): Strip[] => [
    strip('Bits of n, left to right', bits.length ? bits : ['0'], bits.length ? Object.fromEntries(bits.map((_, i) => [i, (i < upto ? 'done' : 'default') as MTone])) as Record<number, MTone> : {}, {}),
    strip('Pair (F(k), F(k+1))', [a.toString(), b.toString()], tones, { 0: 'a', 1: 'b' }),
  ];
  const facts = (): Fact[] => [{ label: 'k', value: String(k) }, { label: 'a = F(k)', value: a.toString() }, { label: 'b = F(k+1)', value: b.toString() }];
  r.snap(L.init, `Start: k = 0, a = F(0) = 0, b = F(1) = 1`, `Fast doubling builds F(n) from the binary digits of n = ${n} (${bits.join('') || '0'}). It keeps a pair a = F(k), b = F(k + 1) where k is the number made by the bits read so far. Each bit doubles k with two formulas, and a 1 bit adds one more.`, view(0), facts());
  bits.forEach((bit, idx) => {
    const c = a * (2n * b - a), d = a * a + b * b;
    const oldK = k, oa = a, ob = b;
    r.snap(L.cd, `c = F(${2 * oldK}) = ${c}, d = F(${2 * oldK + 1}) = ${d}`, `Doubling: F(2k) = F(k) × (2 × F(k+1) − F(k)) = ${oa} × (2 × ${ob} − ${oa}) = ${c}, and F(2k+1) = F(k)² + F(k+1)² = ${oa}² + ${ob}² = ${d}.`, view(idx, { 0: 'active', 1: 'active' }), facts());
    if (bit === '1') { a = d; b = c + d; k = 2 * oldK + 1; r.snap(L.one, `Bit ${bit}: k = 2 × ${oldK} + 1 = ${k}`, `The bit is 1, so k doubles and goes up by one: a = d = ${a}, b = c + d = ${b}.`, view(idx + 1, { 0: 'done', 1: 'done' }), facts()); }
    else { a = c; b = d; k = 2 * oldK; r.snap(L.zero, `Bit ${bit}: k = 2 × ${oldK} = ${k}`, `The bit is 0, so k just doubles: a = c = ${a}, b = d = ${b}.`, view(idx + 1, { 0: 'done', 1: 'done' }), facts()); }
  });
  r.snap(L.ret, `F(${n}) = ${a}`, `All the bits are read, so k = ${n} and a = F(${n}) = ${a}. That took ${plural(bits.length, 'round')}, one per binary digit, instead of about ${n} additions.`, view(bits.length, { 0: 'done' }), facts(), 'done');
  return { steps: r.steps, result: { answer: `F(${n}) = ${a}`, output: [], final: [a.toString()] } };
}

/* --------------------------------------------------------------- registry */

export interface MoreInfo {
  id: MoreId; name: string; code: readonly string[];
  label: string; hint: string; extraLabel?: string;
  best: string; average: string; worst: string; space: string;
  summary: string; rule: string; shortcut: string; mistake: string;
}

export const MORE_METHODS: Record<MoreId, MoreInfo> = {
  deque: { id: 'deque', name: 'Deque', code: DEQUE_CODE, label: 'Commands', hint: `up to ${MAX_COMMANDS}: pushFront x, pushBack x, popFront, popBack, front, back`, best: 'O(1)', average: 'O(1)', worst: 'O(1)', space: 'O(n)',
    summary: 'A queue you can add to and take from at both ends, so it works as a stack, a queue or both.', rule: 'pushFront and popFront work at the left end, pushBack and popBack at the right end. Every operation takes constant time.', shortcut: 'Only pushBack with popBack is a stack. Only pushBack with popFront is a queue.', mistake: 'Check for empty before popping or looking at an end.' },
  circular: { id: 'circular', name: 'Circular queue', code: CIRC_CODE, label: 'Commands', hint: 'enqueue x, dequeue', extraLabel: 'Slots', best: 'O(1)', average: 'O(1)', worst: 'O(1)', space: 'O(capacity)',
    summary: 'A queue in a fixed-size array. The ends wrap round with mod, so freed slots at the start are reused.', rule: 'next free slot = (head + count) mod size. After a dequeue, head = (head + 1) mod size.', shortcut: 'Keeping a count makes "full" and "empty" easy to tell apart, because head and tail alone look the same in both cases.', mistake: 'Without a count, a full and an empty queue both have head equal to tail.' },
  heap: { id: 'heap', name: 'Priority queue (min-heap)', code: HEAP_CODE, label: 'Commands', hint: `up to ${MAX_COMMANDS}: insert x, extractMin, peek`, best: 'O(1) peek', average: 'O(log n)', worst: 'O(log n)', space: 'O(n)',
    summary: 'Always hands back the smallest item first. Stored in an array as a tree where every parent is at most its children.', rule: 'Insert at the end and swap upward while the parent is bigger. Extract the root, move the last item to the root and swap downward with the smaller child.', shortcut: 'The tree is only about log n levels tall, so each repair takes at most that many swaps.', mistake: 'Swap with the smaller of the two children, not just any child, or the order breaks.' },
  monotonic: { id: 'monotonic', name: 'Monotonic stack', code: MONO_CODE, label: 'Items', hint: 'numbers separated by commas or spaces', best: 'O(n)', average: 'O(n)', worst: 'O(n)', space: 'O(n)',
    summary: 'For each item, find the next bigger item to its right in one pass, using a stack whose values only go down.', rule: 'While the top of the stack is smaller than the new item, the new item is its answer: pop it. Then push the new item.', shortcut: 'Every item is pushed once and popped once, so the total work is O(n), not O(n²).', mistake: 'Store indexes on the stack, not values, so you know where to write each answer.' },
  fastfib: { id: 'fastfib', name: 'Fast doubling Fibonacci', code: FASTFIB_CODE, label: 'n', hint: `a whole number from 0 to ${MAX_FIB}`, best: 'O(log n)', average: 'O(log n)', worst: 'O(log n)', space: 'O(1)',
    summary: 'Compute F(n) in about log n rounds by doubling the index, instead of adding up n times.', rule: 'F(2k) = F(k) × (2F(k+1) − F(k)) and F(2k+1) = F(k)² + F(k+1)². Read the bits of n from the left: a 0 bit doubles k, a 1 bit doubles it and adds one.', shortcut: 'n has about log₂ n bits, so the loop runs that many times. For n = 90 that is 7 rounds, not 90 additions.', mistake: 'Use the pair (F(k), F(k+1)), not just F(k), because the formulas need both.' },
};
export const MORE_IDS = Object.keys(MORE_METHODS) as MoreId[];

export function traceMore(id: MoreId, text: string, extra: string): ExecutionTrace<MoreState, MoreResult> {
  switch (id) {
    case 'deque': return traceDeque(parseOps(text, DEQUE_OPS, 'pushBack 5, popFront'));
    case 'circular': {
      const cap = extra.trim() === '' ? NaN : Number(extra);
      if (!Number.isFinite(cap)) throw new Error('Slots: enter a whole number from 2 to 8');
      return traceCircular(parseOps(text, CIRC_OPS, 'enqueue 5, dequeue'), cap);
    }
    case 'heap': return traceHeap(parseOps(text, HEAP_OPS, 'insert 5, extractMin'));
    case 'monotonic': {
      const parts = text.split(/[\s,;]+/).filter(Boolean);
      const vals = parts.map(Number);
      const bad = parts.findIndex((_, i) => !Number.isFinite(vals[i]));
      if (bad >= 0) throw new Error(`"${parts[bad]}" is not a number`);
      return traceMonotonic(vals);
    }
    case 'fastfib': {
      if (text.trim() === '') throw new Error('Enter a value for n');
      const n = Number(text);
      if (!Number.isFinite(n)) throw new Error(`"${text.trim()}" is not a number`);
      return traceFastFib(n);
    }
    default: throw new RangeError(`Unknown method: ${String(id)}`);
  }
}
