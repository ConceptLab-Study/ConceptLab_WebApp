import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS, ALGORITHM_IDS, INFIX_CODE, MAX_COMMANDS, MAX_TOKENS, POSTFIX_CODE, STACK_CODE, QUEUE_CODE,
  parseCommands, tokenize, traceContainer, traceInfixToPostfix, tracePostfixEval, validateInfix, validatePostfix,
  type ContainerKind,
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

describe('parseCommands', () => {
  it('reads commands separated by commas, semicolons or lines, in any case', () => {
    expect(parseCommands('stack', 'push 5, POP; peek\npush -2.5')).toEqual([{ op: 'push', value: 5 }, { op: 'pop' }, { op: 'peek' }, { op: 'push', value: -2.5 }]);
    expect(parseCommands('queue', 'enqueue 1, dequeue, front')).toEqual([{ op: 'enqueue', value: 1 }, { op: 'dequeue' }, { op: 'front' }]);
    expect(parseCommands('stack', '  ')).toEqual([]);
  });
  it('names the command that is wrong', () => {
    expect(() => parseCommands('stack', 'push 1, jump')).toThrow(/Command 2 \("jump"\) is not known/);
    expect(() => parseCommands('stack', 'push')).toThrow(/Command 1.*needs one number/);
    expect(() => parseCommands('stack', 'push x')).toThrow(/"x" is not a number/);
    expect(() => parseCommands('stack', 'pop 3')).toThrow(/does not take a value/);
    expect(() => parseCommands('stack', 'enqueue 3')).toThrow(/not known/); // queue words are not stack words
    expect(() => parseCommands('stack', Array(MAX_COMMANDS + 1).fill('pop').join(','))).toThrow(RangeError);
  });
});

describe('stack and queue traces', () => {
  it('runs a stack: last in, first out', () => {
    const t = traceContainer('stack', parseCommands('stack', 'push 5, push 8, push 2, pop, peek, pop, pop, pop'));
    expect(t.result).toEqual({ items: [], output: ['8', 'underflow'], underflows: 1 });
    expect(t.steps[0].state.items).toEqual([]);
    expect(t.steps[3].state.items).toEqual([5, 8, 2]);
    expect(t.steps[4].state).toMatchObject({ removed: 2, items: [5, 8] });
    expect(t.steps[5].state).toMatchObject({ shown: 8, items: [5, 8] });
    expect(t.steps[8].state).toMatchObject({ failed: true, underflows: 1 });
  });
  it('runs a queue: first in, first out', () => {
    const t = traceContainer('queue', parseCommands('queue', 'enqueue 5, enqueue 8, enqueue 2, dequeue, front, dequeue, dequeue, dequeue'));
    expect(t.result).toEqual({ items: [], output: ['8', 'underflow'], underflows: 1 }); // front is 8: the first dequeue took 5
    expect(t.steps[4].state).toMatchObject({ removed: 5, items: [8, 2] });
  });
  it('matches a plain array model on random command lists (500 runs)', () => {
    const r = rng(7);
    for (const kind of ['stack', 'queue'] as ContainerKind[]) {
      for (let run = 0; run < 250; run++) {
        const words = kind === 'stack' ? ['push', 'pop', 'peek'] : ['enqueue', 'dequeue', 'front'];
        const cmds = Array.from({ length: Math.floor(r() * 30) }, () => {
          const w = words[Math.floor(r() * 3)];
          return w === words[0] ? { op: w, value: Math.floor(r() * 100) - 20 } : { op: w };
        });
        const model: number[] = [];
        const out: string[] = [];
        for (const c of cmds) {
          if (c.op === words[0]) model.push(c.value!);
          else if (model.length === 0) out.push('underflow');
          else if (c.op === words[1]) kind === 'stack' ? model.pop() : model.shift();
          else out.push(String(kind === 'stack' ? model[model.length - 1] : model[0]));
        }
        const res = traceContainer(kind, cmds).result;
        expect(res.items).toEqual(model);
        expect(res.output).toEqual(out);
      }
    }
  });
  it('gives each step its own snapshot and adds one step per command', () => {
    const cmds = parseCommands('stack', 'push 1, push 2, pop');
    const t = traceContainer('stack', cmds);
    expect(t.steps).toHaveLength(cmds.length + 2);
    const arrays = t.steps.map((s) => s.state.items);
    expect(new Set(arrays).size).toBe(arrays.length);
    expect(t.steps.at(-1)!.line).toBeUndefined();
  });
  it('handles an empty command list', () => {
    expect(traceContainer('queue', []).steps).toHaveLength(2);
  });
});

