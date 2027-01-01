import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Six more string tools: the naive scan, the Z algorithm, Boyer-Moore-Horspool, Manacher (longest
 * palindrome), a trie and Aho-Corasick (many words in one pass). Pure TypeScript with recorded traces.
 */
export const MAX_TEXT = 40;
export const MAX_PATTERN = 10;
export const MAX_WORDS = 8;
export const MAX_WORD = 10;

export type StringMethodId = 'naive' | 'z' | 'horspool' | 'manacher' | 'trie' | 'aho';
export type STone = 'default' | 'done' | 'active' | 'bad' | 'dim';
export interface Fact { label: string; value: string }
export interface Strip { label: string; items: readonly string[]; tones: Readonly<Record<number, STone>>; pointers?: Readonly<Record<number, string>> }
export interface Table { title: string; head: readonly string[]; rows: readonly (readonly string[])[]; hot: number | null }
export interface StringState {
  top: Strip;
  bottom: Strip | null;
  table: Table | null;
  facts: readonly Fact[];
  comparisons: number;
  status: 'running' | 'found' | 'not-found' | 'done';
}
export type StringStep = ExecutionStep<StringState>;
export interface StringResult { found: boolean; count: number; answer: string; comparisons: number; positions: number[] }

interface Patch { tones?: Record<number, STone>; pointers?: Record<number, string>; bottom?: Strip | null; table?: Table | null; facts?: Fact[]; end?: StringState['status'] }

const at = (code: readonly string[], frag: string): number => {
  const i = code.findIndex((l) => l.includes(frag));
  if (i < 0) throw new Error(`listing line not found: ${frag}`);
  return i + 1;
};

class Rec {
  steps: StringStep[] = [];
  comparisons = 0;
  /** Indices of the top strip that belong to a finished match; always drawn as "done". */
  marks = new Set<number>();
  constructor(public label: string, public items: readonly string[]) {}
  snap(line: number, action: string, explanation: string, p: Patch = {}) {
    const tones: Record<number, STone> = {};
    this.marks.forEach((i) => { tones[i] = 'done'; });
    Object.assign(tones, p.tones ?? {});
    this.steps.push({
      line, action, explanation,
      state: {
        top: { label: this.label, items: this.items, tones, pointers: p.pointers ?? {} },
        bottom: p.bottom ?? null, table: p.table ?? null, facts: p.facts ?? [],
        comparisons: this.comparisons, status: p.end ?? 'running',
      },
    });
  }
}

const chars = (s: string): string[] => Array.from(s);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const patternStrip = (p: string, offset: number, tones: Record<number, STone>): Strip => {
  const items = [...Array<string>(offset).fill(''), ...chars(p)];
  const t: Record<number, STone> = {};
  for (let i = 0; i < offset; i++) t[i] = 'dim';
  return { label: 'Pattern', items, tones: { ...t, ...tones } };
};
const checkText = (t: string, what = 'Text') => {
  if (t.length === 0) throw new Error(`${what} is empty. Type some letters to search in`);
  if (t.length > MAX_TEXT) throw new RangeError(`${what} is longer than ${MAX_TEXT} characters (it has ${t.length})`);
};
const checkPattern = (p: string) => {
  if (p.length === 0) throw new Error('The pattern is empty. Type what to look for');
  if (p.length > MAX_PATTERN) throw new RangeError(`The pattern is longer than ${MAX_PATTERN} characters (it has ${p.length})`);
};
const noHash = (s: string, what: string) => { if (s.includes('#')) throw new Error(`${what} cannot contain "#" because this method uses it as a separator`); };
const result = (r: Rec, positions: number[], answer: string, found = positions.length > 0): ExecutionTrace<StringState, StringResult> => ({
  steps: r.steps, result: { found, count: positions.length, answer, comparisons: r.comparisons, positions },
});
const where = (positions: number[]) => (positions.length ? `found at index ${positions.join(', ')}` : 'not found');

/* ----------------------------------------------------------------- naive */

export const NAIVE_CODE = [
  'vector<int> naive(const string& t, const string& p) {',
  '    vector<int> res;',
  '    int n = t.size(), m = p.size();',
  '    for (int s = 0; s + m <= n; s++) {',
  '        int j = 0;',
  '        while (j < m && t[s + j] == p[j]) j++;',
  '        if (j == m) res.push_back(s);',
  '    }',
  '    return res;',
  '}',
];

