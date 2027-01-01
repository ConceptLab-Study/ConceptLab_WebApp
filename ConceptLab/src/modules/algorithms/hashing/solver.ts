import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Hash tables with the hash function key mod m: separate chaining, linear probing and quadratic probing.
 * Operations are run one after another on the same table, and every probe is a step. Deleting from an open
 * table leaves a "deleted" marker (tombstone) so later searches do not stop too early. Pure TypeScript.
 */
export type HashId = 'chaining' | 'linear' | 'quadratic';
export const ALGORITHM_IDS: readonly HashId[] = ['chaining', 'linear', 'quadratic'];
export const LIMITS = { minSize: 3, maxSize: 11, maxOps: 20, maxKey: 999 } as const;

const CHAINING_CODE: readonly string[] = [
  'int hashOf(int key, int m) { return key % m; }',
  '',
  'bool insertKey(vector<list<int>>& t, int key) {',
  '    auto& chain = t[hashOf(key, t.size())];',
  '    if (find(chain.begin(), chain.end(), key) != chain.end())',
  '        return false;',
  '    chain.push_back(key);',
  '    return true;',
  '}',
  '',
  'bool findKey(vector<list<int>>& t, int key) {',
  '    auto& chain = t[hashOf(key, t.size())];',
  '    return find(chain.begin(), chain.end(), key) != chain.end();',
  '}',
  '',
  'bool eraseKey(vector<list<int>>& t, int key) {',
  '    auto& chain = t[hashOf(key, t.size())];',
  '    auto it = find(chain.begin(), chain.end(), key);',
  '    if (it == chain.end()) return false;',
  '    chain.erase(it);',
  '    return true;',
  '}',
];

const openCode = (probe: string): readonly string[] => [
  'const int EMPTY = -1, DELETED = -2;',
  '',
  'int slotAt(int key, int i, int m) {',
  `    return (key % m + ${probe}) % m;`,
  '}',
  '',
  'int findSlot(const vector<int>& t, int key) {',
  '    int m = t.size();',
  '    for (int i = 0; i < m; i++) {',
  '        int s = slotAt(key, i, m);',
  '        if (t[s] == EMPTY) return -1;',
  '        if (t[s] == key) return s;',
  '    }',
  '    return -1;',
  '}',
  '',
  'bool insertKey(vector<int>& t, int key) {',
  '    int m = t.size();',
  '    if (findSlot(t, key) != -1) return false;',
  '    for (int i = 0; i < m; i++) {',
  '        int s = slotAt(key, i, m);',
  '        if (t[s] == EMPTY || t[s] == DELETED) {',
  '            t[s] = key;',
  '            return true;',
  '        }',
  '    }',
  '    return false;',
  '}',
  '',
  'bool eraseKey(vector<int>& t, int key) {',
  '    int s = findSlot(t, key);',
  '    if (s == -1) return false;',
  '    t[s] = DELETED;',
  '    return true;',
  '}',
];
export const LINEAR_CODE = openCode('i');
export const QUADRATIC_CODE = openCode('i * i');
export const CODE: Readonly<Record<HashId, readonly string[]>> = { chaining: CHAINING_CODE, linear: LINEAR_CODE, quadratic: QUADRATIC_CODE };

const lineEq = (code: readonly string[], text: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].trim() === text && ++seen === nth) return i + 1;
  throw new Error(`line "${text}" #${nth} not found`);
};
const lineIn = (code: readonly string[], text: string, nth = 1): number => {
  let seen = 0;
  for (let i = 0; i < code.length; i++) if (code[i].includes(text) && ++seen === nth) return i + 1;
  throw new Error(`line "${text}" #${nth} not found`);
};

export const CHAIN_LINES = {
  insHash: lineIn(CHAINING_CODE, 'auto& chain', 1),
  insScan: lineIn(CHAINING_CODE, 'if (find(chain.begin()', 1),
  insAdd: lineEq(CHAINING_CODE, 'chain.push_back(key);'),
  findHash: lineIn(CHAINING_CODE, 'auto& chain', 2),
  findScan: lineIn(CHAINING_CODE, 'return find(chain.begin()'),
  delHash: lineIn(CHAINING_CODE, 'auto& chain', 3),
  delScan: lineIn(CHAINING_CODE, 'auto it = find('),
  delMiss: lineEq(CHAINING_CODE, 'if (it == chain.end()) return false;'),
  delDo: lineEq(CHAINING_CODE, 'chain.erase(it);'),
} as const;