describe('tokenize and validation', () => {
  it('splits numbers, names, operators and brackets, with or without spaces', () => {
    expect(tokenize('3+4*2')).toEqual(['3', '+', '4', '*', '2']);
    expect(tokenize(' ( a1 + 12.5 ) ^ .5 ')).toEqual(['(', 'a1', '+', '12.5', ')', '^', '.5']);
    expect(tokenize('')).toEqual([]);
  });
  it('rejects other characters and over-long input', () => {
    expect(() => tokenize('3 + $')).toThrow(/Unexpected character "\$"/);
    expect(() => tokenize('2 % 3')).toThrow(/Unexpected character "%"/);
    expect(() => tokenize('1 + '.repeat(MAX_TOKENS))).toThrow(RangeError);
  });
  it.each([
    ['', /Enter an expression/],
    ['+ 3', /cannot start with "\+"/],
    ['- 3', /write 0 - x/],
    ['3 +', /cannot end with "\+"/],
    ['3 4', /Expected an operator or "\)" after "3", found "4"/],
    ['3 + * 4', /Expected a number or "\(" after "\+", found "\*"/],
    ['( 3 + 4', /never closed/],
    ['3 + 4 )', /no matching "\("/],
    ['( )', /Empty brackets/],
    ['3 ( 4', /Expected an operator/],
  ])('infix "%s" is rejected', (text, message) => {
    expect(() => validateInfix(tokenize(text))).toThrow(message);
  });
  it.each([
    ['', /Enter an expression/],
    ['+', /needs two numbers before it, but only 0 are available/],
    ['3 +', /only 1 is available/],
    ['3 4', /2 numbers are left/],
    ['3 x +', /"x" is not a number/],
    ['( 3 )', /no brackets/],
  ])('postfix "%s" is rejected', (text, message) => {
    expect(() => validatePostfix(tokenize(text))).toThrow(message);
  });
});

