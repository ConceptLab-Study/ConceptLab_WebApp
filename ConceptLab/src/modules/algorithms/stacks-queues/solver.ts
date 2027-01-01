import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { fmt, plural } from '../../../utils/format';

/**
 * Stacks and queues: four traces on one page.
 *  - stack and queue: a list of commands (push/pop/peek, enqueue/dequeue/front) run on an empty container;
 *  - infix to postfix: the shunting-yard method, with an operator stack;
 *  - postfix evaluation: one value stack.
 * Pure TypeScript, no eval: expressions are tokenised and handled by the algorithms themselves.
 */
export const MAX_COMMANDS = 40;
export const MAX_TOKENS = 60;

export type StackQueueId = 'stack' | 'queue' | 'infix-postfix' | 'postfix-eval';
export const ALGORITHM_IDS: readonly StackQueueId[] = ['stack', 'queue', 'infix-postfix', 'postfix-eval'];

/* ------------------------------------------------------------ C++ listings */

export const STACK_CODE: readonly string[] = [
  'void runStack(const vector<pair<string, double>>& cmds) {',
  '    stack<double> st;',
  '    for (const auto& [op, v] : cmds) {',
  '        if (op == "push") {',
  '            st.push(v);',
  '        } else if (st.empty()) {',
  '            cout << "underflow\\n";',
  '        } else if (op == "pop") {',
  '            st.pop();',
  '        } else if (op == "peek") {',
  '            cout << st.top() << "\\n";',
  '        }',
  '    }',
  '}',
];

export const QUEUE_CODE: readonly string[] = [
  'void runQueue(const vector<pair<string, double>>& cmds) {',
  '    queue<double> q;',
  '    for (const auto& [op, v] : cmds) {',
  '        if (op == "enqueue") {',
  '            q.push(v);',
  '        } else if (q.empty()) {',
  '            cout << "underflow\\n";',
  '        } else if (op == "dequeue") {',
  '            q.pop();',
  '        } else if (op == "front") {',
  '            cout << q.front() << "\\n";',
  '        }',
  '    }',
  '}',
];

export const INFIX_CODE: readonly string[] = [
  'int prec(char op) {',
  "    if (op == '^') return 3;",
  "    if (op == '*' || op == '/') return 2;",
  '    return 1;',
  '}',
  '',
  'bool popsFirst(char top, char c) {',
  "    if (top == '(') return false;",
  '    if (prec(top) != prec(c)) return prec(top) > prec(c);',
  "    return c != '^';",
  '}',
  '',
  'string toPostfix(const vector<string>& tokens) {',
  '    string out;',
  '    stack<char> st;',
  '    for (const string& t : tokens) {',
  '        char c = t[0];',
  "        if (isalnum(c) || c == '_' || c == '.') {",
  '            out += t + " ";',
  "        } else if (c == '(') {",
  '            st.push(c);',
  "        } else if (c == ')') {",
  "            while (st.top() != '(') {",
  '                out += string(1, st.top()) + " ";',
  '                st.pop();',
  '            }',
  '            st.pop();',
  '        } else {',
  '            while (!st.empty() && popsFirst(st.top(), c)) {',
  '                out += string(1, st.top()) + " ";',
  '                st.pop();',
  '            }',
  '            st.push(c);',
  '        }',
  '    }',
  '    while (!st.empty()) {',
  '        out += string(1, st.top()) + " ";',
  '        st.pop();',
  '    }',
  '    return out;',
  '}',
];

export const POSTFIX_CODE: readonly string[] = [
  'double apply(char op, double a, double b) {',
  "    if (op == '+') return a + b;",
  "    if (op == '-') return a - b;",
  "    if (op == '*') return a * b;",
  "    if (op == '/') return a / b;",
  '    return pow(a, b);',
  '}',
  '',
  'double evalPostfix(const vector<string>& tokens) {',
  '    stack<double> st;',
  '    for (const string& t : tokens) {',
  "        if (isdigit(t[0]) || t[0] == '.') {",
  '            st.push(stod(t));',
  '        } else {',
  '            double b = st.top(); st.pop();',
  '            double a = st.top(); st.pop();',
  '            st.push(apply(t[0], a, b));',
  '        }',
  '    }',
  '    return st.top();',
  '}',
];

