import { Rec, at, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

export const DFA_CODE = [
  'bool runDfa(map<pair<int,char>,int>& d, int start,',
  '            set<int>& acc, string w) {',
  '  int s = start;',
  '  for (char c : w) {',
  '    auto it = d.find({s, c});',
  '    if (it == d.end()) return false;',
  '    s = it->second;',
  '  }',
  '  return acc.count(s) > 0;',
  '}',
] as const;
const CLOSURE = [
  'set<int> closure(set<int> s, map<pair<int,char>,set<int>>& d) {',
  '  vector<int> st(s.begin(), s.end());',
  '  while (!st.empty()) {',
  '    int u = st.back();',
  '    st.pop_back();',
  "    for (int v : d[{u, 'e'}])",
  '      if (s.insert(v).second) st.push_back(v);',
  '  }',
  '  return s;',
  '}',
] as const;
export const NFA_CODE = [
  ...CLOSURE,
  'bool runNfa(map<pair<int,char>,set<int>>& d, int start,',
  '            set<int>& acc, string w) {',
  '  set<int> cur = closure({start}, d);',
  '  for (char c : w) {',
  '    set<int> nxt;',
  '    for (int u : cur)',
  '      for (int v : d[{u, c}]) nxt.insert(v);',
  '    cur = closure(nxt, d);',
  '  }',
  '  for (int u : cur)',
  '    if (acc.count(u)) return true;',
  '  return false;',
  '}',
] as const;
export const SUBSET_CODE = [
  ...CLOSURE,
  'vector<set<int>> determinise(map<pair<int,char>,set<int>>& d,',
  '                             int start, string alpha) {',
  '  vector<set<int>> all = {closure({start}, d)};',
  '  for (int i = 0; i < (int)all.size(); i++)',
  '    for (char c : alpha) {',
  '      set<int> nxt;',
  '      for (int u : all[i])',
  '        for (int v : d[{u, c}]) nxt.insert(v);',
  '      nxt = closure(nxt, d);',
  '      if (find(all.begin(), all.end(), nxt) == all.end())',
  '        all.push_back(nxt);',
  '    }',
  '  return all;',
  '}',
] as const;
export const MIN_CODE = [
  'vector<int> minimise(int n, int k, vector<vector<int>>& go,',
  '                     set<int>& acc) {',
  '  vector<int> cls(n);',
  '  for (int s = 0; s < n; s++) cls[s] = acc.count(s) ? 1 : 0;',
  '  while (true) {',
  '    map<vector<int>, int> id;',
  '    vector<int> next(n);',
  '    for (int s = 0; s < n; s++) {',
  '      vector<int> sig = {cls[s]};',
  '      for (int c = 0; c < k; c++) sig.push_back(cls[go[s][c]]);',
  '      if (!id.count(sig)) { int m = id.size(); id[sig] = m; }',
  '      next[s] = id[sig];',
  '    }',
  '    if (next == cls) return cls;',
  '    cls = next;',
  '  }',
  '}',
] as const;

/* ------------------------------------------------------------------ parsing */
export const EPS = 'e';
const natural = (a: string, b: string) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? Number(a) - Number(b) : a < b ? -1 : a > b ? 1 : 0);
export interface Machine { names: string[]; start: number; acc: number[]; trans: [number, string, number][]; alpha: string[] }
export function parseMachine(text: string, start: string, accept: string, nfa: boolean): Machine {
  const parts = (text ?? '').split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Transitions: enter at least one, like 0 a 1; 1 b 0 (state, symbol, next state)');
  if (parts.length > 40) throw new RangeError('Transitions: at most 40');
  const raw: [string, string, string][] = parts.map((p) => {
    const t = p.split(/[\s,]+/).filter(Boolean);
    if (t.length !== 3) throw new Error(`Transitions: "${p}" needs three words: state, symbol, next state`);
    if (t[1].length !== 1) throw new Error(`Transitions: the symbol in "${p}" must be one character`);
    if (!nfa && t[1] === EPS) throw new Error(`Transitions: "${EPS}" (empty move) is only for NFAs; this machine is a DFA`);
    return [t[0], t[1], t[2]];
  });
  const st = (start ?? '').trim();
  if (!st) throw new Error('Start state: enter the name of the start state');
  const accNames = (accept ?? '').split(/[\s,;]+/).filter(Boolean);
  const set = new Set<string>([st, ...accNames]); raw.forEach(([a, , b]) => { set.add(a); set.add(b); });
  if (set.size > 8) throw new RangeError(`This machine has ${set.size} states; at most 8 are allowed`);
  const names = [...set].sort(natural);
  const idx = (n: string) => names.indexOf(n);
  const trans: [number, string, number][] = [];
  raw.forEach(([a, c, b]) => { if (!trans.some((t) => t[0] === idx(a) && t[1] === c && t[2] === idx(b))) trans.push([idx(a), c, idx(b)]); });
  if (!nfa) trans.forEach((t, i) => { if (trans.findIndex((u) => u[0] === t[0] && u[1] === t[1]) !== i) throw new Error(`Transitions: state ${names[t[0]]} has two moves on "${t[1]}". A DFA has one move per symbol (try the NFA topics)`); });
  const alpha = [...new Set(trans.map((t) => t[1]).filter((c) => c !== EPS))].sort();
  return { names, start: idx(st), acc: accNames.map(idx).filter((v, i, a) => a.indexOf(v) === i).sort((x, y) => x - y), trans, alpha };
}
const parseInput = (text: string, alpha: string[], label = 'Input string'): string => {
  const w = (text ?? '').replace(/\s+/g, '');
  if (w.length > 12) throw new RangeError(`${label}: at most 12 symbols`);
  for (const c of w) if (!alpha.includes(c)) throw new Error(`${label}: "${c}" is not a symbol of this machine (symbols: ${alpha.join(' ')})`);
  return w;
};
const showSet = (s: readonly number[], names: string[]) => `{${s.map((i) => names[i]).join(',')}}`;
const word = (w: string) => (w === '' ? 'ε (empty)' : w);

