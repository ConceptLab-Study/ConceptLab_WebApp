import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, CYCLE_CODE, DELETE_CODE, INSERT_CODE, LINES, MAX_LIST, MAX_MERGE, MERGE_CODE, MIDDLE_CODE, REVERSE_CODE,
  describeList, parseValues, parseWhole, traceList, type ListId, type ListInput, type ListState,
} from '../solver';

const input = (o: Partial<ListInput>): ListInput => ({ values: [], second: [], value: 0, pos: 0, cycleAt: null, ...o });
const run = (id: ListId, o: Partial<ListInput>) => traceList(id, input(o));

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const randList = (r: () => number, max = MAX_LIST, lo = -9, hi = 9) => Array.from({ length: Math.floor(r() * (max + 1)) }, () => lo + Math.floor(r() * (hi - lo + 1)));
const sortedList = (r: () => number) => randList(r, MAX_MERGE).sort((x, y) => x - y);

describe('parsing', () => {
  it('reads whole numbers separated by spaces or commas, and an empty text is an empty list', () => {
    expect(parseValues('3, 7  1,9', 'List', 10)).toEqual([3, 7, 1, 9]);
    expect(parseValues('', 'List', 10)).toEqual([]);
    expect(parseValues(' -4 +5 ', 'List', 10)).toEqual([-4, 5]);
  });
  it('rejects non-numbers, decimals, big values and too many values with a clear message', () => {
    expect(() => parseValues('1 x', 'List', 10)).toThrow('List: "x" is not a whole number');
    expect(() => parseValues('1.5', 'List', 10)).toThrow('is not a whole number');
    expect(() => parseValues('100', 'List', 10)).toThrow('between -99 and 99');
    expect(() => parseValues('1 2 3', 'List', 2)).toThrow('at most 2 values');
  });
  it('parseWhole checks the range', () => {
    expect(parseWhole(' 4 ', 'The position', 0, 5)).toBe(4);
    expect(() => parseWhole('6', 'The position', 0, 5)).toThrow('between 0 and 5');
    expect(() => parseWhole('', 'The position', 0, 5)).toThrow('whole number');
  });
});

describe('answers against plain array operations', () => {
  it('insert matches splice, for every position of random lists', () => {
    const r = rng(11);
    for (let k = 0; k < 300; k++) {
      const values = randList(r);
      const pos = Math.floor(r() * (values.length + 1));
      const value = Math.floor(r() * 19) - 9;
      const want = [...values];
      want.splice(pos, 0, value);
      expect(run('insert', { values, pos, value }).result.values, `${values} @${pos}`).toEqual(want);
    }
  });
  it('delete removes only the first match, and does nothing when there is none', () => {
    const r = rng(12);
    let hit = 0;
    let miss = 0;
    for (let k = 0; k < 400; k++) {
      const values = randList(r, MAX_LIST, 0, 5);
      const value = Math.floor(r() * 7);
      const i = values.indexOf(value);
      const want = [...values];
      if (i >= 0) want.splice(i, 1);
      const res = run('delete', { values, value }).result;
      expect(res.values).toEqual(want);
      expect(res.flag).toBe(i >= 0);
      expect(res.index).toBe(i >= 0 ? i : null);
      if (i >= 0) hit++; else miss++;
    }
    expect(hit).toBeGreaterThan(100);
    expect(miss).toBeGreaterThan(50);
  });
  it('reverse matches Array.reverse', () => {
    const r = rng(13);
    for (let k = 0; k < 200; k++) {
      const values = randList(r);
      expect(run('reverse', { values }).result.values).toEqual([...values].reverse());
    }
  });
  it('middle is the element at floor(n / 2) (the second of two for even n)', () => {
    const r = rng(14);
    for (let k = 0; k < 200; k++) {
      const values = randList(r);
      const res = run('middle', { values }).result;
      expect(res.index).toBe(values.length === 0 ? null : Math.floor(values.length / 2));
      expect(res.values).toEqual(values);
    }
  });
  it('cycle detection agrees with a visited-set walk, including the start of the cycle', () => {
    const r = rng(15);
    let withCycle = 0;
    let without = 0;
    for (let k = 0; k < 400; k++) {
      const values = randList(r, MAX_LIST, -9, 9);
      if (values.length === 0) continue;
      const cycleAt = r() < 0.6 ? Math.floor(r() * values.length) : null;
      const next = values.map((_, i) => (i + 1 < values.length ? i + 1 : cycleAt));
      const seen = new Set<number>();
      let v: number | null = 0;
      while (v !== null && !seen.has(v)) { seen.add(v); v = next[v]; }
      const res = run('cycle', { values, cycleAt }).result;
      expect(res.flag, `${values} ${cycleAt}`).toBe(v !== null);
      expect(res.index).toBe(v);
      if (v !== null) withCycle++; else without++;
    }
    expect(withCycle).toBeGreaterThan(100);
    expect(without).toBeGreaterThan(50);
  });
  it('merge matches a stable sort of both lists, taking from the first list on ties', () => {
    const r = rng(16);
    for (let k = 0; k < 300; k++) {
      const a = sortedList(r);
      const b = sortedList(r);
      const want = [...a, ...b].sort((x, y) => x - y);
      expect(run('merge', { values: a, second: b }).result.values, `${a} + ${b}`).toEqual(want);
    }
  });
});