export function traceNaive(t: string, p: string): ExecutionTrace<StringState, StringResult> {
  checkText(t); checkPattern(p);
  const n = t.length, m = p.length, r = new Rec('Text', chars(t));
  const pos: number[] = [];
  const L = { shift: at(NAIVE_CODE, 'for (int s'), cmp: at(NAIVE_CODE, 'while (j < m'), hit: at(NAIVE_CODE, 'if (j == m)'), ret: at(NAIVE_CODE, 'return res') };
  if (m > n) { r.snap(L.ret, 'Pattern is longer than the text', `The pattern has ${m} letters and the text only ${n}, so it can never fit.`, { end: 'not-found' }); return result(r, [], `"${p}" not found`); }
  for (let s = 0; s + m <= n; s++) {
    r.snap(L.shift, `Place the pattern at index ${s}`, `Line the first letter of the pattern up with text index ${s}, then compare letter by letter from the left.`, { tones: Object.fromEntries(Array.from({ length: m }, (_, k) => [s + k, 'dim' as STone])), bottom: patternStrip(p, s, {}), pointers: { [s]: 's' } });
    let j = 0;
    while (j < m) {
      r.comparisons++;
      const eq = t[s + j] === p[j];
      r.snap(L.cmp, `Compare t[${s + j}] = "${t[s + j]}" with p[${j}] = "${p[j]}"`, eq ? 'Same letter, so move one step right.' : `Different letters. This position is wrong, so give up on index ${s} and try the next start.`, { tones: { [s + j]: eq ? 'active' : 'bad' }, bottom: patternStrip(p, s, { [s + j]: eq ? 'active' : 'bad' }), pointers: { [s + j]: 'j' } });
      if (!eq) break;
      j++;
    }
    if (j === m) {
      pos.push(s); for (let k = 0; k < m; k++) r.marks.add(s + k);
      r.snap(L.hit, `Match at index ${s}`, `All ${m} letters agreed, so "${p}" starts at index ${s}.`, { bottom: patternStrip(p, s, Object.fromEntries(Array.from({ length: m }, (_, k) => [s + k, 'done' as STone]))) });
    }
  }
  r.snap(L.ret, pos.length ? `${plural(pos.length, 'match')}` : 'No match', pos.length ? `Every start index was tried. "${p}" ${where(pos)}.` : `Every start index was tried and none matched.`, { end: pos.length ? 'found' : 'not-found' });
  return result(r, pos, `"${p}" ${where(pos)}`);
}

/* --------------------------------------------------------------------- Z */

export const Z_CODE = [
  'vector<int> zSearch(const string& t, const string& p) {',
  "    string s = p + '#' + t;",
  '    int n = s.size(), m = p.size(), l = 0, r = 0;',
  '    vector<int> z(n, 0), res;',
  '    for (int i = 1; i < n; i++) {',
  '        if (i < r) z[i] = min(r - i, z[i - l]);',
  '        while (i + z[i] < n && s[z[i]] == s[i + z[i]]) z[i]++;',
  '        if (i + z[i] > r) { l = i; r = i + z[i]; }',
  '        if (z[i] == m) res.push_back(i - m - 1);',
  '    }',
  '    return res;',
  '}',
];

export function traceZ(t: string, p: string): ExecutionTrace<StringState, StringResult> {
  checkText(t); checkPattern(p); noHash(t, 'The text'); noHash(p, 'The pattern');
  const s = `${p}#${t}`, n = s.length, m = p.length, sc = chars(s);
  const r = new Rec('Joined string', sc);
  const L = { join: at(Z_CODE, "string s = p"), copy: at(Z_CODE, 'if (i < r)'), ext: at(Z_CODE, 'while (i + z[i]'), box: at(Z_CODE, 'if (i + z[i] > r)'), hit: at(Z_CODE, 'if (z[i] == m)'), ret: at(Z_CODE, 'return res') };
  const z: number[] = new Array<number>(n).fill(0);
  const known = (upto: number): string[] => z.map((v, i) => (i === 0 ? '-' : i <= upto ? String(v) : '·'));
  const zStrip = (upto: number, tones: Record<number, STone> = {}): Strip => {
    const t2: Record<number, STone> = {};
    for (let i = 1; i <= upto; i++) if (z[i] === m) t2[i] = 'done';
    return { label: 'z value', items: known(upto), tones: { ...t2, ...tones } };
  };
  const pos: number[] = [];
  let l = 0, rr = 0;
  r.snap(L.join, `Join: "${s}"`, `Glue the pattern, a separator "#" and the text together. z[i] will say how many letters starting at i agree with the start of this string. The separator is in neither word, so z[i] can never be more than ${m}. A z value of exactly ${m} inside the text part means a match.`, { bottom: zStrip(0), pointers: { [m]: '#' } });
  for (let i = 1; i < n; i++) {
    let start = 0, note: string;
    if (i < rr) { start = Math.min(rr - i, z[i - l]); note = `i = ${i} is inside the box [${l}, ${rr}), which repeats the start of the string, so z[${i - l}] = ${z[i - l]} already tells us ${start} letters agree (the box ends ${rr - i} letters ahead). Start from ${start}.`; }
    else note = `i = ${i} is outside any known box, so start from 0.`;
    z[i] = start;
    let extra = 0;
    while (i + z[i] < n) { r.comparisons++; if (s[z[i]] === s[i + z[i]]) { z[i]++; extra++; } else break; }
    r.snap(L.ext, `z[${i}] = ${z[i]}`, `${note} ${extra ? `Then ${plural(extra, 'more letter')} matched, giving ${z[i]}.` : 'No more letters match.'}`,
      { tones: { [i]: 'active', ...Object.fromEntries(Array.from({ length: z[i] }, (_, k) => [i + k, 'active' as STone])) }, pointers: { [i]: 'i', ...(rr < n && rr > i ? { [rr]: 'r' } : {}), ...(i < rr && l !== i ? { [l]: 'l' } : {}) }, bottom: zStrip(i, { [i]: 'active' }), facts: [{ label: 'Box', value: `[${l}, ${rr})` }] });
    if (i + z[i] > rr) { l = i; rr = i + z[i]; }
    if (z[i] === m) {
      const at0 = i - m - 1; pos.push(at0);
      for (let k = 0; k < m; k++) r.marks.add(i + k);
      r.snap(L.hit, `z[${i}] = ${m} = pattern length`, `All ${m} letters of the pattern agree here, which is text index ${i} − ${m} − 1 = ${at0}.`, { bottom: zStrip(i), pointers: { [i]: 'i' } });
    }
  }
  r.snap(L.ret, pos.length ? plural(pos.length, 'match') : 'No match', pos.length ? `"${p}" ${where(pos)}.` : 'No z value reached the pattern length.', { bottom: zStrip(n - 1), end: pos.length ? 'found' : 'not-found' });
  return result(r, pos, `"${p}" ${where(pos)}`);
}

