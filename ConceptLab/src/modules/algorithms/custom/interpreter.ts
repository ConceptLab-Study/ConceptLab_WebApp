import { CodeError } from './lexer';
import { parseProgram, type Expr, type FuncDef, type Kind, type Program, type Stmt, type TypeInfo } from './parser';

export type Val = number | string | boolean | Val[] | undefined;
export type Plain = number | string | boolean | Plain[] | null;
export interface VarView { name: string; type: string; value: Plain }
export interface FrameView { fn: string; args: string; vars: VarView[] }
export interface CustomStep {
  line: number;
  action: string;
  explanation: string;
  frames: FrameView[];
  output: string;
  changed: string[];
  changedCells: Record<string, number[]>;
  isError?: boolean;
}
export interface CustomTrace {
  steps: CustomStep[];
  error: { message: string; line: number } | null;
  truncated: boolean;
  output: string;
  returned: string | null;
  lines: string[];
  indexNames: string[];
}

export const LIMITS = { steps: 2000, ops: 400000, depth: 200, array: 500, text: 4000 } as const;

class Stop extends Error {}
type Flow = undefined | { t: 'break' } | { t: 'continue' } | { t: 'ret'; v: Val };
interface Variable { v: Val; kind: Kind; vec: boolean; elem: Kind; word: string }
interface Frame { fn: string; args: string; scopes: Map<string, Variable>[] }

const toPlain = (v: Val): Plain => (v === undefined ? null : Array.isArray(v) ? v.map(toPlain) : v);
export function fmt(v: Val | Plain, quote = false): string {
  if (v === undefined || v === null) return 'undefined';
  if (Array.isArray(v)) return `[${v.slice(0, 14).map((x) => fmt(x, true)).join(', ')}${v.length > 14 ? ', …' : ''}]`;
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(6)));
  if (typeof v === 'string') return quote ? `"${v}"` : v;
  return v ? 'true' : 'false';
}
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

export function runProgram(src: string): CustomTrace {
  const lines = src.split('\n');
  let prog: Program;
  try {
    prog = parseProgram(src);
  } catch (e) {
    if (e instanceof CodeError) return { steps: [], error: { message: e.message, line: e.line }, truncated: false, output: '', returned: null, lines, indexNames: [] };
    throw e;
  }
  const I = new Interp(src, prog);
  return I.run(lines);
}

class Interp {
  steps: CustomStep[] = [];
  out = '';
  ops = 0;
  stack: Frame[] = [];
  globals = new Map<string, Variable>();
  funcs = new Map<string, FuncDef>();
  prev = new Map<string, string>();
  prevCells = new Map<string, Plain[]>();
  curLine = 1;
  intDiv = false;
  callCache = new Map<Expr, Val>();

  constructor(private src: string, private prog: Program) {
    for (const f of prog.funcs) this.funcs.set(f.name, f);
  }

  private show(e: Expr) { return norm(this.src.slice(e.s, e.e)); }
  private err(msg: string, line = this.curLine): never { throw new CodeError(msg, line); }
  private tick() { if (++this.ops > LIMITS.ops) throw new Stop('ops'); }

  run(lines: string[]): CustomTrace {
    let error: CustomTrace['error'] = null;
    let truncated = false;
    let returned: string | null = null;
    this.stack = [{ fn: 'main program', args: '', scopes: [this.globals] }];
    try {
      const entry = this.funcs.get('main');
      if (this.prog.top.length === 0 && !entry) {
        this.err('There is nothing to run. Add a line at the bottom that calls your function, for example  binarySearch(a, 7);', 1);
      }
      for (const s of this.prog.top) {
        const f = this.exec(s);
        if (f && f.t === 'ret') break;
      }
      if (entry) {
        const v = this.callUser(entry, [], entry.line);
        if (v !== undefined) returned = fmt(v, true);
      }
    } catch (e) {
      if (e instanceof Stop) truncated = true;
      else if (e instanceof CodeError) {
        error = { message: e.message, line: e.line };
        try { this.rec(e.line, 'Error', e.message, true); } catch { /* step limit */ }
      } else throw e;
    }
    return { steps: this.steps, error, truncated, output: this.out, returned, lines, indexNames: [...this.prog.indexNames] };
  }