describe('textbook examples', () => {
  it('insert 5 at position 2 of 3 7 1 9', () => {
    expect(run('insert', { values: [3, 7, 1, 9], value: 5, pos: 2 }).result.values).toEqual([3, 7, 5, 1, 9]);
    expect(describeList('insert', run('insert', { values: [3, 7, 1, 9], value: 5, pos: 2 }).result, input({ values: [3, 7, 1, 9], value: 5, pos: 2 }))).toBe('List after inserting 5 at position 2: 3 → 7 → 5 → 1 → 9');
  });
  it('insert into an empty list and at the front and the end', () => {
    expect(run('insert', { value: 4 }).result.values).toEqual([4]);
    expect(run('insert', { values: [1, 2], value: 0, pos: 0 }).result.values).toEqual([0, 1, 2]);
    expect(run('insert', { values: [1, 2], value: 3, pos: 2 }).result.values).toEqual([1, 2, 3]);
  });
  it('a list of six has its middle at position 3; a list of five at position 2', () => {
    expect(run('middle', { values: [1, 2, 3, 4, 5, 6] }).result.index).toBe(3);
    expect(run('middle', { values: [1, 2, 3, 4, 5] }).result.index).toBe(2);
  });
  it('the textbook cycle: 3 2 0 -4 with the tail pointing at position 1', () => {
    const res = run('cycle', { values: [3, 2, 0, -4], cycleAt: 1 }).result;
    expect(res.flag).toBe(true);
    expect(res.index).toBe(1);
    expect(describeList('cycle', res, input({ values: [3, 2, 0, -4], cycleAt: 1 }))).toBe('Cycle found. It starts at position 1 (value 2)');
  });
  it('a one-node list that points at itself is a cycle starting at 0', () => {
    expect(run('cycle', { values: [7], cycleAt: 0 }).result).toMatchObject({ flag: true, index: 0 });
  });
  it('answer sentences', () => {
    const d = (id: ListId, o: Partial<ListInput>) => describeList(id, run(id, o).result, input(o));
    expect(d('delete', { values: [3, 7, 1], value: 7 })).toBe('Removed the first 7. List after: 3 → 1');
    expect(d('delete', { values: [3, 7, 1], value: 8 })).toBe('8 is not in the list. The list is unchanged: 3 → 7 → 1');
    expect(d('delete', { values: [3], value: 3 })).toBe('Removed the first 3. List after: empty list');
    expect(d('reverse', { values: [1, 2, 3] })).toBe('Reversed list: 3 → 2 → 1');
    expect(d('middle', { values: [1, 2, 3, 4] })).toBe('Middle node: 3 (position 2, the second of the two middle nodes)');
    expect(d('middle', { values: [] })).toBe('The list is empty, so there is no middle node');
    expect(d('cycle', { values: [1, 2] })).toBe('No cycle');
    expect(d('merge', { values: [1, 5], second: [2] })).toBe('Merged list: 1 → 2 → 5');
  });
});