/** Highlighted line numbers (1-based) in the listings above. */
export const CONTAINER_LINE = { start: 2, add: 5, underflow: 7, remove: 9, look: 11 } as const;
export const INFIX_LINE = { start: 14, operand: 19, open: 21, popInBrackets: 24, discardOpen: 27, popOperator: 30, pushOperator: 33, popRest: 37, done: 40 } as const;
export const POSTFIX_LINE = { divide: 5, power: 6, start: 10, operand: 13, popTwo: 16, compute: 17, done: 20 } as const;

/* ------------------------------------------------------- stack and queue */

export type ContainerKind = 'stack' | 'queue';

export interface Command { op: string; value?: number }

const OPS = {
  stack: { add: 'push', remove: 'pop', look: 'peek' },
  queue: { add: 'enqueue', remove: 'dequeue', look: 'front' },
} as const;

export const commandWords = (kind: ContainerKind) => OPS[kind];

/** "push 5, pop, peek" style text. Throws an Error that says which command is wrong. */
export function parseCommands(kind: ContainerKind, text: string): Command[] {
  const parts = text.split(/[,;\n]+/).map((s) => s.trim()).filter((s) => s !== '');
  if (parts.length > MAX_COMMANDS) throw new RangeError(`Please use at most ${MAX_COMMANDS} commands (you entered ${parts.length})`);
  const o = OPS[kind];
  return parts.map((p, i) => {
    const [word, ...rest] = p.split(/\s+/);
    const op = word.toLowerCase();
    const where = `Command ${i + 1} ("${p}")`;
    if (op === o.add) {
      if (rest.length !== 1) throw new Error(`${where}: ${o.add} needs one number, for example "${o.add} 5"`);
      const value = Number(rest[0]);
      if (!Number.isFinite(value)) throw new Error(`${where}: "${rest[0]}" is not a number`);
      return { op, value };
    }
    if (op === o.remove || op === o.look) {
      if (rest.length > 0) throw new Error(`${where}: ${op} does not take a value`);
      return { op };
    }
    throw new Error(`${where} is not known. Use ${o.add} <number>, ${o.remove} or ${o.look}`);
  });
}

export interface ContainerState {
  kind: ContainerKind;
  /** Stack: bottom first, top last. Queue: front first, rear last. */
  items: readonly number[];
  /** The item taken off by this step, if any. */
  removed: number | null;
  /** The item looked at (and printed) by this step, if any. */
  shown: number | null;
  /** True when this step was an underflow (pop or dequeue on an empty container). */
  failed: boolean;
  /** Commands run so far. */
  count: number;
  underflows: number;
  /** What the program has printed so far. */
  output: readonly string[];
}
export interface ContainerResult { items: number[]; output: string[]; underflows: number }

export function traceContainer(kind: ContainerKind, commands: readonly Command[]): ExecutionTrace<ContainerState, ContainerResult> {
  if (commands.length > MAX_COMMANDS) throw new RangeError(`More than ${MAX_COMMANDS} commands`);
  const o = OPS[kind];
  const L = CONTAINER_LINE;
  const items: number[] = [];
  const output: string[] = [];
  const steps: ExecutionStep<ContainerState>[] = [];
  let count = 0;
  let underflows = 0;
  const snap = (line: number | undefined, action: string, explanation: string, extra: { removed?: number; shown?: number; failed?: boolean } = {}) =>
    steps.push({
      line, action, explanation,
      state: { kind, items: [...items], removed: extra.removed ?? null, shown: extra.shown ?? null, failed: extra.failed ?? false, count, underflows, output: [...output] },
    });

  snap(L.start, `Start with an empty ${kind}`, kind === 'stack' ? 'A stack hands items back in the opposite order: last in, first out.' : 'A queue hands items back in the order they arrived: first in, first out.');
  for (const c of commands) {
    count++;
    if (c.op === o.add) {
      items.push(c.value!);
      snap(L.add, `${o.add} ${fmt(c.value!)}`, kind === 'stack' ? `Put ${fmt(c.value!)} on top. The stack now holds ${plural(items.length, 'item')}.` : `Put ${fmt(c.value!)} at the rear. The queue now holds ${plural(items.length, 'item')}.`);
    } else if (items.length === 0) {
      underflows++;
      output.push('underflow');
      snap(L.underflow, `${c.op}: the ${kind} is empty`, `There is nothing to ${c.op === o.remove ? 'take off' : 'look at'}, so the program prints "underflow" and does nothing else.`, { failed: true });
    } else if (c.op === o.remove) {
      const v = kind === 'stack' ? items.pop()! : items.shift()!;
      snap(L.remove, c.op, kind === 'stack' ? `Take ${fmt(v)} off the top. It was the most recent item.` : `Take ${fmt(v)} from the front. It had waited the longest.`, { removed: v });
    } else {
      const v = kind === 'stack' ? items[items.length - 1] : items[0];
      output.push(fmt(v));
      snap(L.look, c.op, kind === 'stack' ? `The top item is ${fmt(v)}. It is printed and stays on the stack.` : `The front item is ${fmt(v)}. It is printed and stays in the queue.`, { shown: v });
    }
  }
  snap(undefined, 'All commands done', `${plural(count, 'command')} run, ${plural(underflows, 'underflow')}. ${items.length === 0 ? `The ${kind} ends empty.` : `The ${kind} ends with ${plural(items.length, 'item')}.`}`);
  return { steps, result: { items: [...items], output: [...output], underflows } };
}

