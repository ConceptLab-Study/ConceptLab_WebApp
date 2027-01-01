import { Rec, at, num, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

export const FF_CODE = [
  'int nextQ(char type, int q, int a, int b) {',
  '  switch (type) {',
  '    case \'D\': return a;',
  '    case \'T\': return a ? !q : q;',
  '    case \'J\': return a ? (b ? !q : 1) : (b ? 0 : q);',
  '    case \'S\': return a ? 1 : (b ? 0 : q);',
  '  }',
  '  return q;',
  '}',
  'string run(char type, int q, vector<pair<int,int>> in) {',
  '  string out;',
  '  for (auto [a, b] : in) {',
  '    q = nextQ(type, q, a, b);',
  "    out += char('0' + q);",
  '  }',
  '  return out;',
  '}',
] as const;
export const COUNTER_CODE = [
  'int nextState(int s, int mod, bool up) {',
  '  return up ? (s + 1) % mod : (s + mod - 1) % mod;',
  '}',
  'vector<int> count(int s, int mod, bool up, int pulses) {',
  '  vector<int> seq = {s};',
  '  for (int i = 0; i < pulses; i++) {',
  '    s = nextState(s, mod, up);',
  '    seq.push_back(s);',
  '  }',
  '  return seq;',
  '}',
] as const;
export const DETECT_CODE = [
  'vector<array<int,2>> build(string p) {',
  '  int m = p.size();',
  '  vector<array<int,2>> t(m + 1);',
  '  for (int s = 0; s <= m; s++)',
  '    for (int c = 0; c < 2; c++) {',
  "      string w = p.substr(0, s) + char('0' + c);",
  '      int k = min((int)w.size(), m);',
  '      while (k > 0 && w.substr(w.size() - k) != p.substr(0, k))',
  '        k--;',
  '      t[s][c] = k;',
  '    }',
  '  return t;',
  '}',
  'string run(string p, string in) {',
  '  auto t = build(p);',
  '  int s = 0;',
  '  string out;',
  '  for (char ch : in) {',
  "    s = t[s][ch - '0'];",
  "    out += s == (int)p.size() ? '1' : '0';",
  '  }',
  '  return out;',
  '}',
] as const;

/* ------------------------------------------------------------------ flip-flops */
export type FfType = 'D' | 'T' | 'JK' | 'SR';
export const nextQ = (type: FfType, q: number, a: number, b: number): number =>
  type === 'D' ? a : type === 'T' ? (a ? 1 - q : q) : type === 'JK' ? (a ? (b ? 1 - q : 1) : b ? 0 : q) : a ? 1 : b ? 0 : q;

export function traceFlipFlop(type: FfType, q0: number, ins: [number, number][]): DTrace {
  const L = { next: at(FF_CODE, 'q = nextQ('), out: at(FF_CODE, 'out += char'), ret: at(FF_CODE, 'return out;') };
  const names: Record<FfType, [string, string]> = { D: ['D', ''], T: ['T', ''], JK: ['J', 'K'], SR: ['S', 'R'] };
  const [na, nb] = names[type];
  const rec = new Rec();
  const rows: string[][] = []; const qs: string[] = [];
  const tbl = (hot: number[]): Table => ({ title: 'One row for every clock pulse', head: type === 'D' || type === 'T' ? ['Clock', na, 'Q before', 'Q after'] : ['Clock', na, nb, 'Q before', 'Q after'], rows: rows.map((r) => [...r]), hot });
  const RULE: Record<FfType, string> = {
    D: 'A D flip-flop copies its input D into Q on every clock pulse: Q becomes D.',
    T: 'A T flip-flop toggles when T = 1 (Q flips) and holds when T = 0.',
    JK: 'A JK flip-flop: J=1 K=0 sets Q to 1, J=0 K=1 resets Q to 0, J=0 K=0 holds, J=1 K=1 toggles.',
    SR: 'An SR flip-flop: S=1 sets Q to 1, R=1 resets Q to 0, S=0 R=0 holds. S=1 together with R=1 is not allowed.',
  };
  rec.snap(undefined, `${type} flip-flop starting at Q = ${q0}`, `${RULE[type]} The output changes only at the clock pulse (the rising edge), not in between.`, { strips: [strip('Q now', [q0], { 0: 'active' })], table: tbl([]), facts: [{ label: 'Q', value: String(q0) }] });
  let q = q0;
  ins.forEach(([a, b], i) => {
    const nq = nextQ(type, q, a, b);
    const what = type === 'D' ? `D = ${a}, so Q becomes ${a}` : type === 'T' ? (a ? `T = 1, so Q toggles from ${q} to ${nq}` : `T = 0, so Q holds at ${q}`) : type === 'JK' ? `J = ${a}, K = ${b}: ${a && b ? `toggle, ${q} → ${nq}` : a ? 'set to 1' : b ? 'reset to 0' : `hold at ${q}`}` : `S = ${a}, R = ${b}: ${a ? 'set to 1' : b ? 'reset to 0' : `hold at ${q}`}`;
    rows.push(type === 'D' || type === 'T' ? [String(i + 1), String(a), String(q), String(nq)] : [String(i + 1), String(a), String(b), String(q), String(nq)]);
    qs.push(String(nq));
    rec.snap(L.next, `Pulse ${i + 1}: ${what}`, `Before the pulse Q = ${q}. After it Q = ${nq}.${nq === q ? ' Q did not change.' : ''}`, { strips: [strip('Q before', [q], { 0: 'dim' }), strip('Q after', [nq], { 0: (nq === q ? 'default' : 'done') as CellTone })], table: tbl([i]), output: [...qs], facts: [{ label: 'Q', value: String(nq) }] });
    q = nq;
  });
  rec.snap(L.ret, `Q sequence: ${qs.join(' ')}`, `After ${plural(ins.length, 'clock pulse')} the output went ${[q0, ...qs].join(' → ')}.`, { table: tbl([]), output: qs, end: true });
  return rec.done({ answer: `Q goes ${[q0, ...qs].join(' → ')}.`, final: [qs.join('')], output: [] });
}

/* ------------------------------------------------------------------ counter */
export function traceCounter(bits: number, mod: number, up: boolean, start: number, pulses: number): DTrace {
  if (mod < 2 || mod > 2 ** bits) throw new RangeError(`Modulus: with ${bits} bits use a number from 2 to ${2 ** bits}`);
  if (start < 0 || start >= mod) throw new RangeError(`Start: use a number from 0 to ${mod - 1}`);
  const L = { next: at(COUNTER_CODE, 's = nextState('), push: at(COUNTER_CODE, 'seq.push_back(s);'), ret: at(COUNTER_CODE, 'return seq;') };
  const rec = new Rec();
  const rows: string[][] = []; const seq: number[] = [];
  const b = (s: number) => s.toString(2).padStart(bits, '0');
  const tbl = (hot: number[]): Table => ({ title: 'State after each clock pulse', head: ['Pulse', 'Binary', 'Decimal'], rows: rows.map((r) => [...r]), hot });
  seq.push(start); rows.push(['0', b(start), String(start)]);
  rec.snap(undefined, `A ${bits}-bit ${up ? 'up' : 'down'} counter, modulus ${mod}, starting at ${start}`, `A counter is a row of ${bits} flip-flops whose outputs, read as a binary number, step ${up ? 'up' : 'down'} by 1 on every clock pulse. A modulus ${mod} counter wraps ${up ? `from ${mod - 1} back to 0` : `from 0 round to ${mod - 1}`}. In a binary ${up ? 'up' : 'down'} counter, bit i toggles when all lower bits are ${up ? '1' : '0'}.`, { strips: [strip('Counter bits (left = most significant)', [...b(start)])], table: tbl([0]), facts: [{ label: 'State', value: `${b(start)} = ${start}` }] });
  let s = start;
  for (let i = 1; i <= pulses; i++) {
    const old = s; s = up ? (s + 1) % mod : (s + mod - 1) % mod;
    seq.push(s); rows.push([String(i), b(s), String(s)]);
    const wrapped = up ? old === mod - 1 : old === 0;
    const toggled = [...b(old)].map((c, k) => (c !== b(s)[k] ? k : -1)).filter((k) => k >= 0);
    rec.snap(L.next, `Pulse ${i}: ${old} → ${s}`, `${wrapped ? `The counter wraps around (${old} → ${s}). ` : ''}${b(old)} → ${b(s)}: ${toggled.length ? `${plural(toggled.length, 'bit')} flipped (${toggled.map((k) => `bit ${bits - 1 - k}`).join(', ')})` : 'no bit changed'}. ${!wrapped || mod === 2 ** bits ? `The lowest bit always toggles; each higher bit toggles when all the bits below it were ${up ? '1' : '0'}.` : `Because the modulus ${mod} is not a power of two, extra logic resets the counter at ${mod}.`}`, { strips: [strip('Counter bits (left = most significant)', [...b(s)], Object.fromEntries(toggled.map((k) => [k, 'active' as CellTone])))], table: tbl([rows.length - 1]), output: seq.map(String), facts: [{ label: 'State', value: `${b(s)} = ${s}` }] });
  }
  rec.snap(L.ret, `${plural(seq.length, 'state')} listed`, `Sequence: ${seq.join(', ')}.${pulses >= mod ? ` It repeats every ${mod} pulses.` : ''}`, { table: tbl([]), output: seq.map(String), end: true });
  return rec.done({ answer: `${up ? 'Up' : 'Down'} counter, modulus ${mod}: ${seq.join(', ')}.`, final: seq.map(String), output: [] });
}

/* ------------------------------------------------------------------ sequence detector */
export function detectorTable(p: string): number[][] {
  const m = p.length;
  const t: number[][] = Array.from({ length: m + 1 }, () => [0, 0]);
  for (let s = 0; s <= m; s++) for (let c = 0; c < 2; c++) {
    const w = p.slice(0, s) + String(c);
    let k = Math.min(w.length, m);
    while (k > 0 && w.slice(w.length - k) !== p.slice(0, k)) k--;
    t[s][c] = k;
  }
  return t;
}
export function traceDetector(p: string, input: string): DTrace {
  const L = { next: at(DETECT_CODE, 's = t[s][ch'), out: at(DETECT_CODE, 'out += s =='), build: at(DETECT_CODE, 't[s][c] = k;'), ret: at(DETECT_CODE, 'return out;') };
  const m = p.length, t = detectorTable(p);
  const rec = new Rec();
  const stateName = (s: number) => `S${s}${s ? ` (${p.slice(0, s)})` : ' (nothing)'}`;
  const tt: Table = { title: 'State table: next state for input 0 and input 1', head: ['State', 'Seen so far', 'Input 0', 'Input 1', 'Output'], rows: t.map((r, s) => [`S${s}`, s ? p.slice(0, s) : '–', `S${r[0]}`, `S${r[1]}`, s === m ? '1' : '0']), hot: [] };
  rec.snap(L.build, `Machine that detects ${p}`, `A finite state machine remembers how much of the pattern ${p} it has just seen. State S${'k'} means "the last k input bits match the first k bits of the pattern". Its output is 1 when it reaches S${m}. After a match it keeps going, so overlapping matches count too. The table shows where each input leads.`, { table: tt });
  let s = 0; const rows: string[][] = []; const outs: string[] = [];
  const rt = (hot: number[]): Table => ({ title: 'The run', head: ['Step', 'Input', 'From', 'To', 'Output'], rows: rows.map((r) => [...r]), hot });
  const bitsStrip = (i: number) => strip('Input bits', [...input], Object.fromEntries([...input].map((_, k) => [k, (k < i ? 'done' : k === i ? 'active' : 'default') as CellTone])));
  [...input].forEach((ch, i) => {
    const from = s; s = t[s][Number(ch)]; const o = s === m ? '1' : '0';
    outs.push(o); rows.push([String(i + 1), ch, `S${from}`, `S${s}`, o]);
    rec.snap(L.next, `Read ${ch}: S${from} → S${s}${o === '1' ? ', output 1' : ''}`, o === '1' ? `The last ${m} input bits are ${p}. The pattern was found, ending at input ${i + 1}. The state is S${m} (all of the pattern).` : `From ${stateName(from)} on input ${ch} the machine goes to ${stateName(s)}.`, { strips: [bitsStrip(i), strip('Output so far', outs, Object.fromEntries(outs.map((x, k) => [k, (x === '1' ? 'done' : 'default') as CellTone])))], table: rt([i]), facts: [{ label: 'State', value: `S${s}` }], output: [...outs] });
  });
  const hits = outs.filter((x) => x === '1').length;
  rec.snap(L.ret, `${`${hits} ${hits === 1 ? 'match' : 'matches'}`} found`, `Output: ${outs.join('')}. A 1 marks the input position where the pattern ${p} has just been completed.`, { strips: [bitsStrip(input.length), strip('Output', outs, Object.fromEntries(outs.map((x, k) => [k, (x === '1' ? 'done' : 'default') as CellTone])))], table: rt([]), end: true });
  return rec.done({ answer: `Output ${outs.join('')}: ${`${hits} ${hits === 1 ? 'match' : 'matches'}`} of ${p}.`, final: [outs.join('')], output: [] });
}

/* ------------------------------------------------------------------ registry */
const parseSeq = (text: string, pair: boolean, label: string): [number, number][] => {
  const parts = (text ?? '').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) throw new Error(`${label}: enter at least one input`);
  if (parts.length > 12) throw new RangeError(`${label}: enter at most 12 inputs`);
  return parts.map((p) => {
    if (pair ? !/^[01]{2}$/.test(p) : !/^[01]$/.test(p)) throw new Error(pair ? `${label}: write each input as two bits, like 10 (got "${p}")` : `${label}: use only 0 and 1 (got "${p}")`);
    return pair ? [Number(p[0]), Number(p[1])] as [number, number] : [Number(p), 0] as [number, number];
  });
};
export const SEQUENTIAL: MethodInfo[] = [
  { id: 'flipflop', name: 'Flip-flops', code: FF_CODE, time: 'O(pulses)', fields: [{ label: 'Type', hint: 'D, T, JK or SR', maxLength: 4 }, { label: 'Start Q', hint: '0 or 1' }, { label: 'Inputs', hint: 'one per clock pulse: bits for D and T, pairs like 10 for JK and SR (up to 12)', maxLength: 60 }],
    examples: [{ label: 'D copies its input', values: ['D', '0', '1 1 0 1 0'] }, { label: 'T toggles', values: ['T', '0', '1 1 0 1 1'] }, { label: 'JK with toggle', values: ['JK', '0', '10 00 11 11 01'] }, { label: 'SR set and reset', values: ['SR', '0', '10 00 01 00 10'] }],
    summary: 'Follow the output Q of a D, T, JK or SR flip-flop over a series of clock pulses.', rule: 'D: Q = D. T: toggle if T = 1. JK: 10 sets, 01 resets, 00 holds, 11 toggles. SR: 10 sets, 01 resets, 00 holds, 11 is forbidden.', shortcut: 'JK with J = K = T is a T flip-flop, and J = D, K = NOT D is a D flip-flop.', mistake: 'Letting Q change between pulses. A flip-flop only changes at the clock edge.',
    run: (v) => {
      const type = (v[0] ?? '').trim().toUpperCase() as FfType;
      if (!['D', 'T', 'JK', 'SR'].includes(type)) throw new Error('Type: write D, T, JK or SR');
      const ins = parseSeq(v[2], type === 'JK' || type === 'SR', 'Inputs');
      if (type === 'SR' && ins.some(([a, b]) => a && b)) throw new Error('Inputs: S = 1 with R = 1 is not allowed for an SR flip-flop');
      return traceFlipFlop(type, num(v[1], 'Start Q', 0, 1), ins);
    } },
  { id: 'counter', name: 'Counters', code: COUNTER_CODE, time: 'O(pulses)', fields: [{ label: 'Bits', hint: 'from 2 to 4' }, { label: 'Direction', hint: 'up or down', maxLength: 4 }, { label: 'Modulus', hint: 'from 2 up to 2 to the power of bits' }, { label: 'Start', hint: 'a state below the modulus' }, { label: 'Clock pulses', hint: 'from 1 to 20' }],
    examples: [{ label: '3-bit up', values: ['3', 'up', '8', '0', '10'] }, { label: '3-bit down', values: ['3', 'down', '8', '0', '9'] }, { label: 'Decade counter (mod 10)', values: ['4', 'up', '10', '0', '12'] }, { label: 'Mod 5 from 3', values: ['3', 'up', '5', '3', '8'] }],
    summary: 'Step a binary up or down counter, including counters that wrap early (modulus not a power of two).', rule: 'Next state = (s + 1) mod M going up, (s − 1) mod M going down. A bit toggles when all lower bits are 1 (up) or 0 (down).', shortcut: 'A ripple counter built from n flip-flops divides the clock frequency by 2ⁿ at its top bit.', mistake: 'Forgetting the reset logic for a modulus that is not a power of 2: the counter would run on to 2ⁿ − 1.',
    run: (v) => { const bits = num(v[0], 'Bits', 2, 4); const dir = (v[1] ?? '').trim().toLowerCase(); if (dir !== 'up' && dir !== 'down') throw new Error('Direction: write up or down'); return traceCounter(bits, num(v[2], 'Modulus', 2, 16), dir === 'up', num(v[3], 'Start', 0, 15), num(v[4], 'Clock pulses', 1, 20)); } },
  { id: 'detector', name: 'Sequence detector (state machine)', code: DETECT_CODE, time: 'O(length of input)', fields: [{ label: 'Pattern', hint: '2 to 4 bits, like 101', maxLength: 6 }, { label: 'Input bits', hint: 'up to 16 bits', maxLength: 30 }],
    examples: [{ label: 'Detect 101', values: ['101', '1 1 0 1 0 1 0 1'] }, { label: 'Detect 11', values: ['11', '0 1 1 1 0 1 1'] }, { label: 'Detect 1001', values: ['1001', '1 0 0 1 0 0 1 1'] }, { label: 'No match', values: ['110', '1 0 1 0 1 0'] }],
    summary: 'A state machine that outputs 1 whenever the last few input bits equal a chosen pattern, including overlapping matches.', rule: 'State k means the last k bits equal the first k bits of the pattern. On the next input, go to the longest prefix of the pattern that is a suffix of what was read.', shortcut: 'This is the same idea as the automaton in string matching (KMP, Aho–Corasick) with only two letters.', mistake: 'Restarting from state 0 after a match. Overlapping matches (101 in 10101) would be missed.',
    run: (v) => { const p = (v[0] ?? '').replace(/[\s,]+/g, ''); if (!/^[01]{2,4}$/.test(p)) throw new Error('Pattern: use 2 to 4 bits, for example 101'); const inp = (v[1] ?? '').replace(/[\s,]+/g, ''); if (!/^[01]{1,16}$/.test(inp)) throw new Error('Input bits: use 1 to 16 bits of 0 and 1'); return traceDetector(p, inp); } },
];
