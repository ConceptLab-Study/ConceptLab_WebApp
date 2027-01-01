import { describe, expect, it } from 'vitest';
import { ALGORITHMS, ALGORITHM_IDS, CHAIN_LINES, CODE, OPEN_LINES, describeHash, layoutOf, outcomeCode, parseOps, traceHashing, type HashId, type Op, type Outcome } from '../solver';

// Independent reference: plain arrays, written without any step recording.
function reference(kind: HashId, m: number, ops: Op[]): { out: Outcome[]; layout: string } {
  const out: Outcome[] = [];
  if (kind === 'chaining') {
    const t: number[][] = Array.from({ length: m }, () => []);
    for (const o of ops) {
      const b = t[o.key % m]; const i = b.indexOf(o.key);
      if (o.kind === 'insert') { if (i >= 0) out.push('duplicate'); else { b.push(o.key); out.push('inserted'); } }
      else if (o.kind === 'find') out.push(i >= 0 ? 'found' : 'missing');
      else if (i >= 0) { b.splice(i, 1); out.push('deleted'); } else out.push('missing');
    }
    return { out, layout: t.map((b) => b.join('>') || '-').join(' | ') };
  }
  const t: (number | null | 'x')[] = Array(m).fill(null);
  const path = (key: number) => Array.from({ length: m }, (_, i) => (key % m + (kind === 'linear' ? i : i * i)) % m);
  const locate = (key: number): number => { for (const s of path(key)) { if (t[s] === null) return -1; if (t[s] === key) return s; } return -1; };
  for (const o of ops) {
    const at = locate(o.key);
    if (o.kind === 'find') out.push(at >= 0 ? 'found' : 'missing');
    else if (o.kind === 'delete') { if (at >= 0) { t[at] = 'x'; out.push('deleted'); } else out.push('missing'); }
    else if (at >= 0) out.push('duplicate');
    else { const free = path(o.key).find((s) => t[s] === null || t[s] === 'x'); if (free === undefined) out.push('full'); else { t[free] = o.key; out.push('inserted'); } }
  }
  return { out, layout: t.map((s) => (s === null ? '_' : String(s))).join(' ') };
}

let seed = 3;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const randomOps = (n: number, keys: number): Op[] => Array.from({ length: n }, () => ({ kind: (['insert', 'insert', 'find', 'delete'] as const)[rnd(4)], key: rnd(keys) }));

describe('parseOps', () => {
  it('reads operations separated by commas, semicolons or lines, any letter case', () => {
    expect(parseOps('insert 5, FIND 5;\ndelete 5')).toEqual([{ kind: 'insert', key: 5 }, { kind: 'find', key: 5 }, { kind: 'delete', key: 5 }]);
  });
  it('rejects nonsense and big keys', () => {
    expect(() => parseOps('')).toThrow('at least one');
    expect(() => parseOps('add 5')).toThrow('not an operation');
    expect(() => parseOps('insert x')).toThrow('not an operation');
    expect(() => parseOps('insert 1000')).toThrow('0 to 999');
    expect(() => parseOps(Array(21).fill('insert 1').join(','))).toThrow('At most 20');
  });
});

