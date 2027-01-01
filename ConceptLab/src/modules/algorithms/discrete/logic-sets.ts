import { Rec, at, list, num, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

/* ------------------------------------------------------------------ formulas */
export type Formula =
  | { k: 'var'; name: string }
  | { k: 'const'; value: boolean }
  | { k: 'not'; a: Formula }
  | { k: 'bin'; op: '&' | '|' | '^' | '>' | '='; a: Formula; b: Formula };

const SYMBOL: Record<string, string> = { '¬': '!', '~': '!', '∧': '&', '∨': '|', '⊕': '^', '→': '>', '↔': '=' };
const MAX_FORMULA_LENGTH = 60, MAX_VARS = 4, MAX_OPS = 9;

/** A small safe parser (no eval). Binding, tightest first: not, and, xor, or, implies (right to left), iff. */
export function parseFormula(text: string): Formula {
  const src = text.replace(/<->/g, '=').replace(/->/g, '>').replace(/[¬~∧∨⊕→↔]/g, (c) => SYMBOL[c]).replace(/\s+/g, '');
  if (!src) throw new Error('Enter a formula, for example p & q');
  if (text.length > MAX_FORMULA_LENGTH) throw new Error(`The formula is too long (at most ${MAX_FORMULA_LENGTH} characters)`);
  let pos = 0;
  const peek = () => src[pos];
  const fail = (msg: string): never => { throw new Error(msg); };
  const unary = (): Formula => {
    const c = peek();
    if (c === '!') { pos++; return { k: 'not', a: unary() }; }
    if (c === '(') { pos++; const f = iff(); if (peek() !== ')') fail('A closing bracket ")" is missing'); pos++; return f; }
    if (c === '0' || c === '1') { pos++; return { k: 'const', value: c === '1' }; }
    if (c !== undefined && /[a-z]/.test(c)) { pos++; return { k: 'var', name: c }; }
    return fail(c === undefined ? 'The formula ends too early: something is missing after the last operator' : `Unexpected "${c}". Use letters p, q, r, s, the operators ! & | ^ -> <-> and brackets`);
  };
  const chain = (next: () => Formula, ch: string, op: 'a' | 'o' | 'x'): Formula => {
    let f = next();
    while (peek() === ch) { pos++; f = { k: 'bin', op: op === 'a' ? '&' : op === 'o' ? '|' : '^', a: f, b: next() }; }
    return f;
  };
  const and = () => chain(unary, '&', 'a');
  const xor = () => chain(and, '^', 'x');
  const or = () => chain(xor, '|', 'o');
  const imp = (): Formula => { const a = or(); if (peek() === '>') { pos++; return { k: 'bin', op: '>', a, b: imp() }; } return a; };
  const iff = (): Formula => { let f = imp(); while (peek() === '=') { pos++; f = { k: 'bin', op: '=', a: f, b: imp() }; } return f; };
  const f = iff();
  if (pos < src.length) fail(src[pos] === ')' ? 'There is a closing bracket ")" without an opening one' : `Unexpected "${src[pos]}" after the formula`);
  const vars = varsOf(f), ops = subformulas(f).length;
  if (vars.length > MAX_VARS) throw new Error(`Use at most ${MAX_VARS} different letters (this one has ${vars.length})`);
  if (ops > MAX_OPS) throw new Error(`The formula has ${ops} operators, at most ${MAX_OPS} fit on the screen`);
  return f;
}
export const varsOf = (f: Formula, out: string[] = []): string[] => {
  if (f.k === 'var') { if (!out.includes(f.name)) out.push(f.name); } else if (f.k === 'not') varsOf(f.a, out); else if (f.k === 'bin') { varsOf(f.a, out); varsOf(f.b, out); }
  return out.sort();
};
const SHOW: Record<string, string> = { '&': '∧', '|': '∨', '^': '⊕', '>': '→', '=': '↔' };
export const show = (f: Formula, top = true): string => {
  switch (f.k) {
    case 'var': return f.name;
    case 'const': return f.value ? '1' : '0';
    case 'not': return `¬${show(f.a, false)}`;
    default: { const s = `${show(f.a, false)} ${SHOW[f.op]} ${show(f.b, false)}`; return top ? s : `(${s})`; }
  }
};
export function evalFormula(f: Formula, env: Record<string, boolean>): boolean {
  switch (f.k) {
    case 'var': return env[f.name];
    case 'const': return f.value;
    case 'not': return !evalFormula(f.a, env);
    default: {
      const a = evalFormula(f.a, env), b = evalFormula(f.b, env);
      return f.op === '&' ? a && b : f.op === '|' ? a || b : f.op === '^' ? a !== b : f.op === '>' ? !a || b : a === b;
    }
  }
}
/** The operator nodes in evaluation order (inner ones first), each shown once. */
export function subformulas(f: Formula, out: Formula[] = []): Formula[] {
  if (f.k === 'not') { subformulas(f.a, out); if (!out.some((g) => show(g) === show(f))) out.push(f); }
  else if (f.k === 'bin') { subformulas(f.a, out); subformulas(f.b, out); if (!out.some((g) => show(g) === show(f))) out.push(f); }
  return out;
}
const TF = (b: boolean) => (b ? 'T' : 'F');
/** Row k of the table: the first row is all true, the last all false. */
const envOf = (vars: string[], k: number): Record<string, boolean> => Object.fromEntries(vars.map((v, i) => [v, ((k >> (vars.length - 1 - i)) & 1) === 0]));

export const TRUTH_CODE = [
  '// f(p, q, r) stands for your formula written in C++',
  'int countTrue(int vars) {',
  '  int count = 0;',
  '  for (int mask = 0; mask < (1 << vars); mask++) {',
  '    bool p = mask & 1, q = mask & 2, r = mask & 4;',
  '    if (f(p, q, r)) count++;',
  '  }',
  '  return count;',
  '}',
  '// count == 0: contradiction, count == 2^vars: tautology',
] as const;
export const EQUAL_CODE = [
  '// f and g stand for the two formulas written in C++',
  'bool equivalent(int vars) {',
  '  for (int mask = 0; mask < (1 << vars); mask++) {',
  '    bool p = mask & 1, q = mask & 2, r = mask & 4;',
  '    if (f(p, q, r) != g(p, q, r)) return false;',
  '  }',
  '  return true;',
  '}',
] as const;

export function traceTruth(text: string): DTrace {
  const f = parseFormula(text);
  const vars = varsOf(f), subs = subformulas(f);
  const L = { loop: at(TRUTH_CODE, 'for (int mask'), test: at(TRUTH_CODE, 'if (f(p, q, r))'), ret: at(TRUTH_CODE, 'return count;') };
  const cols = subs.length ? subs : [f];
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'Truth table (T = true, F = false)', head: [...vars, ...cols.map((c) => show(c))], rows: rows.map((r) => [...r]), hot });
  const n = 1 << vars.length;
  rec.snap(undefined, `Truth table of ${show(f)}`, `A formula with ${plural(vars.length, 'letter')} has ${n} combinations of true and false. For each row we work out the inner parts first and the whole formula last. The column on the far right is the answer for that row.`, { table: tbl([]) });
  let trues = 0;
  for (let k = 0; k < n; k++) {
    const env = envOf(vars, k);
    const vals = cols.map((c) => evalFormula(c, env));
    const res = vals[vals.length - 1];
    if (res) trues++;
    rows.push([...vars.map((v) => TF(env[v])), ...vals.map(TF)]);
    rec.snap(res ? L.test : L.loop, `Row ${k + 1}: ${vars.map((v) => `${v}=${TF(env[v])}`).join(' ')} gives ${TF(res)}`, `With ${vars.map((v) => `${v} = ${TF(env[v])}`).join(', ') || 'no letters'}, ${show(f)} is ${res ? 'true' : 'false'}.`, { table: tbl([k]), facts: [{ label: 'True rows', value: `${trues} of ${k + 1}` }] });
  }
  const kind = trues === 0 ? 'a contradiction (always false)' : trues === n ? 'a tautology (always true)' : 'a contingency (true for some rows, false for others)';
  rec.snap(L.ret, `${trues} of ${n} rows are true`, `So ${show(f)} is ${kind}.`, { table: tbl([]), facts: [{ label: 'True rows', value: `${trues} of ${n}` }], end: true });
  return rec.done({ answer: `${show(f)} is ${kind}: ${trues} of ${n} rows are true.`, final: [String(trues), String(n)], output: [] });
}

