import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, KMP_CODE, MAX_PATTERN, MAX_TEXT, RABIN_KARP_CODE, RK_BASE, RK_MOD, describeMatches, findAll, traceKmp, traceRabinKarp,
} from '../solver';

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The failure table from its definition: the longest proper prefix of p[0..i] that is also a suffix. */
function lpsByDefinition(p: string): number[] {
  return [...p].map((_, i) => {
    const s = p.slice(0, i + 1);
    for (let len = i; len > 0; len--) if (s.slice(0, len) === s.slice(s.length - len)) return len;
    return 0;
  });
}

describe('findAll (the reference used by the tests)', () => {
  it('lists overlapping occurrences', () => {
    expect(findAll('AAAAA', 'AA')).toEqual([0, 1, 2, 3]);
    expect(findAll('abc', 'abcd')).toEqual([]);
    expect(findAll('banana', 'ana')).toEqual([1, 3]);
  });
});

describe('KMP', () => {
  it('finds the textbook match', () => {
    const r = traceKmp('ABABDABACDABABCABAB', 'ABABCABAB').result;
    expect(r.matches).toEqual([10]);
    expect(r.lps).toEqual([0, 0, 1, 2, 0, 1, 2, 3, 4]);
  });
  it('builds the same failure table as the definition (600 random patterns)', () => {
    const r = rng(11);
    for (let i = 0; i < 600; i++) {
      const al = ['AB', 'ABC', 'xyzxy'][i % 3];
      const p = Array.from({ length: 1 + Math.floor(r() * 12), }, () => al[Math.floor(r() * al.length)]).join('');
      expect(traceKmp('zzzz', p).result.lps, p).toEqual(lpsByDefinition(p));
    }
  });
  it('agrees with direct comparison and never reads the text twice (1000 random cases)', () => {
    const r = rng(5);
    for (let i = 0; i < 1000; i++) {
      const al = ['AB', 'ABC', 'ab AB'][i % 3];
      const text = Array.from({ length: 1 + Math.floor(r() * 40) }, () => al[Math.floor(r() * al.length)]).join('');
      const pat = Array.from({ length: 1 + Math.floor(r() * 6) }, () => al[Math.floor(r() * al.length)]).join('');
      const res = traceKmp(text, pat).result;
      expect(res.matches, `${text} / ${pat}`).toEqual(findAll(text, pat));
      expect(res.comparisons, `${text} / ${pat}`).toBeLessThanOrEqual(2 * text.length);
    }
  });
  it('finds overlapping matches by falling back after a match', () => {
    expect(traceKmp('AAAAA', 'AA').result.matches).toEqual([0, 1, 2, 3]);
    expect(traceKmp('ababababa', 'ababa').result.matches).toEqual([0, 2, 4]);
  });
  it('handles a one-letter pattern, a pattern longer than the text and a pattern equal to the text', () => {
    expect(traceKmp('banana', 'a').result.matches).toEqual([1, 3, 5]);
    expect(traceKmp('ab', 'abcd').result.matches).toEqual([]);
    expect(traceKmp('abc', 'abc').result.matches).toEqual([0]);
    expect(traceKmp('a', 'a').result.matches).toEqual([0]);
  });
  it('treats spaces and punctuation as ordinary characters', () => {
    expect(traceKmp('a b a b', 'b a').result.matches).toEqual([2]);
    expect(traceKmp('x(y)(y)', '(y)').result.matches).toEqual([1, 4]);
  });
  it('moves through the table phase, then the search phase, then ends', () => {
    const t = traceKmp('ABABAB', 'ABAB');
    const phases = t.steps.map((s) => s.state.phase);
    expect(phases[0]).toBe('table');
    expect(phases.at(-1)).toBe('done');
    expect(phases.indexOf('search')).toBeGreaterThan(0);
    expect([...phases].sort()).toEqual([...phases].sort()); // sanity: only the three phases occur
    expect(new Set(phases)).toEqual(new Set(['table', 'search', 'done']));
    expect(t.steps.every((s, i) => i === 0 || t.steps[i - 1].state.comparisons <= s.state.comparisons)).toBe(true);
  });
  it('records the compared pair, and a fall-back never moves the text position back', () => {
    const t = traceKmp('AAAAB', 'AAB');
    let lastText = -1;
    for (const s of t.steps) {
      if (s.state.phase !== 'search' || !s.state.cmp) continue;
      expect(s.state.cmp.a).toBeGreaterThanOrEqual(lastText);
      lastText = s.state.cmp.a;
      expect(s.state.cmp.b).toBeLessThanOrEqual(s.state.cmp.a);
    }
    expect(t.result.matches).toEqual([2]);
  });
  it('keeps each step as an independent snapshot', () => {
    const t = traceKmp('ABAB', 'AB');
    const tables = t.steps.map((s) => s.state.lps);
    expect(new Set(tables).size).toBe(tables.length);
    expect(t.steps[0].state.lps).toEqual([0, null]);
  });
});