/* --------------------------------------------------------------- Horspool */

export const HORSPOOL_CODE = [
  'vector<int> horspool(const string& t, const string& p) {',
  '    int n = t.size(), m = p.size();',
  '    vector<int> shift(256, m), res;',
  '    for (int k = 0; k + 1 < m; k++)',
  '        shift[(unsigned char)p[k]] = m - 1 - k;',
  '    for (int s = 0; s + m <= n; ) {',
  '        int j = m - 1;',
  '        while (j >= 0 && t[s + j] == p[j]) j--;',
  '        if (j < 0) res.push_back(s);',
  '        s += shift[(unsigned char)t[s + m - 1]];',
  '    }',
  '    return res;',
  '}',
];

export function traceHorspool(t: string, p: string): ExecutionTrace<StringState, StringResult> {
  checkText(t); checkPattern(p);
  const n = t.length, m = p.length, r = new Rec('Text', chars(t));
  const L = { table: at(HORSPOOL_CODE, 'shift[(unsigned char)p[k]]'), align: at(HORSPOOL_CODE, 'for (int s'), cmp: at(HORSPOOL_CODE, 'while (j >= 0'), hit: at(HORSPOOL_CODE, 'if (j < 0)'), jump: at(HORSPOOL_CODE, 's += shift'), ret: at(HORSPOOL_CODE, 'return res') };
  const shift = new Map<string, number>();
  for (let k = 0; k + 1 < m; k++) shift.set(p[k], m - 1 - k);
  const tbl = (hot: string | null): Table => {
    const rows = [...shift.entries()].map(([c, v]) => [`"${c}"`, String(v)]);
    rows.push(['any other letter', String(m)]);
    return { title: 'Shift table', head: ['Letter', 'Shift'], rows, hot: hot === null ? null : (shift.has(hot) ? [...shift.keys()].indexOf(hot) : rows.length - 1) };
  };
  const pos: number[] = [];
  r.snap(L.table, 'Build the shift table', `For each letter of the pattern except the last, the shift is how far it is from the end. Any letter not in the table shifts by the full pattern length ${m}. The last letter counts as "other" unless it also appears earlier.`, { table: tbl(null) });
  if (m > n) { r.snap(L.ret, 'Pattern is longer than the text', 'It can never fit.', { end: 'not-found', table: tbl(null) }); return result(r, [], `"${p}" not found`); }
  let s = 0;
  while (s + m <= n) {
    r.snap(L.align, `Place the pattern at index ${s}`, 'Compare from the right end of the pattern, because a mismatch there allows the biggest jump.', { bottom: patternStrip(p, s, {}), table: tbl(null), pointers: { [s]: 's' }, tones: Object.fromEntries(Array.from({ length: m }, (_, k) => [s + k, 'dim' as STone])) });
    let j = m - 1;
    while (j >= 0) {
      r.comparisons++;
      const eq = t[s + j] === p[j];
      r.snap(L.cmp, `Compare t[${s + j}] = "${t[s + j]}" with p[${j}] = "${p[j]}"`, eq ? 'Same letter, so move one step left.' : 'Different letters, stop comparing here.', { tones: { [s + j]: eq ? 'active' : 'bad' }, bottom: patternStrip(p, s, { [s + j]: eq ? 'active' : 'bad' }), table: tbl(null), pointers: { [s + j]: 'j' } });
      if (!eq) break;
      j--;
    }
    if (j < 0) {
      pos.push(s); for (let k = 0; k < m; k++) r.marks.add(s + k);
      r.snap(L.hit, `Match at index ${s}`, `Every letter agreed, so "${p}" starts at index ${s}.`, { table: tbl(null), bottom: patternStrip(p, s, Object.fromEntries(Array.from({ length: m }, (_, k) => [s + k, 'done' as STone]))) });
    }
    const last = t[s + m - 1], by = shift.get(last) ?? m;
    r.snap(L.jump, `Shift by ${by}`, `The text letter under the pattern's last place is "${last}". The table says ${by}${shift.has(last) ? ` (that letter is ${by} from the end of the pattern)` : ` (the letter is not in the pattern, or only at its end, so jump the whole pattern)`}. Slide the pattern ${plural(by, 'place')} right.`, { table: tbl(last), pointers: { [s + m - 1]: `"${last}"` }, tones: { [s + m - 1]: 'active' }, bottom: patternStrip(p, s, {}) });
    s += by;
  }
  r.snap(L.ret, pos.length ? plural(pos.length, 'match') : 'No match', pos.length ? `"${p}" ${where(pos)}.` : 'The pattern slid past the end without a match.', { table: tbl(null), end: pos.length ? 'found' : 'not-found' });
  return result(r, pos, `"${p}" ${where(pos)}`);
}