export function traceEqual(t1: string, t2: string): DTrace {
  const f = parseFormula(t1), g = parseFormula(t2);
  const vars = [...new Set([...varsOf(f), ...varsOf(g)])].sort();
  if (vars.length > MAX_VARS) throw new Error(`Use at most ${MAX_VARS} different letters in total (these have ${vars.length})`);
  const L = { loop: at(EQUAL_CODE, 'for (int mask'), cmp: at(EQUAL_CODE, 'if (f(p, q, r) != g'), ret: at(EQUAL_CODE, 'return true;') };
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'Both formulas on every row', head: [...vars, show(f), show(g), 'same?'], rows: rows.map((r) => [...r]), hot });
  const n = 1 << vars.length;
  rec.snap(undefined, `Is ${show(f)} the same as ${show(g)}?`, `Two formulas are logically equivalent when they give the same value on every row of the truth table. One row that differs is enough to show they are not.`, { table: tbl([]) });
  for (let k = 0; k < n; k++) {
    const env = envOf(vars, k), a = evalFormula(f, env), b = evalFormula(g, env);
    rows.push([...vars.map((v) => TF(env[v])), TF(a), TF(b), a === b ? 'yes' : 'NO']);
    if (a !== b) {
      rec.snap(L.cmp, `Row ${k + 1} differs: ${TF(a)} against ${TF(b)}`, `With ${vars.map((v) => `${v} = ${TF(env[v])}`).join(', ')} the first formula is ${a ? 'true' : 'false'} and the second is ${b ? 'true' : 'false'}. That one row is a counterexample, so they are not equivalent.`, { table: tbl([k]), end: true });
      return rec.done({ answer: `Not equivalent: they differ when ${vars.map((v) => `${v} = ${TF(env[v])}`).join(', ')}.`, final: ['0'], output: [] });
    }
    rec.snap(L.loop, `Row ${k + 1}: both ${TF(a)}`, `With ${vars.map((v) => `${v} = ${TF(env[v])}`).join(', ')} both formulas are ${a ? 'true' : 'false'}.`, { table: tbl([k]) });
  }
  rec.snap(L.ret, 'All rows agree', `Every one of the ${n} rows matches, so the two formulas are equivalent: ${show(f)} ≡ ${show(g)}.`, { table: tbl([]), end: true });
  return rec.done({ answer: `Equivalent: ${show(f)} ≡ ${show(g)} (all ${n} rows agree).`, final: ['1'], output: [] });
}

