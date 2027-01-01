import {
  create,
  evaluateDependencies,
  parseDependencies,
  addDependencies,
  subtractDependencies,
  multiplyDependencies,
  divideDependencies,
  modDependencies,
  powDependencies,
  unaryMinusDependencies,
  unaryPlusDependencies,
  factorialDependencies,
  gammaDependencies,
  absDependencies,
  cbrtDependencies,
  nthRootDependencies,
  expDependencies,
  sinhDependencies,
  coshDependencies,
  tanhDependencies,
  asinhDependencies,
  floorDependencies,
  ceilDependencies,
  roundDependencies,
  signDependencies,
  minDependencies,
  maxDependencies,
  piDependencies,
  eDependencies,
  type MathNode,
} from 'mathjs';
import { formatNumber } from '../format';

export type AngleMode = 'DEG' | 'RAD';

export type EvalResult =
  | { ok: true; value: number; text: string }
  | { ok: false; error: string };

export interface HistoryEntry {
  expression: string;
  text: string;
  value: number;
  angleMode: AngleMode;
}

export interface ScientificState {
  angleMode: AngleMode;
  ans: number;
  history: HistoryEntry[];
}

const MAX_EXPRESSION_LENGTH = 500;
const MAX_HISTORY = 50;

// ---------------------------------------------------------------------------
// Sandboxed math.js instance. User text is parsed by math.js (never eval()),
// and the functions that can reach outside the expression are disabled.
// ---------------------------------------------------------------------------
// Only the math.js functions a calculator needs are loaded, which keeps the bundle small.
// Anything not listed here (import, simplify, derivative, units, matrices...) does not exist.
const math = create({
  evaluateDependencies,
  parseDependencies,
  addDependencies,
  subtractDependencies,
  multiplyDependencies,
  divideDependencies,
  modDependencies,
  powDependencies,
  unaryMinusDependencies,
  unaryPlusDependencies,
  factorialDependencies,
  gammaDependencies,
  absDependencies,
  cbrtDependencies,
  nthRootDependencies,
  expDependencies,
  sinhDependencies,
  coshDependencies,
  tanhDependencies,
  asinhDependencies,
  floorDependencies,
  ceilDependencies,
  roundDependencies,
  signDependencies,
  minDependencies,
  maxDependencies,
  piDependencies,
  eDependencies,
});
const parse = math.parse.bind(math);
const evaluate = math.evaluate.bind(math);
const mathMod = math.mod.bind(math) as (a: number, b: number) => number;

const disabled = (name: string) => () => {
  throw new Error(`Function ${name} is disabled`);
};
math.import(
  {
    import: disabled('import'),
    createUnit: disabled('createUnit'),
    reviver: disabled('reviver'),
    evaluate: disabled('evaluate'),
    parse: disabled('parse'),
    simplify: disabled('simplify'),
    derivative: disabled('derivative'),
    resolve: disabled('resolve'),
    compile: disabled('compile'),
    rationalize: disabled('rationalize'),
  },
  { override: true },
);

// ---------------------------------------------------------------------------
// Angle-aware and domain-checked functions. They are supplied through the
// evaluation scope, which math.js checks before its own function table.
// ---------------------------------------------------------------------------
const toRad = (x: number, mode: AngleMode) => (mode === 'DEG' ? (x * Math.PI) / 180 : x);
const fromRad = (x: number, mode: AngleMode) => (mode === 'DEG' ? (x * 180) / Math.PI : x);
const snap = (v: number) => (Math.abs(v) < 1e-15 ? 0 : v);
const num = (x: unknown, fn: string): number => {
  if (typeof x !== 'number') throw new Error(`${fn} expects a number`);
  return x;
};
const domain = (ok: boolean, msg: string) => {
  if (!ok) throw new Error(msg);
};

