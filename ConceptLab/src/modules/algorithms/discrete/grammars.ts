import { Rec, at, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

/* ------------------------------------------------------------------ listings */
export const REGEX_CODE = [
  'struct Frag { int s, e; };',
  'vector<map<char, vector<int>>> T;',
  'string re;',
  'int pos;',
  'int node() { T.push_back({}); return T.size() - 1; }',
  'Frag expr();',
  'Frag atom() {',
  "  if (re[pos] == '(') {",
  '    pos++;',
  '    Frag f = expr();',
  '    pos++;',
  '    return f;',
  '  }',
  '  Frag f{node(), node()};',
  '  T[f.s][re[pos++]].push_back(f.e);',
  '  return f;',
  '}',
  'Frag factor() {',
  '  Frag f = atom();',
  '  while (pos < (int)re.size() && strchr("*+?", re[pos])) {',
  '    Frag g{node(), node()};',
  '    char op = re[pos++];',
  "    T[g.s]['~'].push_back(f.s);",
  "    T[f.e]['~'].push_back(g.e);",
  "    if (op != '+') T[g.s]['~'].push_back(g.e);",
  "    if (op != '?') T[f.e]['~'].push_back(f.s);",
  '    f = g;',
  '  }',
  '  return f;',
  '}',
  'Frag term() {',
  '  Frag f = factor();',
  '  while (pos < (int)re.size() && !strchr("|)", re[pos])) {',
  '    Frag g = factor();',
  "    T[f.e]['~'].push_back(g.s);",
  '    f = {f.s, g.e};',
  '  }',
  '  return f;',
  '}',
  'Frag expr() {',
  '  Frag f = term();',
  "  while (pos < (int)re.size() && re[pos] == '|') {",
  '    pos++;',
  '    Frag g = term(), h{node(), node()};',
  "    T[h.s]['~'].push_back(f.s);",
  "    T[h.s]['~'].push_back(g.s);",
  "    T[f.e]['~'].push_back(h.e);",
  "    T[g.e]['~'].push_back(h.e);",
  '    f = h;',
  '  }',
  '  return f;',
  '}',
  'set<int> close(set<int> s) {',
  '  vector<int> st(s.begin(), s.end());',
  '  while (!st.empty()) {',
  '    int u = st.back();',
  '    st.pop_back();',
  "    for (int v : T[u]['~'])",
  '      if (s.insert(v).second) st.push_back(v);',
  '  }',
  '  return s;',
  '}',
  'bool matches(string r, string w) {',
  '  T.clear();',
  '  re = r;',
  '  pos = 0;',
  '  Frag f = expr();',
  '  set<int> cur = close({f.s});',
  '  for (char c : w) {',
  '    set<int> nxt;',
  '    for (int u : cur)',
  '      for (int v : T[u][c]) nxt.insert(v);',
  '    cur = close(nxt);',
  '  }',
  '  return cur.count(f.e) > 0;',
  '}',
] as const;
export const CYK_CODE = [
  'bool cyk(vector<array<char,3>>& bin, vector<array<char,2>>& tm,',
  '         char start, string w) {',
  '  int n = w.size();',
  '  vector<vector<set<char>>> t(n, vector<set<char>>(n));',
  '  for (int i = 0; i < n; i++)',
  '    for (auto& r : tm)',
  '      if (r[1] == w[i]) t[i][i].insert(r[0]);',
  '  for (int len = 2; len <= n; len++)',
  '    for (int i = 0; i + len <= n; i++)',
  '      for (int k = i; k < i + len - 1; k++)',
  '        for (auto& r : bin)',
  '          if (t[i][k].count(r[1]) &&',
  '              t[k + 1][i + len - 1].count(r[2]))',
  '            t[i][i + len - 1].insert(r[0]);',
  '  return t[0][n - 1].count(start) > 0;',
  '}',
] as const;
export const PDA_CODE = [
  'bool anbn(string w) {',
  '  stack<char> st;',
  '  int i = 0;',
  "  while (i < (int)w.size() && w[i] == 'a') st.push(w[i++]);",
  "  while (i < (int)w.size() && w[i] == 'b') {",
  '    if (st.empty()) return false;',
  '    st.pop();',
  '    i++;',
  '  }',
  '  return i == (int)w.size() && st.empty();',
  '}',
  'bool equalAB(string w) {',
  '  stack<char> st;',
  '  for (char c : w) {',
  '    if (st.empty() || st.top() == c) st.push(c);',
  '    else st.pop();',
  '  }',
  '  return st.empty();',
  '}',
  'bool mirror(string w) {',
  '  stack<char> st;',
  '  int i = 0;',
  "  while (i < (int)w.size() && w[i] != 'c') st.push(w[i++]);",
  '  if (i == (int)w.size()) return false;',
  '  for (i++; i < (int)w.size(); i++) {',
  '    if (st.empty() || st.top() != w[i]) return false;',
  '    st.pop();',
  '  }',
  '  return st.empty();',
  '}',
] as const;
export const TM_CODE = [
  'struct Rule { string next; char write, move; };',
  'string runTm(map<pair<string,char>, Rule>& rules, string tape) {',
  '  tape = "_" + tape + "_";',
  '  int head = 1;',
  '  string state = "q0";',
  '  for (int steps = 0; steps < 1000; steps++) {',
  '    if (state == "halt") break;',
  '    auto it = rules.find({state, tape[head]});',
  '    if (it == rules.end()) { state = "reject"; break; }',
  '    Rule r = it->second;',
  '    tape[head] = r.write;',
  "    head += r.move == 'R' ? 1 : -1;",
  "    if (head < 0) { tape = \"_\" + tape; head = 0; }",
  "    if (head >= (int)tape.size()) tape += '_';",
  '    state = r.next;',
  '  }',
  '  return state + " " + tape;',
  '}',
] as const;

/* ------------------------------------------------------------------ regular expressions */
export interface NfaFrag { s: number; e: number }
export interface Thompson { T: Map<string, number[]>[]; start: number; end: number }
export function buildNfa(re: string): Thompson {
  if (!re) throw new Error('Pattern: enter a regular expression, for example (a|b)*abb');
  if (re.length > 20) throw new RangeError('Pattern: at most 20 characters');
  if (!/^[A-Za-z0-9()|*+?]+$/.test(re)) throw new Error('Pattern: use letters, digits, ( ) | * + ?');
  const T: Map<string, number[]>[] = [];
  const node = () => { T.push(new Map()); return T.length - 1; };
  const add = (a: number, c: string, b: number) => { T[a].set(c, [...(T[a].get(c) ?? []), b]); };
  let pos = 0;
  const fail = (m: string): never => { throw new Error(`Pattern: ${m}`); };
  const atom = (): NfaFrag => {
    const c = re[pos];
    if (c === '(') { pos++; const f = expr(); if (re[pos] !== ')') fail('a closing bracket ")" is missing'); pos++; return f; }
    if (c === undefined || '|)*+?'.includes(c)) return fail(c === undefined ? 'it ends too early' : `"${c}" needs something before it`);
    const f = { s: node(), e: node() }; add(f.s, re[pos++], f.e); return f;
  };
  const factor = (): NfaFrag => {
    let f = atom();
    while (pos < re.length && '*+?'.includes(re[pos])) {
      const g = { s: node(), e: node() }; const op = re[pos++];
      add(g.s, '~', f.s); add(f.e, '~', g.e);
      if (op !== '+') add(g.s, '~', g.e);
      if (op !== '?') add(f.e, '~', f.s);
      f = g;
    }
    return f;
  };
  const term = (): NfaFrag => {
    let f = factor();
    while (pos < re.length && re[pos] !== '|' && re[pos] !== ')') { const g = factor(); add(f.e, '~', g.s); f = { s: f.s, e: g.e }; }
    return f;
  };
  const expr = (): NfaFrag => {
    let f = term();
    while (pos < re.length && re[pos] === '|') {
      pos++; const g = term(), h = { s: node(), e: node() };
      add(h.s, '~', f.s); add(h.s, '~', g.s); add(f.e, '~', h.e); add(g.e, '~', h.e); f = h;
    }
    return f;
  };
  const f = expr();
  if (pos < re.length) fail(re[pos] === ')' ? 'there is a closing bracket ")" without an opening one' : `unexpected "${re[pos]}"`);
  return { T, start: f.s, end: f.e };
}
export function traceRegex(re: string, w: string): DTrace {
  const nfa = buildNfa(re);
  if (w.length > 12) throw new RangeError('Input string: at most 12 symbols');
  if (!/^[A-Za-z0-9]*$/.test(w)) throw new Error('Input string: use letters and digits only');
  const L = { build: at(REGEX_CODE, 'Frag f = expr();', 2), start: at(REGEX_CODE, 'set<int> cur = close({f.s});'), step: at(REGEX_CODE, 'for (int v : T[u][c]) nxt.insert(v);'), clos: at(REGEX_CODE, 'cur = close(nxt);'), ret: at(REGEX_CODE, 'return cur.count(f.e) > 0;') };
  const close = (init: number[]) => { const set = new Set(init); const st = [...set]; while (st.length) { const u = st.pop()!; for (const v of nfa.T[u].get('~') ?? []) if (!set.has(v)) { set.add(v); st.push(v); } } return [...set].sort((a, b) => a - b); };
  const rec = new Rec();
  const edges = nfa.T.reduce((n, m) => n + [...m.values()].reduce((x, a) => x + a.length, 0), 0);
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'States we could be in', head: ['After', 'Symbol', 'State set'], rows: rows.map((r) => [...r]), hot });
  rec.snap(L.build, `Pattern ${re} becomes an NFA with ${nfa.T.length} states`, `Thompson's construction turns a regular expression into an NFA piece by piece: a letter is two states joined by that letter; | puts two pieces side by side with new start and end states; writing pieces next to each other joins them with an empty move (~); * lets the piece repeat or be skipped; + lets it repeat; ? lets it be skipped. This NFA has ${nfa.T.length} states and ${edges} moves (~ is an empty move).`, { table: { title: 'Moves of the NFA (state, symbol, next states)', head: ['State', 'Symbol', 'Next'], rows: nfa.T.flatMap((m, s) => [...m.entries()].map(([c, to]) => [`${s}${s === nfa.start ? ' (start)' : s === nfa.end ? ' (accept)' : ''}`, c, to.join(', ')])), hot: [] }, facts: [{ label: 'States', value: String(nfa.T.length) }] });
  let cur = close([nfa.start]);
  rows.push(['start', '–', `{${cur.join(',')}}`]);
  const view = (i: number) => [strip('Input', [...w], Object.fromEntries([...w].map((_, k) => [k, (k < i ? 'done' : k === i ? 'active' : 'default') as CellTone]))), strip('State set', cur.map(String), Object.fromEntries(cur.map((s, k) => [k, (s === nfa.end ? 'done' : 'active') as CellTone])))];
  rec.snap(L.start, `Start: {${cur.join(',')}}`, `The start state plus everything reachable with empty moves. The accept state is ${nfa.end}.`, { strips: view(0), table: tbl([0]) });
  for (let i = 0; i < w.length; i++) {
    const nx = close(cur.flatMap((u) => nfa.T[u].get(w[i]) ?? []));
    rows.push([String(i + 1), w[i], nx.length ? `{${nx.join(',')}}` : '{} dead']);
    cur = nx;
    rec.snap(L.clos, `Read ${w[i]}: {${cur.join(',')}}`, cur.length ? `Follow every move on "${w[i]}" from the current set, then add empty moves.` : `No state has a move on "${w[i]}", so the match fails.`, { strips: view(i + 1), table: tbl([rows.length - 1]) });
    if (!cur.length) break;
  }
  const ok = cur.includes(nfa.end);
  rec.snap(L.ret, ok ? 'The accept state is in the set: match' : 'The accept state is not in the set: no match', ok ? `The whole input ${w === '' ? '(empty)' : w} is matched by ${re}.` : `The whole input ${w === '' ? '(empty)' : w} is not matched by ${re}. (The pattern must match all of it, not just a part.)`, { strips: view(w.length), table: tbl([]), end: true });
  return rec.done({ answer: `${re} ${ok ? 'matches' : 'does not match'} ${w === '' ? 'the empty string' : w}.`, final: [ok ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------------ CYK */
export interface Cnf { bin: [string, string, string][]; term: [string, string][]; start: string }
export function parseCnf(text: string): Cnf {
  const rules = (text ?? '').split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
  if (!rules.length) throw new Error('Grammar: enter rules like S -> A B | a; A -> a; B -> b');
  if (rules.length > 10) throw new RangeError('Grammar: at most 10 rules (lines)');
  const bin: [string, string, string][] = [], term: [string, string][] = [];
  let start = '';
  for (const r of rules) {
    const m = /^([A-Z])\s*->\s*(.+)$/.exec(r);
    if (!m) throw new Error(`Grammar: "${r}" should look like S -> A B | a (a capital letter, an arrow, then choices)`);
    if (!start) start = m[1];
    for (const alt of m[2].split('|').map((a) => a.trim().split(/\s+/).join(' '))) {
      const t = alt.split(' ');
      if (t.length === 2 && /^[A-Z]$/.test(t[0]) && /^[A-Z]$/.test(t[1])) bin.push([m[1], t[0], t[1]]);
      else if (t.length === 1 && /^[a-z0-9]$/.test(t[0])) term.push([m[1], t[0]]);
      else throw new Error(`Grammar: "${m[1]} -> ${alt}" is not in Chomsky normal form. Each choice must be either two capital letters (like A B) or one small letter or digit (like a)`);
    }
  }
  if (bin.length + term.length > 20) throw new RangeError('Grammar: at most 20 choices in total');
  return { bin, term, start };
}
export function traceCyk(g: Cnf, w: string): DTrace {
  if (!w) throw new Error('Input string: enter at least one symbol');
  if (w.length > 8) throw new RangeError('Input string: at most 8 symbols');
  const n = w.length;
  const L = { leaf: at(CYK_CODE, 'if (r[1] == w[i])'), comb: at(CYK_CODE, 't[i][i + len - 1].insert(r[0]);'), ret: at(CYK_CODE, 'return t[0][n - 1]') };
  const t: Set<string>[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => new Set<string>()));
  const rec = new Rec();
  const cell = (i: number, j: number) => (t[i][j].size ? [...t[i][j]].sort().join(',') : '·');
  const tbl = (hot: number[], upTo: number): Table => ({ title: 'Table: row = length of the piece, column = where it starts', head: ['Length', ...[...w].map((c, i) => `from ${i + 1} (${c})`)], rows: Array.from({ length: Math.min(upTo, n) }, (_, l) => [String(l + 1), ...[...w].map((_, i) => (i + l < n ? cell(i, i + l) : ''))]), hot });
  rec.snap(undefined, `Can ${g.start} produce ${w}?`, `The CYK algorithm decides, for a grammar in Chomsky normal form, whether a word can be produced. It fills a table: the cell for a piece of the word holds every nonterminal that can produce exactly that piece. Pieces of length 1 come from rules like A -> a. Longer pieces are split in two in every possible way, and a rule A -> B C applies when B makes the left part and C the right part.`, { table: tbl([], 0) });
  for (let i = 0; i < n; i++) for (const [a, c] of g.term) if (c === w[i]) t[i][i].add(a);
  rec.snap(L.leaf, `Length 1: ${[...w].map((c, i) => `${c}: ${cell(i, i)}`).join(', ')}`, `Every single symbol gets the nonterminals that have a rule A -> symbol.`, { table: tbl([0], 1) });
  for (let len = 2; len <= n; len++) {
    const notes: string[] = [];
    for (let i = 0; i + len <= n; i++) {
      const j = i + len - 1;
      for (let k = i; k < j; k++) for (const [a, b, c] of g.bin) if (t[i][k].has(b) && t[k + 1][j].has(c)) { if (!t[i][j].has(a)) notes.push(`${a} from ${b} (${w.slice(i, k + 1)}) + ${c} (${w.slice(k + 1, j + 1)})`); t[i][j].add(a); }
    }
    rec.snap(L.comb, `Length ${len}: ${[...Array(n - len + 1).keys()].map((i) => `${w.slice(i, i + len)}: ${cell(i, i + len - 1)}`).join(', ')}`, notes.length ? `New: ${notes.slice(0, 4).join('; ')}${notes.length > 4 ? '; …' : ''}.` : `No rule A -> B C fits any split of the pieces of length ${len}.`, { table: tbl([len - 1], len) });
  }
  const ok = t[0][n - 1].has(g.start);
  rec.snap(L.ret, ok ? `${g.start} is in the top cell: ${w} is in the language` : `${g.start} is not in the top cell: not in the language`, ok ? `The top cell (the whole word) contains ${g.start}, so the grammar can produce ${w}.` : `The top cell holds ${cell(0, n - 1)}, which does not include the start symbol ${g.start}.`, { table: tbl([n - 1], n), end: true });
  return rec.done({ answer: `${w} ${ok ? 'can' : 'cannot'} be produced from ${g.start}.`, final: [ok ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------------ pushdown automata */
export type PdaId = 'anbn' | 'equal' | 'mirror';
export const PDA_INFO: Record<PdaId, { name: string; alpha: string; text: string }> = {
  anbn: { name: 'aⁿbⁿ', alpha: 'ab', text: 'n letters a followed by exactly n letters b' },
  equal: { name: 'same number of a and b', alpha: 'ab', text: 'as many a as b, in any order' },
  mirror: { name: 'w c wᴿ', alpha: 'abc', text: 'a word over a and b, then c, then the same word backwards' },
};
export function tracePda(kind: PdaId, w: string): DTrace {
  const info = PDA_INFO[kind];
  if (w.length > 14) throw new RangeError('Input string: at most 14 symbols');
  for (const c of w) if (!info.alpha.includes(c)) throw new Error(`Input string: "${c}" is not allowed here (use ${info.alpha.split('').join(', ')})`);
  const L = { push: at(PDA_CODE, 'st.push(w[i++])'), pop: at(PDA_CODE, 'st.pop();'), bad: at(PDA_CODE, 'if (st.empty()) return false;'), ret: at(PDA_CODE, 'return i == (int)w.size()'), eqPush: at(PDA_CODE, 'if (st.empty() || st.top() == c)'), eqPop: at(PDA_CODE, 'else st.pop();'), eqRet: at(PDA_CODE, 'return st.empty();'), mPush: at(PDA_CODE, "w[i] != 'c') st.push"), mNo: at(PDA_CODE, 'if (i == (int)w.size()) return false;'), mCmp: at(PDA_CODE, 'st.top() != w[i]'), mRet: at(PDA_CODE, 'return st.empty();', 2) };
  const rec = new Rec();
  const st: string[] = [];
  const rows: string[][] = [];
  const view = (i: number) => [strip('Input', [...w], Object.fromEntries([...w].map((_, k) => [k, (k < i ? 'done' : k === i ? 'active' : 'default') as CellTone]))), strip('Stack (top on the right)', st.length ? st : [], { [st.length - 1]: 'active' })];
  const tbl = (hot: number[]): Table => ({ title: 'What happened', head: ['Step', 'Symbol', 'Action', 'Stack after'], rows: rows.map((r) => [...r]), hot });
  const log = (i: number, action: string) => rows.push([String(i + 1), w[i], action, st.join('') || '(empty)']);
  const fin = (ok: boolean, why: string, line: number) => { rec.snap(line, ok ? 'Accepted' : 'Rejected', why, { strips: view(w.length), table: tbl([]), end: true }); return rec.done({ answer: `${w === '' ? 'The empty string' : w} is ${ok ? 'accepted' : 'rejected'} (${info.text}).`, final: [ok ? '1' : '0'], output: [] }); };
  rec.snap(undefined, `Language ${info.name}: ${info.text}`, `A pushdown automaton is a finite automaton with a stack (last in, first out). The stack gives it memory that a plain DFA does not have, for example to count how many a's came before.`, { strips: view(0), table: tbl([]) });
  if (kind === 'anbn') {
    let i = 0;
    while (i < w.length && w[i] === 'a') { st.push('a'); log(i, 'push a'); rec.snap(L.push, `Read a: push it`, `Remember this a by putting it on the stack.`, { strips: view(i + 1), table: tbl([rows.length - 1]) }); i++; }
    while (i < w.length && w[i] === 'b') {
      if (!st.length) { log(i, 'stack empty'); rec.snap(L.bad, 'Read b but the stack is empty', 'There is no a left to match this b, so there are more b than a.', { strips: view(i), table: tbl([rows.length - 1]) }); return fin(false, 'More b than a.', L.bad); }
      st.pop(); log(i, 'pop'); rec.snap(L.pop, 'Read b: pop one a', 'Each b cancels one remembered a.', { strips: view(i + 1), table: tbl([rows.length - 1]) }); i++;
    }
    const ok = i === w.length && st.length === 0;
    return fin(ok, ok ? 'The input is used up and the stack is empty: every a was matched by a b.' : i < w.length ? 'An a came after a b, which is not allowed in aⁿbⁿ.' : `${st.length} a${st.length > 1 ? "'s are" : ' is'} still on the stack: more a than b.`, L.ret);
  }
  if (kind === 'equal') {
    for (let i = 0; i < w.length; i++) {
      if (!st.length || st[st.length - 1] === w[i]) { st.push(w[i]); log(i, `push ${w[i]}`); rec.snap(L.eqPush, `Read ${w[i]}: push`, st.length === 1 ? 'The stack was empty, so this symbol is remembered.' : 'Same kind as the top of the stack, so one more is owed.', { strips: view(i + 1), table: tbl([rows.length - 1]) }); }
      else { st.pop(); log(i, 'pop'); rec.snap(L.eqPop, `Read ${w[i]}: pop`, 'The opposite symbol is on top, so the two cancel each other.', { strips: view(i + 1), table: tbl([rows.length - 1]) }); }
    }
    const ok = st.length === 0;
    return fin(ok, ok ? 'The stack is empty: everything cancelled, so there are as many a as b.' : `${st.length} unmatched ${st[0]} left on the stack.`, L.eqRet);
  }
  let i = 0;
  while (i < w.length && w[i] !== 'c') { st.push(w[i]); log(i, `push ${w[i]}`); rec.snap(L.mPush, `Read ${w[i]}: push`, 'Before the c, every symbol is remembered.', { strips: view(i + 1), table: tbl([rows.length - 1]) }); i++; }
  if (i === w.length) { rec.snap(L.mNo, 'No c found', 'The word needs a c in the middle.', { strips: view(i), table: tbl([]) }); return fin(false, 'There is no c in the middle.', L.mNo); }
  log(i, 'centre'); rec.snap(L.mNo, 'Read c: the middle', 'From here on the symbols must come back in reverse order.', { strips: view(i + 1), table: tbl([rows.length - 1]) });
  for (i++; i < w.length; i++) {
    if (!st.length || st[st.length - 1] !== w[i]) { log(i, 'mismatch'); rec.snap(L.mCmp, `Read ${w[i]}: it does not match the top`, st.length ? `The top of the stack is ${st[st.length - 1]}, not ${w[i]}.` : 'The stack is empty, so there is nothing to match.', { strips: view(i), table: tbl([rows.length - 1]) }); return fin(false, 'The second half is not the first half backwards.', L.mCmp); }
    st.pop(); log(i, 'pop'); rec.snap(L.mCmp, `Read ${w[i]}: matches the top, pop`, 'The stack gives the symbols back in reverse order, which is exactly what is needed.', { strips: view(i + 1), table: tbl([rows.length - 1]) });
  }
  const ok = st.length === 0;
  return fin(ok, ok ? 'Everything was matched and the stack is empty.' : `${st.length} symbols were left over: the first half is longer.`, L.mRet);
}

/* ------------------------------------------------------------------ Turing machine */
export interface TmRule { state: string; read: string; write: string; move: 'L' | 'R'; next: string }
export function parseTm(text: string): TmRule[] {
  const parts = (text ?? '').split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Rules: enter rules like q0 1 0 R q0 (state, read, write, move, next state)');
  if (parts.length > 24) throw new RangeError('Rules: at most 24');
  const rules = parts.map((p) => {
    const t = p.split(/[\s,]+/).filter(Boolean);
    if (t.length !== 5) throw new Error(`Rules: "${p}" needs five words: state, symbol read, symbol written, move (L or R), next state`);
    if (t[1].length !== 1 || t[2].length !== 1) throw new Error(`Rules: in "${p}" the symbols must be single characters (use _ for blank)`);
    if (t[3] !== 'L' && t[3] !== 'R') throw new Error(`Rules: in "${p}" the move must be L or R`);
    return { state: t[0], read: t[1], write: t[2], move: t[3] as 'L' | 'R', next: t[4] };
  });
  rules.forEach((r, i) => { if (rules.findIndex((u) => u.state === r.state && u.read === r.read) !== i) throw new Error(`Rules: two rules for state ${r.state} reading "${r.read}"`); });
  if (!rules.some((r) => r.state === 'q0')) throw new Error('Rules: the machine starts in state q0, so one rule must begin with q0');
  return rules;
}
export const TM_LIMIT = 200;
export function traceTm(rules: TmRule[], input: string): DTrace {
  const tape0 = input.replace(/\s+/g, '');
  if (tape0.length > 12) throw new RangeError('Tape: at most 12 symbols');
  if (tape0.includes('_')) throw new Error('Tape: _ is the blank symbol; leave it out of the input');
  const L = { init: at(TM_CODE, 'int head = 1;'), find: at(TM_CODE, 'auto it = rules.find'), none: at(TM_CODE, 'state = "reject"'), write: at(TM_CODE, 'tape[head] = r.write;'), move: at(TM_CODE, 'head += r.move'), next: at(TM_CODE, 'state = r.next;'), ret: at(TM_CODE, 'return state + " " + tape;') };
  const by = new Map(rules.map((r) => [`${r.state}\u0000${r.read}`, r]));
  const tape = ['_', ...tape0, '_']; let head = 1, state = 'q0';
  const rec = new Rec();
  const view = (hot: CellTone = 'active') => { const from = Math.max(0, head - 8), to = Math.min(tape.length, from + 17); return [strip(`Tape (head under ${tape[head] === '_' ? 'a blank' : `"${tape[head]}"`})`, tape.slice(from, to), { [head - from]: hot }, { [head - from]: state })]; };
  const trim = () => tape.join('').replace(/^_+|_+$/g, '') || '_';
  rec.snap(L.init, `Start in q0 on ${tape0 || 'a blank tape'}`, `A Turing machine has a tape of cells, a head that reads and writes one cell, and a state. Each step it looks up a rule for (state, symbol under the head), writes a symbol, moves left or right and changes state. It stops in state "halt" (accepts) or when no rule applies (rejects).`, { strips: view(), facts: [{ label: 'State', value: 'q0' }, { label: 'Steps', value: '0' }] });
  let steps = 0;
  while (state !== 'halt') {
    const r = by.get(`${state}\u0000${tape[head]}`);
    if (!r) {
      rec.snap(L.none, `No rule for (${state}, ${tape[head]}): reject`, `The machine has no rule for state ${state} reading "${tape[head]}", so it stops and rejects.`, { strips: view('bad'), facts: [{ label: 'State', value: 'reject' }, { label: 'Steps', value: String(steps) }], end: true });
      return rec.done({ answer: `Rejected after ${plural(steps, 'step')}. Tape: ${trim()}`, final: ['reject', trim()], output: [] });
    }
    if (steps >= TM_LIMIT) throw new Error(`The machine did not stop within ${TM_LIMIT} steps. It may loop forever (the halting problem says no program can always tell).`);
    steps++;
    const old = tape[head];
    tape[head] = r.write;
    rec.snap(L.write, `Rule: (${state}, ${old}) → write ${r.write}, move ${r.move}, go to ${r.next}`, `State ${state} reading "${old}" matches the rule. Write "${r.write}" in the cell.`, { strips: view('done'), facts: [{ label: 'State', value: state }, { label: 'Steps', value: String(steps) }] });
    head += r.move === 'R' ? 1 : -1;
    if (head < 0) { tape.unshift('_'); head = 0; }
    if (head >= tape.length) tape.push('_');
    state = r.next;
    rec.snap(L.next, `Move ${r.move}, now in ${state}`, `The head moves one cell ${r.move === 'R' ? 'right' : 'left'} and the machine enters state ${state}.`, { strips: view(), facts: [{ label: 'State', value: state }, { label: 'Steps', value: String(steps) }] });
  }
  rec.snap(L.ret, `Halt after ${plural(steps, 'step')}`, `The machine reached state halt. The tape now reads ${trim()}.`, { strips: view('done'), facts: [{ label: 'State', value: 'halt' }, { label: 'Steps', value: String(steps) }], end: true });
  return rec.done({ answer: `Halted after ${plural(steps, 'step')}. Tape: ${trim()}`, final: ['halt', trim()], output: [] });
}

/* ------------------------------------------------------------------ registry */
export const AUTOMATA_2: MethodInfo[] = [
  { id: 'regex', name: 'Regular expression (Thompson NFA)', code: REGEX_CODE, time: 'O(pattern × input)', fields: [{ label: 'Pattern', hint: 'letters, digits, ( ) | * + ?, up to 20 characters', maxLength: 24 }, { label: 'Input string', hint: 'up to 12 letters or digits', maxLength: 20 }],
    examples: [{ label: 'Ends in abb', values: ['(a|b)*abb', 'babb'] }, { label: 'Optional part', values: ['ab?c', 'ac'] }, { label: 'One or more', values: ['(01)+', '0101'] }, { label: 'No match', values: ['a*b', 'aac'] }],
    summary: 'Build the NFA of a regular expression and run a word through it.', rule: 'Concatenation joins pieces, | chooses, * repeats zero or more times, + one or more, ? zero or one. The whole input must match.', shortcut: 'Every regular expression has an NFA with at most 2 states per symbol or operator.', mistake: 'Thinking the pattern may match just part of the word. Here the full input must match.',
    run: (v) => traceRegex((v[0] ?? '').trim(), (v[1] ?? '').trim()) },
  { id: 'cyk', name: 'Grammar parsing (CYK)', code: CYK_CODE, time: 'O(n³ · rules)', fields: [{ label: 'Grammar', hint: 'Chomsky normal form: S -> A B | a; A -> a; B -> b (first rule starts)', maxLength: 240 }, { label: 'Input string', hint: 'up to 8 symbols', maxLength: 12 }],
    examples: [{ label: 'aⁿbⁿ', values: ['S -> A B | A C; C -> S B; A -> a; B -> b', 'aaabbb'] }, { label: 'Not in the language', values: ['S -> A B | A C; C -> S B; A -> a; B -> b', 'aabbb'] }, { label: 'Balanced brackets', values: ['S -> S S | L R | L X; X -> S R; L -> a; R -> b', 'aabbab'] }, { label: 'Tiny', values: ['S -> A B; A -> a; B -> b', 'ab'] }],
    summary: 'Decide whether a context-free grammar in Chomsky normal form can produce a word, by filling a table of pieces.', rule: 'Cell(piece) = all A with A -> B C where B produces a left part and C the right part (every split). Accept if the start symbol is in the cell of the whole word.', shortcut: 'Any context-free grammar can be rewritten into Chomsky normal form, so CYK works for all of them.', mistake: 'Trying only one split of each piece. Every split point must be tried.',
    run: (v) => traceCyk(parseCnf(v[0]), (v[1] ?? '').replace(/\s+/g, '')) },
  { id: 'pda', name: 'Pushdown automaton (stack)', code: PDA_CODE, time: 'O(length of the word)', fields: [{ label: 'Language', hint: 'anbn, equal or mirror', maxLength: 8 }, { label: 'Input string', hint: 'up to 14 symbols; mirror also uses c', maxLength: 20 }],
    examples: [{ label: 'aⁿbⁿ accepted', values: ['anbn', 'aaabbb'] }, { label: 'aⁿbⁿ rejected', values: ['anbn', 'aabbb'] }, { label: 'Equal a and b', values: ['equal', 'abbaab'] }, { label: 'Mirror', values: ['mirror', 'abcba'] }],
    summary: 'A stack machine for three languages a plain DFA cannot recognise.', rule: 'Push to remember, pop to match. Accept when the input is used up and the stack is empty.', shortcut: 'aⁿbⁿ and w c wᴿ need unbounded memory, which a stack gives. A DFA with finitely many states cannot count without limit.', mistake: 'Forgetting to check that the stack is empty at the end. Leftover symbols mean the word is unbalanced.',
    run: (v) => { const k = (v[0] ?? '').trim().toLowerCase(); if (!(k in PDA_INFO)) throw new Error('Language: write anbn, equal or mirror'); return tracePda(k as PdaId, (v[1] ?? '').replace(/\s+/g, '')); } },
  { id: 'tm', name: 'Turing machine', code: TM_CODE, time: 'O(steps), at most 200 here', fields: [{ label: 'Rules', hint: 'state read write move next; separated by ; (start q0, stop in halt, _ is blank)', maxLength: 400 }, { label: 'Tape input', hint: 'up to 12 symbols', maxLength: 20 }],
    examples: [{ label: 'Binary add 1', values: ['q0 0 0 R q0; q0 1 1 R q0; q0 _ _ L q1; q1 1 0 L q1; q1 0 1 L halt; q1 _ 1 L halt', '1011'] }, { label: 'Flip all bits', values: ['q0 0 1 R q0; q0 1 0 R q0; q0 _ _ L halt', '10110'] }, { label: 'Erase the 1s', values: ['q0 1 _ R q0; q0 _ _ R halt', '111'] }, { label: 'Stuck (rejects)', values: ['q0 0 0 R q0; q0 _ _ L halt', '0120'] }],
    summary: 'Run a Turing machine from its rule table on a tape, one step at a time.', rule: 'Look up (state, symbol under the head), write, move L or R, change state. Halt in state halt; if no rule applies the machine rejects.', shortcut: 'A Turing machine is the standard model of "anything a computer can compute".', mistake: 'Forgetting that the head moves after writing, and that blanks (_) surround the input.',
    run: (v) => traceTm(parseTm(v[0]), v[1] ?? '') },
];
