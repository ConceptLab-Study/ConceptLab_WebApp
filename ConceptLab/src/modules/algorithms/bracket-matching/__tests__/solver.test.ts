import { describe, expect, it } from 'vitest';
import { describeResult, LINE, MAX_INPUT_LENGTH, PSEUDOCODE, traceBracketMatching } from '../solver';

const lines = (s: string) => traceBracketMatching(s).steps.map((x) => x.line);
const stacks = (s: string) => traceBracketMatching(s).steps.map((x) => x.state.stack.map((i) => i.char).join(''));

describe('answers for the cases in the master brief', () => {
  it('({[]}) is balanced', () => {
    const { result } = traceBracketMatching('({[]})');
    expect(result).toEqual({ balanced: true, error: null });
  });
  it('([)] is a mismatch that names the wrong closing bracket', () => {
    const { result } = traceBracketMatching('([)]');
    expect(result.balanced).toBe(false);
    expect(result.error).toMatchObject({ kind: 'mismatch', index: 2, expected: ']', opener: { char: '[', index: 1 } });
  });
  it('((()) has an unclosed opening bracket', () => {
    const { result } = traceBracketMatching('((())');
    expect(result.error).toMatchObject({ kind: 'unclosed', index: 0 });
    expect(result.error!.unclosed).toEqual([{ char: '(', index: 0 }]);
  });
  it('()) has an extra closing bracket', () => {
    const { result } = traceBracketMatching('())');
    expect(result.error).toMatchObject({ kind: 'extra-closing', index: 2 });
  });
  it('empty input is balanced', () => {
    const t = traceBracketMatching('');
    expect(t.result.balanced).toBe(true);
    expect(t.steps.at(-1)!.explanation).toMatch(/no brackets/);
  });
});

describe('more answers', () => {
  const balanced = ['()', '[]', '{}', '()[]{}', '{[()]}', '(((())))', '(()())', 'a(b)c', 'f(x[1]) { y }', 'no brackets here'];
  const unbalanced = ['(', ')', '(]', '{[}]', ']', '((', '(()', ')(', '([)]', '{{}'];
  balanced.forEach((s) => it(`balanced: ${JSON.stringify(s)}`, () => expect(traceBracketMatching(s).result.balanced).toBe(true)));
  unbalanced.forEach((s) => it(`unbalanced: ${JSON.stringify(s)}`, () => expect(traceBracketMatching(s).result.balanced).toBe(false)));
  it('reports the innermost unclosed opener and lists all of them', () => {
    const e = traceBracketMatching('([{').result.error!;
    expect(e.index).toBe(2);
    expect(e.unclosed!.map((u) => u.char).join('')).toBe('([{');
  });
  it('stops at the first error and ignores what follows', () => {
    const { result, steps } = traceBracketMatching(')))((( ]]]');
    expect(result.error).toMatchObject({ kind: 'extra-closing', index: 0 });
    expect(steps.at(-1)!.state.index).toBe(0);
  });
});

describe('execution trace: exact step sequences', () => {
  it('"()" runs the expected code lines', () => {
    expect(lines('()')).toEqual([8, 10, 12, 10, 14, 17, 18, 24, 26]);
  });
  it('"(" ends with an unclosed bracket', () => expect(lines('(')).toEqual([8, 10, 12, 24, 25]));
  it('")" ends at the extra-bracket line', () => expect(lines(')')).toEqual([8, 10, 14, 15]));
  it('"(]" ends at the mismatch line', () => expect(lines('(]')).toEqual([8, 10, 12, 10, 14, 17, 18, 19]));
  it('empty input', () => expect(lines('')).toEqual([8, 24, 26]));
  it('non-bracket characters are skipped', () => expect(lines('a')).toEqual([8, 10, 21, 24, 26]));
  it('the stack evolves as a student would draw it for "({[]})"', () => {
    const seen = stacks('({[]})');
    expect(seen.filter((s, i) => i === 0 || s !== seen[i - 1])).toEqual(['', '(', '({', '({[', '({', '(', '']);
  });
  it('the popped bracket is shown during the compare step only', () => {
    const steps = traceBracketMatching('()').steps;
    const at = (line: number) => steps.find((s) => s.line === line)!.state;
    expect(at(LINE.pop).popped).toEqual({ char: '(', index: 0 });
    expect(at(LINE.compare).popped).toEqual({ char: '(', index: 0 });
    expect(at(LINE.finalCheck).popped).toBeNull();
  });
});