/* ------------------------------------------------------------------ sets */
export const SET_CODE = [
  'set<int> unite(set<int> a, const set<int>& b) {',
  '  a.insert(b.begin(), b.end());',
  '  return a;',
  '}',
  'set<int> intersect(const set<int>& a, const set<int>& b) {',
  '  set<int> r;',
  '  for (int x : a)',
  '    if (b.count(x)) r.insert(x);',
  '  return r;',
  '}',
  'set<int> minus(const set<int>& a, const set<int>& b) {',
  '  set<int> r;',
  '  for (int x : a)',
  '    if (!b.count(x)) r.insert(x);',
  '  return r;',
  '}',
] as const;
const setText = (s: readonly number[]) => (s.length ? `{${s.join(', ')}}` : '∅');

export function traceSets(a: number[], b: number[], u: number): DTrace {
  a.concat(b).forEach((x) => { if (x < 1 || x > u) throw new RangeError(`Sets: ${x} is outside the universe 1 to ${u}`); });
  const A = [...a].sort((x, y) => x - y), B = [...b].sort((x, y) => x - y);
  const inA = (x: number) => A.includes(x), inB = (x: number) => B.includes(x);
  const U = Array.from({ length: u }, (_, i) => i + 1);
  const L = { unite: at(SET_CODE, 'a.insert('), inter: at(SET_CODE, 'if (b.count(x)) r.insert(x);'), minus: at(SET_CODE, 'if (!b.count(x)) r.insert(x);') };
  const rec = new Rec();
  const view = (label: string, res: readonly number[]) => {
    const tone = (set: readonly number[]) => Object.fromEntries(set.map((_, i) => [i, 'default' as CellTone]));
    const resTones: Record<number, CellTone> = {}; res.forEach((_, i) => { resTones[i] = 'done'; });
    return [strip(`A = ${setText(A)}`, A, tone(A)), strip(`B = ${setText(B)}`, B, tone(B)), strip(label, res, resTones)];
  };
  const out: string[] = [];
  const step = (line: number | undefined, name: string, res: number[], why: string) => { out.push(`${name} = ${setText(res)}`); rec.snap(line, `${name} = ${setText(res)}`, why, { strips: view(name, res), output: out, facts: [{ label: 'Size', value: String(res.length) }] }); };
  rec.snap(undefined, `A = ${setText(A)}, B = ${setText(B)}, universe 1 to ${u}`, `A set is a collection of different things, and order does not matter. We will build the usual combinations of A and B and check the size rule at the end.`, { strips: view('Result', []) });
  const uni = U.filter((x) => inA(x) || inB(x)), inter = U.filter((x) => inA(x) && inB(x));
  step(L.unite, 'A ∪ B', uni, `Union: everything that is in A or in B (or both). Each element is listed once.`);
  step(L.inter, 'A ∩ B', inter, inter.length ? `Intersection: only what is in both A and B.` : `Intersection: nothing is in both, so the sets are disjoint and the answer is the empty set ∅.`);
  step(L.minus, 'A − B', U.filter((x) => inA(x) && !inB(x)), `Difference: what is in A but not in B.`);
  step(L.minus, 'B − A', U.filter((x) => inB(x) && !inA(x)), `Difference the other way round: what is in B but not in A. Note A − B and B − A are usually different.`);
  step(undefined, 'A △ B', U.filter((x) => inA(x) !== inB(x)), `Symmetric difference: in exactly one of the two sets, which is (A ∪ B) − (A ∩ B).`);
  step(undefined, 'A′', U.filter((x) => !inA(x)), `Complement of A: everything in the universe 1 to ${u} that is not in A.`);
  const sub = A.every(inB), sup2 = B.every(inA);
  rec.snap(undefined, sub && sup2 ? 'A = B' : sub ? 'A ⊆ B' : sup2 ? 'B ⊆ A' : 'Neither set contains the other', sub && sup2 ? 'Every element of A is in B and the other way round, so the sets are equal.' : sub ? 'Every element of A is also in B, so A is a subset of B.' : sup2 ? 'Every element of B is also in A, so B is a subset of A.' : 'Some element of A is missing from B and some element of B is missing from A.', { strips: view('A ∩ B', inter), output: out });
  rec.snap(undefined, `|A ∪ B| = ${A.length} + ${B.length} − ${inter.length} = ${uni.length}`, `Size rule (inclusion–exclusion for two sets): |A ∪ B| = |A| + |B| − |A ∩ B|. The elements of A ∩ B were counted twice, so one copy is taken off. A has ${2 ** A.length} subsets and B has ${2 ** B.length}.`, { strips: view('A ∪ B', uni), output: out, facts: [{ label: '|A ∪ B|', value: String(uni.length) }], end: true });
  return rec.done({ answer: `A ∪ B = ${setText(uni)}, A ∩ B = ${setText(inter)}, A − B = ${setText(U.filter((x) => inA(x) && !inB(x)))}. |A ∪ B| = ${uni.length}.`, final: [uni.join(' '), inter.join(' ')], output: out });
}

