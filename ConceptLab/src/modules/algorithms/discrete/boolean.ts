import { Rec, at, list, num, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

export const CANON_CODE = [
  'string term(int n, int x, bool sum) {',
  '  string s;',
  '  for (int i = 0; i < n; i++) {',
  '    bool one = x >> (n - 1 - i) & 1;',
  '    if (sum && i) s += " + ";',
  "    s += char('A' + i);",
  `    if (sum ? one : !one) s += "'";`,
  '  }',
  '  return s;',
  '}',
  'string canonical(int n, vector<int> ones) {',
  '  string sop, pos;',
  '  for (int x = 0; x < (1 << n); x++) {',
  '    bool f = count(ones.begin(), ones.end(), x);',
  '    if (f)',
  '      sop += (sop.empty() ? "" : " + ") + term(n, x, false);',
  '    else',
  '      pos += "(" + term(n, x, true) + ")";',
  '  }',
  '  if (sop.empty()) sop = "0";',
  '  if (pos.empty()) pos = "1";',
  '  return sop + "|" + pos;',
  '}',
] as const;
export const QM_CODE = [
  'struct Imp { int v, m; };',
  'bool covers(Imp p, int x) { return (x & ~p.m) == p.v; }',
  'vector<Imp> primes(vector<int> terms) {',
  '  set<pair<int,int>> cur, out;',
  '  for (int t : terms) cur.insert({t, 0});',
  '  while (!cur.empty()) {',
  '    set<pair<int,int>> next, used;',
  '    for (auto a : cur)',
  '      for (auto b : cur) {',
  '        int d = a.first ^ b.first;',
  '        if (a.second != b.second || !d || (d & (d - 1))) continue;',
  '        next.insert({a.first & b.first, a.second | d});',
  '        used.insert(a);',
  '        used.insert(b);',
  '      }',
  '    for (auto a : cur)',
  '      if (!used.count(a)) out.insert(a);',
  '    cur = next;',
  '  }',
  '  vector<Imp> r;',
  '  for (auto p : out) r.push_back({p.first, p.second});',
  '  return r;',
  '}',
  'vector<Imp> cover(vector<Imp> pr, vector<int> ones) {',
  '  int k = ones.size(), np = pr.size();',
  '  vector<Imp> pick;',
  '  vector<bool> done(k, false);',
  '  auto take = [&](Imp p) {',
  '    pick.push_back(p);',
  '    for (int i = 0; i < k; i++)',
  '      if (covers(p, ones[i])) done[i] = true;',
  '  };',
  '  for (int i = 0; i < k; i++) {',
  '    int cnt = 0;',
  '    Imp last{};',
  '    for (Imp p : pr)',
  '      if (covers(p, ones[i])) { cnt++; last = p; }',
  '    if (cnt == 1 && !done[i]) take(last);',
  '  }',
  '  while (true) {',
  '    int best = -1, bestN = 0;',
  '    for (int j = 0; j < np; j++) {',
  '      int n = 0;',
  '      for (int i = 0; i < k; i++)',
  '        if (!done[i] && covers(pr[j], ones[i])) n++;',
  '      if (n > bestN) { bestN = n; best = j; }',
  '    }',
  '    if (best < 0) return pick;',
  '    take(pr[best]);',
  '  }',
  '}',
] as const;
export const KMAP_CODE = [
  'int gray(int i) { return i ^ (i >> 1); }',
  '// the cell in row r and column c holds this minterm',
  'int minterm(int r, int c, int colBits) {',
  '  return (gray(r) << colBits) | gray(c);',
  '}',
  '// a group (implicant) is every cell x that matches v on the',
  '// bits where m has a 0, and anything where m has a 1',
  'bool inGroup(int v, int m, int x) { return (x & ~m) == v; }',
] as const;

const LETTERS = 'ABCD';
export interface Imp { v: number; m: number }
const key = (i: Imp) => `${i.v},${i.m}`;
export const pattern = (i: Imp, n: number) => Array.from({ length: n }, (_, k) => { const b = n - 1 - k; return (i.m >> b) & 1 ? '-' : (i.v >> b) & 1 ? '1' : '0'; }).join('');
export const termText = (i: Imp, n: number) => { const s = Array.from({ length: n }, (_, k) => { const b = n - 1 - k; return (i.m >> b) & 1 ? '' : `${LETTERS[k]}${(i.v >> b) & 1 ? '' : "'"}`; }).join(''); return s || '1'; };
const covers = (p: Imp, x: number) => (x & ~p.m) === p.v;
const bin = (x: number, n: number) => x.toString(2).padStart(n, '0');
const cmp = (a: Imp, b: Imp) => a.v - b.v || a.m - b.m;

/** The plain algorithm, written exactly like the C++ listing. Used by the tests and by the traces. */
export function qmPrimes(terms: number[]): Imp[] {
  let cur = new Map<string, Imp>(terms.map((t) => [key({ v: t, m: 0 }), { v: t, m: 0 }]));
  const out = new Map<string, Imp>();
  while (cur.size) {
    const next = new Map<string, Imp>(), used = new Set<string>();
    for (const a of cur.values()) for (const b of cur.values()) {
      const d = a.v ^ b.v;
      if (a.m !== b.m || !d || (d & (d - 1))) continue;
      const n: Imp = { v: a.v & b.v, m: a.m | d };
      next.set(key(n), n); used.add(key(a)); used.add(key(b));
    }
    for (const a of cur.values()) if (!used.has(key(a))) out.set(key(a), a);
    cur = next;
  }
  return [...out.values()].sort(cmp);
}
export function qmCover(pr: Imp[], ones: number[]): { pick: Imp[]; essential: Imp[] } {
  const pick: Imp[] = [], essential: Imp[] = [];
  const done = ones.map(() => false);
  const take = (p: Imp) => { pick.push(p); ones.forEach((x, i) => { if (covers(p, x)) done[i] = true; }); };
  ones.forEach((x, i) => { const hit = pr.filter((p) => covers(p, x)); if (hit.length === 1 && !done[i]) { essential.push(hit[0]); take(hit[0]); } });
  for (;;) {
    let best = -1, bestN = 0;
    pr.forEach((p, j) => { const n = ones.filter((x, i) => !done[i] && covers(p, x)).length; if (n > bestN) { bestN = n; best = j; } });
    if (best < 0) return { pick, essential };
    take(pr[best]);
  }
}

/* ------------------------------------------------------------------ canonical forms */
const prodTerm = (n: number, x: number) => Array.from({ length: n }, (_, i) => `${LETTERS[i]}${(x >> (n - 1 - i)) & 1 ? '' : "'"}`).join('');
const sumTerm = (n: number, x: number) => Array.from({ length: n }, (_, i) => `${LETTERS[i]}${(x >> (n - 1 - i)) & 1 ? "'" : ''}`).join(' + ');
export function traceCanon(n: number, ones: number[]): DTrace {
  const L = { prod: at(CANON_CODE, 'sop += ('), sum: at(CANON_CODE, 'pos += "("'), ret: at(CANON_CODE, 'return sop') };
  const rec = new Rec();
  const rows: string[][] = []; const sop: string[] = [], pos: string[] = [];
  const tbl = (hot: number[]): Table => ({ title: 'Truth table', head: ['#', ...LETTERS.slice(0, n).split(''), 'F', 'Term for this row'], rows: rows.map((r) => [...r]), hot });
  rec.snap(undefined, `F(${LETTERS.slice(0, n).split('').join(', ')}) is 1 for the minterms ${ones.length ? ones.join(', ') : '(none)'}`, `Every row of the truth table is numbered by reading A B C … as a binary number. Where F = 1, the row gives a product term (minterm): each variable appears as it is for a 1 and with a prime ′ for a 0. Where F = 0, the row gives a sum term (maxterm): the opposite way round. Adding all minterms gives the sum of products (SOP), multiplying all maxterms gives the product of sums (POS).`, { table: tbl([]) });
  for (let x = 0; x < 1 << n; x++) {
    const f = ones.includes(x);
    const t = f ? prodTerm(n, x) : `(${sumTerm(n, x)})`;
    (f ? sop : pos).push(f ? t : t);
    rows.push([String(x), ...bin(x, n).split(''), f ? '1' : '0', t]);
    rec.snap(f ? L.prod : L.sum, f ? `Row ${x} is 1: minterm ${t}` : `Row ${x} is 0: maxterm ${t}`, f ? `${bin(x, n)} → each 1 stays plain and each 0 gets a prime: ${t}. It is true for exactly this row.` : `${bin(x, n)} → each 0 stays plain and each 1 gets a prime, joined with +: ${t}. It is false for exactly this row.`, { table: tbl([x]) });
  }
  const sopT = sop.length ? sop.join(' + ') : '0', posT = pos.length ? pos.join('') : '1';
  rec.snap(L.ret, `SOP = ${sopT}`, `Sum of products: ${sopT}. Product of sums: ${posT}. Both describe the same function. They are long: the next topics shrink them.`, { table: tbl([]), facts: [{ label: 'Minterms', value: String(sop.length) }, { label: 'Maxterms', value: String(pos.length) }], end: true });
  return rec.done({ answer: `SOP: ${sopT}. POS: ${posT}.`, final: [sopT, posT], output: [] });
}

/* ------------------------------------------------------------------ Quine-McCluskey */
function checkTerms(n: number, ones: number[], dcs: number[]) {
  const max = (1 << n) - 1;
  [...ones, ...dcs].forEach((x) => { if (x > max) throw new RangeError(`Minterm ${x} is too big: with ${n} variables use 0 to ${max}`); });
  ones.forEach((x) => { if (dcs.includes(x)) throw new Error(`${x} is in both lists: a number is either a minterm or a don't care`); });
}
const expr = (pick: Imp[], n: number) => (pick.length ? [...pick].sort(cmp).map((p) => termText(p, n)).join(' + ') : '0');

export function traceQm(n: number, ones: number[], dcs: number[]): DTrace {
  checkTerms(n, ones, dcs);
  const L = { cur: at(QM_CODE, 'cur.insert({t, 0})'), comb: at(QM_CODE, 'next.insert('), prime: at(QM_CODE, 'out.insert(a);'), pick: at(QM_CODE, 'if (cnt == 1 && !done[i])'), greedy: at(QM_CODE, 'if (n > bestN)'), ret: at(QM_CODE, 'if (best < 0)') };
  const rec = new Rec();
  const terms = [...ones, ...dcs].sort((a, b) => a - b);
  if (!ones.length) {
    rec.snap(undefined, 'No minterms: F = 0', 'A function that is never 1 is the constant 0.', { end: true });
    return rec.done({ answer: 'F = 0', final: [], output: [] });
  }
  const ones1 = (x: number) => x.toString(2).split('1').length - 1;
  const startRows = [...terms].sort((a, b) => ones1(a) - ones1(b) || a - b).map((x) => [String(ones1(x)), String(x), bin(x, n), dcs.includes(x) ? "don't care" : 'minterm']);
  rec.snap(L.cur, `Start with ${plural(terms.length, 'term')}`, `Quine–McCluskey shrinks a Boolean function in two stages. Stage 1: repeatedly merge two terms that differ in one bit (the differing bit becomes a dash) until nothing merges. What cannot merge any more is a prime implicant. Stage 2: pick enough prime implicants to cover every minterm. Don't-care terms may be merged but need not be covered.`, { table: { title: 'Terms grouped by the number of ones', head: ['Ones', 'Number', 'Bits', 'Kind'], rows: startRows, hot: [] } });
  // stage 1, pass by pass
  let cur = new Map<string, Imp>(terms.map((t) => [key({ v: t, m: 0 }), { v: t, m: 0 }]));
  const prime = new Map<string, Imp>();
  let pass = 0;
  while (cur.size) {
    pass++;
    const next = new Map<string, Imp>(), used = new Set<string>(), made: string[] = [];
    for (const a of cur.values()) for (const b of cur.values()) {
      const d = a.v ^ b.v;
      if (a.m !== b.m || !d || (d & (d - 1))) continue;
      const nn: Imp = { v: a.v & b.v, m: a.m | d };
      if (!next.has(key(nn))) made.push(`${pattern(a, n)} + ${pattern(b, n)} → ${pattern(nn, n)}`);
      next.set(key(nn), nn); used.add(key(a)); used.add(key(b));
    }
    const left = [...cur.values()].filter((a) => !used.has(key(a))).sort(cmp);
    left.forEach((a) => prime.set(key(a), a));
    const rows = [...cur.values()].sort(cmp).map((a) => [pattern(a, n), used.has(key(a)) ? 'merged ✓' : 'prime']);
    rec.snap(L.comb, made.length ? `Pass ${pass}: ${plural(made.length, 'merge')}` : `Pass ${pass}: nothing merges`, made.length ? `Two terms merge when they have the same dashes and differ in exactly one bit: ${made.slice(0, 4).join('; ')}${made.length > 4 ? '; …' : ''}. The new terms (${[...next.values()].sort(cmp).map((a) => pattern(a, n)).join(', ')}) go to the next pass.` : `No two terms differ in exactly one bit, so this is the end of stage 1.`, { table: { title: `Pass ${pass}: terms before merging`, head: ['Term', 'Result'], rows, hot: [] } });
    if (left.length) rec.snap(L.prime, `Prime implicants found: ${left.map((a) => pattern(a, n)).join(', ')}`, `Terms that could not merge with any other are prime implicants: no bigger group contains them.`, { output: [...prime.values()].sort(cmp).map((a) => pattern(a, n)) });
    cur = next;
  }
  const pr = [...prime.values()].sort(cmp);
  const chart: Table = { title: 'Which prime implicant covers which minterm', head: ['Prime', 'Term', ...ones.map(String)], rows: pr.map((p) => [pattern(p, n), termText(p, n), ...ones.map((x) => (covers(p, x) ? 'X' : ''))]), hot: [] };
  rec.snap(L.pick, `${plural(pr.length, 'prime implicant')}`, `Stage 2: the chart shows an X where a prime implicant covers a minterm (don't cares are not listed, they need no cover). A minterm with a single X in its column forces that prime implicant: it is essential.`, { table: chart });
  const { pick, essential } = qmCover(pr, ones);
  const covered = new Set<number>();
  const ess = [...new Map(essential.map((e) => [key(e), e])).values()];
  ess.forEach((e) => ones.forEach((x) => { if (covers(e, x)) covered.add(x); }));
  rec.snap(L.pick, ess.length ? `Essential: ${ess.map((e) => pattern(e, n)).join(', ')}` : 'No essential prime implicants', ess.length ? `${ess.map((e) => `${termText(e, n)} (${pattern(e, n)})`).join(', ')} must be in the answer because some minterm has no other cover. They cover ${[...covered].sort((a, b) => a - b).join(', ') || 'nothing yet'}.` : 'Every minterm is covered by at least two prime implicants, so we pick greedily.', { table: { ...chart, hot: pr.map((p, i) => (ess.some((e) => key(e) === key(p)) ? i : -1)).filter((i) => i >= 0) }, output: ess.map((e) => pattern(e, n)) });
  pick.slice(ess.length).forEach((p) => rec.snap(L.greedy, `Add ${pattern(p, n)} (${termText(p, n)})`, `Of the prime implicants left, this one covers the most minterms that are still uncovered, so it is taken next.`, { table: { ...chart, hot: [pr.findIndex((q) => key(q) === key(p))] }, output: pick.map((e) => pattern(e, n)) }));
  const e = expr(pick, n);
  rec.snap(L.ret, `F = ${e}`, `${plural(pick.length, 'term')} cover every minterm. The original function had ${plural(ones.length, 'minterm')} with ${n} letters each; the answer ${e} is much shorter. (A greedy pick is not always the very shortest possible answer, but it is always a correct one.)`, { table: chart, facts: [{ label: 'Terms', value: String(pick.length) }], output: pick.map((p) => pattern(p, n)), end: true });
  return rec.done({ answer: `F = ${e}`, final: pick.map((p) => pattern(p, n)).sort(), output: [] });
}

/* ------------------------------------------------------------------ Karnaugh map */
export function mapLayout(n: number): { rowBits: number; colBits: number; rowLabels: string[]; colLabels: string[]; cell: (r: number, c: number) => number } {
  const rowBits = Math.floor(n / 2), colBits = n - rowBits;
  const g = (i: number) => i ^ (i >> 1);
  const rows = 1 << rowBits, cols = 1 << colBits;
  return { rowBits, colBits, rowLabels: Array.from({ length: rows }, (_, r) => bin(g(r), rowBits)), colLabels: Array.from({ length: cols }, (_, c) => bin(g(c), colBits)), cell: (r, c) => (g(r) << colBits) | g(c) };
}
export function traceKmap(n: number, ones: number[], dcs: number[]): DTrace {
  checkTerms(n, ones, dcs);
  const L = { cell: at(KMAP_CODE, 'return (gray(r)'), group: at(KMAP_CODE, 'bool inGroup') };
  const lay = mapLayout(n), rows = 1 << lay.rowBits, cols = 1 << lay.colBits;
  const rec = new Rec();
  const val = (x: number) => (ones.includes(x) ? '1' : dcs.includes(x) ? 'X' : '0');
  const rowVars = LETTERS.slice(0, lay.rowBits), colVars = LETTERS.slice(lay.rowBits, n);
  const view = (hot: Set<number>, done: Set<number> = new Set()) => [
    strip(`${rowVars} \\ ${colVars} (columns, in Gray order)`, lay.colLabels, Object.fromEntries(lay.colLabels.map((_, i) => [i, 'dim' as CellTone]))),
    ...Array.from({ length: rows }, (_, r) => strip(`${rowVars} = ${lay.rowLabels[r]}`, Array.from({ length: cols }, (_, c) => val(lay.cell(r, c))), Object.fromEntries(Array.from({ length: cols }, (_, c) => { const x = lay.cell(r, c); return [c, (hot.has(x) ? 'active' : done.has(x) ? 'done' : 'default') as CellTone]; })))),
  ];
  rec.snap(L.cell, `Karnaugh map of ${plural(ones.length, 'minterm')}`, `A Karnaugh map is the truth table folded into a grid. Rows and columns are numbered in Gray order (00, 01, 11, 10), so neighbouring cells differ in exactly one variable, and so do cells on opposite edges (the map wraps around). A group of 1s (or X's) of size 1, 2, 4, 8 or 16 that forms a rectangle drops the variables that change inside it.`, { strips: view(new Set()) });
  if (!ones.length) { rec.snap(undefined, 'No 1s: F = 0', 'There is nothing to group.', { strips: view(new Set()), end: true }); return rec.done({ answer: 'F = 0', final: [], output: [] }); }
  const pr = qmPrimes([...ones, ...dcs]);
  const { pick } = qmCover(pr, ones);
  const done = new Set<number>(); const out: string[] = [];
  pick.forEach((p) => {
    const cells = [...Array(1 << n).keys()].filter((x) => covers(p, x));
    const dropped = LETTERS.slice(0, n).split('').filter((_, k) => (p.m >> (n - 1 - k)) & 1);
    rec.snap(L.group, `Group of ${cells.length}: ${termText(p, n)}`, `The highlighted cells (minterms ${cells.join(', ')}) form one group of ${cells.length}. ${dropped.length ? `${dropped.join(', ')} change${dropped.length === 1 ? 's' : ''} inside the group, so ${dropped.length === 1 ? 'it drops' : 'they drop'} out.` : 'No variable changes inside the group.'} What stays is ${termText(p, n)}.${cells.some((x) => dcs.includes(x)) ? " Cells marked X are don't cares: they may be used to make a group bigger." : ''}`, { strips: view(new Set(cells), done), output: [...out, termText(p, n)] });
    cells.forEach((x) => done.add(x)); out.push(termText(p, n));
  });
  const e = expr(pick, n);
  rec.snap(undefined, `F = ${e}`, `Every 1 is inside at least one group. Adding the group terms gives F = ${e}.`, { strips: view(new Set(), done), output: out, end: true });
  return rec.done({ answer: `F = ${e}`, final: pick.map((p) => pattern(p, n)).sort(), output: [] });
}

/* ------------------------------------------------------------------ registry */
const VARS = { label: 'Variables', hint: 'from 2 to 4 (A, B, C, D)' };
const MIN = { label: 'Minterms', hint: 'the rows where F = 1, as numbers, for example 1 3 5 7', maxLength: 60 };
const DC = { label: "Don't cares", hint: 'optional rows that may be 0 or 1', maxLength: 60 };
const getN = (v: readonly string[]) => num(v[0], 'Variables', 2, 4);
const getTerms = (v: readonly string[], n: number) => ({ ones: list(v[1], 'Minterms', 0, 16, 0, (1 << n) - 1, true), dcs: list(v[2] ?? '', "Don't cares", 0, 16, 0, (1 << n) - 1, true) });
export const BOOLEAN: MethodInfo[] = [
  { id: 'canon', name: 'Minterms and maxterms', code: CANON_CODE, time: 'O(2ⁿ · n)', fields: [VARS, MIN],
    examples: [{ label: 'Two variables', values: ['2', '1 2'] }, { label: 'XOR of 3', values: ['3', '1 2 4 7'] }, { label: 'Majority of 3', values: ['3', '3 5 6 7'] }, { label: 'Always 1', values: ['2', '0 1 2 3'] }],
    summary: 'Turn a truth table into the long standard formulas: sum of products and product of sums.', rule: 'Minterm = product of all variables, plain for 1 and primed for 0. Maxterm = sum of all variables, plain for 0 and primed for 1. F = sum of its minterms = product of its maxterms.', shortcut: 'The minterm numbers of F and its maxterm numbers together are all of 0 to 2ⁿ − 1.', mistake: 'Mixing up the rule for maxterms. For a row where F = 0, a 1 in the row becomes a primed variable.',
    run: (v) => { const n = getN(v); return traceCanon(n, list(v[1], 'Minterms', 0, 16, 0, (1 << n) - 1, true)); } },
  { id: 'qm', name: 'Quine–McCluskey', code: QM_CODE, time: 'exponential in the worst case', fields: [VARS, MIN, DC],
    examples: [{ label: 'Classic 4 variables', values: ['4', '0 1 2 5 6 7 8 9 10 14', ''] }, { label: 'With don\'t cares', values: ['4', '4 8 10 11 12 15', '9 14'] }, { label: 'Three variables', values: ['3', '0 1 2 5 6 7', ''] }, { label: 'Simplifies to one letter', values: ['3', '4 5 6 7', ''] }],
    summary: 'Shrink a Boolean function by merging terms that differ in one bit, then choose the fewest prime implicants that cover every 1.', rule: 'Merge two terms differing in exactly one bit and put a dash there. Repeat until nothing merges. Terms that never merged are prime implicants. Pick the essential ones, then cover the rest.', shortcut: "Don't cares help merging but never need to be covered.", mistake: 'Merging terms with the dashes in different places. They must have dashes in the same positions.',
    run: (v) => { const n = getN(v); const { ones, dcs } = getTerms(v, n); return traceQm(n, ones, dcs); } },
  { id: 'kmap', name: 'Karnaugh map', code: KMAP_CODE, time: 'O(2ⁿ) cells', fields: [VARS, MIN, DC],
    examples: [{ label: '4 variables', values: ['4', '0 1 2 5 6 7 8 9 10 14', ''] }, { label: "With don't cares", values: ['4', '4 8 10 11 12 15', '9 14'] }, { label: '3 variables', values: ['3', '1 3 5 7', ''] }, { label: 'Wrap-around group', values: ['4', '0 2 8 10', ''] }],
    summary: 'Draw the truth table as a grid in Gray order and read the simplest formula from groups of 1s.', rule: 'Group neighbouring 1s into rectangles of 1, 2, 4, 8 or 16 cells (wrapping around the edges). In a group, a variable that changes drops out; the others stay.', shortcut: 'Bigger groups give shorter terms. Use don\'t cares only to make a group bigger.', mistake: 'Grouping cells in a plain binary order. The labels must be in Gray order (00, 01, 11, 10).',
    run: (v) => { const n = getN(v); const { ones, dcs } = getTerms(v, n); return traceKmap(n, ones, dcs); } },
];
