import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';

/**
 * Finding a pattern inside a text: KMP (with its failure table) and Rabin-Karp (rolling hash).
 * Both report every occurrence, overlapping ones included. Pure TypeScript; the traces are recorded
 * while the algorithms really run. Characters are limited to printable ASCII, matching the C++ listings.
 */
export const MAX_TEXT = 60;
export const MAX_PATTERN = 20;

export type MatchId = 'kmp' | 'rabin-karp';
export const ALGORITHM_IDS: readonly MatchId[] = ['kmp', 'rabin-karp'];

export const KMP_CODE: readonly string[] = [
  'vector<int> buildLps(const string& p) {',
  '    vector<int> lps(p.size(), 0);',
  '    int len = 0;',
  '    for (int i = 1; i < (int)p.size(); ) {',
  '        if (p[i] == p[len]) {',
  '            lps[i++] = ++len;',
  '        } else if (len > 0) {',
  '            len = lps[len - 1];',
  '        } else {',
  '            lps[i++] = 0;',
  '        }',
  '    }',
  '    return lps;',
  '}',
  '',
  'vector<int> kmp(const string& t, const string& p) {',
  '    vector<int> lps = buildLps(p), found;',
  '    int j = 0;',
  '    for (int i = 0; i < (int)t.size(); ) {',
  '        if (t[i] == p[j]) {',
  '            i++; j++;',
  '            if (j == (int)p.size()) {',
  '                found.push_back(i - j);',
  '                j = lps[j - 1];',
  '            }',
  '        } else if (j > 0) {',
  '            j = lps[j - 1];',
  '        } else {',
  '            i++;',
  '        }',
  '    }',
  '    return found;',
  '}',
];

export const RABIN_KARP_CODE: readonly string[] = [
  'vector<int> rabinKarp(const string& t, const string& p) {',
  '    const int d = 256, q = 101;',
  '    int n = t.size(), m = p.size();',
  '    vector<int> found;',
  '    if (m > n) return found;',
  '    int h = 1, hp = 0, ht = 0;',
  '    for (int i = 0; i < m - 1; i++) h = h * d % q;',
  '    for (int i = 0; i < m; i++) {',
  '        hp = (d * hp + p[i]) % q;',
  '        ht = (d * ht + t[i]) % q;',
  '    }',
  '    for (int s = 0; s + m <= n; s++) {',
  '        if (hp == ht && t.compare(s, m, p) == 0)',
  '            found.push_back(s);',
  '        if (s + m < n) {',
  '            ht = (d * (ht - t[s] * h) + t[s + m]) % q;',
  '            if (ht < 0) ht += q;',
  '        }',
  '    }',
  '    return found;',
  '}',
];

/** Highlighted line numbers (1-based) in the listings above. */
export const KMP_LINE = {
  lpsStart: 2, lpsMatch: 6, lpsFallback: 8, lpsZero: 10, lpsDone: 13,
  searchStart: 18, advance: 21, found: 23, fallback: 27, skip: 29, done: 32,
} as const;
export const RK_LINE = { tooLong: 5, factor: 7, initial: 9, check: 13, found: 14, roll: 16, done: 20 } as const;

/** Hash constants of the Rabin-Karp listing: base 256 (one digit per ASCII character) and modulus 101. */
export const RK_BASE = 256;
export const RK_MOD = 101;

function split(label: string, s: string, max: number): string[] {
  const chars = [...s];
  if (chars.length === 0) throw new Error(`Enter the ${label}`);
  if (chars.length > max) throw new RangeError(`The ${label} can have at most ${max} characters (you entered ${chars.length})`);
  for (const ch of chars) {
    const code = ch.charCodeAt(0);
    if (ch.length !== 1 || code < 32 || code > 126) throw new Error(`The ${label} contains "${ch}", which is not a standard keyboard character`);
  }
  return chars;
}

/** Lists the positions where `pattern` starts inside `text`, by direct comparison. Used to double-check the traces. */
export function findAll(text: string, pattern: string): number[] {
  const out: number[] = [];
  for (let s = 0; s + pattern.length <= text.length; s++) if (text.startsWith(pattern, s)) out.push(s);
  return out;
}