/* --------------------------------------------------------------- Manacher */

export const MANACHER_CODE = [
  'string longestPalindrome(const string& str) {',
  '    string s = "#";',
  '    for (char c : str) { s += c; s += \'#\'; }',
  '    int n = s.size(), c = 0, r = 0;',
  '    vector<int> p(n, 0);',
  '    for (int i = 0; i < n; i++) {',
  '        if (i < r) p[i] = min(r - i, p[2 * c - i]);',
  '        while (i - p[i] - 1 >= 0 && i + p[i] + 1 < n &&',
  '               s[i - p[i] - 1] == s[i + p[i] + 1]) p[i]++;',
  '        if (i + p[i] > r) { c = i; r = i + p[i]; }',
  '    }',
  '    int best = max_element(p.begin(), p.end()) - p.begin();',
  '    return str.substr((best - p[best]) / 2, p[best]);',
  '}',
];

export function traceManacher(t: string): ExecutionTrace<StringState, StringResult> {
  checkText(t); noHash(t, 'The text');
  const s = `#${chars(t).join('#')}#`, n = s.length, sc = chars(s);
  const r = new Rec('Padded text', sc);
  const L = { pad: at(MANACHER_CODE, 'string s = "#"'), mirror: at(MANACHER_CODE, 'if (i < r)'), ext: at(MANACHER_CODE, 's[i - p[i] - 1] =='), box: at(MANACHER_CODE, 'if (i + p[i] > r)'), ret: at(MANACHER_CODE, 'return str.substr') };
  const p: number[] = new Array<number>(n).fill(0);
  const pStrip = (upto: number, tones: Record<number, STone> = {}): Strip => ({ label: 'Radius', items: p.map((v, i) => (i <= upto ? String(v) : '·')), tones });
  let c = 0, rr = 0;
  r.snap(L.pad, `Pad: "${s}"`, 'Put "#" between every letter and at both ends. Now every palindrome, even or odd length, has a single centre cell. p[i] will be the radius of the longest palindrome centred at i, which is also its length in the original text.', { bottom: pStrip(-1) });
  for (let i = 0; i < n; i++) {
    let note: string;
    if (i < rr) { p[i] = Math.min(rr - i, p[2 * c - i]); note = `i = ${i} is inside the palindrome centred at ${c} (it reaches index ${rr}). Its mirror is ${2 * c - i} with radius ${p[2 * c - i]}, so start from min(${rr - i}, ${p[2 * c - i]}) = ${p[i]}.`; }
    else note = `i = ${i} is beyond any known palindrome, so start from 0.`;
    const from = p[i];
    while (i - p[i] - 1 >= 0 && i + p[i] + 1 < n) { r.comparisons++; if (s[i - p[i] - 1] === s[i + p[i] + 1]) p[i]++; else break; }
    const grew = p[i] - from;
    r.snap(L.ext, `p[${i}] = ${p[i]}`, `${note} ${grew ? `Growing outward added ${grew}, giving ${p[i]}.` : 'It cannot grow any further.'}`,
      { tones: Object.fromEntries(Array.from({ length: 2 * p[i] + 1 }, (_, k) => [i - p[i] + k, (i - p[i] + k === i ? 'active' : 'done') as STone])), pointers: { [i]: 'i', ...(i < rr && c !== i ? { [c]: 'c' } : {}) }, bottom: pStrip(i, { [i]: 'active' }), facts: [{ label: 'Centre', value: String(c) }, { label: 'Right edge', value: String(rr) }] });
    if (i + p[i] > rr) { c = i; rr = i + p[i]; }
  }
  let best = 0;
  for (let i = 1; i < n; i++) if (p[i] > p[best]) best = i;
  const startIdx = (best - p[best]) / 2, len = p[best], word = t.substr(startIdx, len);
  r.snap(L.ret, `Longest palindrome: "${word}"`, `The largest radius is p[${best}] = ${len}, so the longest palindrome has ${plural(len, 'letter')} and starts at index ${startIdx} of the original text.`,
    { tones: Object.fromEntries(Array.from({ length: 2 * len + 1 }, (_, k) => [best - len + k, 'done' as STone])), bottom: pStrip(n - 1, { [best]: 'active' }), end: 'done' });
  return { steps: r.steps, result: { found: true, count: 1, answer: `Longest palindrome: "${word}" (index ${startIdx}, ${plural(len, 'letter')})`, comparisons: r.comparisons, positions: [startIdx] } };
}