describe('infix to postfix', () => {
  it.each([
    ['3 + 4 * 2', '3 4 2 * +'],
    ['( 1 + 2 ) * 3', '1 2 + 3 *'],
    ['a - b - c', 'a b - c -'],
    ['2 ^ 3 ^ 2', '2 3 2 ^ ^'],
    ['a + b * c - d / e', 'a b c * + d e / -'],
    ['a + b * ( c - d ) / e', 'a b c d - * e / +'],
    ['( ( a ) )', 'a'],
    ['a * b ^ c + d', 'a b c ^ * d +'],
    ['x', 'x'],
    ['3 + 4 * 2 / ( 1 - 5 ) ^ 2 ^ 3', '3 4 2 * 1 5 - 2 3 ^ ^ / +'],
  ])('%s becomes %s', (infix, postfix) => {
    expect(traceInfixToPostfix(tokenize(infix)).result.postfix.join(' ')).toBe(postfix);
  });

  it('shows the operator stack and the output step by step', () => {
    const t = traceInfixToPostfix(tokenize('3 + 4 * 2'));
    const a = t.steps.map((s) => s.action);
    expect(a).toEqual(['Start with an empty output and an empty stack', 'Output 3', 'Push +', 'Output 4', 'Push *', 'Output 2', 'Pop * to the output', 'Pop + to the output', 'Done']);
    expect(t.steps[4].state.stack).toEqual(['+', '*']);
    expect(t.steps[6].state).toMatchObject({ output: ['3', '4', '2', '*'], stack: ['+'] });
    expect(t.steps.at(-1)!.state).toMatchObject({ status: 'done', index: null, stack: [] });
  });
  it('pops on equal precedence for left-to-right operators but not for ^', () => {
    expect(traceInfixToPostfix(tokenize('a - b - c')).steps.map((s) => s.action)).toContain('Pop - to the output');
    expect(traceInfixToPostfix(tokenize('a ^ b ^ c')).steps.map((s) => s.action).filter((x) => x.startsWith('Pop'))).toEqual(['Pop ^ to the output', 'Pop ^ to the output']);
    // the last two pops come from the end of the input, none while reading the second ^
    const t = traceInfixToPostfix(tokenize('a ^ b ^ c'));
    expect(t.steps[4].action).toBe('Push ^');
    expect(t.steps[4].state.stack).toEqual(['^', '^']);
  });
  it('discards brackets and never outputs them', () => {
    const t = traceInfixToPostfix(tokenize('( a + b ) * c'));
    expect(t.result.postfix).toEqual(['a', 'b', '+', 'c', '*']);
    expect(t.steps.some((s) => s.action === 'Discard the "("')).toBe(true);
  });
  it('refuses a malformed expression', () => {
    expect(() => traceInfixToPostfix(tokenize('3 + + 4'))).toThrow();
  });
});

/** An expression tree built from small whole numbers, used to check the two algorithms against each other. */
interface Node { op?: string; l?: Node; r?: Node; n?: number }
const PREC: Record<string, number> = { '^': 3, '*': 2, '/': 2, '+': 1, '-': 1 };
function gen(r: () => number, depth: number): Node {
  if (depth === 0 || r() < 0.25) return { n: 1 + Math.floor(r() * 9) };
  const op = ['+', '-', '*', '/', '^'][Math.floor(r() * 5)];
  if (op === '^') return { op, l: gen(r, depth - 1), r: { n: Math.floor(r() * 4) } }; // small exponent keeps numbers finite
  if (op === '/') return { op, l: gen(r, depth - 1), r: { n: 1 + Math.floor(r() * 9) } }; // never divides by zero
  return { op, l: gen(r, depth - 1), r: gen(r, depth - 1) };
}
const evalTree = (t: Node): number => {
  if (t.n !== undefined) return t.n;
  const a = evalTree(t.l!);
  const b = evalTree(t.r!);
  return t.op === '+' ? a + b : t.op === '-' ? a - b : t.op === '*' ? a * b : t.op === '/' ? a / b : Math.pow(a, b);
};
function print(t: Node, r: () => number): string[] {
  if (t.n !== undefined) return [String(t.n)];
  const child = (c: Node, side: 'l' | 'r'): string[] => {
    const s = print(c, r);
    if (c.op === undefined) return s;
    const need = PREC[c.op] < PREC[t.op!] || (PREC[c.op] === PREC[t.op!] && (side === 'r' ? t.op !== '^' : t.op === '^'));
    return need || r() < 0.3 ? ['(', ...s, ')'] : s;
  };
  return [...child(t.l!, 'l'), t.op!, ...child(t.r!, 'r')];
}

describe('infix to postfix then evaluate', () => {
  it('gives the same value as evaluating the expression tree (400 random expressions)', () => {
    const r = rng(2024);
    let checked = 0;
    for (let i = 0; i < 400; i++) {
      const tree = gen(r, 4);
      const tokens = print(tree, r);
      if (tokens.length > MAX_TOKENS) continue;
      const want = evalTree(tree);
      if (!Number.isFinite(want)) continue;
      const postfix = traceInfixToPostfix(tokens).result.postfix;
      const got = tracePostfixEval(postfix).result;
      expect(got.error, tokens.join(' ')).toBeNull();
      expect(Math.abs(got.value! - want), tokens.join(' ')).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(want)));
      checked++;
    }
    expect(checked).toBeGreaterThan(300);
  });
});