/* -------------------------------------------------------------------- KMP */

export interface KmpState {
  text: readonly string[];
  pattern: readonly string[];
  phase: 'table' | 'search' | 'done';
  /** Failure table; null while a cell is not computed yet. */
  lps: readonly (number | null)[];
  /**
   * The two positions compared by this step. Table phase: pattern indexes (i against len).
   * Search phase: a text index and a pattern index. Null when no comparison was made.
   */
  cmp: { a: number; b: number } | null;
  outcome: 'match' | 'mismatch' | 'found' | null;
  matches: readonly number[];
  /** Text-against-pattern character comparisons so far. */
  comparisons: number;
}
export interface KmpResult { matches: number[]; comparisons: number; lps: number[] }

export function traceKmp(textStr: string, patternStr: string): ExecutionTrace<KmpState, KmpResult> {
  const text = split('text', textStr, MAX_TEXT);
  const pat = split('pattern', patternStr, MAX_PATTERN);
  const n = text.length;
  const m = pat.length;
  const L = KMP_LINE;
  const lps: (number | null)[] = pat.map(() => null);
  const matches: number[] = [];
  const steps: ExecutionStep<KmpState>[] = [];
  let comparisons = 0;
  const snap = (line: number | undefined, action: string, explanation: string, phase: KmpState['phase'], cmp: KmpState['cmp'] = null, outcome: KmpState['outcome'] = null) =>
    steps.push({ line, action, explanation, state: { text, pattern: pat, phase, lps: [...lps], cmp, outcome, matches: [...matches], comparisons } });

  // Phase 1: the failure table. lps[i] = length of the longest proper prefix of p[0..i] that is also its suffix.
  lps[0] = 0;
  snap(L.lpsStart, 'lps[0] = 0', 'Part 1: KMP first builds a helper table (lps) from the pattern alone, before looking at the text. Part 2 will use it to skip ahead after a mismatch instead of starting over. A single character has no proper prefix, so the first entry is 0. Each other entry says how many characters at the start of the pattern also end at this position.', 'table');
  let len = 0;
  for (let i = 1; i < m; ) {
    if (pat[i] === pat[len]) {
      len++;
      lps[i] = len;
      snap(L.lpsMatch, `p[${i}] = p[${len - 1}], so lps[${i}] = ${len}`, `"${pat[i]}" at ${i} equals "${pat[len - 1]}" at ${len - 1}, so the matching prefix grows to ${len} character${len === 1 ? '' : 's'}.`, 'table', { a: i, b: len - 1 }, 'match');
      i++;
    } else if (len > 0) {
      const back = lps[len - 1]!;
      snap(L.lpsFallback, `p[${i}] ≠ p[${len}], fall back to len = ${back}`, `"${pat[i]}" does not equal "${pat[len]}". Before giving up, try a shorter prefix: lps[${len - 1}] = ${back} says the next best prefix has ${back} character${back === 1 ? '' : 's'}.`, 'table', { a: i, b: len }, 'mismatch');
      len = back;
    } else {
      lps[i] = 0;
      snap(L.lpsZero, `p[${i}] ≠ p[0], so lps[${i}] = 0`, `"${pat[i]}" does not equal "${pat[0]}" and there is no shorter prefix to try, so no prefix matches here.`, 'table', { a: i, b: 0 }, 'mismatch');
      i++;
    }
  }
  snap(L.lpsDone, 'Failure table complete', `lps = [${lps.join(', ')}]. Now the text can be scanned once, and the text position never moves backwards.`, 'table');

  // Phase 2: the search.
  snap(L.searchStart, 'Start scanning: i = 0, j = 0', 'i walks along the text, and j counts how many pattern characters are matched so far.', 'search');
  let j = 0;
  for (let i = 0; i < n; ) {
    comparisons++;
    if (text[i] === pat[j]) {
      if (j + 1 === m) {
        const at = i - j;
        matches.push(at);
        const back = lps[j]!;
        snap(L.found, `Match found at index ${at}`, `The last pattern character matches, so the whole pattern is found starting at index ${at}. To catch overlapping matches, fall back to j = lps[${j}] = ${back}.`, 'search', { a: i, b: j }, 'found');
        i++;
        j = back;
      } else {
        snap(L.advance, `t[${i}] = p[${j}] = "${text[i]}"`, `The characters match, so move both i and j forward. ${j + 1} of ${m} pattern characters are matched.`, 'search', { a: i, b: j }, 'match');
        i++;
        j++;
      }
    } else if (j > 0) {
      const back = lps[j - 1]!;
      snap(L.fallback, `t[${i}] ≠ p[${j}], j falls back to ${back}`, `"${text[i]}" does not equal "${pat[j]}". The ${j} characters already matched end with a prefix of length ${back} (lps[${j - 1}]), so the pattern slides right by ${j - back} and i stays put. The text is never re-read.`, 'search', { a: i, b: j }, 'mismatch');
      j = back;
    } else {
      snap(L.skip, `t[${i}] ≠ p[0], move on`, `"${text[i]}" does not equal "${pat[0]}" and nothing is matched yet, so just move i forward.`, 'search', { a: i, b: 0 }, 'mismatch');
      i++;
    }
  }
  snap(L.done, matches.length === 0 ? 'Pattern not found' : `Found ${plural(matches.length, 'match', 'matches')}`, `The whole text was scanned with ${plural(comparisons, 'comparison')}.`, 'done');
  return { steps, result: { matches, comparisons, lps: lps as number[] } };
}