/* ------------------------------------------------------------------ trie */

export const TRIE_CODE = [
  'struct Trie {',
  '    vector<array<int, 26>> nx{array<int, 26>{}};',
  '    vector<bool> end{false};',
  '    void insert(const string& w) {',
  '        int u = 0;',
  '        for (char ch : w) {',
  '            int c = ch - \'a\';',
  '            if (!nx[u][c]) {',
  '                nx[u][c] = nx.size();',
  '                nx.push_back(array<int, 26>{});',
  '                end.push_back(false);',
  '            }',
  '            u = nx[u][c];',
  '        }',
  '        end[u] = true;',
  '    }',
  '    // 0 = not found, 1 = prefix only, 2 = whole word',
  '    int find(const string& q) {',
  '        int u = 0;',
  '        for (char ch : q) {',
  '            u = nx[u][ch - \'a\'];',
  '            if (!u) return 0;',
  '        }',
  '        return end[u] ? 2 : 1;',
  '    }',
  '};',
];

const letters = /^[a-z]+$/;
export function parseWords(src: string, what = 'Words'): string[] {
  const words = src.split(/[\s,]+/).filter(Boolean);
  if (words.length === 0) throw new Error(`${what}: type at least one word`);
  if (words.length > MAX_WORDS) throw new RangeError(`${what}: use at most ${MAX_WORDS} words (you typed ${words.length})`);
  for (const w of words) {
    if (!letters.test(w)) throw new Error(`${what}: "${w}" has a character other than the letters a to z (use lowercase, no spaces or digits)`);
    if (w.length > MAX_WORD) throw new RangeError(`${what}: "${w}" is longer than ${MAX_WORD} letters`);
  }
  const dup = words.find((w, i) => words.indexOf(w) !== i);
  if (dup) throw new Error(`${what}: "${dup}" appears twice. Each word may be typed once`);
  return words;
}