describe('postfix evaluation', () => {
  it.each([
    ['3 4 2 * +', 11],
    ['8 2 -', 6],
    ['5 1 2 + 4 * + 3 -', 14],
    ['2 3 2 ^ ^', 512],
    ['7', 7],
    ['9 3 /', 3],
    ['1.5 2 *', 3],
  ])('%s = %s', (text, value) => {
    expect(tracePostfixEval(tokenize(text)).result).toEqual({ value, error: null });
  });
  it('pops the right-hand side first and shows each stack', () => {
    const t = tracePostfixEval(tokenize('8 2 -'));
    expect(t.steps.map((s) => s.action)).toEqual(['Start with an empty stack', 'Push 8', 'Push 2', 'Pop 2 and 8', '8 - 2 = 6', 'Result 6']);
    expect(t.steps[3].state.stack).toEqual([]);
    expect(t.steps[4].state.stack).toEqual([6]);
    expect(t.steps.at(-1)!.state).toMatchObject({ status: 'done', value: 6 });
  });
  it('stops with a clear message on division by zero', () => {
    const t = tracePostfixEval(tokenize('4 0 /'));
    expect(t.result).toEqual({ value: null, error: 'Division by zero' });
    expect(t.steps.at(-1)!.state.status).toBe('error');
    expect(t.steps.at(-1)!.action).toBe('Division by zero');
  });
  it('stops when the result is not a real number', () => {
    const t = tracePostfixEval(tokenize('0 1 - 0.5 ^'));
    expect(t.result.error).toBe('The result is not a finite number');
    expect(tracePostfixEval(tokenize('9 9 ^ 9 ^ 9 ^')).result.error).toBe('The result is not a finite number');
  });
  it('refuses names and malformed input', () => {
    expect(() => tracePostfixEval(tokenize('a b +'))).toThrow(/not a number/);
    expect(() => tracePostfixEval(tokenize('3 +'))).toThrow();
  });
});

describe('registry and listings', () => {
  it('describes every algorithm and gives it a C++ function', () => {
    expect(ALGORITHM_IDS).toEqual(['stack', 'queue', 'infix-postfix', 'postfix-eval']);
    for (const id of ALGORITHM_IDS) {
      const a = ALGORITHMS[id];
      for (const text of [a.name, a.summary, a.rule, a.shortcut, a.mistake, a.time, a.space]) expect(text.length).toBeGreaterThan(3);
      expect(a.code.join('\n')).toMatch(/\) \{$/m);
    }
  });
  it('highlights meaningful, non-blank lines of the listings', () => {
    const lines = (code: readonly string[], ls: (number | undefined)[]) => {
      for (const n of new Set(ls.filter((l): l is number => l !== undefined))) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(code.length);
        expect(code[n - 1].trim()).not.toMatch(/^([{}]*|)$/);
      }
    };
    lines(STACK_CODE, traceContainer('stack', parseCommands('stack', 'push 1, peek, pop, pop, peek')).steps.map((s) => s.line));
    lines(QUEUE_CODE, traceContainer('queue', parseCommands('queue', 'enqueue 1, front, dequeue, dequeue, front')).steps.map((s) => s.line));
    lines(INFIX_CODE, traceInfixToPostfix(tokenize('a + ( b * c ) - d ^ e ^ f')).steps.map((s) => s.line));
    lines(POSTFIX_CODE, [...tracePostfixEval(tokenize('3 4 + 2 ^')).steps, ...tracePostfixEval(tokenize('1 0 /')).steps, ...tracePostfixEval(tokenize('0 1 - 0.5 ^')).steps].map((s) => s.line));
  });
});