export const POWERSET_CODE = [
  'vector<vector<int>> powerSet(vector<int> a) {',
  '  int n = a.size();',
  '  vector<vector<int>> all;',
  '  for (int mask = 0; mask < (1 << n); mask++) {',
  '    vector<int> sub;',
  '    for (int i = 0; i < n; i++)',
  '      if (mask >> i & 1) sub.push_back(a[i]);',
  '    all.push_back(sub);',
  '  }',
  '  return all;',
  '}',
] as const;
export function tracePowerSet(a: number[]): DTrace {
  const L = { loop: at(POWERSET_CODE, 'for (int mask'), pick: at(POWERSET_CODE, 'if (mask >> i & 1)'), add: at(POWERSET_CODE, 'all.push_back(sub);'), ret: at(POWERSET_CODE, 'return all;') };
  const n = a.length, total = 1 << n;
  const rec = new Rec();
  const rows: string[][] = [];
  const subsets: string[] = [];
  const tbl = (hot: number[]): Table => ({ title: 'Subsets found so far', head: ['mask', 'binary', 'subset'], rows: rows.map((r) => [...r]), hot });
  rec.snap(undefined, `All subsets of ${setText(a)}`, `A set with ${plural(n, 'element')} has 2${n > 1 ? `^${n}` : ''} = ${total} subsets. Trick: count mask from 0 to ${total - 1}. In binary, each bit says whether one element is in or out. Bit 0 is ${a[0]}${n > 1 ? `, bit 1 is ${a[1]}` : ''}, and so on.`, { strips: [strip('The set', a)], table: tbl([]) });
  for (let mask = 0; mask < total; mask++) {
    const bits = mask.toString(2).padStart(n, '0');
    const sub = a.filter((_, i) => (mask >> i) & 1);
    const tones: Record<number, CellTone> = {}; a.forEach((_, i) => { tones[i] = (mask >> i) & 1 ? 'active' : 'dim'; });
    rows.push([String(mask), bits, setText(sub)]); subsets.push(`{${sub.join(',')}}`);
    rec.snap(L.add, `mask ${mask} (${bits}₂) gives ${setText(sub)}`, sub.length ? `The 1 bits pick ${sub.join(', ')} and the 0 bits leave the others out.` : `All bits are 0, so nothing is picked: this is the empty set ∅, which is a subset of every set.`, { strips: [strip('The set (picked elements are highlighted)', a, tones)], table: tbl([rows.length - 1]), facts: [{ label: 'Subsets', value: `${mask + 1} of ${total}` }] });
  }
  rec.snap(L.ret, `${total} subsets`, `Every element is in exactly half of the subsets (${total / 2} of ${total}). The subsets are listed in the order of the mask, not by size.`, { table: tbl([]), end: true });
  return rec.done({ answer: `${setText(a)} has ${total} subsets.`, final: subsets, output: [] });
}