export function describeContainer(kind: ContainerKind, r: ContainerResult): string {
  const list = r.items.length === 0 ? 'empty' : kind === 'stack' ? `${r.items.map(fmt).reverse().join(', ')} (top first)` : `${r.items.map(fmt).join(', ')} (front first)`;
  return `Final ${kind}: ${list}${r.underflows ? `. ${plural(r.underflows, 'underflow')}` : ''}`;
}

/* ------------------------------------------------------------- tokenizing */

const PREC = new Map<string, number>([['^', 3], ['*', 2], ['/', 2], ['+', 1], ['-', 1]]);
const isOperator = (t: string) => PREC.has(t);
const isNumberToken = (t: string) => /^(\d|\.\d)/.test(t);
const isOperandToken = (t: string) => /^[\d.A-Za-z_]/.test(t);

/** Splits an expression into numbers, names, operators (+ - * / ^) and brackets. Throws on any other character. */
export function tokenize(text: string): string[] {
  const re = /\s*(\d+\.?\d*|\.\d+|[A-Za-z_][A-Za-z_0-9]*|[-+*/^()])/y;
  const tokens: string[] = [];
  let pos = 0;
  while (pos < text.length) {
    if (/^\s*$/.test(text.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(text);
    if (!m) throw new Error(`Unexpected character "${text.slice(pos).trimStart()[0]}". Use numbers, names, + - * / ^ and brackets`);
    tokens.push(m[1]);
    pos = re.lastIndex;
    if (tokens.length > MAX_TOKENS) throw new RangeError(`Please use at most ${MAX_TOKENS} symbols`);
  }
  return tokens;
}

/** Checks that an infix expression is well formed. Throws an Error that names the problem. */
export function validateInfix(tokens: readonly string[]): void {
  if (tokens.length === 0) throw new Error('Enter an expression');
  let depth = 0;
  let expectOperand = true;
  tokens.forEach((t, i) => {
    const prev = tokens[i - 1];
    if (expectOperand) {
      if (isOperandToken(t)) expectOperand = false;
      else if (t === '(') depth++;
      else if (t === ')') throw new Error(prev === '(' ? 'Empty brackets "()" need something inside' : `Expected a number or "(" after "${prev}", found ")"`);
      else throw new Error(i === 0 ? `The expression cannot start with "${t}". For a negative number, write 0 - x` : `Expected a number or "(" after "${prev}", found "${t}"`);
    } else if (isOperator(t)) {
      expectOperand = true;
    } else if (t === ')') {
      if (depth === 0) throw new Error('A ")" has no matching "("');
      depth--;
    } else {
      throw new Error(`Expected an operator or ")" after "${prev}", found "${t}"`);
    }
  });
  if (expectOperand) throw new Error(`The expression cannot end with "${tokens[tokens.length - 1]}"`);
  if (depth > 0) throw new Error(`${plural(depth, 'bracket')} opened with "(" ${depth === 1 ? 'is' : 'are'} never closed`);
}

/** Checks that a postfix expression is well formed: numbers and operators only, and exactly one value left. */
export function validatePostfix(tokens: readonly string[]): void {
  if (tokens.length === 0) throw new Error('Enter an expression');
  let depth = 0;
  for (const t of tokens) {
    if (isNumberToken(t)) depth++;
    else if (isOperator(t)) {
      if (depth < 2) throw new Error(`"${t}" needs two numbers before it, but only ${depth} ${depth === 1 ? 'is' : 'are'} available`);
      depth--;
    } else if (t === '(' || t === ')') throw new Error('Postfix expressions have no brackets');
    else throw new Error(`"${t}" is not a number. To evaluate, every value must be a number`);
  }
  if (depth !== 1) throw new Error(`${depth} numbers are left at the end, so an operator is missing`);
}

/* ------------------------------------------------------ infix to postfix */

export interface InfixState {
  tokens: readonly string[];
  /** Index of the token being handled; null before the first and after the last. */
  index: number | null;
  output: readonly string[];
  /** Operators and brackets waiting, bottom first. */
  stack: readonly string[];
  status: 'running' | 'done';
}
export interface InfixResult { postfix: string[] }

const OPERATOR_NAMES: Record<string, string> = { '^': 'power', '*': 'multiply', '/': 'divide', '+': 'add', '-': 'subtract' };

export function traceInfixToPostfix(tokens: readonly string[]): ExecutionTrace<InfixState, InfixResult> {
  validateInfix(tokens);
  const L = INFIX_LINE;
  const out: string[] = [];
  const st: string[] = [];
  const steps: ExecutionStep<InfixState>[] = [];
  const snap = (line: number | undefined, action: string, explanation: string, index: number | null, status: 'running' | 'done' = 'running') =>
    steps.push({ line, action, explanation, state: { tokens, index, output: [...out], stack: [...st], status } });

  snap(L.start, 'Start with an empty output and an empty stack', 'Numbers go straight to the output. Operators wait on the stack until it is safe to output them.', null);
  tokens.forEach((t, i) => {
    if (isOperandToken(t)) {
      out.push(t);
      snap(L.operand, `Output ${t}`, `${t} is an operand, so it goes straight to the output.`, i);
    } else if (t === '(') {
      st.push(t);
      snap(L.open, 'Push "("', 'An opening bracket always goes on the stack. It marks where the bracketed part starts.', i);
    } else if (t === ')') {
      while (st[st.length - 1] !== '(') {
        const op = st.pop()!;
        out.push(op);
        snap(L.popInBrackets, `Pop ${op} to the output`, `A ")" closes the bracket, so every operator since the matching "(" is output, most recent first.`, i);
      }
      st.pop();
      snap(L.discardOpen, 'Discard the "("', 'The pair of brackets is used up. Brackets never appear in postfix.', i);
    } else {
      while (st.length > 0) {
        const top = st[st.length - 1];
        if (top === '(') break;
        const pt = PREC.get(top)!;
        const pc = PREC.get(t)!;
        const pops = pt !== pc ? pt > pc : t !== '^';
        if (!pops) break;
        st.pop();
        out.push(top);
        snap(
          L.popOperator,
          `Pop ${top} to the output`,
          pt > pc ? `${top} (${OPERATOR_NAMES[top]}) binds tighter than ${t} (${OPERATOR_NAMES[t]}), so it must be output first.` : `${top} and ${t} bind equally and ${t} is applied left to right, so ${top} goes first.`,
          i,
        );
      }
      st.push(t);
      snap(
        L.pushOperator,
        `Push ${t}`,
        st.length === 1 ? `The stack was empty, so ${t} waits there until its right-hand side has been read.` : st[st.length - 2] === '(' ? `${t} waits above the "(".` : `${t} binds tighter than ${st[st.length - 2]}, or must wait for its right-hand side, so it waits on top.`,
        i,
      );
    }
  });
  while (st.length > 0) {
    const op = st.pop()!;
    out.push(op);
    snap(L.popRest, `Pop ${op} to the output`, 'The input is finished, so every waiting operator is output, most recent first.', null);
  }
  snap(L.done, 'Done', `The postfix form is ${out.join(' ')}.`, null, 'done');
  return { steps, result: { postfix: out } };
}

/* ------------------------------------------------------ postfix evaluation */

export interface PostfixState {
  tokens: readonly string[];
  index: number | null;
  stack: readonly number[];
  status: 'running' | 'done' | 'error';
  /** The final value once finished without error. */
  value: number | null;
}
export interface PostfixResult { value: number | null; error: string | null }

function applyOp(op: string, a: number, b: number): number {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return a / b;
    default: return Math.pow(a, b);
  }
}

export function tracePostfixEval(tokens: readonly string[]): ExecutionTrace<PostfixState, PostfixResult> {
  validatePostfix(tokens);
  const L = POSTFIX_LINE;
  const st: number[] = [];
  const steps: ExecutionStep<PostfixState>[] = [];
  const snap = (line: number | undefined, action: string, explanation: string, index: number | null, status: PostfixState['status'] = 'running', value: number | null = null) =>
    steps.push({ line, action, explanation, state: { tokens, index, stack: [...st], status, value } });

  snap(L.start, 'Start with an empty stack', 'Read left to right. Numbers wait on the stack; an operator uses the two numbers on top.', null);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (isNumberToken(t)) {
      st.push(Number(t));
      snap(L.operand, `Push ${t}`, `${t} is a number, so it goes on the stack.`, i);
      continue;
    }
    const b = st.pop()!;
    const a = st.pop()!;
    snap(L.popTwo, `Pop ${fmt(b)} and ${fmt(a)}`, `${t} needs two numbers. The first one popped is the right-hand side (b = ${fmt(b)}), the second is the left-hand side (a = ${fmt(a)}).`, i);
    if (t === '/' && b === 0) {
      snap(L.divide, 'Division by zero', `${fmt(a)} / 0 is undefined (C++ would give infinity). The evaluation stops here.`, i, 'error');
      return { steps, result: { value: null, error: 'Division by zero' } };
    }
    const r = applyOp(t, a, b);
    if (!Number.isFinite(r)) {
      snap(t === '^' ? L.power : L.compute, 'No real result', `${fmt(a)} ${t} ${fmt(b)} is not a finite real number, so the evaluation stops here.`, i, 'error');
      return { steps, result: { value: null, error: 'The result is not a finite number' } };
    }
    st.push(r);
    snap(L.compute, `${fmt(a)} ${t} ${fmt(b)} = ${fmt(r)}`, `Apply ${t} to a and b, then push the result ${fmt(r)} back on the stack.`, i);
  }
  const value = st[0];
  snap(L.done, `Result ${fmt(value)}`, 'One number is left on the stack. That is the value of the expression.', null, 'done', value);
  return { steps, result: { value, error: null } };
}