describe('trace invariants hold for every short string', () => {
  const alphabet = ['(', ')', '[', ']', '{', '}', 'a'];
  // Independent reference: repeatedly delete adjacent matched pairs.
  const reference = (s: string) => {
    let t = [...s].filter((c) => '()[]{}'.includes(c)).join('');
    let prev: string;
    do { prev = t; t = t.replace('()', '').replace('[]', '').replace('{}', ''); } while (t !== prev);
    return t === '';
  };
  it('matches the reference answer and keeps the trace consistent', () => {
    let checked = 0;
    const walk = (s: string, depth: number) => {
      const { steps, result } = traceBracketMatching(s);
      expect(result.balanced, JSON.stringify(s)).toBe(reference(s));
      expect(steps.at(-1)!.state.status).toBe(result.balanced ? 'balanced' : 'unbalanced');
      expect(steps.at(-1)!.state.error).toEqual(result.error);
      steps.forEach((st, i) => {
        const x = st.state;
        expect(x.stack.length, `${s} step ${i}`).toBe(x.pushes - x.pops);
        expect(st.line).toBeGreaterThanOrEqual(1);
        expect(st.line).toBeLessThanOrEqual(PSEUDOCODE.length);
        if (i < steps.length - 1) expect(x.status).toBe('running');
        if (x.index !== null) {
          expect(x.index).toBeGreaterThanOrEqual(0);
          expect(x.index).toBeLessThan(s.length);
          expect(x.current).toBe(s[x.index]);
        }
      });
      if (result.error) expect('()[]{}'.includes(s[result.error.index])).toBe(true);
      checked++;
      if (depth < 5) alphabet.forEach((c) => walk(s + c, depth + 1));
    };
    walk('', 0);
    expect(checked).toBe(19608);
  }, 60_000);
});

describe('steps are snapshots, not live views', () => {
  it('later steps do not change earlier ones', () => {
    const { steps } = traceBracketMatching('(())');
    expect(steps[2].state.stack).toHaveLength(1);
    expect(steps[4].state.stack).toHaveLength(2);
    expect(steps[2].state.stack).toHaveLength(1);
  });
});

describe('characters outside the basic range', () => {
  it('counts an emoji as one position, so indices match the character strip', () => {
    const t = traceBracketMatching('😀(');
    expect(t.result.error).toMatchObject({ kind: 'unclosed', index: 1 });
    expect(t.steps.find((s) => s.line === LINE.read)!.state.current).toBe('😀');
    expect(describeResult('😀(', t.result)).toMatch(/"\(" at index 1/);
    expect(describeResult('😀)', traceBracketMatching('😀)').result)).toMatch(/extra closing "\)" at index 1/);
  });
  it('treats emoji and other symbols as skipped characters', () => {
    expect(traceBracketMatching('(😀[é]ü)').result.balanced).toBe(true);
  });
});

describe('size limits and descriptions', () => {
  it('handles a large input', () => {
    const big = '('.repeat(500) + ')'.repeat(500);
    const t = traceBracketMatching(big);
    expect(t.result.balanced).toBe(true);
    expect(Math.max(...t.steps.map((s) => s.state.stack.length))).toBe(500);
  });
  it('accepts the maximum length and rejects more', () => {
    expect(traceBracketMatching('a'.repeat(MAX_INPUT_LENGTH)).result.balanced).toBe(true);
    expect(() => traceBracketMatching('a'.repeat(MAX_INPUT_LENGTH + 1))).toThrow(RangeError);
  });
  it('describes each outcome', () => {
    const d = (s: string) => describeResult(s, traceBracketMatching(s).result);
    expect(d('()')).toBe('Balanced');
    expect(d('())')).toMatch(/extra closing "\)" at index 2/);
    expect(d('([)]')).toMatch(/"\)" at index 2 does not close "\[" from index 1 \(expected "\]"\)/);
    expect(d('((())')).toMatch(/"\(" at index 0 is never closed/);
  });
});