describe('Rabin-Karp', () => {
  it('uses base 256 and modulus 101', () => {
    expect([RK_BASE, RK_MOD]).toEqual([256, 101]);
  });
  it('computes hashes the way the definition says', () => {
    const hash = (s: string) => [...s].reduce((h, c) => (RK_BASE * h + c.charCodeAt(0)) % RK_MOD, 0);
    const t = traceRabinKarp('CAT AND CATS', 'CAT');
    expect(t.steps[1].state.patternHash).toBe(hash('CAT'));
    for (const s of t.steps) {
      if (s.state.phase === 'scan' && s.state.start !== null && s.state.windowHash !== null) {
        expect(s.state.windowHash, `window ${s.state.start}`).toBe(hash('CAT AND CATS'.slice(s.state.start, s.state.start + 3)));
      }
    }
  });
  it('agrees with direct comparison (1000 random cases)', () => {
    const r = rng(99);
    for (let i = 0; i < 1000; i++) {
      const al = ['AB', 'ABC', 'ab AB'][i % 3];
      const text = Array.from({ length: 1 + Math.floor(r() * 40) }, () => al[Math.floor(r() * al.length)]).join('');
      const pat = Array.from({ length: 1 + Math.floor(r() * 6) }, () => al[Math.floor(r() * al.length)]).join('');
      const res = traceRabinKarp(text, pat).result;
      expect(res.matches, `${text} / ${pat}`).toEqual(findAll(text, pat));
      expect(res.charChecks).toBe(res.matches.length + res.spurious);
      expect(res.hashChecks).toBe(Math.max(0, text.length - pat.length + 1));
    }
  });
  it('shows a spurious hit: equal hashes, different strings', () => {
    const t = traceRabinKarp('AHT BAT CAT', 'CAT');
    expect(t.result.matches).toEqual([8]);
    expect(t.result.spurious).toBeGreaterThanOrEqual(1);
    const hit = t.steps.find((s) => s.state.outcome === 'spurious')!;
    expect(hit.state.start).toBe(0);
    expect(hit.action).toContain('"AHT" ≠ "CAT"');
    expect(hit.state.windowHash).toBe(hit.state.patternHash);
  });
  it('keeps the rolled hash non-negative', () => {
    const t = traceRabinKarp('zzzzzaaaaazzzzz', 'zaz');
    for (const s of t.steps) if (s.state.windowHash !== null) expect(s.state.windowHash).toBeGreaterThanOrEqual(0);
  });
  it('handles a pattern longer than the text, equal to it, and one letter', () => {
    const long = traceRabinKarp('ab', 'abc');
    expect(long.result.matches).toEqual([]);
    expect(long.steps).toHaveLength(1);
    expect(long.steps[0].state.phase).toBe('done');
    expect(traceRabinKarp('abc', 'abc').result.matches).toEqual([0]);
    expect(traceRabinKarp('banana', 'n').result.matches).toEqual([2, 4]);
  });
  it('slides with one step per window and ends in the done phase', () => {
    const t = traceRabinKarp('abcabc', 'bc');
    expect(t.steps.filter((s) => s.state.outcome === 'roll')).toHaveLength(4);
    expect(t.steps.at(-1)!.state.phase).toBe('done');
    expect(t.steps.at(-1)!.action).toBe('Found 2 matches');
  });
});

describe('input checks and descriptions', () => {
  it('rejects empty, over-long and non-keyboard input', () => {
    expect(() => traceKmp('', 'a')).toThrow(/Enter the text/);
    expect(() => traceKmp('abc', '')).toThrow(/Enter the pattern/);
    expect(() => traceKmp('a'.repeat(MAX_TEXT + 1), 'a')).toThrow(RangeError);
    expect(() => traceRabinKarp('abc', 'a'.repeat(MAX_PATTERN + 1))).toThrow(RangeError);
    expect(() => traceKmp('café', 'a')).toThrow(/"é".*not a standard keyboard character/);
    expect(() => traceRabinKarp('a😀b', 'a')).toThrow(/not a standard keyboard character/);
    expect(() => traceKmp('tab\there', 'a')).toThrow(/not a standard keyboard character/);
  });
  it('words the answer', () => {
    expect(describeMatches([])).toBe('Pattern not found');
    expect(describeMatches([4])).toBe('Pattern found at index 4');
    expect(describeMatches([0, 2])).toBe('Pattern found 2 times, at indexes 0, 2');
  });
  it('highlights meaningful lines of the listings', () => {
    const check = (code: readonly string[], lines: (number | undefined)[]) => {
      for (const n of new Set(lines.filter((l): l is number => l !== undefined))) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(code.length);
        expect(code[n - 1].trim()).not.toMatch(/^([{}]*|)$/);
      }
    };
    const cases: [string, string][] = [['ABABDABACDABABCABAB', 'ABABCABAB'], ['AAAAA', 'AA'], ['xyz', 'q'], ['a', 'a'], ['aabaab', 'aab']];
    check(KMP_CODE, cases.flatMap(([t, p]) => traceKmp(t, p).steps.map((s) => s.line)));
    check(RABIN_KARP_CODE, [...cases, ['AHT BAT CAT', 'CAT'], ['ab', 'abc']].flatMap(([t, p]) => traceRabinKarp(t, p).steps.map((s) => s.line)));
    expect(ALGORITHMS.kmp.code).toBe(KMP_CODE);
    expect(ALGORITHMS['rabin-karp'].code).toBe(RABIN_KARP_CODE);
  });
});