/* --------------------------------------------------------------- registry */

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

export const ALGORITHMS: Readonly<Record<StackQueueId, AlgorithmInfo>> = {
  stack: {
    name: 'Stack',
    summary: 'Last in, first out. Push puts an item on top, pop takes the top one off, peek only looks at it.',
    rule: 'Only the top item can be reached. The item pushed last is the first one popped.',
    shortcut: 'Picture a pile of plates: you add and remove at the top only. Popping an empty stack is an underflow.',
    mistake: 'Mixing up pop and peek: pop removes the top item, peek leaves it there.',
    time: 'O(1) for push, pop and peek',
    space: 'O(n) to hold n items',
    code: STACK_CODE,
  },
  queue: {
    name: 'Queue',
    summary: 'First in, first out. Enqueue joins the rear, dequeue serves the front, front only looks at it.',
    rule: 'Items leave in the order they arrived. New items join at the rear; the front leaves first.',
    shortcut: 'Picture a ticket line: people join at the back and are served from the front.',
    mistake: 'Using the wrong end: dequeue removes the oldest item (front), not the newest.',
    time: 'O(1) for enqueue, dequeue and front',
    space: 'O(n) to hold n items',
    code: QUEUE_CODE,
  },
  'infix-postfix': {
    name: 'Infix to postfix',
    summary: 'Rewrites an expression such as 3 + 4 * 2 as 3 4 2 * +, so it can be evaluated with a stack and no brackets.',
    rule: 'Operands go straight to the output. An operator first pops any operator on the stack that must be applied before it, then waits on the stack. "(" is pushed, and ")" pops until its "(".',
    shortcut: 'Order of power: ^ (right to left), then * and /, then + and - (both left to right). Equal operators pop each other, except ^.',
    mistake: 'Popping on equal precedence for ^ (it is right-associative, so 2 ^ 3 ^ 2 becomes 2 3 2 ^ ^), or forgetting the leftover operators at the end.',
    time: 'O(n) for n symbols',
    space: 'O(n) for the stack',
    code: INFIX_CODE,
  },
  'postfix-eval': {
    name: 'Postfix evaluation',
    summary: 'Evaluates an expression written in postfix, such as 3 4 2 * +, using one stack of numbers.',
    rule: 'Read left to right. Push every number. For an operator, pop b, then pop a, compute a op b and push the result.',
    shortcut: 'The first number popped is the right-hand side. For 8 2 - the answer is 8 - 2 = 6, not 2 - 8.',
    mistake: 'Swapping a and b. It does not matter for + and *, but it does for - / and ^.',
    time: 'O(n) for n symbols',
    space: 'O(n) for the stack',
    code: POSTFIX_CODE,
  },
};