function buildScope(mode: AngleMode, ans: number): Record<string, unknown> {
  const deg = mode === 'DEG';
  return {
    ans,
    sin: (x: unknown) => {
      const v = num(x, 'sin');
      if (deg) {
        const r = ((v % 360) + 360) % 360;
        if (r % 180 === 0) return 0;
        if (r === 90) return 1;
        if (r === 270) return -1;
      }
      return snap(Math.sin(toRad(v, mode)));
    },
    cos: (x: unknown) => {
      const v = num(x, 'cos');
      if (deg) {
        const r = ((v % 360) + 360) % 360;
        if (r === 90 || r === 270) return 0;
        if (r === 0) return 1;
        if (r === 180) return -1;
      }
      return snap(Math.cos(toRad(v, mode)));
    },
    tan: (x: unknown) => {
      const v = num(x, 'tan');
      if (deg) {
        const r = ((v % 180) + 180) % 180;
        if (r === 0) return 0;
        domain(r !== 90, 'tan is undefined at this angle');
      } else {
        domain(Math.abs(Math.cos(v)) > 1e-15, 'tan is undefined at this angle');
      }
      return snap(Math.tan(toRad(v, mode)));
    },
    asin: (x: unknown) => {
      const v = num(x, 'asin');
      domain(v >= -1 && v <= 1, 'asin needs a value between -1 and 1');
      return fromRad(Math.asin(v), mode);
    },
    acos: (x: unknown) => {
      const v = num(x, 'acos');
      domain(v >= -1 && v <= 1, 'acos needs a value between -1 and 1');
      return fromRad(Math.acos(v), mode);
    },
    atan: (x: unknown) => fromRad(Math.atan(num(x, 'atan')), mode),
    acosh: (x: unknown) => {
      const v = num(x, 'acosh');
      domain(v >= 1, 'acosh needs a value of at least 1');
      return Math.acosh(v);
    },
    atanh: (x: unknown) => {
      const v = num(x, 'atanh');
      domain(v > -1 && v < 1, 'atanh needs a value between -1 and 1');
      return Math.atanh(v);
    },
    ln: (x: unknown) => {
      const v = num(x, 'ln');
      domain(v > 0, 'ln needs a positive value');
      return Math.log(v);
    },
    log: (x: unknown, base?: unknown) => {
      const v = num(x, 'log');
      domain(v > 0, 'log needs a positive value');
      if (base === undefined) return Math.log10(v);
      const b = num(base, 'log');
      domain(b > 0 && b !== 1, 'log base must be positive and not 1');
      return Math.log(v) / Math.log(b);
    },
    sqrt: (x: unknown) => {
      const v = num(x, 'sqrt');
      domain(v >= 0, 'Square root of a negative number is not supported');
      return Math.sqrt(v);
    },
    mod: (a: unknown, b: unknown) => {
      const d = num(b, 'mod');
      domain(d !== 0, 'Division by zero');
      return mathMod(num(a, 'mod'), d);
    },
  };
}

function preprocess(input: string): string {
  return input
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([0-9.]+)/g, 'sqrt($1)')
    .replace(/\bAns\b/gi, 'ans');
}

/** The `mod` operator is resolved outside the scope, so check its divisor here. */
function assertNoModByZero(node: MathNode, scope: Record<string, unknown>): void {
  node.traverse((n: MathNode) => {
    const op = n as MathNode & { fn?: unknown; args?: MathNode[] };
    if (op.type === 'OperatorNode' && op.fn === 'mod' && op.args && op.args.length === 2) {
      let divisor: unknown;
      try {
        divisor = op.args[1].evaluate({ ...scope });
      } catch {
        return; // the real evaluation will report this error
      }
      if (divisor === 0) throw new Error('Division by zero');
    }
  });
}

export function evaluateExpression(
  expression: string,
  options: { angleMode?: AngleMode; ans?: number } = {},
): EvalResult {
  const { angleMode = 'DEG', ans = 0 } = options;
  const source = expression.trim();
  if (source === '') return { ok: false, error: 'Enter an expression' };
  if (source.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: `Expression is longer than ${MAX_EXPRESSION_LENGTH} characters` };
  }
  try {
    const text = preprocess(source);
    const scope = buildScope(angleMode, ans);
    assertNoModByZero(parse(text), scope);
    const value: unknown = evaluate(text, scope);
    if (typeof value !== 'number') {
      return { ok: false, error: 'Result is not a real number' };
    }
    if (Number.isNaN(value)) return { ok: false, error: 'Result is undefined' };
    if (!Number.isFinite(value)) return { ok: false, error: 'Division by zero or overflow' };
    return { ok: true, value, text: formatNumber(value) };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Invalid expression';
    return { ok: false, error: message };
  }
}

