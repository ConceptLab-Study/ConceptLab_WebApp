import { derivative, parse, type MathNode } from 'mathjs';

/**
 * Safe expression handling for the maths pages. The text is parsed by mathjs (never eval or new Function) and the
 * tree is checked against a whitelist before it is ever evaluated: numbers, the allowed variables, pi, e,
 * + - * / ^, brackets and a short list of functions.
 */
const FUNCS = new Set(['sin', 'cos', 'tan', 'exp', 'log', 'sqrt', 'abs', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh']);
const OPS = new Set(['+', '-', '*', '/', '^']);
export const MAX_EXPR = 100;

export interface Fn { text: string; vars: readonly string[]; node: MathNode; call: (...a: number[]) => number }

function check(node: MathNode, vars: readonly string[]): void {
  node.traverse((n: MathNode, _path: string, parent: MathNode | null) => {
    const t = n.type;
    if (t === 'ConstantNode') { if (typeof (n as unknown as { value: unknown }).value !== 'number') throw new RangeError('Only numbers are allowed in the formula'); return; }
    if (t === 'ParenthesisNode') return;
    if (t === 'SymbolNode') {
      const name = (n as unknown as { name: string }).name;
      const isCallee = parent?.type === 'FunctionNode' && (parent as unknown as { fn: unknown }).fn === n;
      if (isCallee) return;
      if (!vars.includes(name) && name !== 'pi' && name !== 'e') throw new RangeError(`Unknown name "${name}". Use ${vars.join(', ')}, pi, e or a function such as sin or exp`);
      return;
    }
    if (t === 'OperatorNode') {
      const o = n as unknown as { op: string; fn: string };
      if (!OPS.has(o.op)) throw new RangeError(`The operator "${o.op}" is not allowed`);
      return;
    }
    if (t === 'FunctionNode') {
      const name = (n as unknown as { fn: { name: string } }).fn.name;
      if (!FUNCS.has(name)) throw new RangeError(`The function "${name}" is not allowed. Allowed: ${[...FUNCS].join(', ')}`);
      return;
    }
    throw new RangeError('That formula uses something that is not allowed. Use numbers, variables, + - * / ^, brackets and functions like sin(x)');
  });
}

function make(text: string, vars: readonly string[], node: MathNode): Fn {
  const code = node.compile();
  const call = (...a: number[]): number => {
    const scope: Record<string, number> = {};
    vars.forEach((v, i) => { scope[v] = a[i]; });
    const r: unknown = code.evaluate(scope);
    return typeof r === 'number' ? r : NaN; // complex results (for example sqrt of a negative) become NaN
  };
  return { text, vars, node, call };
}

export function compile(text: string, vars: readonly string[] = ['x']): Fn {
  const t = text.trim();
  if (!t) throw new RangeError('Enter a formula, for example x^2 - 4');
  if (t.length > MAX_EXPR) throw new RangeError(`The formula is too long (${t.length} characters, the limit is ${MAX_EXPR})`);
  let node: MathNode;
  try { node = parse(t); } catch { throw new RangeError(`Could not read the formula "${t}". Use * for multiplication, for example 2*x`); }
  check(node, vars);
  return make(t, vars, node);
}

/** Symbolic derivative of a checked formula (the result is built by mathjs, so it is trusted). */
export function diff(f: Fn, v: string): Fn {
  const node = derivative(f.node, v);
  return make(node.toString(), f.vars, node);
}

export const show = (f: Fn): string => f.node.toString({ parenthesis: 'keep' }).replace(/ \* /g, '·');