/* ------------------------------------------------------------------ relations */
export const REL_CODE = [
  'bool reflexive(bool r[N][N], int n) {',
  '  for (int a = 0; a < n; a++)',
  '    if (!r[a][a]) return false;',
  '  return true;',
  '}',
  'bool symmetric(bool r[N][N], int n) {',
  '  for (int a = 0; a < n; a++)',
  '    for (int b = 0; b < n; b++)',
  '      if (r[a][b] && !r[b][a]) return false;',
  '  return true;',
  '}',
  'bool antisymmetric(bool r[N][N], int n) {',
  '  for (int a = 0; a < n; a++)',
  '    for (int b = a + 1; b < n; b++)',
  '      if (r[a][b] && r[b][a]) return false;',
  '  return true;',
  '}',
  'bool transitive(bool r[N][N], int n) {',
  '  for (int a = 0; a < n; a++)',
  '    for (int b = 0; b < n; b++)',
  '      if (r[a][b])',
  '        for (int c = 0; c < n; c++)',
  '          if (r[b][c] && !r[a][c]) return false;',
  '  return true;',
  '}',
] as const;
export const WARSHALL_CODE = [
  'void closure(bool r[N][N], int n) {',
  '  for (int k = 0; k < n; k++)',
  '    for (int i = 0; i < n; i++)',
  '      for (int j = 0; j < n; j++)',
  '        r[i][j] = r[i][j] || (r[i][k] && r[k][j]);',
  '}',
] as const;

export function parsePairs(text: string, n: number): boolean[][] {
  const nums = (text ?? '').match(/-?\d+/g) ?? [];
  if (/[^\d\s,;()\-]/.test(text ?? '')) throw new Error('Pairs: write them like (1,2) (2,3) or 1,2 2,3');
  if (nums.length % 2 !== 0) throw new Error('Pairs: a number is missing, each pair needs two numbers');
  if (nums.length > 50) throw new RangeError('Pairs: at most 25 pairs');
  const m = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  for (let i = 0; i < nums.length; i += 2) {
    const a = Number(nums[i]), b = Number(nums[i + 1]);
    if (a < 1 || a > n || b < 1 || b > n) throw new RangeError(`Pairs: (${a}, ${b}) uses a number outside 1 to ${n}`);
    m[a - 1][b - 1] = true;
  }
  return m;
}
const matTable = (m: boolean[][], title: string, hot: number[] = []): Table => ({ title, head: ['', ...m.map((_, i) => String(i + 1))], rows: m.map((row, i) => [String(i + 1), ...row.map((x) => (x ? '1' : '0'))]), hot });
const pairText = (m: boolean[][]) => { const o: string[] = []; m.forEach((r, i) => r.forEach((x, j) => { if (x) o.push(`(${i + 1},${j + 1})`); })); return o.length ? o.join(' ') : '∅'; };

