import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/** Bracket matching with a stack. Pure TypeScript; the trace is recorded as the algorithm really runs. */
export const PAIRS: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };
const CLOSERS = new Set(Object.values(PAIRS));
export const MAX_INPUT_LENGTH = 1000;

export interface StackItem {
  char: string;
  index: number;
}

export type BracketErrorKind = 'extra-closing' | 'mismatch' | 'unclosed';

export interface BracketError {
  kind: BracketErrorKind;
  /** The offending position: the extra or wrong closing bracket, or the innermost unclosed opener. */
  index: number;
  /** For `unclosed`: every opener still waiting, oldest first. */
  unclosed?: StackItem[];
  /** For `mismatch`: the opener that was popped and the closer that was expected. */
  opener?: StackItem;
  expected?: string;
}

export interface BracketResult {
  balanced: boolean;
  error: BracketError | null;
}

export interface BracketState {
  input: string;
  /** Position being processed, or null before the loop starts and after it ends. */
  index: number | null;
  current: string | null;
  /** Bottom first, top last. */
  stack: StackItem[];
  /** The item taken off the stack during the current character, if any. */
  popped: StackItem | null;
  status: 'running' | 'balanced' | 'unbalanced';
  error: BracketError | null;
  pushes: number;
  pops: number;
}

export type BracketStep = ExecutionStep<BracketState>;

/** Line numbers match the C++ listing below (PSEUDOCODE holds its lines). */
export const LINE = {
  init: 8,
  read: 10,
  push: 12,
  checkEmpty: 14,
  extra: 15,
  pop: 17,
  compare: 18,
  mismatch: 19,
  skip: 21,
  finalCheck: 24,
  unclosed: 25,
  balanced: 26,
} as const;