export const OPEN_LINES = {
  probeFind: lineEq(LINEAR_CODE, 'int s = slotAt(key, i, m);', 1),
  stopEmpty: lineEq(LINEAR_CODE, 'if (t[s] == EMPTY) return -1;'),
  hit: lineEq(LINEAR_CODE, 'if (t[s] == key) return s;'),
  notFound: lineEq(LINEAR_CODE, 'return -1;'),
  insDup: lineEq(LINEAR_CODE, 'if (findSlot(t, key) != -1) return false;'),
  probeIns: lineEq(LINEAR_CODE, 'int s = slotAt(key, i, m);', 2),
  place: lineEq(LINEAR_CODE, 't[s] = key;'),
  full: lineEq(LINEAR_CODE, 'return false;', 1),
  delMiss: lineEq(LINEAR_CODE, 'if (s == -1) return false;'),
  delDo: lineEq(LINEAR_CODE, 't[s] = DELETED;'),
} as const;

export type OpKind = 'insert' | 'find' | 'delete';
export interface Op { kind: OpKind; key: number }
export type Slot = number | null | 'deleted';
export type Outcome = 'inserted' | 'duplicate' | 'found' | 'missing' | 'deleted' | 'full';

export interface HashState {
  size: number;
  kind: HashId;
  /** Open addressing: one entry per slot. Empty for chaining. */
  slots: readonly Slot[];
  /** Chaining: one list per bucket. Empty for open addressing. */
  chains: readonly (readonly number[])[];
  op: Op | null;
  opIndex: number;
  /** Slot or bucket being looked at. */
  current: number | null;
  /** Slots visited so far by the current operation, in order. */
  probes: readonly number[];
  outcome: Outcome | null;
  /** Outcome of every finished operation so far. */
  done: readonly Outcome[];
  totalProbes: number;
  collisions: number;
  status: 'running' | 'done';
}
export interface HashResult { outcomes: readonly Outcome[]; layout: string; probes: number; collisions: number }

export function parseOps(text: string): Op[] {
  const parts = text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Enter at least one operation, for example insert 15');
  if (parts.length > LIMITS.maxOps) throw new RangeError(`At most ${LIMITS.maxOps} operations`);
  return parts.map((p) => {
    const m = /^(insert|find|delete)\s+(-?\d+)$/i.exec(p);
    if (!m) throw new Error(`"${p}" is not an operation. Write insert 15, find 15 or delete 15`);
    const key = Number(m[2]);
    if (key < 0 || key > LIMITS.maxKey) throw new RangeError(`Keys must be from 0 to ${LIMITS.maxKey}`);
    return { kind: m[1].toLowerCase() as OpKind, key };
  });
}

export const layoutOf = (kind: HashId, slots: readonly Slot[], chains: readonly (readonly number[])[]): string =>
  kind === 'chaining' ? chains.map((c) => c.join('>') || '-').join(' | ') : slots.map((s) => (s === null ? '_' : s === 'deleted' ? 'x' : String(s))).join(' ');