/* ------------------------------------------------------------- Rabin-Karp */

export interface RkState {
  text: readonly string[];
  pattern: readonly string[];
  phase: 'setup' | 'scan' | 'done';
  /** Start of the window being looked at, or null before the scan. */
  start: number | null;
  /** d^(m-1) mod q, the weight of the leading character. */
  factor: number | null;
  patternHash: number | null;
  windowHash: number | null;
  outcome: 'differ' | 'match' | 'spurious' | 'roll' | null;
  matches: readonly number[];
  /** Windows whose hash was compared with the pattern's hash. */
  hashChecks: number;
  /** Windows where the hashes were equal, so the characters had to be compared. */
  charChecks: number;
  /** Equal hashes but different characters. */
  spurious: number;
}
export interface RkResult { matches: number[]; hashChecks: number; charChecks: number; spurious: number }

export function traceRabinKarp(textStr: string, patternStr: string): ExecutionTrace<RkState, RkResult> {
  const text = split('text', textStr, MAX_TEXT);
  const pat = split('pattern', patternStr, MAX_PATTERN);
  const n = text.length;
  const m = pat.length;
  const L = RK_LINE;
  const d = RK_BASE;
  const q = RK_MOD;
  const code = (c: string) => c.charCodeAt(0);
  const matches: number[] = [];
  const steps: ExecutionStep<RkState>[] = [];
  let hashChecks = 0;
  let charChecks = 0;
  let spurious = 0;
  let factor: number | null = null;
  let hp: number | null = null;
  let ht: number | null = null;
  const snap = (line: number | undefined, action: string, explanation: string, phase: RkState['phase'], start: number | null, outcome: RkState['outcome'] = null) =>
    steps.push({
      line, action, explanation,
      state: { text, pattern: pat, phase, start, factor, patternHash: hp, windowHash: ht, outcome, matches: [...matches], hashChecks, charChecks, spurious },
    });
  const result = (): RkResult => ({ matches, hashChecks, charChecks, spurious });

  if (m > n) {
    snap(L.tooLong, 'The pattern is longer than the text', `A pattern of ${m} characters cannot fit in a text of ${n}, so there is nothing to search.`, 'done', null);
    return { steps, result: result() };
  }

  let h = 1;
  for (let i = 0; i < m - 1; i++) h = (h * d) % q;
  factor = h;
  snap(L.factor, `h = ${d}^${m - 1} mod ${q} = ${h}`, `Each character is a digit in base ${d}. h is the weight of the leading digit, needed later to remove it from the window. Everything is taken mod ${q} to keep numbers small.`, 'setup', null);

  hp = 0;
  ht = 0;
  for (let i = 0; i < m; i++) {
    hp = (d * hp + code(pat[i])) % q;
    ht = (d * ht + code(text[i])) % q;
  }
  snap(L.initial, `Pattern hash = ${hp}, first window hash = ${ht}`, `Both are computed the same way: treat the ${m} characters as digits of a base-${d} number, then take it mod ${q}. Equal strings always give equal hashes.`, 'setup', 0);

  for (let s = 0; s + m <= n; s++) {
    hashChecks++;
    const window = text.slice(s, s + m).join('');
    if (hp !== ht) {
      snap(L.check, `Window ${s}: hash ${ht} ≠ ${hp}`, `The hashes differ, so this window cannot match, and no characters need to be compared.`, 'scan', s, 'differ');
    } else {
      charChecks++;
      if (window === pat.join('')) {
        matches.push(s);
        snap(L.found, `Window ${s}: hash ${ht} = ${hp}, characters match`, `The hashes are equal, so the characters are compared one by one to be sure. They all match: the pattern occurs at index ${s}.`, 'scan', s, 'match');
      } else {
        spurious++;
        snap(L.check, `Window ${s}: hash ${ht} = ${hp}, but "${window}" ≠ "${pat.join('')}"`, `The hashes are equal, so the characters must be compared. They differ: this is a spurious hit, two different strings with the same hash. It is why the check is needed.`, 'scan', s, 'spurious');
      }
    }
    if (s + m < n) {
      const before = ht;
      ht = (d * (ht - code(text[s]) * h) + code(text[s + m])) % q;
      if (ht < 0) ht += q;
      snap(L.roll, `Slide to window ${s + 1}: new hash ${ht}`, `Remove "${text[s]}" from the front, shift the rest one digit left and add "${text[s + m]}" at the back: (${d} × (${before} − ${code(text[s])} × ${h}) + ${code(text[s + m])}) mod ${q} = ${ht}. One step of arithmetic, however long the pattern is.`, 'scan', s + 1, 'roll');
    }
  }
  snap(L.done, matches.length === 0 ? 'Pattern not found' : `Found ${plural(matches.length, 'match', 'matches')}`, `${plural(hashChecks, 'window')} checked, ${plural(charChecks, 'character comparison')} needed${spurious ? `, ${plural(spurious, 'spurious hit')}` : ''}.`, 'done', null);
  return { steps, result: result() };
}