export function traceRelation(n: number, m: boolean[][]): DTrace {
  const L = { refl: at(REL_CODE, 'if (!r[a][a]) return false;'), sym: at(REL_CODE, 'if (r[a][b] && !r[b][a]) return false;'), anti: at(REL_CODE, 'if (r[a][b] && r[b][a]) return false;'), tran: at(REL_CODE, 'if (r[b][c] && !r[a][c]) return false;') };
  const rec = new Rec();
  const table = matTable(m, 'Relation matrix: row a, column b, 1 means a is related to b');
  let missing: number[] = [];
  for (let a = 0; a < n; a++) if (!m[a][a]) missing.push(a + 1);
  rec.snap(undefined, `Relation R on {1..${n}} = ${pairText(m)}`, `A relation is a set of pairs. The matrix shows a 1 where (row, column) is in R. We test the four standard properties one at a time.`, { table });
  const refl = missing.length === 0;
  rec.snap(L.refl, refl ? 'Reflexive: yes' : `Reflexive: no, (${missing[0]},${missing[0]}) is missing`, refl ? 'Every element is related to itself: the whole diagonal is 1.' : `Reflexive means every a has (a, a) in R. Missing: ${missing.map((x) => `(${x},${x})`).join(' ')}.`, { table });
  let sym = true, symC = '';
  for (let a = 0; a < n && sym; a++) for (let b = 0; b < n; b++) if (m[a][b] && !m[b][a]) { sym = false; symC = `(${a + 1},${b + 1}) is in R but (${b + 1},${a + 1}) is not`; break; }
  rec.snap(L.sym, sym ? 'Symmetric: yes' : `Symmetric: no, ${symC}`, sym ? 'Whenever (a, b) is in R so is (b, a): the matrix mirrors across the diagonal.' : `Symmetric means (a, b) in R forces (b, a) in R. Here ${symC}.`, { table });
  let anti = true, antiC = '';
  for (let a = 0; a < n && anti; a++) for (let b = a + 1; b < n; b++) if (m[a][b] && m[b][a]) { anti = false; antiC = `both (${a + 1},${b + 1}) and (${b + 1},${a + 1}) are in R`; break; }
  rec.snap(L.anti, anti ? 'Antisymmetric: yes' : `Antisymmetric: no, ${antiC}`, anti ? 'No two different elements point at each other.' : `Antisymmetric means two different elements may not be related both ways, but ${antiC}.`, { table });
  let tran = true, tranC = '';
  for (let a = 0; a < n && tran; a++) for (let b = 0; b < n && tran; b++) if (m[a][b]) for (let c = 0; c < n; c++) if (m[b][c] && !m[a][c]) { tran = false; tranC = `(${a + 1},${b + 1}) and (${b + 1},${c + 1}) are in R but (${a + 1},${c + 1}) is not`; break; }
  rec.snap(L.tran, tran ? 'Transitive: yes' : `Transitive: no, ${tranC}`, tran ? 'Whenever a → b and b → c, also a → c.' : `Transitive means a → b and b → c force a → c. Here ${tranC}.`, { table });
  const kinds: string[] = [];
  if (refl && sym && tran) kinds.push('an equivalence relation');
  if (refl && anti && tran) kinds.push('a partial order');
  const verdict = kinds.length ? `R is ${kinds.join(' and ')}.` : 'R is neither an equivalence relation (needs reflexive, symmetric, transitive) nor a partial order (needs reflexive, antisymmetric, transitive).';
  const yn = (b: boolean) => (b ? 'yes' : 'no');
  rec.snap(undefined, kinds.length ? `R is ${kinds.join(' and ')}` : 'R is neither an equivalence relation nor a partial order', verdict, { table, end: true });
  return rec.done({ answer: `Reflexive: ${yn(refl)}, symmetric: ${yn(sym)}, antisymmetric: ${yn(anti)}, transitive: ${yn(tran)}. ${verdict}`, final: [refl, sym, anti, tran].map((b) => (b ? '1' : '0')), output: [] });
}