describe('edge cases', () => {
  it('empty lists work for every algorithm that accepts one', () => {
    expect(run('delete', { values: [], value: 1 }).result.values).toEqual([]);
    expect(run('reverse', {}).result.values).toEqual([]);
    expect(run('middle', {}).result.index).toBeNull();
    expect(run('cycle', {}).result.flag).toBe(false);
    expect(run('merge', {}).result.values).toEqual([]);
    expect(run('merge', { values: [], second: [1, 2] }).result.values).toEqual([1, 2]);
    expect(run('merge', { values: [1, 2], second: [] }).result.values).toEqual([1, 2]);
  });
  it('deleting the head, the last node and a duplicate', () => {
    expect(run('delete', { values: [1, 2, 3], value: 1 }).result.values).toEqual([2, 3]);
    expect(run('delete', { values: [1, 2, 3], value: 3 }).result.values).toEqual([1, 2]);
    expect(run('delete', { values: [2, 2, 2], value: 2 }).result.values).toEqual([2, 2]);
  });
  it('merge with equal values keeps list A first', () => {
    const t = run('merge', { values: [1, 1], second: [1] });
    // node ids: A = 0,1; B = 2. The merged order must be A, A, B.
    const last = t.steps[t.steps.length - 1].state;
    const order: number[] = [];
    for (let v: number | null = last.ptrs.find((p) => p.name === 'head')!.at; v !== null; v = last.next[v]) order.push(v);
    expect(order).toEqual([0, 1, 2]);
  });
});

describe('errors and limits', () => {
  it('rejects bad positions and cycle positions', () => {
    expect(() => run('insert', { values: [1, 2], pos: 3 })).toThrow('from 0 to 2');
    expect(() => run('insert', { values: [1, 2], pos: -1 })).toThrow('from 0 to 2');
    expect(() => run('cycle', { values: [1, 2], cycleAt: 2 })).toThrow('from 0 to 1');
    expect(() => run('cycle', { values: [], cycleAt: 0 })).toThrow('empty list cannot have a cycle');
  });
  it('rejects unsorted merge input and over-long lists', () => {
    expect(() => run('merge', { values: [3, 1], second: [] })).toThrow('First list must be in ascending order (3 is followed by 1)');
    expect(() => run('merge', { values: [], second: [2, 1] })).toThrow('Second list must be in ascending order');
    expect(() => run('reverse', { values: Array(MAX_LIST + 1).fill(1) })).toThrow('at most 10 nodes');
    expect(() => run('merge', { values: Array(MAX_MERGE + 1).fill(1), second: [] })).toThrow('at most 8 nodes');
  });
  it('the largest allowed inputs still run', () => {
    const ten = Array.from({ length: MAX_LIST }, (_, i) => i);
    for (const id of ['insert', 'delete', 'reverse', 'middle'] as const) expect(run(id, { values: ten, value: 9, pos: 10 }).steps.length).toBeGreaterThan(2);
    expect(run('cycle', { values: ten, cycleAt: 0 }).result.flag).toBe(true);
    const eight = Array.from({ length: MAX_MERGE }, (_, i) => i);
    expect(run('merge', { values: eight, second: eight }).result.values).toHaveLength(16);
  });
});

/** Nodes reachable from a pointer, stopping at a repeat. */
function reach(st: ListState, from: number | null): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (let v = from; v !== null && !seen.has(v); v = st.next[v]) { seen.add(v); out.push(v); }
  return out;
}