export function createScientificState(angleMode: AngleMode = 'DEG'): ScientificState {
  return { angleMode, ans: 0, history: [] };
}

/** Pure reducer step: evaluate with the current state, record successful results. */
export function applyCalculation(
  state: ScientificState,
  expression: string,
): { state: ScientificState; result: EvalResult } {
  const result = evaluateExpression(expression, { angleMode: state.angleMode, ans: state.ans });
  if (!result.ok) return { state, result };
  const entry: HistoryEntry = {
    expression: expression.trim(),
    text: result.text,
    value: result.value,
    angleMode: state.angleMode,
  };
  return {
    state: { ...state, ans: result.value, history: [entry, ...state.history].slice(0, MAX_HISTORY) },
    result,
  };
}

/**
 * Real solutions of f(x) = 0 inside [lo, hi] for an expression in x, found by scanning for sign changes
 * and bisecting (and by minimising |f| to catch double roots such as x^2 = 0).
 */
export function findRealRoots(lhs: string, rhs: string, lo: number, hi: number, angleMode: AngleMode = 'RAD'): number[] {
  if (!(lo < hi) || hi - lo > 2000) throw new Error('Search from a smaller number to a larger one, at most 2000 apart');
  const texts = [lhs.trim(), rhs.trim()];
  if (texts.some((t) => t === '')) throw new Error('Enter both sides of the equation');
  if (texts.some((t) => t.length > MAX_EXPRESSION_LENGTH)) throw new Error('The equation is too long');
  const codes = texts.map((t) => parse(preprocess(t)).compile());
  const base = buildScope(angleMode, 0);
  let firstError = '';
  const f = (x: number): number => {
    try {
      const a = codes[0].evaluate({ ...base, x }), b = codes[1].evaluate({ ...base, x });
      return typeof a === 'number' && typeof b === 'number' && Number.isFinite(a - b) ? a - b : NaN;
    } catch (e) { if (!firstError) firstError = e instanceof Error ? e.message : 'Invalid expression'; return NaN; }
  };
  const N = 4000, h = (hi - lo) / N;
  const xs = Array.from({ length: N + 1 }, (_, i) => lo + i * h), ys = xs.map(f);
  if (ys.every(Number.isNaN)) throw new Error(firstError || 'The equation has no value anywhere in this range');
  const found: number[] = [];
  const keep = (x: number) => { if (!found.some((r) => Math.abs(r - x) < 1e-6 * Math.max(1, Math.abs(x)))) found.push(x); };
  for (let i = 0; i < N; i++) {
    const a = ys[i], b = ys[i + 1];
    if (Number.isNaN(a) || Number.isNaN(b)) continue;
    if (a === 0) { keep(xs[i]); continue; }
    if (a * b < 0) {
      let l = xs[i], r = xs[i + 1], fl = a;
      for (let k = 0; k < 100; k++) { const m = (l + r) / 2, fm = f(m); if (Number.isNaN(fm)) break; if (fl * fm <= 0) r = m; else { l = m; fl = fm; } }
      const x = (l + r) / 2;
      if (Math.abs(f(x)) < 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))) keep(x);
    } else if (i > 0 && !Number.isNaN(ys[i - 1]) && Math.abs(a) <= Math.abs(ys[i - 1]) && Math.abs(a) <= Math.abs(b) && Math.abs(a) < 1e-3) {
      let l = xs[i - 1], r = xs[i + 1];
      for (let k = 0; k < 200; k++) { const m1 = l + (r - l) / 3, m2 = r - (r - l) / 3; if (Math.abs(f(m1)) < Math.abs(f(m2))) r = m2; else l = m1; }
      const x = (l + r) / 2;
      if (Math.abs(f(x)) < 1e-9) keep(x);
    }
  }
  if (Math.abs(ys[N]) === 0) keep(xs[N]);
  return found.sort((p, q) => p - q);
}