  // ----- recording -----
  private views(): FrameView[] {
    const view = (f: Frame): FrameView => {
      const seen = new Map<string, VarView>();
      for (const sc of f.scopes) for (const [name, v] of sc) seen.set(name, { name, type: this.typeName(v), value: toPlain(v.v) });
      return { fn: f.fn, args: f.args, vars: [...seen.values()] };
    };
    return this.stack.map(view);
  }
  private typeName(v: Variable): string {
    if (v.vec) return `vector<${v.elem === 'float' ? 'double' : v.elem === 'dyn' ? '' : v.elem}>`.replace('<>', '');
    return v.kind === 'float' ? 'double' : v.kind === 'dyn' ? '' : v.kind;
  }
  private rec(line: number, action: string, explanation: string, isError = false) {
    if (this.steps.length >= LIMITS.steps) throw new Stop('steps');
    const frames = this.views();
    const changed: string[] = [];
    const cells: Record<string, number[]> = {};
    const now = new Map<string, string>();
    const nowCells = new Map<string, Plain[]>();
    frames.forEach((f, d) => f.vars.forEach((v) => {
      const key = `${d}:${f.fn}:${v.name}`;
      const js = JSON.stringify(v.value);
      now.set(key, js);
      if (this.prev.get(key) !== js) {
        changed.push(v.name);
        if (Array.isArray(v.value)) {
          const old = this.prevCells.get(key);
          const idx: number[] = [];
          v.value.forEach((x, i) => { if (!old || JSON.stringify(old[i]) !== JSON.stringify(x)) idx.push(i); });
          if (old && idx.length < v.value.length) cells[v.name] = idx;
        }
      }
      if (Array.isArray(v.value)) nowCells.set(key, v.value);
    }));
    this.prev = now;
    this.prevCells = nowCells;
    this.steps.push({ line, action, explanation, frames, output: this.out, changed, changedCells: cells, isError: isError || undefined });
  }

