import { describe, expect, it } from 'vitest';
import { PSEUDOCODE as BINARY, traceBinarySearch } from './binary-search/solver';
import { PSEUDOCODE as BRACKET, traceBracketMatching } from './bracket-matching/solver';
import { ALGORITHMS as SEARCH, traceLinearSearch, traceSlidingWindow, traceTwoPointer } from './searching/solver';
import { ALGORITHMS as SORT, ALGORITHM_IDS, traceSort } from './sorting/solver';

/** Every highlighted line must be a real, non-empty line of the C++ listing shown next to it. */
function check(name: string, code: readonly string[], lines: (number | undefined)[]) {
  const used = new Set(lines.filter((l): l is number => l !== undefined));
  expect(used.size, `${name} highlights something`).toBeGreaterThan(0);
  used.forEach((n) => {
    expect(n, `${name} line ${n} is in range`).toBeGreaterThanOrEqual(1);
    expect(n, `${name} line ${n} is in range`).toBeLessThanOrEqual(code.length);
    const text = code[n - 1].trim();
    expect(text, `${name} line ${n} is not blank`).not.toBe('');
    expect(text, `${name} line ${n} is not just a brace`).not.toMatch(/^[{}]+$/);
  });
}

describe('every step highlights a meaningful line of the C++ listing', () => {
  it('bracket matching', () => {
    const lines = ['', '()', '(]', ')', '(', 'a', '([{}])', '({[]}', '😀('].flatMap((s) => traceBracketMatching(s).steps.map((x) => x.line));
    check('bracket matching', BRACKET, lines);
  });
  it('binary search', () => {
    const lines = [[1, 3, 5, 7, 9, 11], [], [4]].flatMap((v) => [0, 1, 5, 7, 9, 12, 4].flatMap((t) => traceBinarySearch(v, t).steps.map((x) => x.line)));
    check('binary search', BINARY, lines);
  });
  it('searching', () => {
    const a = [1, 3, 4, 6, 8, 11];
    check('linear search', SEARCH.linear.pseudocode, [...traceLinearSearch(a, 6).steps, ...traceLinearSearch(a, 99).steps, ...traceLinearSearch([], 1).steps].map((x) => x.line));
    check('two pointers', SEARCH['two-pointer'].pseudocode, [...traceTwoPointer(a, 10).steps, ...traceTwoPointer(a, 2).steps, ...traceTwoPointer(a, 100).steps, ...traceTwoPointer([], 1).steps].map((x) => x.line));
    check('sliding window', SEARCH['sliding-window'].pseudocode, [...traceSlidingWindow([2, 1, 5, 1, 3, 2], 3).steps, ...traceSlidingWindow([4, 4, 4], 3).steps].map((x) => x.line));
  });
  it.each(ALGORITHM_IDS)('%s sort', (id) => {
    const inputs = [[5, 2, 9, 1, 7, 3, 8, 4], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1], [3, 3, 1, 2, 2], [1], []];
    check(id, SORT[id].pseudocode, inputs.flatMap((v) => traceSort(id, v).steps.map((x) => x.line)));
  });
});