export function traceWarshall(n: number, m0: boolean[][]): DTrace {
  const L = { k: at(WARSHALL_CODE, 'for (int k = 0'), upd: at(WARSHALL_CODE, 'r[i][j] = r[i][j] ||') };
  const m = m0.map((r) => [...r]);
  const rec = new Rec();
  rec.snap(undefined, `Transitive closure of ${pairText(m)}`, `The transitive closure adds every pair (a, c) that can be reached by following the relation any number of steps. Warshall's trick: allow one more element k as a stepping stone at a time. After step k, every path that only uses stones from 1 to k is included.`, { table: matTable(m, 'Matrix at the start') });
  let added = 0;
  for (let k = 0; k < n; k++) {
    const news: string[] = [];
    const snapRows = m.map((r) => [...r]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!snapRows[i][j] && snapRows[i][k] && snapRows[k][j]) { m[i][j] = true; news.push(`(${i + 1},${j + 1})`); }
    added += news.length;
    rec.snap(L.upd, news.length ? `Stone ${k + 1}: add ${news.join(' ')}` : `Stone ${k + 1}: nothing new`, news.length ? `Going through ${k + 1} links ${news.map((p) => { const [i, j] = p.slice(1, -1).split(',').map(Number); return `${i} → ${k + 1} → ${j}`; }).join(', ')}, so those pairs are added.` : `No pair a → ${k + 1} → c is missing, so the matrix stays the same.`, { table: matTable(m, `Matrix after using ${k + 1} as a stepping stone`, [k]), facts: [{ label: 'Pairs added', value: String(added) }] });
  }
  const finalPairs: string[] = []; m.forEach((r, i) => r.forEach((x, j) => { if (x) finalPairs.push(`${i + 1}${j + 1}`); }));
  rec.snap(undefined, `Closure has ${plural(finalPairs.length, 'pair')}`, `${added} pairs were added. The closure is ${pairText(m)}.`, { table: matTable(m, 'Transitive closure'), facts: [{ label: 'Pairs added', value: String(added) }], end: true });
  return rec.done({ answer: `Closure: ${pairText(m)} (${added} added).`, final: finalPairs, output: [] });
}