export function traceTrie(wordsSrc: string, query: string): ExecutionTrace<StringState, StringResult> {
  const words = parseWords(wordsSrc);
  const q = query.trim();
  if (!q) throw new Error('Type a word or prefix to look up');
  if (!letters.test(q) || q.length > MAX_WORD) throw new Error(`The word to look up must be 1 to ${MAX_WORD} lowercase letters (a to z)`);
  const r = new Rec('Word', []);
  const nx: number[][] = [new Array<number>(26).fill(0)], end: boolean[] = [false], path: string[] = [''], par: number[] = [-1];
  const L = { make: at(TRIE_CODE, 'nx[u][c] = nx.size()'), walk: at(TRIE_CODE, 'u = nx[u][c];'), mark: at(TRIE_CODE, 'end[u] = true'), look: at(TRIE_CODE, "u = nx[u][ch - 'a']"), ret: at(TRIE_CODE, 'return end[u]') };
  const table = (hot: number | null): Table => ({ title: 'Trie nodes', head: ['Node', 'Path from root', 'Parent', 'Word ends here'], rows: nx.map((_, i) => [String(i), i === 0 ? '(root)' : path[i], i === 0 ? '-' : String(par[i]), end[i] ? 'yes' : 'no']), hot });
  const strip = (w: string, upto: number, tone: STone = 'active') => { r.items = chars(w); return { tones: Object.fromEntries(Array.from({ length: Math.max(0, upto) }, (_, k) => [k, (k === upto - 1 ? tone : 'done') as STone])) as Record<number, STone>, pointers: upto > 0 ? { [upto - 1]: 'ch' } : {} }; };
  r.items = ['Words'];
  r.snap(at(TRIE_CODE, 'vector<array'), 'Start with an empty trie', 'A trie is a tree of letters. It starts with just the root (node 0). Each word is a path from the root, and words that start the same share the same first nodes.', { table: table(0) });
  for (const w of words) {
    let u = 0;
    for (let k = 0; k < w.length; k++) {
      const c = w.charCodeAt(k) - 97;
      const view = strip(w, k + 1);
      if (!nx[u][c]) {
        const id = nx.length;
        nx[u][c] = id; nx.push(new Array<number>(26).fill(0)); end.push(false); path.push(path[u] + w[k]); par.push(u);
        r.snap(L.make, `"${w[k]}" is new: create node ${id}`, `From node ${u} there is no edge for "${w[k]}", so make node ${id} for the prefix "${path[id]}".`, { ...view, table: table(id), facts: [{ label: 'Inserting', value: w }] });
      } else {
        r.snap(L.walk, `"${w[k]}" exists: go to node ${nx[u][c]}`, `Node ${u} already has an edge for "${w[k]}", so reuse it. This is the shared start of "${path[nx[u][c]]}".`, { ...view, table: table(nx[u][c]), facts: [{ label: 'Inserting', value: w }] });
      }
      u = nx[u][c];
    }
    end[u] = true;
    r.snap(L.mark, `Mark node ${u} as the end of "${w}"`, `The path to node ${u} spells "${w}". Mark it so we can tell a whole word from a prefix.`, { ...strip(w, w.length, 'done'), table: table(u), facts: [{ label: 'Inserting', value: w }] });
  }
  let u = 0, ok = true, depth = 0;
  for (let k = 0; k < q.length; k++) {
    const nxt = nx[u][q.charCodeAt(k) - 97];
    depth = k + 1;
    if (!nxt) { r.snap(L.look, `No edge for "${q[k]}"`, `Node ${u} (${u === 0 ? 'root' : `"${path[u]}"`}) has no edge for "${q[k]}", so "${q}" is not in the trie.`, { ...strip(q, k + 1, 'bad'), table: table(u), facts: [{ label: 'Looking up', value: q }] }); ok = false; break; }
    u = nxt;
    r.snap(L.look, `Follow "${q[k]}" to node ${u}`, `The edge for "${q[k]}" exists, so move to node ${u} ("${path[u]}").`, { ...strip(q, k + 1), table: table(u), facts: [{ label: 'Looking up', value: q }] });
  }
  const whole = ok && end[u];
  const withPrefix = ok ? words.filter((w) => w.startsWith(q)) : [];
  const answer = !ok ? `"${q}" is not a word or a prefix of any word` : whole ? `"${q}" is a word in the trie${withPrefix.length > 1 ? `, and a prefix of ${withPrefix.filter((w) => w !== q).join(', ')}` : ''}` : `"${q}" is only a prefix: words starting with it are ${withPrefix.join(', ')}`;
  r.snap(L.ret, whole ? 'Whole word' : ok ? 'Prefix only' : 'Not found', ok ? (whole ? `The last node is marked as a word end, so "${q}" was inserted.` : `The path exists but its last node is not a word end, so "${q}" is only the beginning of longer words.`) : 'The walk stopped early.', { ...strip(q, depth, whole ? 'done' : ok ? 'active' : 'bad'), table: table(ok ? u : null), end: whole ? 'found' : 'not-found' });
  return { steps: r.steps, result: { found: whole, count: withPrefix.length, answer, comparisons: depth, positions: [] } };
}

/* ---------------------------------------------------------- Aho-Corasick */

export const AHO_CODE = [
  'struct AhoCorasick {',
  '    vector<array<int, 26>> go{array<int, 26>{}};',
  '    vector<int> fail{0}, out{0};',
  '    void add(const string& w) {',
  '        int u = 0;',
  '        for (char ch : w) {',
  '            int c = ch - \'a\';',
  '            if (!go[u][c]) {',
  '                go[u][c] = go.size();',
  '                go.push_back(array<int, 26>{});',
  '                fail.push_back(0);',
  '                out.push_back(0);',
  '            }',
  '            u = go[u][c];',
  '        }',
  '        out[u]++;',
  '    }',
  '    void build() {',
  '        queue<int> q;',
  '        for (int c = 0; c < 26; c++)',
  '            if (go[0][c]) q.push(go[0][c]);',
  '        while (!q.empty()) {',
  '            int u = q.front(); q.pop();',
  '            out[u] += out[fail[u]];',
  '            for (int c = 0; c < 26; c++) {',
  '                int v = go[u][c];',
  '                if (v) { fail[v] = go[fail[u]][c]; q.push(v); }',
  '                else go[u][c] = go[fail[u]][c];',
  '            }',
  '        }',
  '    }',
  '    int count(const string& t) {',
  '        int u = 0, total = 0;',
  '        for (char ch : t) {',
  '            u = go[u][ch - \'a\'];',
  '            total += out[u];',
  '        }',
  '        return total;',
  '    }',
  '};',
];