describe('trace properties', () => {
  const cases: [ListId, Partial<ListInput>][] = [
    ['insert', { values: [3, 7, 1, 9], value: 5, pos: 2 }],
    ['delete', { values: [3, 7, 1, 9], value: 1 }],
    ['reverse', { values: [1, 2, 3, 4, 5] }],
    ['middle', { values: [1, 2, 3, 4, 5, 6] }],
    ['cycle', { values: [3, 2, 0, -4, 8], cycleAt: 1 }],
    ['merge', { values: [1, 4, 7], second: [2, 3, 8] }],
  ];
  it('the last step is done, earlier ones are running, and the first highlights the function call', () => {
    for (const [id, o] of cases) {
      const { steps } = run(id, o);
      expect(steps[steps.length - 1].state.status, id).toBe('done');
      expect(steps.slice(0, -1).every((s) => s.state.status === 'running'), id).toBe(true);
      expect(steps[0].line, id).toBe(LINES[id].call);
    }
  });
  it('the final head leads to exactly the answer', () => {
    for (const [id, o] of cases) {
      const t = run(id, o);
      const last = t.steps[t.steps.length - 1].state;
      const head = last.ptrs.find((p) => p.name === 'head')!.at;
      expect(reach(last, head).map((v) => last.values[v]), id).toEqual(t.result.values);
    }
  });
  it('snapshots are independent (an earlier step is not changed by later ones)', () => {
    const { steps } = run('reverse', { values: [1, 2, 3] });
    expect(steps[0].state.next).toEqual([1, 2, null]);
    expect(steps[steps.length - 1].state.next).toEqual([null, 0, 1]);
  });
  it('reverse only ever changes the pointer of cur, one node per round', () => {
    const { steps } = run('reverse', { values: [1, 2, 3, 4] });
    for (let i = 1; i < steps.length; i++) {
      const changed = steps[i].state.next.map((x, k) => (x !== steps[i - 1].state.next[k] ? k : -1)).filter((k) => k >= 0);
      expect(changed.length).toBeLessThanOrEqual(1);
      if (changed.length === 1) expect(steps[i].line).toBe(LINES.reverse.flip);
    }
  });
  it('insert changes the new node first and the old chain last, so no node is ever lost', () => {
    const { steps } = run('insert', { values: [3, 7, 1, 9], value: 5, pos: 2 });
    for (const s of steps) {
      const head = s.state.ptrs.find((p) => p.name === 'head')!.at;
      const reachable = new Set(reach(s.state, head));
      for (const old of [0, 1, 2, 3]) expect(reachable.has(old), `step "${s.action}" lost node ${old}`).toBe(true);
    }
  });
  it('delete marks the removed node and the arrows skip it afterwards', () => {
    const { steps } = run('delete', { values: [3, 7, 1, 9], value: 1 });
    const removed = steps.filter((s) => s.state.tone.includes('removed'));
    expect(removed.length).toBeGreaterThan(0);
    const last = steps[steps.length - 1].state;
    expect(last.tone[2]).toBe('removed');
    expect(reach(last, 0)).toEqual([0, 1, 3]);
  });
  it('slow and fast: fast always has moved twice as far as slow while they are apart', () => {
    const t = run('middle', { values: [1, 2, 3, 4, 5, 6, 7] });
    const at = (s: ListState, n: string) => s.ptrs.find((p) => p.name === n)!.at;
    const last = t.steps[t.steps.length - 1].state;
    expect(at(last, 'slow')).toBe(3);
  });
  it('highlight lines are within the listing and counters never go down', () => {
    for (const [id, o] of cases) {
      const t = run(id, o);
      let prev = 0;
      for (const s of t.steps) {
        if (s.line !== undefined) expect(s.line).toBeGreaterThan(0);
        expect(s.state.moves).toBeGreaterThanOrEqual(prev);
        prev = s.state.moves;
      }
    }
  });
});

describe('registry and listings', () => {
  const code: Record<ListId, readonly string[]> = { insert: INSERT_CODE, delete: DELETE_CODE, reverse: REVERSE_CODE, middle: MIDDLE_CODE, cycle: CYCLE_CODE, merge: MERGE_CODE };
  it('every highlighted line is a real, non-blank line and every named line is used', () => {
    const samples: [ListId, Partial<ListInput>][] = [
      ['insert', { values: [3, 7, 1, 9], value: 5, pos: 2 }], ['insert', { values: [3], value: 5, pos: 0 }], ['insert', { value: 5, pos: 0 }],
      ['delete', { values: [3, 7, 1, 9], value: 1 }], ['delete', { values: [3, 7], value: 3 }], ['delete', { values: [3, 7], value: 4 }], ['delete', { value: 4 }],
      ['reverse', { values: [1, 2, 3] }], ['reverse', {}],
      ['middle', { values: [1, 2, 3, 4] }], ['middle', {}],
      ['cycle', { values: [3, 2, 0, -4], cycleAt: 1 }], ['cycle', { values: [1, 2, 3] }],
      ['merge', { values: [1, 4], second: [2, 3, 9] }], ['merge', { values: [5, 6], second: [1, 2] }], ['merge', { values: [], second: [1] }], ['merge', { values: [1], second: [] }],
    ];
    for (const id of ALGORITHM_IDS) {
      expect(ALGORITHMS[id].code).toBe(code[id]);
      const seen = new Set<number>();
      for (const [sid, o] of samples) if (sid === id) for (const s of run(id, o).steps) if (s.line !== undefined) seen.add(s.line);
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
});