/* ------------------------------------------------------------------ registry */
const REL_FIELDS = [{ label: 'Elements', hint: 'the set is 1 up to this number (2 to 5)' }, { label: 'Pairs', hint: 'like (1,2) (2,3) (3,3), at most 25', maxLength: 150 }];
export const LOGIC_SETS: MethodInfo[] = [
  { id: 'truth', name: 'Truth table', code: TRUTH_CODE, time: 'O(2ⁿ) rows for n letters', fields: [{ label: 'Formula', hint: 'letters p q r s; operators ! & | ^ -> <->; brackets', maxLength: 60 }],
    examples: [{ label: 'Implication', values: ['p -> q'] }, { label: 'Tautology', values: ['p | !p'] }, { label: 'Contradiction', values: ['(p & q) & !p'] }, { label: 'Three letters', values: ['(p -> q) & (q -> r) -> (p -> r)'] }],
    summary: 'Work out a logic formula for every combination of true and false, then say whether it is a tautology, a contradiction or neither.', rule: 'n letters give 2ⁿ rows. ! is NOT, & is AND, | is OR, ^ is XOR, -> is "implies" (false only when true leads to false), <-> is "if and only if".', shortcut: 'p -> q is the same as !p | q. A formula that is true on every row is a tautology.', mistake: 'Thinking p -> q is false when p is false. When p is false, p -> q is true (nothing was promised).',
    run: (v) => traceTruth(v[0]) },
  { id: 'equal', name: 'Are two formulas equal?', code: EQUAL_CODE, time: 'O(2ⁿ) rows', fields: [{ label: 'First formula', hint: 'for example !(p & q)', maxLength: 60 }, { label: 'Second formula', hint: 'for example !p | !q', maxLength: 60 }],
    examples: [{ label: 'De Morgan', values: ['!(p & q)', '!p | !q'] }, { label: 'Implication', values: ['p -> q', '!p | q'] }, { label: 'Not equal', values: ['p -> q', 'q -> p'] }, { label: 'Contrapositive', values: ['p -> q', '!q -> !p'] }],
    summary: 'Check whether two formulas always give the same answer. If not, find the row where they differ.', rule: 'Equivalent means the same value on every row. One differing row proves they are different.', shortcut: 'The converse (q -> p) is not equivalent to p -> q, but the contrapositive (!q -> !p) is.', mistake: 'Testing only a few rows and calling the formulas equal. All rows must agree.',
    run: (v) => traceEqual(v[0], v[1]) },
  { id: 'sets', name: 'Set operations', code: SET_CODE, time: 'O(|A| + |B|) with sorted sets', fields: [{ label: 'Set A', hint: 'up to 8 different numbers', maxLength: 40 }, { label: 'Set B', hint: 'up to 8 different numbers', maxLength: 40 }, { label: 'Universe size', hint: 'the universe is 1 up to this number (up to 20)' }],
    examples: [{ label: 'Overlapping', values: ['1 2 3 4', '3 4 5 6', '8'] }, { label: 'Disjoint', values: ['1 2', '5 6', '8'] }, { label: 'Subset', values: ['2 4', '1 2 3 4 5', '6'] }, { label: 'Equal sets', values: ['1 2 3', '3 2 1', '5'] }],
    summary: 'Union, intersection, difference, symmetric difference and complement of two sets, with the size rule.', rule: 'A ∪ B: in A or B. A ∩ B: in both. A − B: in A, not in B. A △ B: in exactly one. A′: in the universe, not in A. |A ∪ B| = |A| + |B| − |A ∩ B|.', shortcut: 'A ⊆ B exactly when A ∩ B = A, and also when A ∪ B = B.', mistake: 'Adding |A| + |B| for the size of the union. Elements in both are counted twice.',
    run: (v) => traceSets(list(v[0], 'Set A', 1, 8, 1, 20, true), list(v[1], 'Set B', 1, 8, 1, 20, true), num(v[2], 'Universe size', 1, 20)) },
  { id: 'powerset', name: 'Power set', code: POWERSET_CODE, time: 'O(n · 2ⁿ)', fields: [{ label: 'Set', hint: 'up to 5 different whole numbers from -9 to 99', maxLength: 30 }],
    examples: [{ label: 'Three elements', values: ['1 2 3'] }, { label: 'Four elements', values: ['5 6 7 8'] }, { label: 'One element', values: ['4'] }, { label: 'Five elements', values: ['1 2 3 4 5'] }],
    summary: 'List every subset of a set by counting in binary: each bit says whether one element is in or out.', rule: 'A set with n elements has 2ⁿ subsets, including ∅ and the set itself. Mask 0 to 2ⁿ − 1 enumerates them all.', shortcut: 'Each element is in exactly half of the subsets.', mistake: 'Forgetting the empty set and the full set; both count.',
    run: (v) => tracePowerSet(list(v[0], 'Set', 1, 5, -9, 99, true)) },
  { id: 'relation', name: 'Relation properties', code: REL_CODE, time: 'O(n³) for transitive', fields: REL_FIELDS,
    examples: [{ label: 'Equivalence', values: ['3', '(1,1) (2,2) (3,3) (1,2) (2,1)'] }, { label: 'Partial order (divides)', values: ['4', '(1,1) (2,2) (3,3) (4,4) (1,2) (1,3) (1,4) (2,4)'] }, { label: 'Not transitive', values: ['3', '(1,2) (2,3)'] }, { label: 'Empty relation', values: ['3', ''] }],
    summary: 'Test a relation for reflexive, symmetric, antisymmetric and transitive, and say whether it is an equivalence relation or a partial order.', rule: 'Reflexive: (a,a) always. Symmetric: (a,b) gives (b,a). Antisymmetric: never both (a,b) and (b,a) for a ≠ b. Transitive: (a,b), (b,c) give (a,c).', shortcut: 'Equivalence = reflexive + symmetric + transitive. Partial order = reflexive + antisymmetric + transitive.', mistake: 'Antisymmetric is not the opposite of symmetric. A relation can be both (only loops), or neither.',
    run: (v) => { const n = num(v[0], 'Elements', 2, 5); return traceRelation(n, parsePairs(v[1], n)); } },
  { id: 'warshall', name: 'Transitive closure (Warshall)', code: WARSHALL_CODE, time: 'O(n³)', fields: REL_FIELDS,
    examples: [{ label: 'A chain', values: ['4', '(1,2) (2,3) (3,4)'] }, { label: 'A cycle', values: ['3', '(1,2) (2,3) (3,1)'] }, { label: 'Already closed', values: ['3', '(1,2) (2,3) (1,3)'] }, { label: 'Branches', values: ['5', '(1,2) (1,3) (3,4) (4,5)'] }],
    summary: 'Add every pair that can be reached through other pairs, using Warshall\'s three loops.', rule: 'For each stepping stone k, if i → k and k → j then add i → j. The k loop must be the outer one.', shortcut: 'The same algorithm computes reachability in a directed graph, and with min and + it becomes Floyd–Warshall.', mistake: 'Putting k in the inner loop gives wrong answers.',
    run: (v) => { const n = num(v[0], 'Elements', 2, 5); return traceWarshall(n, parsePairs(v[1], n)); } },
];