export function traceHashing(kind: HashId, size: number, ops: readonly Op[]): ExecutionTrace<HashState, HashResult> {
  if (!Number.isInteger(size) || size < LIMITS.minSize || size > LIMITS.maxSize) throw new RangeError(`The table size must be a whole number from ${LIMITS.minSize} to ${LIMITS.maxSize}`);
  if (ops.length === 0) throw new Error('Enter at least one operation');
  const steps: ExecutionStep<HashState>[] = [];
  const open = kind !== 'chaining';
  const slots: Slot[] = open ? Array<Slot>(size).fill(null) : [];
  const chains: number[][] = open ? [] : Array.from({ length: size }, () => []);
  const outcomes: Outcome[] = [];
  let totalProbes = 0;
  let collisions = 0;
  let op: Op | null = null;
  let opIndex = -1;
  let probes: number[] = [];
  const snap = (line: number | undefined, action: string, explanation: string, current: number | null, outcome: Outcome | null = null, status: 'running' | 'done' = 'running') =>
    steps.push({
      line, action, explanation,
      state: { size, kind, slots: [...slots], chains: chains.map((c) => [...c]), op, opIndex, current, probes: [...probes], outcome, done: [...outcomes], totalProbes, collisions, status },
    });
  const at = (key: number, i: number) => (kind === 'quadratic' ? (key % size + i * i) % size : (key % size + i) % size);
  const probeText = (key: number, i: number, s: number) =>
    kind === 'quadratic' ? `(${key} mod ${size} + ${i}²) mod ${size} = ${s}` : `(${key} mod ${size} + ${i}) mod ${size} = ${s}`;
  const finish = (o: Outcome) => { outcomes.push(o); };

  snap(undefined, `Empty table with ${size} ${open ? 'slots' : 'buckets'}`, open
    ? `Every key goes to slot key mod ${size}. If that slot is taken (a collision), the next slot to try is ${kind === 'linear' ? 'the following one' : 'found by adding 1², 2², 3², … to the first choice'}.`
    : `Every key goes to bucket key mod ${size}. Each bucket is a list, so keys that collide simply share a list.`, null);

  ops.forEach((o, idx) => {
    op = o; opIndex = idx; probes = [];
    const { key } = o;
    const h = key % size;
    const name = `${o.kind} ${key}`;
    if (!open) {
      const L = CHAIN_LINES;
      const chain = chains[h];
      const hashLine = o.kind === 'insert' ? L.insHash : o.kind === 'find' ? L.findHash : L.delHash;
      probes = [h];
      snap(hashLine, `${name}: ${key} mod ${size} = ${h}`, `The hash picks bucket ${h}, which holds ${chain.length ? chain.join(' → ') : 'nothing yet'}.`, h);
      const pos = chain.indexOf(key);
      const scanned = chain.length === 0 ? 'The list is empty.' : pos >= 0 ? `Comparing along the list, ${key} is found after ${plural(pos + 1, 'comparison')}.` : `Comparing every key in the list (${plural(chain.length, 'comparison')}), ${key} is not there.`;
      totalProbes += pos >= 0 ? pos + 1 : chain.length;
      if (o.kind === 'insert') {
        if (pos >= 0) { finish('duplicate'); snap(L.insScan, `${key} is already in bucket ${h}`, `${scanned} Duplicates are not stored, so nothing changes.`, h, 'duplicate'); return; }
        if (chain.length) collisions++;
        snap(L.insScan, `${key} is not in bucket ${h}`, scanned, h);
        chain.push(key);
        finish('inserted');
        snap(L.insAdd, `Add ${key} to bucket ${h}`, chain.length > 1 ? `The bucket already had keys, so this is a collision. ${key} is added at the end of the list.` : `The bucket was empty, so ${key} becomes its first key.`, h, 'inserted');
      } else if (o.kind === 'find') {
        finish(pos >= 0 ? 'found' : 'missing');
        snap(L.findScan, pos >= 0 ? `Found ${key}` : `${key} is not in the table`, scanned, h, pos >= 0 ? 'found' : 'missing');
      } else {
        snap(L.delScan, pos >= 0 ? `Found ${key} in bucket ${h}` : `${key} is not in bucket ${h}`, scanned, h);
        if (pos < 0) { finish('missing'); snap(L.delMiss, `Nothing to delete`, `${key} is not in the table, so there is nothing to remove.`, h, 'missing'); return; }
        chain.splice(pos, 1);
        finish('deleted');
        snap(L.delDo, `Remove ${key} from bucket ${h}`, `The key is taken out of the list. The other keys in the bucket stay in order.`, h, 'deleted');
      }
      return;
    }

    const L = OPEN_LINES;
    // Phase 1 (find, and the duplicate check of insert): follow the probe sequence until an empty slot or the key.
    let foundAt = -1;
    if (o.kind === 'insert') snap(L.insDup, `${name}: first check that ${key} is not there`, `Home slot is ${key} mod ${size} = ${h}. A search follows the same probe path and stops at the first empty slot.`, null);
    for (let i = 0; i < size; i++) {
      const s = at(key, i);
      probes.push(s);
      totalProbes++;
      const v = slots[s];
      const where = i === 0 ? `Home slot ${probeText(key, i, s)}` : `Probe ${i}: ${probeText(key, i, s)}`;
      if (v === null) {
        snap(L.stopEmpty, `Slot ${s} is empty`, `${where}. An empty slot ends the search: ${key} would have been placed here or earlier, so it is not in the table.`, s);
        break;
      }
      if (v === key) {
        foundAt = s;
        snap(L.hit, `Found ${key} in slot ${s}`, `${where} holds ${key}.`, s);
        break;
      }
      snap(L.probeFind, `Slot ${s} holds ${v === 'deleted' ? 'a deleted marker' : v}`, `${where}. ${v === 'deleted' ? 'A deleted marker does not stop a search, because the key might have been placed further along.' : `It holds ${v}, not ${key}, so keep probing.`}`, s);
      if (i === size - 1) snap(L.notFound, `Every slot visited, ${key} not found`, 'All probes are used up without finding the key.', s);
    }
    if (o.kind === 'find') {
      finish(foundAt >= 0 ? 'found' : 'missing');
      const last = steps[steps.length - 1];
      last.state = { ...last.state, outcome: foundAt >= 0 ? 'found' : 'missing', done: [...outcomes] };
      return;
    }
    if (o.kind === 'delete') {
      if (foundAt < 0) { finish('missing'); snap(L.delMiss, `${key} is not in the table`, 'The search did not find it, so there is nothing to delete.', null, 'missing'); return; }
      slots[foundAt] = 'deleted';
      finish('deleted');
      snap(L.delDo, `Mark slot ${foundAt} as deleted`, 'The slot is not set back to empty: that would cut the probe path of other keys that went past it. It gets a deleted marker instead, and can be reused by a later insert.', foundAt, 'deleted');
      return;
    }
    if (foundAt >= 0) { finish('duplicate'); snap(L.insDup, `${key} is already in slot ${foundAt}`, 'Duplicates are not stored, so nothing changes.', foundAt, 'duplicate'); return; }
    // Phase 2: insert at the first empty or deleted slot on the probe path.
    probes = [];
    for (let i = 0; i < size; i++) {
      const s = at(key, i);
      probes.push(s);
      const v = slots[s];
      const where = i === 0 ? `Home slot ${probeText(key, i, s)}` : `Probe ${i}: ${probeText(key, i, s)}`;
      if (v === null || v === 'deleted') {
        if (i > 0) collisions++;
        slots[s] = key;
        finish('inserted');
        snap(L.place, `Place ${key} in slot ${s}`, `${where} is ${v === null ? 'empty' : 'a deleted marker, which can be reused'}, so ${key} goes here.${i > 0 ? ` It took ${plural(i, 'extra probe')} because of collisions.` : ''}`, s, 'inserted');
        return;
      }
      snap(L.probeIns, `Slot ${s} is taken by ${v}`, `${where} holds ${v}: a collision. Try the next slot on the probe path.`, s);
    }
    finish('full');
    snap(L.full, `No free slot found for ${key}`, kind === 'linear' ? 'Every slot is taken, so the table is full.' : 'All probes landed on taken slots. Quadratic probing may not reach every slot, so it can fail even when the table is not full.', null, 'full');
  });
  op = null;
  snap(undefined, `Finished ${plural(ops.length, 'operation')}`, `${plural(totalProbes, open ? 'probe' : 'comparison')} in total and ${plural(collisions, 'collision')}.`, null, null, 'done');
  return { steps, result: { outcomes, layout: layoutOf(kind, slots, chains), probes: totalProbes, collisions } };
}