export const PSEUDOCODE: readonly string[] = [
  "bool match(char open, char close) {",
  "    return (open == '(' && close == ')') ||",
  "           (open == '[' && close == ']') ||",
  "           (open == '{' && close == '}');",
  "}",
  "",
  "bool isBalanced(const string& s) {",
  "    stack<pair<char, int>> st;",
  "    for (int i = 0; i < (int)s.size(); i++) {",
  "        char c = s[i];",
  "        if (c == '(' || c == '[' || c == '{') {",
  "            st.push({c, i});",
  "        } else if (c == ')' || c == ']' || c == '}') {",
  "            if (st.empty())",
  "                return false;   // extra closing bracket",
  "            char top = st.top().first;",
  "            st.pop();",
  "            if (!match(top, c))",
  "                return false;   // mismatch",
  "        } else {",
  "            // not a bracket: skip it",
  "        }",
  "    }",
  "    if (!st.empty())",
  "        return false;           // unclosed opening bracket",
  "    return true;",
  "}",
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const q = (c: string) => `"${c}"`;

export function traceBracketMatching(input: string): ExecutionTrace<BracketState, BracketResult> {
  // Work on whole characters (code points), so an emoji counts as one position everywhere.
  const chars = Array.from(input);
  if (chars.length > MAX_INPUT_LENGTH) {
    throw new RangeError(`Input is longer than ${MAX_INPUT_LENGTH} characters`);
  }

  const steps: BracketStep[] = [];
  let stack: StackItem[] = [];
  let index: number | null = null;
  let current: string | null = null;
  let popped: StackItem | null = null;
  let pushes = 0;
  let pops = 0;

  const record = (
    line: number,
    action: string,
    explanation: string,
    end?: { status: 'balanced' | 'unbalanced'; error: BracketError | null },
  ) => {
    steps.push({
      line,
      action,
      explanation,
      state: {
        input,
        index,
        current,
        stack: stack.map((s) => ({ ...s })),
        popped: popped ? { ...popped } : null,
        status: end ? end.status : 'running',
        error: end ? end.error : null,
        pushes,
        pops,
      },
    });
  };
  const finish = (error: BracketError | null): ExecutionTrace<BracketState, BracketResult> => ({
    steps,
    result: { balanced: error === null, error },
  });

  record(LINE.init, 'Create an empty stack', 'The stack remembers opening brackets that are still waiting for a partner. It starts empty.');

  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    index = i;
    current = c;
    popped = null;

    if (c in PAIRS) {
      record(LINE.read, `Read s[${i}] = ${q(c)}`, `Index ${i} holds ${q(c)}, an opening bracket. It has to wait for its partner, so it goes onto the stack.`);
      stack.push({ char: c, index: i });
      pushes++;
      record(LINE.push, `Push ${q(c)} (index ${i})`, `The stack now holds ${plural(stack.length, 'bracket')}. The newest one is on top.`);
    } else if (CLOSERS.has(c)) {
      record(LINE.read, `Read s[${i}] = ${q(c)}`, `Index ${i} holds ${q(c)}, a closing bracket. It must close the most recent bracket still open, which is on top of the stack.`);
      if (stack.length === 0) {
        record(LINE.checkEmpty, 'The stack is empty', `There is no opening bracket for ${q(c)} to close.`);
        const error: BracketError = { kind: 'extra-closing', index: i };
        record(LINE.extra, `Unbalanced: extra closing bracket at index ${i}`, `Return unbalanced. The closing ${q(c)} at index ${i} has nothing to close.`, { status: 'unbalanced', error });
        return finish(error);
      }
      const top = stack[stack.length - 1];
      record(LINE.checkEmpty, 'The stack is not empty', `The top is ${q(top.char)} from index ${top.index}. That is the bracket ${q(c)} has to close.`);
      stack.pop();
      popped = top;
      pops++;
      record(LINE.pop, `Pop ${q(top.char)} (index ${top.index})`, `Take the top bracket off the stack so it can be compared with ${q(c)}.`);
      if (PAIRS[top.char] === c) {
        record(LINE.compare, `${q(top.char)} pairs with ${q(c)}`, 'They are a matching pair, so both are finished. Move on to the next character.');
      } else {
        record(LINE.compare, `${q(top.char)} does not pair with ${q(c)}`, `${q(top.char)} needs ${q(PAIRS[top.char])} to close it, but the string has ${q(c)} here.`);
        const error: BracketError = { kind: 'mismatch', index: i, opener: top, expected: PAIRS[top.char] };
        record(LINE.mismatch, `Unbalanced: wrong closing bracket at index ${i}`, `Return unbalanced. The closing ${q(c)} at index ${i} is the one that breaks the pairing.`, { status: 'unbalanced', error });
        return finish(error);
      }
    } else {
      record(LINE.read, `Read s[${i}] = ${q(c)}`, `Index ${i} holds ${q(c)}, which is not a bracket.`);
      record(LINE.skip, `Skip ${q(c)}`, 'Characters that are not brackets do not affect the result.');
    }
  }

  index = null;
  current = null;
  popped = null;

  if (stack.length > 0) {
    record(LINE.finalCheck, 'The stack is not empty', `Every character has been read, but ${plural(stack.length, 'opening bracket')} ${stack.length === 1 ? 'is' : 'are'} still on the stack.`);
    const top = stack[stack.length - 1];
    const error: BracketError = { kind: 'unclosed', index: top.index, unclosed: stack.map((s) => ({ ...s })) };
    const more = stack.length > 1 ? ` (${plural(stack.length - 1, 'other')} also left open)` : '';
    record(LINE.unclosed, `Unbalanced: unclosed ${q(top.char)} at index ${top.index}`, `Return unbalanced. The most recent bracket left open is ${q(top.char)} at index ${top.index}${more}.`, { status: 'unbalanced', error });
    return finish(error);
  }

  record(LINE.finalCheck, 'The stack is empty', 'Every character has been read and no opening bracket is left waiting.');
  const hasBrackets = chars.some((ch) => ch in PAIRS || CLOSERS.has(ch));
  record(
    LINE.balanced,
    'Balanced',
    hasBrackets
      ? 'Return balanced. Every opening bracket was closed by the right closing bracket, in the right order.'
      : 'Return balanced. The input has no brackets, so there is nothing to mismatch.',
    { status: 'balanced', error: null },
  );
  return finish(null);
}

/** Plain-language one-line summary of a result, for the answer box. */
export function describeResult(input: string, r: BracketResult): string {
  if (r.balanced) return 'Balanced';
  const e = r.error!;
  const chars = Array.from(input);
  if (e.kind === 'extra-closing') return `Unbalanced: extra closing "${chars[e.index]}" at index ${e.index}`;
  if (e.kind === 'mismatch') return `Unbalanced: "${chars[e.index]}" at index ${e.index} does not close "${e.opener!.char}" from index ${e.opener!.index} (expected "${e.expected}")`;
  const top = e.unclosed![e.unclosed!.length - 1];
  return `Unbalanced: "${top.char}" at index ${top.index} is never closed`;
}