/* ------------------------------------------------------------------ DFA */
export function traceDfa(m: Machine, w: string): DTrace {
  const L = { init: at(DFA_CODE, 'int s = start;'), step: at(DFA_CODE, 'for (char c : w)'), find: at(DFA_CODE, 'auto it ='), stuck: at(DFA_CODE, 'if (it == d.end())'), move: at(DFA_CODE, 's = it->second;'), ret: at(DFA_CODE, 'return acc.count') };
  const go = new Map(m.trans.map(([a, c, b]) => [`${a}${c}`, b]));
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'The run', head: ['Step', 'Symbol', 'From', 'To'], rows: rows.map((r) => [...r]), hot });
  const view = (i: number, s: number) => [strip('Input', [...w], Object.fromEntries([...w].map((_, k) => [k, (k < i ? 'done' : k === i ? 'active' : 'default') as CellTone]))), strip('Current state', [m.names[s]], { 0: m.acc.includes(s) ? 'done' : 'active' })];
  rec.snap(L.init, `Start in state ${m.names[m.start]}, read ${word(w)}`, `A DFA (deterministic finite automaton) reads the input one symbol at a time. In each state, each symbol has exactly one move. The word is accepted if the machine ends in an accepting state (${m.acc.map((a) => m.names[a]).join(', ') || 'none'}).`, { strips: view(0, m.start), table: tbl([]), facts: [{ label: 'State', value: m.names[m.start] }] });
  let s = m.start;
  for (let i = 0; i < w.length; i++) {
    const nx = go.get(`${s}${w[i]}`);
    if (nx === undefined) {
      rows.push([String(i + 1), w[i], m.names[s], 'stuck']);
      rec.snap(L.stuck, `No move from ${m.names[s]} on ${w[i]}: reject`, `The table has no transition from ${m.names[s]} on "${w[i]}", so the machine is stuck and rejects the word.`, { strips: view(i, s), table: tbl([rows.length - 1]), end: true });
      return rec.done({ answer: `Rejected: stuck in ${m.names[s]} with no move on "${w[i]}".`, final: ['0'], output: [] });
    }
    rows.push([String(i + 1), w[i], m.names[s], m.names[nx]]);
    rec.snap(L.move, `Read ${w[i]}: ${m.names[s]} → ${m.names[nx]}`, `From ${m.names[s]}, the symbol ${w[i]} leads to ${m.names[nx]}.`, { strips: view(i + 1, nx), table: tbl([rows.length - 1]), facts: [{ label: 'State', value: m.names[nx] }] });
    s = nx;
  }
  const ok = m.acc.includes(s);
  rec.snap(L.ret, ok ? `End in ${m.names[s]}: accepted` : `End in ${m.names[s]}: rejected`, ok ? `The input is used up and ${m.names[s]} is an accepting state.` : `The input is used up, but ${m.names[s]} is not an accepting state.`, { strips: view(w.length, s), table: tbl([]), end: true });
  return rec.done({ answer: `${word(w)} is ${ok ? 'accepted' : 'rejected'} (final state ${m.names[s]}).`, final: [ok ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------------ NFA helpers */
const mkMove = (m: Machine) => {
  const map = new Map<string, number[]>();
  m.trans.forEach(([a, c, b]) => { const k = `${a}${c}`; map.set(k, [...(map.get(k) ?? []), b]); });
  const move = (s: number, c: string) => map.get(`${s}${c}`) ?? [];
  const closure = (init: Iterable<number>) => { const set = new Set<number>(init); const st = [...set]; while (st.length) { const u = st.pop()!; for (const v of move(u, EPS)) if (!set.has(v)) { set.add(v); st.push(v); } } return [...set].sort((x, y) => x - y); };
  const step = (cur: number[], c: string) => closure(cur.flatMap((u) => move(u, c)));
  return { move, closure, step };
};

export function traceNfa(m: Machine, w: string): DTrace {
  const L = { init: at(NFA_CODE, 'set<int> cur = closure'), step: at(NFA_CODE, 'for (int v : d[{u, c}])'), clos: at(NFA_CODE, 'cur = closure(nxt, d);'), ret: at(NFA_CODE, 'if (acc.count(u)) return true;') };
  const { closure, step } = mkMove(m);
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'Set of possible states', head: ['After', 'Symbol', 'States we could be in'], rows: rows.map((r) => [...r]), hot });
  const view = (i: number, cur: number[]) => [strip('Input', [...w], Object.fromEntries([...w].map((_, k) => [k, (k < i ? 'done' : k === i ? 'active' : 'default') as CellTone]))), strip('Possible states', cur.map((s) => m.names[s]), Object.fromEntries(cur.map((s, k) => [k, (m.acc.includes(s) ? 'done' : 'active') as CellTone])))];
  let cur = closure([m.start]);
  rows.push(['start', '–', showSet(cur, m.names)]);
  rec.snap(L.init, `Start: ${showSet(cur, m.names)}`, `An NFA may have several moves on one symbol and empty moves (${EPS} = ε, no symbol read). So we follow all possibilities at once and keep the set of states we could be in. At the start that is the start state plus everything reachable by empty moves.`, { strips: view(0, cur), table: tbl([0]) });
  for (let i = 0; i < w.length; i++) {
    const prev = cur;
    cur = step(prev, w[i]);
    rows.push([String(i + 1), w[i], cur.length ? showSet(cur, m.names) : '{} (dead)']);
    rec.snap(L.clos, `Read ${w[i]}: ${showSet(prev, m.names)} → ${cur.length ? showSet(cur, m.names) : '{}'}`, cur.length ? `From every state in ${showSet(prev, m.names)} follow the moves on "${w[i]}", then add everything reachable by empty moves.` : `No state in ${showSet(prev, m.names)} has a move on "${w[i]}", so every possibility has died.`, { strips: view(i + 1, cur), table: tbl([rows.length - 1]) });
    if (!cur.length) { rec.snap(L.ret, 'No possible state left: rejected', 'The set is empty, so the word cannot be accepted.', { table: tbl([rows.length - 1]), end: true }); return rec.done({ answer: `${word(w)} is rejected: all possibilities died.`, final: ['0'], output: [] }); }
  }
  const hit = cur.filter((s) => m.acc.includes(s));
  rec.snap(L.ret, hit.length ? `${showSet(hit, m.names)} is accepting: accepted` : 'No accepting state in the set: rejected', hit.length ? `An NFA accepts when at least one possibility ends in an accepting state.` : `None of ${showSet(cur, m.names)} is accepting.`, { strips: view(w.length, cur), table: tbl([]), end: true });
  return rec.done({ answer: `${word(w)} is ${hit.length ? 'accepted' : 'rejected'}; final set ${showSet(cur, m.names)}.`, final: [hit.length ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------------ subset construction */
export function traceSubset(m: Machine): DTrace {
  const L = { init: at(SUBSET_CODE, 'vector<set<int>> all ='), nxt: at(SUBSET_CODE, 'nxt = closure(nxt, d);'), add: at(SUBSET_CODE, 'all.push_back(nxt);'), ret: at(SUBSET_CODE, 'return all;') };
  const { step, closure } = mkMove(m);
  const rec = new Rec();
  const all: number[][] = [closure([m.start])];
  const key = (s: number[]) => s.join(',');
  const label = (s: number[]) => (s.length ? showSet(s, m.names) : '{}');
  const rows: string[][] = [];
  const tbl = (hot: number[]): Table => ({ title: 'DFA built from the NFA', head: ['DFA state', 'Accepting?', ...m.alpha.map((c) => `on ${c}`)], rows: rows.map((r) => [...r]), hot });
  rec.snap(L.init, `The first DFA state is ${label(all[0])}`, `Subset construction turns an NFA into a DFA. Each DFA state is a set of NFA states (the ones we could be in). Start with the closure of the start state, then for each new set work out where every symbol leads, and add any set we have not seen.`, { table: tbl([]) });
  for (let i = 0; i < all.length; i++) {
    const cells: string[] = [], newOnes: string[] = [];
    for (const c of m.alpha) {
      const nx = step(all[i], c);
      cells.push(label(nx));
      if (!all.some((s) => key(s) === key(nx))) { all.push(nx); newOnes.push(label(nx)); }
    }
    const acc = all[i].some((s) => m.acc.includes(s));
    rows.push([`${label(all[i])}`, acc ? 'yes' : 'no', ...cells]);
    rec.snap(L.nxt, `Work out ${label(all[i])}: ${m.alpha.map((c, k) => `${c} → ${cells[k]}`).join(', ')}`, `${acc ? `${label(all[i])} contains an accepting NFA state, so it is accepting. ` : ''}${newOnes.length ? `New DFA state${newOnes.length > 1 ? 's' : ''} found: ${newOnes.join(', ')}.` : 'No new states appear here.'}${all.some((s) => !s.length) && cells.includes('{}') ? ' The empty set {} is the dead state: once there, no input can lead out.' : ''}`, { table: tbl([rows.length - 1]), facts: [{ label: 'DFA states', value: String(all.length) }] });
  }
  const toks = all.map((s) => `${label(s)}${s.some((x) => m.acc.includes(x)) ? '*' : ''}`);
  rec.snap(L.ret, `${plural(all.length, 'DFA state')}`, `The DFA has ${all.length} states (the NFA had ${m.names.length}). In the worst case there are 2ⁿ, but usually far fewer are reachable. States marked yes are accepting.`, { table: tbl([]), facts: [{ label: 'NFA states', value: String(m.names.length) }, { label: 'DFA states', value: String(all.length) }], end: true });
  return rec.done({ answer: `The DFA has ${plural(all.length, 'state')}: ${toks.join(', ')} (* = accepting).`, final: toks, output: [] });
}

/* ------------------------------------------------------------------ minimisation */
export function traceMinimise(m: Machine): DTrace {
  const L = { init: at(MIN_CODE, 'for (int s = 0; s < n; s++) cls'), sig: at(MIN_CODE, 'vector<int> sig ='), same: at(MIN_CODE, 'if (next == cls)'), ret: at(MIN_CODE, 'if (next == cls)') };
  const goMap = new Map(m.trans.map(([a, c, b]) => [`${a}${c}`, b]));
  // keep only the states reachable from the start
  const reach = [m.start]; for (let i = 0; i < reach.length; i++) for (const c of m.alpha) { const t = goMap.get(`${reach[i]}${c}`); if (t !== undefined && !reach.includes(t)) reach.push(t); }
  const keep = [...reach].sort((a, b) => a - b);
  const missing: string[] = [];
  keep.forEach((s) => m.alpha.forEach((c) => { if (!goMap.has(`${s}${c}`)) missing.push(`${m.names[s]} on ${c}`); }));
  if (missing.length) throw new Error(`The DFA must have a move for every state and symbol. Missing: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ', …' : ''}. Add a dead state that loops to itself.`);
  const n = keep.length, pos = (s: number) => keep.indexOf(s);
  const go = keep.map((s) => m.alpha.map((c) => pos(goMap.get(`${s}${c}`)!)));
  const acc = keep.map((s) => m.acc.includes(s));
  const rec = new Rec();
  let cls: number[] = acc.map((a) => (a ? 1 : 0));
  const rounds: number[][] = [cls];
  const nm = keep.map((s) => m.names[s]);
  const tbl = (hot: number[]): Table => ({ title: 'Class of each state after every round', head: ['State', ...rounds.map((_, i) => (i === 0 ? 'Start' : `Round ${i}`))], rows: nm.map((s, i) => [s + (acc[i] ? ' (accepting)' : ''), ...rounds.map((r) => String(r[i]))]), hot });
  const removed = m.names.length - n;
  rec.snap(L.init, `Start with two classes: accepting and not accepting`, `Two states are equivalent when no input word can tell them apart. We start by separating accepting from non-accepting states, then keep splitting: states stay together only if, for every symbol, they move into the same class.${removed ? ` (${plural(removed, 'unreachable state')} removed first.)` : ''}`, { table: tbl([]) });
  for (;;) {
    const id = new Map<string, number>(); const next: number[] = [];
    for (let s = 0; s < n; s++) { const sig = [cls[s], ...go[s].map((t) => cls[t])].join(','); if (!id.has(sig)) id.set(sig, id.size); next.push(id.get(sig)!); }
    const same = next.length === cls.length && next.every((v, i) => v === cls[i]);
    if (same) {
      rec.snap(L.same, 'No class split this round: finished', `Every state keeps the same class, so states in the same class are equivalent and can be merged.`, { table: tbl([]), facts: [{ label: 'Classes', value: String(new Set(cls).size) }] });
      break;
    }
    cls = next; rounds.push(cls);
    rec.snap(L.sig, `Round ${rounds.length - 1}: ${new Set(cls).size} classes`, `Each state gets a signature: its own class plus the class it reaches on each symbol (${m.alpha.join(', ')}). States with different signatures are split apart.`, { table: tbl([]), facts: [{ label: 'Classes', value: String(new Set(cls).size) }] });
  }
  const groups: string[][] = []; cls.forEach((c, i) => { (groups[c] ??= []).push(nm[i]); });
  const label = groups.map((g) => `{${g.join(',')}}`);
  rec.snap(L.ret, `Minimal DFA: ${plural(groups.length, 'state')}`, `Merge each class into one state: ${label.join(', ')}. ${groups.length === n ? 'The machine was already minimal.' : `${n} states became ${groups.length}.`}`, { table: tbl([]), facts: [{ label: 'Before', value: String(m.names.length) }, { label: 'After', value: String(groups.length) }], end: true });
  return rec.done({ answer: `Minimal DFA has ${plural(groups.length, 'state')}: ${label.join(', ')}.`, final: cls.map(String), output: [] });
}

/* ------------------------------------------------------------------ registry */
const TRANS = (nfa: boolean) => ({ label: 'Transitions', hint: `state symbol next-state, separated by ;${nfa ? ` (${EPS} means an empty move)` : ''}`, maxLength: 240 });
const START = { label: 'Start state', hint: 'one of the state names' };
const ACC = { label: 'Accepting states', hint: 'names separated by spaces', maxLength: 40 };
export const AUTOMATA_1: MethodInfo[] = [
  { id: 'dfa', name: 'DFA: run a word', code: DFA_CODE, time: 'O(length of the word)', fields: [TRANS(false), START, ACC, { label: 'Input string', hint: 'up to 12 symbols (may be empty)', maxLength: 20 }],
    examples: [{ label: 'Ends in b', values: ['0 a 0; 0 b 1; 1 a 0; 1 b 1', '0', '1', 'aabab'] }, { label: 'Even number of 1s', values: ['e 0 e; e 1 o; o 0 o; o 1 e', 'e', 'e', '1101'] }, { label: 'Contains 11', values: ['0 0 0; 0 1 1; 1 0 0; 1 1 2; 2 0 2; 2 1 2', '0', '2', '0110'] }, { label: 'Rejected', values: ['0 a 0; 0 b 1; 1 a 0; 1 b 1', '0', '1', 'ba'] }],
    summary: 'Follow a deterministic finite automaton through a word, one symbol at a time.', rule: 'In each state each symbol has exactly one move. Accept if the last state is an accepting state. A missing move means the machine is stuck and rejects.', shortcut: 'A DFA remembers only its current state, so states stand for "what I need to remember about the input so far".', mistake: 'Accepting because an accepting state was visited on the way. Only the final state counts.',
    run: (v) => { const m = parseMachine(v[0], v[1], v[2], false); return traceDfa(m, parseInput(v[3], m.alpha)); } },
  { id: 'nfa', name: 'NFA: run a word', code: NFA_CODE, time: 'O(length × states²)', fields: [TRANS(true), START, ACC, { label: 'Input string', hint: 'up to 12 symbols (may be empty)', maxLength: 20 }],
    examples: [{ label: 'Ends in ab', values: ['0 a 0; 0 b 0; 0 a 1; 1 b 2', '0', '2', 'bab'] }, { label: 'With empty moves', values: ['0 e 1; 0 e 3; 1 a 2; 2 a 1; 3 b 4; 4 b 3', '0', '1 3', 'aaa'] }, { label: 'Third from the end is 1', values: ['0 0 0; 0 1 0; 0 1 1; 1 0 2; 1 1 2; 2 0 3; 2 1 3', '0', '3', '0100'] }, { label: 'Rejected', values: ['0 a 0; 0 b 0; 0 a 1; 1 b 2', '0', '2', 'ba'] }],
    summary: 'Follow a nondeterministic automaton by keeping the set of all states it could be in.', rule: 'From each possible state follow every move on the symbol, then add the states reachable by empty (ε) moves. Accept if any possible state is accepting.', shortcut: 'An NFA is not magic: a computer simulates it with sets, and any NFA can be turned into an equivalent DFA.', mistake: 'Following only one of the choices. All of them must be followed at the same time.',
    run: (v) => { const m = parseMachine(v[0], v[1], v[2], true); return traceNfa(m, parseInput(v[3], m.alpha)); } },
  { id: 'subset', name: 'NFA to DFA (subset construction)', code: SUBSET_CODE, time: 'O(2ⁿ · symbols) worst case', fields: [TRANS(true), START, ACC],
    examples: [{ label: 'Ends in ab', values: ['0 a 0; 0 b 0; 0 a 1; 1 b 2', '0', '2'] }, { label: 'With empty moves', values: ['0 e 1; 0 e 3; 1 a 2; 2 a 1; 3 b 4; 4 b 3', '0', '1 3'] }, { label: 'Third from the end is 1', values: ['0 0 0; 0 1 0; 0 1 1; 1 0 2; 1 1 2', '0', '2'] }, { label: 'Small', values: ['p a p; p a q; q b r', 'p', 'r'] }],
    summary: 'Build the equivalent DFA: each DFA state is the set of NFA states we could be in.', rule: 'Start with the closure of the start state. For each DFA state and each symbol, collect the NFA states reached (with closure). Every new set becomes a DFA state. A set with an accepting NFA state is accepting.', shortcut: 'Only the sets that can be reached are built, which is usually much fewer than 2ⁿ.', mistake: 'Forgetting the empty set. It is a real (dead) DFA state if some set has no move on a symbol.',
    run: (v) => traceSubset(parseMachine(v[0], v[1], v[2], true)) },
  { id: 'minimise', name: 'DFA minimisation', code: MIN_CODE, time: 'O(n² · symbols) as written', fields: [TRANS(false), START, ACC],
    examples: [{ label: 'Two equal states', values: ['0 a 1; 0 b 2; 1 a 3; 1 b 3; 2 a 3; 2 b 3; 3 a 3; 3 b 3', '0', '3'] }, { label: 'Already minimal', values: ['0 a 0; 0 b 1; 1 a 0; 1 b 1', '0', '1'] }, { label: 'Unreachable state', values: ['0 a 1; 0 b 0; 1 a 0; 1 b 1; 2 a 0; 2 b 1', '0', '1'] }, { label: 'Mod 3 counter, redundant', values: ['0 a 1; 1 a 2; 2 a 3; 3 a 4; 4 a 5; 5 a 0', '0', '0 3'] }],
    summary: 'Merge states that no word can tell apart, by splitting classes until nothing changes.', rule: 'Start with accepting and non-accepting classes. Split a class when two of its states reach different classes on some symbol. Repeat until a round changes nothing, then merge each class.', shortcut: 'Unreachable states are removed first. The minimal DFA of a language is unique.', mistake: 'Merging states just because they have the same accepting status. Their moves must also lead into the same classes.',
    run: (v) => traceMinimise(parseMachine(v[0], v[1], v[2], false)) },
];
