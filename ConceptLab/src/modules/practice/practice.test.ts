import { describe, expect, it } from 'vitest';
import { check, correctCards, makeBoard, shuffle } from './reorder';
import { makeQuestions, parseAnswer, sameValue } from './questions';
import { SNIPPETS } from './snippets';

describe('reorder', () => {
  it('never starts solved, and the right order checks out', () => {
    for (const s of SNIPPETS) for (const lvl of ['plain', 'code', 'decoys'] as const) for (let seed = 1; seed < 6; seed++) {
      const b = makeBoard(s, lvl, seed);
      expect(check(s, b, []).solved, `${s.id} ${lvl} ${seed}`).toBe(false);
      expect(b.length).toBe(s.body.length + (lvl === 'decoys' ? s.decoys.length : 0));
    }
    const s = SNIPPETS[0];
    expect(check(s, correctCards(s), []).solved).toBe(true);
  });
  it('decoys must be left out, and a needed line left out is flagged', () => {
    const s = SNIPPETS[1];
    const real = correctCards(s);
    const board = makeBoard(s, 'decoys', 3);
    const decoys = board.filter((c) => c.decoy);
    expect(check(s, real, decoys).solved).toBe(true);
    expect(check(s, [...real, ...decoys], []).solved).toBe(false);
    const v = check(s, real.slice(1), [real[0], ...decoys]);
    expect(v.solved).toBe(false);
    expect(v.spareOk[0].message).toMatch(/needed/);
  });
  it('explains where a misplaced line belongs', () => {
    const s = SNIPPETS[0];
    const r = correctCards(s);
    const swapped = [r[1], r[0], ...r.slice(2)];
    const v = check(s, swapped, []);
    expect(v.rows[0].ok).toBe(false);
    expect(v.rows[0].message).toMatch(/goes in place 2/);
    expect(v.wrongCount).toBe(2);
  });
  it('shuffle is repeatable', () => { expect(shuffle([1, 2, 3, 4, 5], 9)).toEqual(shuffle([1, 2, 3, 4, 5], 9)); });
});

describe('practice questions', () => {
  it('next-line answers match what the program does and options include the answer once', () => {
    const qs = makeQuestions('next', 'any', 5, 30);
    expect(qs.length).toBe(30);
    for (const q of qs) {
      expect(q.options.filter((o) => o.line === q.answerLine)).toHaveLength(1);
      expect(new Set(q.options.map((o) => o.line)).size).toBe(q.options.length);
      expect(q.steps[q.at + 1].line).toBe(q.answerLine);
    }
  });
  it('value answers match the run and are parsed fairly', () => {
    const qs = makeQuestions('value', 'any', 11, 30);
    expect(qs.length).toBe(30);
    for (const q of qs) {
      const nx = q.steps[q.at + 1];
      const fr = nx.frames[nx.frames.length - 1];
      expect(fr.vars.find((v) => v.name === q.variable)!.value).toEqual(q.answerValue);
      expect(sameValue(parseAnswer(Array.isArray(q.answerValue) ? q.answerValue.join(', ') : String(q.answerValue), q.answerValue), q.answerValue)).toBe(true);
    }
  });
  it('parses answers', () => {
    expect(parseAnswer('3, 1 ,4', [0])).toEqual([3, 1, 4]);
    expect(parseAnswer('[3 1 4]', [0])).toEqual([3, 1, 4]);
    expect(parseAnswer('abc', 5)).toBeUndefined();
    expect(parseAnswer('True', false)).toBe(true);
    expect(sameValue(3, 3.0000001)).toBe(true);
    expect(sameValue(3, 4)).toBe(false);
    expect(sameValue(undefined, 4)).toBe(false);
  });
  it('can be limited to one snippet and is repeatable', () => {
    const a = makeQuestions('next', 'gcd', 2, 5), b = makeQuestions('next', 'gcd', 2, 5);
    expect(a.every((q) => q.snippet.id === 'gcd')).toBe(true);
    expect(a.map((q) => q.at)).toEqual(b.map((q) => q.at));
  });
});