export function traceAho(wordsSrc: string, text: string): ExecutionTrace<StringState, StringResult> {
  const words = parseWords(wordsSrc);
  checkText(text);
  if (!letters.test(text)) throw new Error('Text: use lowercase letters a to z only (no spaces, digits or capitals)');
  const T = text, n = T.length;
  const r = new Rec('Text', chars(T));
  const L = { add: at(AHO_CODE, 'out[u]++'), root: at(AHO_CODE, 'if (go[0][c]) q.push'), merge: at(AHO_CODE, 'out[u] += out[fail[u]]'), link: at(AHO_CODE, 'if (v) { fail[v]'), scan: at(AHO_CODE, 'total += out[u]'), ret: at(AHO_CODE, 'return total;') };
  const go: number[][] = [new Array<number>(26).fill(0)], fail: number[] = [0], outW: string[][] = [[]], path: string[] = [''];
  const table = (hot: number | null): Table => ({ title: 'Automaton states', head: ['State', 'Path', 'Fail link', 'Words ending here'], rows: go.map((_, i) => [String(i), i === 0 ? '(root)' : path[i], String(fail[i]), outW[i].length ? outW[i].join(', ') : '-']), hot });
  const wordStrip = (w: string, tones: Record<number, STone> = {}): Strip => ({ label: 'Word', items: chars(w), tones });
  r.snap(at(AHO_CODE, 'vector<array'), `Words: ${words.join(', ')}`, `Aho-Corasick looks for all the words at once in a single pass over the text. First build a trie of the words, then add "fail links" that say where to go after a mismatch, then scan the text.`, { table: table(0) });
  for (const w of words) {
    let u = 0;
    for (const ch of w) {
      const c = ch.charCodeAt(0) - 97;
      if (!go[u][c]) { go[u][c] = go.length; go.push(new Array<number>(26).fill(0)); fail.push(0); outW.push([]); path.push(path[u] + ch); }
      u = go[u][c];
    }
    outW[u].push(w);
    r.snap(L.add, `Add "${w}": state ${u} ends it`, `Walk or build the path for "${w}" (new states only where the prefix is new). State ${u} now marks the end of the word.`, { table: table(u), bottom: wordStrip(w, Object.fromEntries(chars(w).map((_, k) => [k, 'done' as STone]))) });
  }
  const queue: number[] = [];
  for (let c = 0; c < 26; c++) if (go[0][c]) { queue.push(go[0][c]); r.snap(L.root, `State ${go[0][c]} ("${path[go[0][c]]}") fails to the root`, 'A single letter has nothing shorter to fall back to, so its fail link is the root (state 0).', { table: table(go[0][c]) }); }
  while (queue.length) {
    const u = queue.shift() as number;
    if (outW[fail[u]].length) {
      outW[u] = [...outW[u], ...outW[fail[u]]];
      r.snap(L.merge, `State ${u} also ends: ${outW[fail[u]].join(', ')}`, `Falling back from "${path[u]}" lands on "${path[fail[u]] || 'the root'}", which ends a word. So that word also ends wherever state ${u} is reached.`, { table: table(u) });
    }
    for (let c = 0; c < 26; c++) {
      const v = go[u][c];
      if (v) {
        fail[v] = go[fail[u]][c]; queue.push(v);
        r.snap(L.link, `Fail link of state ${v} ("${path[v]}") is state ${fail[v]}`, `"${path[v]}" failed means: keep the longest ending that is still the start of some word. That is "${path[fail[v]] || 'nothing (the root)'}", state ${fail[v]}.`, { table: table(v) });
      } else go[u][c] = go[fail[u]][c];
    }
  }
  r.snap(L.merge, 'Automaton built', 'Missing edges now follow the fail links too, so reading the text never needs to back up. Now scan the text one letter at a time.', { table: table(null) });
  let u = 0, total = 0;
  const found: { word: string; start: number }[] = [];
  const cur = (i: number) => ({ [i]: 'active' as STone });
  for (let i = 0; i < n; i++) {
    u = go[u][T.charCodeAt(i) - 97];
    r.comparisons++;
    total += outW[u].length;
    for (const w of outW[u]) { found.push({ word: w, start: i - w.length + 1 }); for (let k = 0; k < w.length; k++) r.marks.add(i - k); }
    r.snap(L.scan, `Read "${T[i]}": state ${u} ("${path[u] || 'root'}")`, outW[u].length ? `Reached state ${u}. ${outW[u].map((w) => `"${w}"`).join(' and ')} ends here, at text index ${i}. ${plural(total, 'match')} so far.` : `Reached state ${u}. No word ends here.`, { tones: cur(i), pointers: { [i]: 'i' }, table: table(u), facts: [{ label: 'Matches so far', value: String(total) }] });
  }
  found.sort((a, b) => a.start - b.start || a.word.localeCompare(b.word));
  r.snap(L.ret, `${plural(total, 'match')}`, total ? `Found ${found.map((f) => `"${f.word}" at ${f.start}`).join(', ')}.` : 'None of the words occur in the text.', { table: table(null), end: total ? 'found' : 'not-found' });
  return { steps: r.steps, result: { found: total > 0, count: total, answer: total ? `${plural(total, 'match')}: ${found.map((f) => `${f.word} at ${f.start}`).join(', ')}` : 'No word found in the text', comparisons: r.comparisons, positions: found.map((f) => f.start) } };
}

/* -------------------------------------------------------------- registry */

export interface StringMethodInfo {
  id: StringMethodId; name: string; code: readonly string[];
  firstLabel: string; secondLabel: string | null; secondHint?: string;
  best: string; average: string; worst: string; space: string;
  summary: string; rule: string; shortcut: string; mistake: string;
  trace: (a: string, b: string) => ExecutionTrace<StringState, StringResult>;
}

