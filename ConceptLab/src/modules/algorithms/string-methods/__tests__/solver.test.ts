import { describe, expect, it } from 'vitest';
import { STRING_METHODS, STRING_METHOD_IDS, parseWords, traceStringMethod } from '../solver';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const word = (r: () => number, n: number, alpha = 'ab') => Array.from({ length: n }, () => alpha[Math.floor(r() * alpha.length)]).join('');
const all = (t: string, p: string) => { const o: number[] = []; for (let i = 0; i + p.length <= t.length; i++) if (t.startsWith(p, i)) o.push(i); return o; };

describe('single pattern methods agree with a brute-force scan', () => {
  it.each(['naive', 'z', 'horspool'] as const)('%s finds every overlapping match', (id) => {
    const r = rnd(3);
    for (let k = 0; k < 500; k++) {
      const t = word(r, 1 + Math.floor(r() * 25), k % 2 ? 'ab' : 'abc'), p = word(r, 1 + Math.floor(r() * 5), k % 2 ? 'ab' : 'abc');
      const out = traceStringMethod(id, t, p).result;
      expect(out.positions, `${id} ${t} ${p}`).toEqual(all(t, p));
      expect(out.found).toBe(all(t, p).length > 0);
    }
  });
  it('the naive worst case does about n × m comparisons and Horspool skips', () => {
    const t = 'a'.repeat(30), p = 'aaab';
    expect(traceStringMethod('naive', t, p).result.comparisons).toBeGreaterThan(70);
    const h = traceStringMethod('horspool', 'abcdefghijklmnopqrstuvwxyzabcdefghij', 'xyz').result.comparisons;
    expect(h).toBeLessThan(15);
  });
});

describe('manacher', () => {
  const brute = (t: string) => { let best = ''; for (let i = 0; i < t.length; i++) for (let j = i; j < t.length; j++) { const s = t.slice(i, j + 1); if (s.length > best.length && s === [...s].reverse().join('')) best = s; } return best; };
  it('finds the longest palindrome (first one on ties)', () => {
    const r = rnd(8);
    for (let k = 0; k < 400; k++) {
      const t = word(r, 1 + Math.floor(r() * 20), 'abc');
      const res = traceStringMethod('manacher', t, '').result;
      const b = brute(t);
      expect(res.answer, t).toContain(`"${b}"`);
      expect(t.startsWith(b, res.positions[0])).toBe(true);
    }
  });
  it('even and odd palindromes', () => {
    expect(traceStringMethod('manacher', 'babad', '').result.answer).toContain('"bab"');
    expect(traceStringMethod('manacher', 'cbbd', '').result.answer).toContain('"bb"');
  });
});

describe('trie', () => {
  it('tells whole words, prefixes and missing words apart', () => {
    const w = 'app, apple, apply, bat';
    expect(traceStringMethod('trie', w, 'apple').result.found).toBe(true);
    expect(traceStringMethod('trie', w, 'appl').result.answer).toContain('only a prefix');
    expect(traceStringMethod('trie', w, 'app').result.answer).toContain('is a word');
    expect(traceStringMethod('trie', w, 'cat').result.answer).toContain('not a word');
  });
  it('shared prefixes share nodes: app/apple/apply need 6 nodes plus bat 3 and the root', () => {
    const t = traceStringMethod('trie', 'app, apple, apply, bat', 'a');
    expect(t.steps[t.steps.length - 1].state.table!.rows.length).toBe(1 + 3 + 2 + 1 + 3);
  });
  it('input is checked', () => {
    expect(() => parseWords('Apple')).toThrow(/a to z/);
    expect(() => parseWords('a, a')).toThrow(/twice/);
    expect(() => parseWords('')).toThrow(/at least one/);
    expect(() => parseWords('a b c d e f g h i')).toThrow(/at most/);
  });
});

describe('aho-corasick', () => {
  it('counts every occurrence of every word, overlaps included', () => {
    const r = rnd(21);
    for (let k = 0; k < 400; k++) {
      const words = Array.from(new Set(Array.from({ length: 1 + Math.floor(r() * 4) }, () => word(r, 1 + Math.floor(r() * 3), 'abc'))));
      const t = word(r, 1 + Math.floor(r() * 25), 'abc');
      const res = traceStringMethod('aho', words.join(', '), t).result;
      const want = words.reduce((s, w) => s + all(t, w).length, 0);
      expect(res.count, `${words} ${t}`).toBe(want);
    }
  });
  it('the classic she/he/his/hers example', () => {
    const res = traceStringMethod('aho', 'he, she, his, hers', 'ushers').result;
    expect(res.count).toBe(3);
    expect(res.answer).toContain('she at 1');
    expect(res.answer).toContain('he at 2');
    expect(res.answer).toContain('hers at 2');
  });
});

describe('input checks and trace shape', () => {
  it('rejects empty, long and separator inputs in plain words', () => {
    expect(() => traceStringMethod('naive', '', 'a')).toThrow(/empty/);
    expect(() => traceStringMethod('naive', 'abc', '')).toThrow(/empty/);
    expect(() => traceStringMethod('naive', 'a'.repeat(41), 'a')).toThrow(/longer than 40/);
    expect(() => traceStringMethod('naive', 'abc', 'a'.repeat(11))).toThrow(/longer than 10/);
    expect(() => traceStringMethod('z', 'a#b', 'a')).toThrow(/#/);
    expect(() => traceStringMethod('manacher', 'a#b', '')).toThrow(/#/);
    expect(() => traceStringMethod('aho', 'he', 'Ushers')).toThrow(/a to z/);
  });
  it('pattern longer than the text is handled', () => {
    expect(traceStringMethod('naive', 'ab', 'abc').result.found).toBe(false);
    expect(traceStringMethod('horspool', 'ab', 'abc').result.found).toBe(false);
    expect(traceStringMethod('z', 'ab', 'abc').result.found).toBe(false);
  });
  it('every step points at a real line, lines fit a phone, and the last step is final', () => {
    const cases: Record<string, [string, string][]> = {
      naive: [['abracadabra', 'abra'], ['aaaa', 'b'], ['a', 'a']],
      z: [['abracadabra', 'abra'], ['aaaa', 'b'], ['aaaa', 'aa']],
      horspool: [['abracadabra', 'abra'], ['aaaa', 'b'], ['hello world', 'o w']],
      manacher: [['babad', ''], ['a', ''], ['abba', '']],
      trie: [['app, apple, bat', 'app'], ['to', 'tea'], ['a', 'a']],
      aho: [['he, she, his, hers', 'ushers'], ['a, aa', 'aaaa'], ['xyz', 'abc']],
    };
    for (const id of STRING_METHOD_IDS) {
      const m = STRING_METHODS[id];
      for (const l of m.code) expect(l.length, l).toBeLessThanOrEqual(66);
      for (const [a, b] of cases[id]) {
        const tr = traceStringMethod(id, a, b);
        for (const s of tr.steps) {
          const text = m.code[(s.line ?? 0) - 1]?.trim() ?? '';
          expect(text, `${id} line ${s.line}`).not.toBe('');
          expect(text, `${id} line ${s.line}`).not.toMatch(/^[{}};]+$/);
        }
        expect(['found', 'not-found', 'done']).toContain(tr.steps[tr.steps.length - 1].state.status);
      }
    }
  });
});