describe('hashing traces', () => {
  it('chaining: collisions share a bucket', () => {
    const r = traceHashing('chaining', 7, parseOps('insert 15, insert 22, insert 29, find 29, find 36')).result;
    expect(r.layout).toBe('- | 15>22>29 | - | - | - | - | -'.replace('- | 15', '- | 15'));
    expect(r.outcomes).toEqual(['inserted', 'inserted', 'inserted', 'found', 'missing']);
    expect(r.collisions).toBe(2);
  });
  it('linear probing: a collision moves to the next slot and wraps around', () => {
    const r = traceHashing('linear', 5, parseOps('insert 4, insert 9, insert 14')).result;
    expect(r.layout).toBe('9 14 _ _ 4');
    expect(r.collisions).toBe(2);
  });
  it('quadratic probing: jumps by 1, 4, 9 and can fail with free slots left', () => {
    const r = traceHashing('quadratic', 4, parseOps('insert 0, insert 4, insert 8, insert 12, insert 16')).result;
    expect(r.layout).toBe('0 4 _ _'); // the probes only ever reach slots 0 and 1
    expect(r.outcomes.slice(2)).toEqual(['full', 'full', 'full']);
  });
  it('deleting leaves a marker that keeps later keys findable and can be reused', () => {
    const t = traceHashing('linear', 5, parseOps('insert 5, insert 10, insert 15, delete 10, find 15, insert 20')).result;
    expect(t.outcomes).toEqual(['inserted', 'inserted', 'inserted', 'deleted', 'found', 'inserted']);
    expect(t.layout).toBe('5 20 15 _ _'.replace('5 20 15', '5 20 15'));
    const mid = traceHashing('linear', 5, parseOps('insert 5, insert 10, insert 15, delete 10, find 15'));
    expect(mid.steps.at(-2)!.state.slots).toEqual([5, 'deleted', 15, null, null]);
  });
  it('a full linear table reports the failed insert', () => {
    const r = traceHashing('linear', 3, parseOps('insert 1, insert 4, insert 7, insert 10')).result;
    expect(r.outcomes).toEqual(['inserted', 'inserted', 'inserted', 'full']);
    expect(describeHash(r)).toContain('failed (full)');
  });
  it('duplicates are refused', () => {
    for (const id of ALGORITHM_IDS) expect(traceHashing(id, 7, parseOps('insert 12, insert 12')).result.outcomes).toEqual(['inserted', 'duplicate']);
  });
  it.each(ALGORITHM_IDS)('%s matches the plain-array reference on 400 random operation lists', (id) => {
    for (let k = 0; k < 400; k++) {
      const m = 3 + rnd(9);
      const ops = randomOps(1 + rnd(20), 1 + rnd(40));
      const t = traceHashing(id, m, ops).result;
      const ref = reference(id, m, ops);
      expect(t.outcomes, `${id} m=${m} ${JSON.stringify(ops)}`).toEqual(ref.out);
      expect(t.layout.replace(/deleted/g, 'x')).toBe(ref.layout);
      expect(layoutOf(id, [], [])).toBeDefined();
    }
  });
  it('steps: first is the empty table, last is done, results grow one per operation', () => {
    const t = traceHashing('linear', 7, parseOps('insert 3, find 3, delete 3'));
    expect(t.steps[0].line).toBeUndefined();
    expect(t.steps.at(-1)!.state.status).toBe('done');
    const counts = t.steps.map((s) => s.state.done.length);
    counts.forEach((c, i) => { if (i) expect(c).toBeGreaterThanOrEqual(counts[i - 1]); });
    expect(counts.at(-1)).toBe(3);
  });
  it('rejects bad table sizes', () => {
    expect(() => traceHashing('linear', 2, parseOps('insert 1'))).toThrow('3 to 11');
    expect(() => traceHashing('linear', 12, parseOps('insert 1'))).toThrow('3 to 11');
    expect(() => traceHashing('linear', 5.5, parseOps('insert 1'))).toThrow();
  });
  it('highlights real lines and uses every named line; listings fit', () => {
    for (const id of ALGORITHM_IDS) {
      const code = CODE[id];
      const named = id === 'chaining' ? CHAIN_LINES : OPEN_LINES;
      const used = new Set<number | undefined>();
      const lists = [
        'insert 1, insert 8, insert 1, find 8, find 2, delete 8, delete 8, insert 2',
        'insert 5, insert 10, insert 15, delete 10, find 15, find 99, insert 20, delete 20',
        'insert 1, insert 4, insert 7, insert 10, insert 2, find 100',
        'insert 0, insert 4, insert 8, insert 12, insert 16, find 12, find 11',
      ];
      for (const size of [3, 4, 5, 7]) for (const l of lists) traceHashing(id, size, parseOps(l)).steps.forEach((s) => used.add(s.line));
      const needed = id === 'chaining' ? Object.entries(named) : Object.entries(named);
      needed.forEach(([name, n]) => expect(used.has(n), `${id}.${name}`).toBe(true));
      used.forEach((n) => { if (n !== undefined) expect(code[n - 1].trim(), `${id} line ${n}`).not.toBe(''); });
      code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      expect(ALGORITHMS[id].code).toBe(code);
    }
  });
  it('outcome letters are distinct', () => {
    const all: Outcome[] = ['inserted', 'duplicate', 'found', 'missing', 'deleted', 'full'];
    expect(new Set(all.map(outcomeCode)).size).toBe(6);
  });
});