export const STRING_METHODS: Record<StringMethodId, StringMethodInfo> = {
  naive: { id: 'naive', name: 'Naive search', code: NAIVE_CODE, firstLabel: 'Text', secondLabel: 'Pattern', best: 'O(n)', average: 'O(n)', worst: 'O(n × m)', space: 'O(1)',
    summary: 'Try every start position and compare letter by letter. The baseline every other method tries to beat.',
    rule: 'For each start s from 0 to n − m, compare p[0], p[1], ... with t[s], t[s+1], ... until a mismatch or the whole pattern matches.', shortcut: 'A random text mismatches almost at once, so it is usually close to O(n). The worst case is text like aaaaaaa with pattern aaab.', mistake: 'Stop the loop at n − m, not n, or the pattern runs off the end of the text.', trace: traceNaive },
  z: { id: 'z', name: 'Z algorithm', code: Z_CODE, firstLabel: 'Text', secondLabel: 'Pattern', best: 'O(n + m)', average: 'O(n + m)', worst: 'O(n + m)', space: 'O(n + m)',
    summary: 'Join pattern, "#" and text. z[i] is how many letters from i agree with the start. A z of m is a match.',
    rule: 'Keep the rightmost box [l, r) that matches the start of the string. Inside it, copy z[i − l] (capped by the box) instead of comparing again.', shortcut: 'The right edge r only moves forward, so all the extending comparisons together cost O(n).', mistake: 'The separator must not appear in the text or pattern, or z values can run across it.', trace: traceZ },
  horspool: { id: 'horspool', name: 'Boyer-Moore-Horspool', code: HORSPOOL_CODE, firstLabel: 'Text', secondLabel: 'Pattern', best: 'O(n / m)', average: 'O(n)', worst: 'O(n × m)', space: 'O(σ)',
    summary: 'Compare from the right end of the pattern and use a shift table to skip several places at once.',
    rule: 'shift[letter] = distance from its last appearance (before the final place) to the end of the pattern; other letters shift by m. Shift by the table value of the text letter under the pattern\'s last place.', shortcut: 'Longer patterns skip more, so it can be faster than looking at every letter. It is the simplified relative of full Boyer-Moore.', mistake: 'Read the shift letter from the text under the last place of the pattern, even after a mismatch earlier in the window.', trace: traceHorspool },
  manacher: { id: 'manacher', name: 'Manacher (palindrome)', code: MANACHER_CODE, firstLabel: 'Text', secondLabel: null, best: 'O(n)', average: 'O(n)', worst: 'O(n)', space: 'O(n)',
    summary: 'Find the longest palindrome inside a text in one pass, by reusing mirror images of palindromes already found.',
    rule: 'Pad with "#" so every palindrome has a centre. Inside the rightmost palindrome (centre c, edge r), start p[i] from min(r − i, p[2c − i]), then grow.', shortcut: 'Expanding from every centre costs O(n²). Mirroring means the right edge never moves back, which gives O(n).', mistake: 'Without the padding you must treat odd and even palindromes separately. Remember the mirror of i is 2c − i.', trace: (t) => traceManacher(t) },
  trie: { id: 'trie', name: 'Trie', code: TRIE_CODE, firstLabel: 'Words', secondLabel: 'Word or prefix to look up', secondHint: 'lowercase letters', best: 'O(L)', average: 'O(L)', worst: 'O(L)', space: 'O(total letters × 26)',
    summary: 'A tree where each edge is a letter. Words with the same start share their first nodes. Lookup and prefix test cost the length of the word.',
    rule: 'Insert: follow letters from the root, creating a node when the edge is missing, then mark the last node. Look up: follow the letters; check the end mark.', shortcut: 'Lookup time depends on the word length L, not on how many words are stored. Any prefix test is just "can I walk the path?".', mistake: 'A path that exists is not always a word. You need the end mark to tell "app" from "apple".', trace: traceTrie },
  aho: { id: 'aho', name: 'Aho-Corasick', code: AHO_CODE, firstLabel: 'Words', secondLabel: 'Text', secondHint: 'lowercase letters', best: 'O(n + z)', average: 'O(n + z)', worst: 'O(n + z)', space: 'O(total letters × 26)',
    summary: 'Search for many words in one pass over the text: a trie of the words plus fail links that say where to go after a mismatch.',
    rule: 'Build the trie. Fail link of a state = the longest proper ending of its path that is also a prefix of some word (found level by level). Then read the text, one move per letter.', shortcut: 'The text is read once, however many words there are. z is the number of matches reported.', mistake: 'A word can end inside a longer one ("he" inside "she"), so output lists must be merged along fail links.', trace: traceAho },
};

export const STRING_METHOD_IDS = Object.keys(STRING_METHODS) as StringMethodId[];

export function traceStringMethod(id: StringMethodId, a: string, b: string): ExecutionTrace<StringState, StringResult> {
  const m = STRING_METHODS[id];
  if (!m) throw new RangeError(`Unknown string method: ${String(id)}`);
  return m.trace(a, b);
}