export const outcomeCode = (o: Outcome): string => ({ inserted: 'I', duplicate: 'D', found: 'F', missing: 'M', deleted: 'X', full: 'U' })[o];

export function describeHash(r: HashResult): string {
  const c = (o: Outcome) => r.outcomes.filter((x) => x === o).length;
  const bits = [`${plural(c('inserted'), 'insert')}`, c('found') + c('missing') ? `${c('found')} found, ${c('missing')} missing` : '', c('deleted') ? `${c('deleted')} deleted` : '', c('duplicate') ? `${plural(c('duplicate'), 'duplicate')}` : '', c('full') ? `${c('full')} failed (full)` : ''].filter(Boolean);
  return `${bits.join(', ')}. ${plural(r.collisions, 'collision')}.`;
}

export interface AlgorithmInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export const ALGORITHMS: Readonly<Record<HashId, AlgorithmInfo>> = {
  chaining: {
    name: 'Chaining',
    summary: 'Each bucket holds a list. Keys that hash to the same bucket share the list.',
    rule: 'bucket = key mod m. Search the list of that bucket; add to its end, or remove from it.',
    shortcut: 'The table can never be full. Cost depends on the list length, about n/m on average (the load factor).',
    mistake: 'Forgetting that a bad hash function or a table size sharing factors with the keys can send everything to a few buckets.',
    time: 'O(1) average, O(n) worst', space: 'O(m + n)', code: CHAINING_CODE,
  },
  linear: {
    name: 'Linear probing',
    summary: 'All keys live in the table itself. After a collision, try the next slot, then the next, wrapping around.',
    rule: 'slot i = (key mod m + i) mod m for i = 0, 1, 2, … Stop at an empty slot (not found) or at the key.',
    shortcut: 'Keys pile up in runs (clustering). Deleting must leave a marker, never an empty slot.',
    mistake: 'Setting a deleted slot back to empty. That breaks the probe path of keys stored after it.',
    time: 'O(1) average, O(n) worst', space: 'O(m)', code: LINEAR_CODE,
  },
  quadratic: {
    name: 'Quadratic probing',
    summary: 'Like linear probing, but the jumps grow: 1², 2², 3², … which spreads colliding keys apart.',
    rule: 'slot i = (key mod m + i²) mod m. It avoids long runs, but may not visit every slot.',
    shortcut: 'With a prime table size and a table less than half full, an empty slot is always found.',
    mistake: 'Expecting it to find a free slot whenever one exists. With some sizes it can miss them.',
    time: 'O(1) average, O(n) worst', space: 'O(m)', code: QUADRATIC_CODE,
  },
};