  // ----- variables -----
  private find(name: string): Variable | undefined {
    const f = this.stack[this.stack.length - 1];
    for (let i = f.scopes.length - 1; i >= 0; i--) { const v = f.scopes[i].get(name); if (v) return v; }
    return this.globals.get(name);
  }
  private declare(name: string, v: Variable) {
    const f = this.stack[this.stack.length - 1];
    f.scopes[f.scopes.length - 1].set(name, v);
  }
  private coerce(v: Val, kind: Kind): Val {
    if (Array.isArray(v)) return v;
    if (kind === 'int') { const n = this.num(v); return Math.trunc(n); }
    if (kind === 'bool') return this.truthy(v);
    if (kind === 'float') return this.num(v);
    return v;
  }
  private num(v: Val): number {
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'string' && v.length === 1) return v.charCodeAt(0);
    if (v === undefined) return this.err('A value is used before it has been set');
    return this.err(`"${fmt(v, true)}" cannot be used as a number`);
  }
  private truthy(v: Val): boolean {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') return v.length > 0;
    return v !== undefined;
  }
  private copy(v: Val): Val { return Array.isArray(v) ? v.map((x) => this.copy(x)) : v; }

  // ----- float detection (decides whether / truncates) -----
  private isFloat(e: Expr): boolean {
    switch (e.k) {
      case 'num': return e.isFloat;
      case 'id': { const v = this.find(e.name); return !v || v.kind === 'float' || v.kind === 'dyn'; }
      case 'idx': { let b: Expr = e; while (b.k === 'idx') b = b.obj; if (b.k === 'id') { const v = this.find(b.name); return !v || v.elem === 'float' || v.elem === 'dyn' || (!v.vec && v.kind !== 'int'); } return true; }
      case 'bin': return ['+', '-', '*', '/', '%'].includes(e.op) && (this.isFloat(e.l) || this.isFloat(e.r));
      case 'un': return this.isFloat(e.x);
      case 'cond': return this.isFloat(e.a) || this.isFloat(e.b);
      case 'cast': return e.type.kind === 'float';
      case 'asg': return this.isFloat(e.target);
      case 'call': { const f = this.funcs.get(e.name); if (f) return f.ret === 'float' || f.ret === 'dyn'; return ['sqrt', 'pow', 'log', 'exp', 'sin', 'cos', 'tan', 'floor', 'ceil', 'round', 'atan2', 'log2', 'log10', 'random'].includes(e.name); }
      case 'mcall': return e.obj.k === 'id' && e.obj.name === 'Math' ? !['abs', 'min', 'max'].includes(e.name) || e.args.some((a) => this.isFloat(a)) : false;
      default: return false;
    }
  }

  // ----- expressions -----
  ev(e: Expr): Val {
    this.tick();
    this.curLine = e.line;
    switch (e.k) {
      case 'num': return e.v;
      case 'str': return e.v;
      case 'bool': return e.v;
      case 'id': {
        const v = this.find(e.name);
        if (v) return v.v;
        if (e.name === 'INT_MAX') return 2147483647;
        if (e.name === 'INT_MIN') return -2147483648;
        if (e.name === 'Infinity' || e.name === 'INF') return Infinity;
        if (e.name === 'endl') return '\n';
        if (e.name === 'undefined' || e.name === 'null' || e.name === 'NULL' || e.name === 'nullptr') return undefined;
        return this.err(`The variable "${e.name}" is used before it is created`, e.line);
      }
      case 'arr': return e.items.map((x) => this.ev(x));
      case 'un': {
        const x = this.ev(e.x);
        if (e.op === '!') return !this.truthy(x);
        if (e.op === '-') return -this.num(x);
        if (e.op === '~') return ~this.num(x);
        return this.num(x);
      }
      case 'cast': {
        const x = this.ev(e.x);
        if (e.type.kind === 'int') return Math.trunc(this.num(x));
        if (e.type.kind === 'float') return this.num(x);
        if (e.type.kind === 'bool') return this.truthy(x);
        if (e.type.kind === 'string' && typeof x === 'number') return String.fromCharCode(x);
        return x;
      }
      case 'cond': return this.truthy(this.ev(e.c)) ? this.ev(e.a) : this.ev(e.b);
      case 'bin': return this.bin(e);
      case 'idx': return this.read(e);
      case 'prop': {
        const o = this.ev(e.obj);
        if (e.name === 'length' || e.name === 'size') return Array.isArray(o) || typeof o === 'string' ? o.length : this.err(`".${e.name}" needs an array or text`);
        return this.err(`".${e.name}" is not supported`);
      }
      case 'asg': return this.assign(e);
      case 'upd': {
        const old = this.num(this.ev(e.target));
        const nv = old + (e.op === '++' ? 1 : -1);
        this.store(e.target, nv);
        return e.prefix ? this.ev(e.target) : old;
      }
      case 'call': return this.call(e);
      case 'mcall': return this.method(e);
      default: return undefined;
    }
  }

  private read(e: Extract<Expr, { k: 'idx' }>): Val {
    const o = this.ev(e.obj);
    const i = this.num(this.ev(e.i));
    if (!Array.isArray(o) && typeof o !== 'string') return this.err(`${this.show(e.obj)} is not an array, so it cannot be indexed`, e.line);
    if (!Number.isInteger(i) || i < 0 || i >= o.length) {
      return this.err(`Index ${fmt(i)} is outside ${this.show(e.obj)} (valid positions are 0 to ${o.length - 1}${o.length === 0 ? ', it is empty' : ''})`, e.line);
    }
    return Array.isArray(o) ? o[i] : o[i];
  }

  private bin(e: Extract<Expr, { k: 'bin' }>): Val {
    if (e.op === '&&') return this.truthy(this.ev(e.l)) && this.truthy(this.ev(e.r));
    if (e.op === '||') return this.truthy(this.ev(e.l)) || this.truthy(this.ev(e.r));
    const a = this.ev(e.l);
    const b = this.ev(e.r);
    if (e.op === '+' && (typeof a === 'string' && a.length !== 1 || typeof b === 'string' && b.length !== 1 || (typeof a === 'string' && typeof b === 'string'))) {
      const s = fmt(a) + fmt(b);
      if (s.length > LIMITS.text) this.err('That text became too long');
      return s;
    }
    if (e.op === '==' || e.op === '!=') {
      let eq: boolean;
      if (typeof a === 'string' && typeof b === 'string') eq = a === b;
      else if (typeof a === 'string' || typeof b === 'string') eq = this.num(a) === this.num(b);
      else if (Array.isArray(a) || Array.isArray(b)) eq = JSON.stringify(a) === JSON.stringify(b);
      else eq = a === b || (a !== undefined && b !== undefined && this.num(a) === this.num(b));
      return e.op === '==' ? eq : !eq;
    }
    if (typeof a === 'string' && typeof b === 'string' && ['<', '>', '<=', '>='].includes(e.op)) {
      return e.op === '<' ? a < b : e.op === '>' ? a > b : e.op === '<=' ? a <= b : a >= b;
    }
    const x = this.num(a);
    const y = this.num(b);
    switch (e.op) {
      case '+': return x + y;
      case '-': return x - y;
      case '*': return x * y;
      case '/':
        if (y === 0 && !this.isFloat(e.l) && !this.isFloat(e.r)) return this.err(`Division by zero: ${this.show(e)} divides by 0`, e.line);
        if (Number.isInteger(x) && Number.isInteger(y) && !this.isFloat(e.l) && !this.isFloat(e.r)) { if (x % y !== 0) this.intDiv = true; return Math.trunc(x / y); }
        return x / y;
      case '%':
        if (y === 0) return this.err(`Remainder by zero: ${this.show(e)} divides by 0`, e.line);
        return x % y;
      case '<': return x < y;
      case '>': return x > y;
      case '<=': return x <= y;
      case '>=': return x >= y;
      case '&': return x & y;
      case '|': return x | y;
      case '^': return x ^ y;
      default: return this.err(`The operator ${e.op} is not supported`, e.line);
    }
  }

  private assign(e: Extract<Expr, { k: 'asg' }>): Val {
    let v = this.ev(e.x);
    if (e.op !== '=') {
      const cur = this.ev(e.target);
      const op = e.op[0];
      const fake: Expr = { k: 'bin', op, l: e.target, r: e.x, line: e.line, s: e.s, e: e.e };
      void cur;
      v = this.binValues(fake as Extract<Expr, { k: 'bin' }>, this.ev(e.target), v);
    }
    return this.store(e.target, v);
  }
  private binValues(e: Extract<Expr, { k: 'bin' }>, a: Val, b: Val): Val {
    if (e.op === '+' && (typeof a === 'string' || typeof b === 'string')) return fmt(a) + fmt(b);
    const x = this.num(a), y = this.num(b);
    if (e.op === '+') return x + y;
    if (e.op === '-') return x - y;
    if (e.op === '*') return x * y;
    if (y === 0 && e.op === '%') return this.err('Remainder by zero', e.line);
    if (e.op === '%') return x % y;
    if (y === 0 && !this.isFloat(e.l) && !this.isFloat(e.r)) return this.err('Division by zero', e.line);
    if (Number.isInteger(x) && Number.isInteger(y) && !this.isFloat(e.l) && !this.isFloat(e.r)) { if (x % y !== 0) this.intDiv = true; return Math.trunc(x / y); }
    return x / y;
  }
  private store(target: Expr, v: Val): Val {
    if (target.k === 'id') {
      const variable = this.find(target.name);
      if (!variable) return this.err(`The variable "${target.name}" is used before it is created`, target.line);
      const nv = Array.isArray(v) ? this.copy(v) : this.coerce(v, variable.kind);
      if (Array.isArray(nv) && nv.length > LIMITS.array) this.err(`Arrays are limited to ${LIMITS.array} items here`);
      variable.v = nv;
      return nv;
    }
    if (target.k === 'idx') {
      const o = this.ev(target.obj);
      const i = this.num(this.ev(target.i));
      if (!Array.isArray(o)) return this.err(`${this.show(target.obj)} is not an array, so a cell cannot be set`, target.line);
      if (!Number.isInteger(i) || i < 0 || i >= o.length) {
        return this.err(`Index ${fmt(i)} is outside ${this.show(target.obj)} (valid positions are 0 to ${o.length - 1}${o.length === 0 ? ', it is empty' : ''})`, target.line);
      }
      let b: Expr = target.obj;
      while (b.k === 'idx') b = b.obj;
      const base = b.k === 'id' ? this.find(b.name) : undefined;
      const elemKind: Kind = base ? (target.obj.k === 'idx' ? 'dyn' : base.elem) : 'dyn';
      o[i] = Array.isArray(v) ? this.copy(v) : this.coerce(v, elemKind);
      return o[i];
    }
    return this.err('That cannot be assigned to', target.line);
  }

  private builtin(name: string, a: Val[], line: number): Val | 'none' {
    const n = (i: number) => this.num(a[i]);
    const need = (k: number) => { if (a.length < k) this.err(`${name}() needs ${k} value${k > 1 ? 's' : ''}`, line); };
    switch (name) {
      case 'abs': case 'fabs': need(1); return Math.abs(n(0));
      case 'min': need(2); return Math.min(...a.map((_, i) => n(i)));
      case 'max': need(2); return Math.max(...a.map((_, i) => n(i)));
      case 'pow': need(2); return Math.pow(n(0), n(1));
      case 'sqrt': need(1); return Math.sqrt(n(0));
      case 'floor': need(1); return Math.floor(n(0));
      case 'ceil': need(1); return Math.ceil(n(0));
      case 'round': need(1); return Math.round(n(0));
      case 'log': need(1); return Math.log(n(0));
      case 'log2': need(1); return Math.log2(n(0));
      case 'log10': need(1); return Math.log10(n(0));
      case 'exp': need(1); return Math.exp(n(0));
      case 'sin': need(1); return Math.sin(n(0));
      case 'cos': need(1); return Math.cos(n(0));
      case 'tan': need(1); return Math.tan(n(0));
      case 'to_string': need(1); return fmt(a[0]);
      case 'vector': {
        const size = a.length ? n(0) : 0;
        if (!Number.isInteger(size) || size < 0 || size > LIMITS.array) return this.err(`A vector can have 0 to ${LIMITS.array} items here, not ${fmt(size)}`, line);
        return Array.from({ length: size }, () => (a.length > 1 ? this.copy(a[1]) : 0));
      }
      default: return 'none';
    }
  }

  private call(e: Extract<Expr, { k: 'call' }>): Val {
    if (e.name === 'swap' || e.name === 'iter_swap') {
      if (e.args.length !== 2) return this.err('swap() needs two things to swap', e.line);
      const x = this.ev(e.args[0]);
      const y = this.ev(e.args[1]);
      this.store(e.args[0], y);
      this.store(e.args[1], x);
      return undefined;
    }
    const user = this.funcs.get(e.name);
    const args = e.args.map((x) => this.ev(x));
    if (user) { const r = this.callUser(user, args, e.line, e.args); this.callCache.set(e, r); return r; }
    const b = this.builtin(e.name, args, e.line);
    if (b !== 'none') { this.callCache.set(e, b); return b; }
    return this.err(`The function "${e.name}" is not defined. Add it to your code`, e.line);
  }

  private method(e: Extract<Expr, { k: 'mcall' }>): Val {
    if (e.obj.k === 'id' && e.obj.name === 'Math' && !this.find('Math')) {
      const args = e.args.map((x) => this.ev(x));
      const b = this.builtin(e.name, args, e.line);
      if (b === 'none') return this.err(`Math.${e.name} is not supported`, e.line);
      return b;
    }
    const o = this.ev(e.obj);
    const args = e.args.map((x) => this.ev(x));
    const nm = this.show(e.obj);
    if (typeof o === 'string') {
      if (e.name === 'size' || e.name === 'length') return o.length;
      if (e.name === 'substr') return o.substr(this.num(args[0]), args.length > 1 ? this.num(args[1]) : undefined);
      if (e.name === 'at') return this.read({ ...e, k: 'idx', obj: e.obj, i: e.args[0] } as unknown as Extract<Expr, { k: 'idx' }>);
      return this.err(`The text method .${e.name}() is not supported`, e.line);
    }
    if (!Array.isArray(o)) return this.err(`${nm} is not an array, so .${e.name}() cannot be used`, e.line);
    switch (e.name) {
      case 'size': case 'length': return o.length;
      case 'empty': return o.length === 0;
      case 'push_back': case 'push': {
        if (o.length >= LIMITS.array) return this.err(`Arrays are limited to ${LIMITS.array} items here`, e.line);
        const base = e.obj.k === 'id' ? this.find(e.obj.name) : undefined;
        o.push(Array.isArray(args[0]) ? this.copy(args[0]) : this.coerce(args[0], base ? base.elem : 'dyn'));
        return e.name === 'push' ? o.length : undefined;
      }
      case 'pop_back': case 'pop': if (o.length === 0) return this.err(`${nm} is empty, so nothing can be removed`, e.line); return e.name === 'pop' ? o.pop() : (o.pop(), undefined);
      case 'back': if (o.length === 0) return this.err(`${nm} is empty`, e.line); return o[o.length - 1];
      case 'front': if (o.length === 0) return this.err(`${nm} is empty`, e.line); return o[0];
      case 'clear': o.length = 0; return undefined;
      case 'at': return this.read({ ...e, k: 'idx', obj: e.obj, i: e.args[0] } as unknown as Extract<Expr, { k: 'idx' }>);
      default: return this.err(`The method .${e.name}() is not supported`, e.line);
    }
  }

  private callUser(f: FuncDef, args: Val[], line: number, argExprs: Expr[] = []): Val {
    if (args.length !== f.params.length) this.err(`${f.name}() expects ${f.params.length} value${f.params.length === 1 ? '' : 's'} but got ${args.length}`, line);
    if (this.stack.length >= LIMITS.depth) this.err(`Too many nested calls (limit ${LIMITS.depth}). Is a base case missing in the recursion?`, line);
    const scope = new Map<string, Variable>();
    f.params.forEach((p, i) => {
      const t = p.type;
      const val = args[i];
      const ref = !t || t.ref || !Array.isArray(val);
      scope.set(p.name, {
        v: Array.isArray(val) ? (ref ? val : this.copy(val)) : t ? this.coerce(val, t.kind) : val,
        kind: t ? t.kind : 'dyn', vec: t ? t.vec : Array.isArray(val), elem: t ? t.elem : 'dyn', word: t?.word ?? '',
      });
    });
    const label = f.params.map((_, i) => `${fmt(args[i], true)}`).join(', ');
    void argExprs;
    this.stack.push({ fn: f.name, args: label, scopes: [scope] });
    const waiting = this.stack.length > 2 ? ` The earlier call ${this.stack[this.stack.length - 2].fn}(${this.stack[this.stack.length - 2].args}) pauses here and waits for this one to finish.` : '';
    this.rec(f.line, `Call ${f.name}(${label})`, `A new run of ${f.name} starts with ${f.params.length ? f.params.map((p, i) => `${p.name} = ${fmt(args[i], true)}`).join(', ') : 'no inputs'}. It has its own copy of these variables.${waiting}`);
    let result: Val;
    for (const s of f.body) {
      const fl = this.exec(s);
      if (fl && fl.t === 'ret') { result = fl.v; break; }
    }
    this.stack.pop();
    if (f.ret !== 'dyn' && result !== undefined) result = this.coerce(result, f.ret);
    return result;
  }

  // ----- statements -----
  private ids(e: Expr, out: Set<string> = new Set()): Set<string> {
    switch (e.k) {
      case 'id': out.add(e.name); break;
      case 'bin': this.ids(e.l, out); this.ids(e.r, out); break;
      case 'un': case 'cast': this.ids(e.x, out); break;
      case 'idx': this.ids(e.obj, out); this.ids(e.i, out); break;
      case 'call': e.args.forEach((a) => this.ids(a, out)); break;
      case 'mcall': this.ids(e.obj, out); e.args.forEach((a) => this.ids(a, out)); break;
      case 'prop': this.ids(e.obj, out); break;
      case 'cond': this.ids(e.c, out); this.ids(e.a, out); this.ids(e.b, out); break;
      default: break;
    }
    return out;
  }
  /** True when reading the expression cannot change anything, so it is safe to show it with numbers filled in. */
  private pure(e: Expr): boolean {
    switch (e.k) {
      case 'asg': case 'upd': return false;
      case 'bin': return this.pure(e.l) && this.pure(e.r);
      case 'un': case 'cast': return this.pure(e.x);
      case 'idx': return this.pure(e.obj) && this.pure(e.i);
      case 'cond': return this.pure(e.c) && this.pure(e.a) && this.pure(e.b);
      case 'call': return e.args.every((a) => this.pure(a));
      case 'mcall': return false;
      default: return true;
    }
  }
  /** The expression written with the current numbers instead of the names, such as (0 + 7) / 2. */
  private subst(e: Expr): string {
    if (!this.pure(e)) return this.show(e);
    try {
      switch (e.k) {
        case 'num': case 'str': case 'bool': return fmt(this.ev(e), true);
        case 'id': { const v = this.find(e.name); return v ? fmt(v.v, true) : e.name; }
        case 'idx': return fmt(this.ev(e), true);
        case 'prop': return fmt(this.ev(e), true);
        case 'un': return `${e.op}${this.subst(e.x)}`;
        case 'cast': return this.subst(e.x);
        case 'bin': {
          const prec = (op: string) => ({ '||': 1, '&&': 2, '==': 4, '!=': 4, '<': 5, '>': 5, '<=': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7 } as Record<string, number>)[op] ?? 3;
          const side = (x: Expr, right: boolean) => {
            const t = this.subst(x);
            if (x.k !== 'bin') return t;
            const pc = prec(x.op), pp = prec(e.op);
            return pc < pp || (right && pc === pp && (e.op === '-' || e.op === '/' || e.op === '%')) ? `(${t})` : t;
          };
          return `${side(e.l, false)} ${e.op} ${side(e.r, true)}`;
        }
        case 'call': {
          if (this.callCache.has(e)) return fmt(this.callCache.get(e), true);
          return `${e.name}(${e.args.map((a) => this.subst(a)).join(', ')})`;
        }
        default: return this.show(e);
      }
    } catch { return this.show(e); }
  }
  /** "(0 + 7) / 2 = 3", or just "3" when there is nothing to work out. */
  private calc(e: Expr, filled: string, value: Val): string {
    const v = fmt(value, true);
    const plain = e.k === 'num' || e.k === 'str' || e.k === 'bool' || filled === v;
    const note = this.intDiv ? ' (whole-number division drops the fractional part)' : '';
    return plain ? v : `${filled} = ${v}${note}`;
  }

  /** "Is a[mid] == target? With the numbers: 12 == 23. This is false." */
  private question(c: Expr, result: boolean): string {
    const filled = this.subst(c);
    const same = filled === this.show(c);
    return `Is ${this.show(c)}?${same ? '' : ` With the numbers filled in: ${filled}.`} This is ${result}.`;
  }
  private inScope<T>(fn: () => T): T {
    const f = this.stack[this.stack.length - 1];
    f.scopes.push(new Map());
    try { return fn(); } finally { f.scopes.pop(); }
  }
  private body(s: Stmt): Flow {
    if (s.k === 'block') return this.inScope(() => this.runList(s.body));
    return this.inScope(() => this.exec(s));
  }
  private runList(list: Stmt[]): Flow {
    for (const s of list) { const f = this.exec(s); if (f) return f; }
    return undefined;
  }

  private makeVar(d: { name: string; dims: Expr[]; init?: Expr; ctor?: Expr[] }, type: TypeInfo): Variable {
    let v: Val;
    let kind = type.kind;
    let vec = type.vec;
    let elem = type.elem;
    const fill = (): Val => (type.kind === 'bool' ? false : type.kind === 'string' ? '' : 0);
    if (d.dims.length > 0) {
      const sizes = d.dims.map((x) => this.num(this.ev(x)));
      sizes.forEach((sz) => { if (!Number.isInteger(sz) || sz < 0 || sz > LIMITS.array) this.err(`An array can have 0 to ${LIMITS.array} items here, not ${fmt(sz)}`, d.dims[0].line); });
      const build = (k: number): Val => Array.from({ length: sizes[k] }, () => (k === sizes.length - 1 ? fill() : build(k + 1)));
      v = build(0);
      vec = true;
      elem = sizes.length > 1 ? 'dyn' : type.kind;
      if (d.init) {
        const init = this.ev(d.init);
        if (Array.isArray(init) && Array.isArray(v)) init.forEach((x, i) => { if (i < (v as Val[]).length) (v as Val[])[i] = this.coerce(x, elem); });
      }
    } else if (d.ctor) {
      const args = d.ctor.map((x) => this.ev(x));
      if (type.vec) {
        const b = this.builtin('vector', args.length && Array.isArray(args[0]) ? [args[0].length, ...args.slice(1)] : args, d.ctor[0]?.line ?? this.curLine) as Val[];
        v = args.length && Array.isArray(args[0]) ? this.copy(args[0]) : b.map((x) => (args.length > 1 ? x : fill()));
        if (!Array.isArray(args[0]) && args.length > 1) v = (v as Val[]).map((x) => this.coerce(x, elem));
      } else v = args.length ? this.coerce(args[0], kind) : fill();
    } else if (d.init) {
      v = this.ev(d.init);
      if (Array.isArray(v)) {
        v = this.copy(v);
        vec = true;
        if (type.vec || type.word === 'int' || type.word === 'double') v = (v as Val[]).map((x) => (Array.isArray(x) ? x : this.coerce(x, elem === 'dyn' ? type.kind : elem)));
        if (!type.vec && type.kind !== 'dyn') elem = type.kind;
      } else if (type.auto) {
        kind = this.isFloat(d.init) || (typeof v === 'number' && !Number.isInteger(v)) ? 'float' : typeof v === 'number' ? 'int' : typeof v === 'boolean' ? 'bool' : typeof v === 'string' ? 'string' : 'dyn';
        if (type.auto && typeof v === 'string' && v.length === 1) kind = 'string';
      } else v = this.coerce(v, kind);
    } else {
      v = type.vec ? [] : type.kind === 'dyn' ? undefined : fill();
    }
    if (Array.isArray(v) && v.length > LIMITS.array) this.err(`Arrays are limited to ${LIMITS.array} items here`, this.curLine);
    return { v, kind: vec ? 'dyn' : kind, vec, elem, word: type.word };
  }

  exec(s: Stmt): Flow {
    this.tick();
    this.curLine = s.line;
    switch (s.k) {
      case 'block': return this.inScope(() => this.runList(s.body));
      case 'decl': {
        const parts: string[] = [];
        for (const d of s.items) {
          const pre = d.init && !Array.isArray(d.init) && d.init.k !== 'arr' ? this.subst(d.init) : '';
          this.intDiv = false;
          const v = this.makeVar(d, s.type);
          this.declare(d.name, v);
          if (Array.isArray(v.v)) parts.push(`${d.name} now holds ${fmt(v.v, true)}`);
          else if (d.init && pre) parts.push(`${d.name} is set to ${this.calc(d.init, pre, v.v)}`);
          else parts.push(`${d.name} starts as ${fmt(v.v, true)}`);
        }
        this.rec(s.line, `Create ${s.items.map((d) => d.name).join(', ')}`, `${parts.join('; ')}.`);
        return undefined;
      }
      case 'expr': {
        const x = s.x;
        const before = x.k === 'asg' || x.k === 'upd' ? this.describeTarget(x.target) : '';
        let old = '';
        let pre = '';
        if ((x.k === 'asg' || x.k === 'upd') && this.pure(x.target)) {
          try { old = fmt(this.ev(x.target), true); } catch { old = ''; }
        }
        if (x.k === 'asg') {
          const rhs = x.op === '=' ? this.subst(x.x) : `${old} ${x.op[0]} ${this.subst(x.x)}`;
          pre = rhs;
        }
        this.intDiv = false;
        const v = this.ev(x);
        if (x.k === 'asg') {
          const now = fmt(this.ev(x.target), true);
          const val = x.op === '=' ? this.calc(x.x, pre, this.ev(x.target)) : `${pre} = ${now}`;
          this.rec(s.line, 'Assign', `${before} gets the value ${val}${old && old !== now ? ` (it was ${old})` : ''}.`);
        } else if (x.k === 'upd') {
          this.rec(s.line, x.op === '++' ? 'Add 1' : 'Subtract 1', `${before} ${x.op === '++' ? 'goes up' : 'goes down'} by 1: ${old} → ${fmt(this.ev(x.target), true)}.`);
        } else if (x.k === 'call' && x.name === 'swap') this.rec(s.line, 'Swap', `The two values trade places: ${this.show(x.args[0])} is now ${fmt(this.ev(x.args[0]), true)} and ${this.show(x.args[1])} is now ${fmt(this.ev(x.args[1]), true)}.`);
        else this.rec(s.line, 'Run', `${this.show(x)} runs${v !== undefined ? ` and gives ${fmt(v, true)}` : ''}.`);
        return undefined;
      }
      case 'print': {
        const text = s.args.map((a) => fmt(this.ev(a))).join(s.nl ? ' ' : '') + (s.nl ? '\n' : '');
        this.out = (this.out + text).slice(-LIMITS.text);
        this.rec(s.line, 'Print', `Prints ${JSON.stringify(text.replace(/\n$/, ''))}.`);
        return undefined;
      }
      case 'if': {
        const c = this.truthy(this.ev(s.c));
        this.rec(s.line, `if (${this.show(s.c)})`, `${this.question(s.c, c)} ${c ? 'So the program goes into the if block.' : s.b ? 'So the program skips the if block and goes to the else part.' : 'So the program skips the if block.'}`);
        if (c) return this.body(s.a);
        return s.b ? this.body(s.b) : undefined;
      }
      case 'while': {
        let n = 0;
        for (;;) {
          const c = this.truthy(this.ev(s.c));
          n++;
          this.rec(s.line, `while (${this.show(s.c)})`, `Check ${n}. ${this.question(s.c, c)} ${c ? 'So the loop body runs.' : 'So the loop stops and the program carries on after it.'}`);
          if (!c) return undefined;
          const f = this.body(s.body);
          if (f && f.t === 'break') return undefined;
          if (f && f.t === 'ret') return f;
        }
      }
      case 'dowhile': {
        let n = 0;
        for (;;) {
          const f = this.body(s.body);
          if (f && f.t === 'break') return undefined;
          if (f && f.t === 'ret') return f;
          const c = this.truthy(this.ev(s.c));
          n++;
          this.rec(s.line, `while (${this.show(s.c)})`, `Check ${n} (after the body has run). ${this.question(s.c, c)} ${c ? 'So the loop repeats.' : 'So the loop stops.'}`);
          if (!c) return undefined;
        }
      }
      case 'for': {
        return this.inScope(() => {
          if (s.init) this.exec(s.init);
          let n = 0;
          for (;;) {
            let c = true;
            if (s.c) {
              c = this.truthy(this.ev(s.c));
              n++;
              this.rec(s.line, `for (${s.c ? this.show(s.c) : ''})`, `Check ${n}. ${this.question(s.c, c)} ${c ? 'So the loop body runs.' : 'So the loop stops and the program carries on after it.'}`);
            }
            if (!c) return undefined;
            const f = this.body(s.body);
            if (f && f.t === 'break') return undefined;
            if (f && f.t === 'ret') return f;
            if (s.update) {
              const u = s.update;
              const was = u.k === 'upd' || u.k === 'asg' ? (this.pure(u.target) ? fmt(this.ev(u.target), true) : '') : '';
              this.ev(u);
              const nowv = u.k === 'upd' || u.k === 'asg' ? fmt(this.ev(u.target), true) : '';
              this.rec(s.line, 'Update', `The loop counter moves on (${this.show(u)}): ${was} → ${nowv}. Then the check is done again.`);
            }
          }
        });
      }
      case 'foreach': {
        const it = this.ev(s.iter);
        if (!Array.isArray(it) && typeof it !== 'string') return this.err(`${this.show(s.iter)} is not an array, so the loop cannot go through it`, s.line);
        const items: Val[] = Array.isArray(it) ? [...it] : it.split('');
        return this.inScope(() => {
          for (let k = 0; k < items.length; k++) {
            this.declare(s.name, { v: this.copy(items[k]), kind: s.type.auto ? 'dyn' : s.type.kind, vec: false, elem: 'dyn', word: s.type.word });
            this.rec(s.line, `for (${s.name} : ${this.show(s.iter)})`, `Round ${k + 1}: ${s.name} takes the item at position ${k}, which is ${fmt(items[k], true)}.`);
            const f = this.body(s.body);
            if (f && f.t === 'break') return undefined;
            if (f && f.t === 'ret') return f;
          }
          return undefined;
        });
      }
      case 'ret': {
        this.intDiv = false;
        const v = s.x ? this.ev(s.x) : undefined;
        const fr = this.stack[this.stack.length - 1];
        const back = this.stack.length > 1 ? `This run of ${fr.fn}(${fr.args}) ends and hands ${s.x ? fmt(v, true) : 'control'} back to ${this.stack.length > 2 ? `the earlier call ${this.stack[this.stack.length - 2].fn}(${this.stack[this.stack.length - 2].args})` : 'the code that called it'}.` : 'The program stops here.';
        this.rec(s.line, 'Return', s.x ? `The result is ${this.calc(s.x, this.subst(s.x), v)}. ${back}` : back);
        return { t: 'ret', v };
      }
      case 'break': this.rec(s.line, 'break', 'Leaves the loop now.'); return { t: 'break' };
      case 'continue': this.rec(s.line, 'continue', 'Skips the rest of this round and goes to the next.'); return { t: 'continue' };
      default: return undefined;
    }
  }
  private describeTarget(t: Expr): string { return this.show(t); }
}