export const describeMatches = (matches: readonly number[]): string =>
  matches.length === 0 ? 'Pattern not found' : matches.length === 1 ? `Pattern found at index ${matches[0]}` : `Pattern found ${matches.length} times, at indexes ${matches.join(', ')}`;

export interface AlgorithmInfo {
  name: string;
  summary: string;
  rule: string;
  shortcut: string;
  mistake: string;
  time: string;
  space: string;
  code: readonly string[];
}

export const ALGORITHMS: Readonly<Record<MatchId, AlgorithmInfo>> = {
  kmp: {
    name: 'KMP',
    summary: 'Knuth-Morris-Pratt. A failure table tells the pattern how far to fall back after a mismatch, so the text is never read twice.',
    rule: 'lps[i] is the length of the longest proper prefix of p[0..i] that is also a suffix of it. On a mismatch at j, continue from j = lps[j - 1] instead of starting over.',
    shortcut: 'Build lps first (O(m)), then scan the text once (O(n)). After a full match, set j = lps[m - 1] to find overlapping matches.',
    mistake: 'Moving i back after a mismatch (KMP never does), or using lps[j] instead of lps[j - 1].',
    time: 'O(n + m)',
    space: 'O(m) for the table',
    code: KMP_CODE,
  },
  'rabin-karp': {
    name: 'Rabin-Karp',
    summary: 'Compares a number (a hash) for each window of the text with the pattern\'s hash, and only compares characters when the hashes are equal.',
    rule: 'Treat a string as a number in base 256 and take it mod 101. Sliding the window by one needs only a subtraction, a shift and an addition.',
    shortcut: 'Different hash means different string. Equal hash only means "maybe", so the characters must still be compared.',
    mistake: 'Trusting equal hashes without comparing characters (spurious hits), or forgetting to add the modulus back when the hash goes negative.',
    time: 'O(n + m) on average, O(n·m) in the worst case',
    space: 'O(1)',
    code: RABIN_KARP_CODE,
  },
};
