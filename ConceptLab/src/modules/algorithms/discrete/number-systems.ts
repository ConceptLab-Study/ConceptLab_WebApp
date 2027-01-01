import { Rec, at, bitString, num, plural, strip, type CellTone, type DTrace, type MethodInfo } from './common';

export const BASE_CODE = [
  'string toBase(long long n, int b) {',
  '  if (n == 0) return "0";',
  '  string s;',
  '  while (n > 0) {',
  '    s += "0123456789ABCDEF"[n % b];',
  '    n /= b;',
  '  }',
  '  reverse(s.begin(), s.end());',
  '  return s;',
  '}',
] as const;
export const TWOS_CODE = [
  'string twos(int v, int bits) {',
  '  unsigned mask = (1u << bits) - 1;',
  '  unsigned u = v >= 0 ? v : ((~(unsigned)(-v) + 1) & mask);',
  '  string s;',
  '  for (int i = bits - 1; i >= 0; i--)',
  "    s += (u >> i & 1) ? '1' : '0';",
  '  return s;',
  '}',
] as const;
export const ADD_CODE = [
  'string addBits(string a, string b, bool &overflow) {',
  '  int n = a.size(), carry = 0, prev = 0;',
  "  string s(n, '0');",
  '  for (int i = n - 1; i >= 0; i--) {',
  "    int t = (a[i] - '0') + (b[i] - '0') + carry;",
  "    s[i] = '0' + t % 2;",
  '    prev = carry;',
  '    carry = t / 2;',
  '  }',
  '  overflow = (carry != prev);',
  '  return s;',
  '}',
] as const;
export const GRAY_CODE = [
  'vector<string> gray(int n) {',
  '  vector<string> out;',
  '  for (int i = 0; i < (1 << n); i++) {',
  '    int g = i ^ (i >> 1);',
  '    string s;',
  '    for (int b = n - 1; b >= 0; b--)',
  "      s += (g >> b & 1) ? '1' : '0';",
  '    out.push_back(s);',
  '  }',
  '  return out;',
  '}',
] as const;
export const HAMMING_CODE = [
  'string encode(string d) {',
  '  int c[8] = {0};',
  "  c[3] = d[0] - '0'; c[5] = d[1] - '0';",
  "  c[6] = d[2] - '0'; c[7] = d[3] - '0';",
  '  c[1] = c[3] ^ c[5] ^ c[7];',
  '  c[2] = c[3] ^ c[6] ^ c[7];',
  '  c[4] = c[5] ^ c[6] ^ c[7];',
  '  string s;',
  "  for (int i = 1; i <= 7; i++) s += char('0' + c[i]);",
  '  return s;',
  '}',
  'string decode(string r, int &syn) {',
  '  int c[8] = {0};',
  "  for (int i = 1; i <= 7; i++) c[i] = r[i - 1] - '0';",
  '  int s1 = c[1] ^ c[3] ^ c[5] ^ c[7];',
  '  int s2 = c[2] ^ c[3] ^ c[6] ^ c[7];',
  '  int s4 = c[4] ^ c[5] ^ c[6] ^ c[7];',
  '  syn = s1 + 2 * s2 + 4 * s4;',
  '  if (syn) c[syn] ^= 1;',
  '  string d;',
  "  d += char('0' + c[3]); d += char('0' + c[5]);",
  "  d += char('0' + c[6]); d += char('0' + c[7]);",
  '  return d;',
  '}',
] as const;

const DIGITS = '0123456789ABCDEF';
const NAME: Record<number, string> = { 2: 'binary', 8: 'octal', 10: 'decimal', 16: 'hexadecimal' };
const sub = (n: number) => String(n).split('').map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');

/* ------------------------------------------------------------------ base conversion */
export function traceBase(text: string, from: number, to: number): DTrace {
  const t = (text ?? '').trim().toUpperCase();
  if (!t) throw new Error('Number: enter a number to convert');
  if (t.length > 12) throw new RangeError('Number: use at most 12 digits');
  for (const ch of t) { const d = DIGITS.indexOf(ch); if (d < 0 || d >= from) throw new Error(`Number: "${ch}" is not a digit in base ${from} (digits go from 0 to ${DIGITS[from - 1]})`); }
  const L = { zero: at(BASE_CODE, 'if (n == 0)'), loop: at(BASE_CODE, 'while (n > 0)'), digit: at(BASE_CODE, 's += "0123'), div: at(BASE_CODE, 'n /= b;'), rev: at(BASE_CODE, 'reverse('), ret: at(BASE_CODE, 'return s;') };
  const rec = new Rec();
  const digits = [...t].map((c) => DIGITS.indexOf(c));
  let value = 0; const rows: string[][] = [];
  digits.forEach((d, i) => { const pos = digits.length - 1 - i; value += d * from ** pos; rows.push([t[i], String(pos), `${from}${pos > 1 ? `^${pos}` : ''} = ${from ** pos}`, String(d * from ** pos)]); });
  if (value > 4294967295) throw new RangeError('Number: the value is too big (keep it below 4,294,967,296)');
  const readTbl = { title: `Place values of ${t}${sub(from)}`, head: ['Digit', 'Position', 'Place value', 'Digit × place'], rows, hot: [] as number[] };
  rec.snap(undefined, `Convert ${t} (${NAME[from]}) to ${NAME[to]}`, `A number in base ${from} is a sum of digit × ${from}^position, counting positions from 0 on the right. First find the plain value, then rewrite it in base ${to} by dividing repeatedly by ${to} and collecting the remainders.`, { table: readTbl });
  rec.snap(undefined, `Value = ${rows.map((r) => r[3]).join(' + ')} = ${value}`, from === 10 ? `The number is already written in decimal, so its value is ${value}.` : `Adding the last column gives the decimal value ${value}.`, { table: readTbl, facts: [{ label: 'Value', value: String(value) }] });
  let n = value; const out: string[] = []; const divRows: string[][] = [];
  const dt = (hot: number[]) => ({ title: `Divide by ${to}, keep the remainders`, head: ['n', `n ÷ ${to}`, 'Remainder', 'Digit'], rows: divRows.map((r) => [...r]), hot });
  if (n === 0) rec.snap(L.zero, 'The value is 0, so the answer is 0', 'Zero is written 0 in every base.', { facts: [{ label: 'Result', value: '0' }], end: true });
  else {
    while (n > 0) {
      const r = n % to, q = Math.floor(n / to);
      out.push(DIGITS[r]); divRows.push([String(n), String(q), String(r), DIGITS[r]]);
      rec.snap(L.digit, `${n} ÷ ${to} = ${q} remainder ${r}${r > 9 ? ` (digit ${DIGITS[r]})` : ''}`, `The remainder ${r} is the next digit, starting from the right-hand end. Then continue with the quotient ${q}.`, { table: dt([divRows.length - 1]), output: [...out] });
      n = q;
      rec.snap(L.div, `n = ${n}`, n > 0 ? 'Not zero yet, so divide again.' : 'The quotient is 0, so there are no more digits.', { table: dt([divRows.length - 1]) });
    }
    rec.snap(L.rev, `Read the digits upwards: ${[...out].reverse().join('')}`, `The first remainder was the last digit, so the list is read from the bottom of the table to the top.`, { table: dt([]), output: [...out].reverse() });
  }
  const res = value === 0 ? '0' : [...out].reverse().join('');
  if (n === 0 && divRows.length) rec.snap(L.ret, `${t}${sub(from)} = ${res}${sub(to)}`, `Check: ${res} in base ${to} has the value ${value}.`, { table: dt([]), facts: [{ label: 'Value', value: String(value) }, { label: 'Result', value: res }], end: true });
  return rec.done({ answer: `${t} in base ${from} = ${res} in base ${to} (decimal value ${value}).`, final: [res], output: [] });
}

/* ------------------------------------------------------------------ two's complement */
const toBits = (u: number, bits: number) => Array.from({ length: bits }, (_, i) => (u >> (bits - 1 - i)) & 1).join('');
export function traceTwos(v: number, bits: number): DTrace {
  const lo = -(2 ** (bits - 1)), hi = 2 ** (bits - 1) - 1;
  if (v < lo || v > hi) throw new RangeError(`Value: with ${bits} bits use numbers from ${lo} to ${hi}`);
  const L = { mask: at(TWOS_CODE, 'unsigned mask'), calc: at(TWOS_CODE, 'unsigned u ='), loop: at(TWOS_CODE, 'for (int i'), ret: at(TWOS_CODE, 'return s;') };
  const rec = new Rec();
  const mask = (1 << bits) - 1;
  rec.snap(L.mask, `Write ${v} in ${bits} bits`, `Two's complement is how computers store negative whole numbers. With ${bits} bits the numbers from ${lo} to ${hi} fit. The left-most bit is the sign: 0 means zero or positive, 1 means negative.`, { strips: [strip('Number line', [lo, '…', -1, 0, 1, '…', hi], { 3: 'active' })] });
  let u: number;
  if (v >= 0) {
    u = v;
    rec.snap(L.calc, `${v} is not negative, so write it as plain binary`, `${v} = ${v.toString(2)}₂. Pad with zeros on the left to ${bits} bits: ${toBits(u, bits)}.`, { strips: [strip(`${v} in ${bits} bits`, [...toBits(u, bits)])], facts: [{ label: 'Result', value: toBits(u, bits) }] });
  } else {
    const mag = -v, magBits = toBits(mag, bits), inv = toBits(~mag & mask, bits);
    u = ((~mag + 1) & mask) >>> 0;
    rec.snap(L.calc, `Step 1: write ${mag} (without the minus) in ${bits} bits`, `${mag} = ${magBits}.`, { strips: [strip(`${mag} in ${bits} bits`, [...magBits])] });
    rec.snap(L.calc, `Step 2: flip every bit: ${inv}`, `Change each 0 to 1 and each 1 to 0. This is called the one's complement.`, { strips: [strip(`${mag} in ${bits} bits`, [...magBits], Object.fromEntries([...magBits].map((_, i) => [i, 'dim' as CellTone]))), strip('Flipped', [...inv], Object.fromEntries([...inv].map((_, i) => [i, 'active' as CellTone])))] });
    rec.snap(L.calc, `Step 3: add 1: ${toBits(u, bits)}`, `${inv} + 1 = ${toBits(u, bits)}. That is ${v} in two's complement.`, { strips: [strip('Flipped', [...inv]), strip(`${v} in two's complement`, [...toBits(u, bits)], Object.fromEntries([...toBits(u, bits)].map((_, i) => [i, 'done' as CellTone])))], facts: [{ label: 'Result', value: toBits(u, bits) }] });
  }
  const s = toBits(u, bits);
  const weights = [...s].map((b, i) => (i === 0 ? (b === '1' ? -(2 ** (bits - 1)) : 0) : b === '1' ? 2 ** (bits - 1 - i) : 0));
  rec.snap(L.ret, `${v} = ${s}`, `Check by reading it back: the left-most bit counts as −${2 ** (bits - 1)}, the others as normal. ${weights.filter((w) => w !== 0).join(' + ').replace(/\+ -/g, '− ') || '0'} = ${weights.reduce((a, b) => a + b, 0)}. As an unsigned number the same bits mean ${u}.`, { strips: [strip('Bit weights', weights.map((_, i) => (i === 0 ? `−${2 ** (bits - 1)}` : String(2 ** (bits - 1 - i)))), {}), strip(`${v}`, [...s], Object.fromEntries([...s].map((_, i) => [i, 'done' as CellTone])))], facts: [{ label: 'Bits', value: s }], end: true });
  return rec.done({ answer: `${v} in ${bits}-bit two's complement is ${s}.`, final: [s], output: [] });
}

/* ------------------------------------------------------------------ binary addition */
export function traceAdd(x: number, y: number, bits: number): DTrace {
  const lo = -(2 ** (bits - 1)), hi = 2 ** (bits - 1) - 1;
  for (const [nm, v] of [['First number', x], ['Second number', y]] as const) if (v < lo || v > hi) throw new RangeError(`${nm}: with ${bits} bits use numbers from ${lo} to ${hi}`);
  const L = { sum: at(ADD_CODE, 'int t ='), dig: at(ADD_CODE, "s[i] = '0'"), carry: at(ADD_CODE, 'carry = t / 2;'), ovf: at(ADD_CODE, 'overflow ='), ret: at(ADD_CODE, 'return s;') };
  const mask = (1 << bits) - 1;
  const a = toBits(x & mask, bits), b = toBits(y & mask, bits);
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]) => ({ title: 'Column by column, from the right', head: ['Bit', 'a', 'b', 'carry in', 'sum bit', 'carry out'], rows: rows.map((r) => [...r]), hot });
  rec.snap(undefined, `${x} + ${y} in ${bits} bits`, `In two's complement, ${x} is ${a} and ${y} is ${b}. Add them like decimal numbers, column by column from the right: 1 + 1 = 10, so the sum bit is 0 and 1 is carried. The same adder works for positive and negative numbers.`, { strips: [strip(`${x}`, [...a]), strip(`${y}`, [...b])], table: tbl([]) });
  let carry = 0, prev = 0; const s: string[] = new Array<string>(bits).fill('0');
  for (let i = bits - 1; i >= 0; i--) {
    const t = Number(a[i]) + Number(b[i]) + carry;
    s[i] = String(t % 2); prev = carry; const cin = carry; carry = Math.floor(t / 2);
    rows.push([String(bits - 1 - i), a[i], b[i], String(cin), s[i], String(carry)]);
    rec.snap(L.carry, `Bit ${bits - 1 - i}: ${a[i]} + ${b[i]} + ${cin} = ${t}, write ${s[i]}, carry ${carry}`, `${a[i]} + ${b[i]} + carry ${cin} = ${t} = ${t.toString(2)}₂. The right bit ${s[i]} goes into the answer and ${carry} is carried to the next column.`, { strips: [strip(`${x}`, [...a], { [i]: 'active' }), strip(`${y}`, [...b], { [i]: 'active' }), strip('Sum so far', s.map((c, k) => (k >= i ? c : '·')), { [i]: 'done' })], table: tbl([rows.length - 1]) });
  }
  const overflow = carry !== prev;
  const val = parseInt(s.join(''), 2); const signed = val > hi ? val - 2 ** bits : val;
  rec.snap(L.ovf, overflow ? 'Overflow!' : 'No overflow', overflow ? `The carry into the left-most bit (${prev}) is different from the carry out of it (${carry}). That means the true answer ${x + y} does not fit in ${bits} bits (range ${lo} to ${hi}), so the bits show ${signed}, which is wrong.` : `The carry into the left-most bit (${prev}) equals the carry out of it (${carry}), so the result fits. A carry out of the last column alone is not an error.`, { strips: [strip('Result', s, Object.fromEntries(s.map((_, k) => [k, (overflow ? 'bad' : 'done') as CellTone])))], table: tbl([]) });
  rec.snap(L.ret, `${s.join('')} = ${signed}`, overflow ? `The stored result is ${signed}, but ${x} + ${y} = ${x + y}.` : `${s.join('')} reads as ${signed}, which equals ${x} + ${y}.`, { facts: [{ label: 'Result', value: s.join('') }, { label: 'Overflow', value: overflow ? 'yes' : 'no' }], end: true });
  return rec.done({ answer: overflow ? `${x} + ${y} overflows in ${bits} bits: the bits ${s.join('')} read as ${signed}.` : `${x} + ${y} = ${signed} (${s.join('')}). No overflow.`, final: [s.join(''), overflow ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------------ Gray code */
export function traceGray(n: number): DTrace {
  const L = { g: at(GRAY_CODE, 'int g ='), push: at(GRAY_CODE, 'out.push_back(s);'), ret: at(GRAY_CODE, 'return out;') };
  const rec = new Rec();
  const rows: string[][] = []; const all: string[] = [];
  const tbl = (hot: number[]) => ({ title: 'Binary and Gray code side by side', head: ['Number', 'Binary', 'Gray', 'Bits changed'], rows: rows.map((r) => [...r]), hot });
  rec.snap(undefined, `Gray code with ${plural(n, 'bit')}`, `In Gray code, neighbouring numbers differ in exactly one bit. That avoids glitches in rotary encoders and is the order used on a Karnaugh map. Rule: gray = i XOR (i shifted right by one).`, { table: tbl([]) });
  for (let i = 0; i < 1 << n; i++) {
    const g = i ^ (i >> 1), gs = g.toString(2).padStart(n, '0'), bs = i.toString(2).padStart(n, '0');
    const diff = i === 0 ? '–' : String([...gs].filter((c, k) => c !== all[i - 1][k]).length);
    all.push(gs); rows.push([String(i), bs, gs, diff]);
    rec.snap(L.g, `${i}: ${bs} XOR ${(i >> 1).toString(2).padStart(n, '0')} = ${gs}`, i === 0 ? `Zero is all zeros in both.` : `${bs} XOR (${bs} shifted right = ${(i >> 1).toString(2).padStart(n, '0')}) gives ${gs}, one bit different from the row above (${all[i - 1]}).`, { table: tbl([i]), output: [...all] });
  }
  rec.snap(L.ret, `${plural(1 << n, 'code')} listed`, `Every step changes one bit, and the last code ${all[all.length - 1]} also differs from the first (${all[0]}) in one bit, so the list is a loop.`, { table: tbl([]), end: true });
  return rec.done({ answer: `${n}-bit Gray code: ${all.join(', ')}`, final: all, output: [] });
}

/* ------------------------------------------------------------------ Hamming (7,4) */
const ROLE = ['p1', 'p2', 'd1', 'p4', 'd2', 'd3', 'd4'];
export function traceHamming(data: string, flip: number): DTrace {
  const L = { enc: at(HAMMING_CODE, 'c[1] = c[3]'), p2: at(HAMMING_CODE, 'c[2] = c[3]'), p4: at(HAMMING_CODE, 'c[4] = c[5]'), s1: at(HAMMING_CODE, 'int s1 ='), syn: at(HAMMING_CODE, 'syn = s1'), fix: at(HAMMING_CODE, 'if (syn)'), ret: at(HAMMING_CODE, 'return d;') };
  const c: number[] = new Array<number>(8).fill(0);
  [c[3], c[5], c[6], c[7]] = [...data].map(Number);
  const rec = new Rec();
  const word = (hot: Record<number, CellTone> = {}, label = 'Code word') => strip(label, c.slice(1).map(String), hot, Object.fromEntries(ROLE.map((r, i) => [i, r])));
  rec.snap(undefined, `Protect the data bits ${data} with a Hamming (7,4) code`, `Four data bits d1 d2 d3 d4 are placed at positions 3, 5, 6, 7. Three check bits p1, p2, p4 sit at positions 1, 2, 4 (the powers of 2). Each check bit makes the number of 1s in its group even, so a single flipped bit can be located and repaired.`, { strips: [word({ 2: 'active', 4: 'active', 5: 'active', 6: 'active' })] });
  c[1] = c[3] ^ c[5] ^ c[7];
  rec.snap(L.enc, `p1 = d1 XOR d2 XOR d4 = ${c[1]}`, `p1 checks positions 1, 3, 5, 7 (the positions with the lowest bit set). ${c[3]} XOR ${c[5]} XOR ${c[7]} = ${c[1]}.`, { strips: [word({ 0: 'done', 2: 'active', 4: 'active', 6: 'active' })] });
  c[2] = c[3] ^ c[6] ^ c[7];
  rec.snap(L.p2, `p2 = d1 XOR d3 XOR d4 = ${c[2]}`, `p2 checks positions 2, 3, 6, 7. ${c[3]} XOR ${c[6]} XOR ${c[7]} = ${c[2]}.`, { strips: [word({ 1: 'done', 2: 'active', 5: 'active', 6: 'active' })] });
  c[4] = c[5] ^ c[6] ^ c[7];
  rec.snap(L.p4, `p4 = d2 XOR d3 XOR d4 = ${c[4]}`, `p4 checks positions 4, 5, 6, 7. ${c[5]} XOR ${c[6]} XOR ${c[7]} = ${c[4]}.`, { strips: [word({ 3: 'done', 4: 'active', 5: 'active', 6: 'active' })] });
  const sent = c.slice(1).join('');
  rec.snap(undefined, `Code word sent: ${sent}`, `The seven bits are sent or stored together.`, { strips: [word({}, 'Code word sent')], facts: [{ label: 'Sent', value: sent }] });
  if (flip) c[flip] ^= 1;
  const recv = c.slice(1).join('');
  rec.snap(undefined, flip ? `Noise flips bit ${flip}: received ${recv}` : `Nothing goes wrong: received ${recv}`, flip ? `Position ${flip} (${ROLE[flip - 1]}) changed from ${1 - c[flip]} to ${c[flip]}. The receiver does not know this yet.` : 'The word arrives unchanged.', { strips: [word(flip ? { [flip - 1]: 'bad' } : {}, 'Received')], facts: [{ label: 'Received', value: recv }] });
  const s1 = c[1] ^ c[3] ^ c[5] ^ c[7], s2 = c[2] ^ c[3] ^ c[6] ^ c[7], s4 = c[4] ^ c[5] ^ c[6] ^ c[7];
  const syn = s1 + 2 * s2 + 4 * s4;
  rec.snap(L.s1, `Checks: s1 = ${s1}, s2 = ${s2}, s4 = ${s4}`, `The receiver repeats each group check including the check bit. A group that still has an even number of 1s gives 0; an odd number gives 1.`, { strips: [word()], facts: [{ label: 's1 s2 s4', value: `${s1} ${s2} ${s4}` }] });
  rec.snap(L.syn, syn ? `Syndrome = ${s1} + 2×${s2} + 4×${s4} = ${syn}` : 'Syndrome = 0: no error found', syn ? `Read as a binary number (s4 s2 s1 = ${s4}${s2}${s1}), the syndrome is the position of the wrong bit: position ${syn}.` : 'All three checks are fine, so no single-bit error happened.', { strips: [word(syn ? { [syn - 1]: 'bad' } : {})], facts: [{ label: 'Syndrome', value: String(syn) }] });
  if (syn) c[syn] ^= 1;
  rec.snap(L.fix, syn ? `Flip bit ${syn} back` : 'Nothing to repair', syn ? `Position ${syn} is flipped again, which restores the sent code word ${c.slice(1).join('')}.` : 'The word is used as it is.', { strips: [word(syn ? { [syn - 1]: 'done' } : {}, 'Repaired')] });
  const out = `${c[3]}${c[5]}${c[6]}${c[7]}`;
  rec.snap(L.ret, `Data bits: ${out}`, out === data ? `The data bits d1 d2 d3 d4 are ${out}, the same as the original ${data}.` : `The data bits are ${out}.`, { strips: [word({ 2: 'done', 4: 'done', 5: 'done', 6: 'done' }, 'Repaired')], facts: [{ label: 'Data', value: out }], end: true });
  return rec.done({ answer: flip ? `Sent ${sent}, received ${recv}. The syndrome ${syn} found the flipped bit and the data ${out} was recovered.` : `Sent ${sent}, received without error. The data is ${out}.`, final: [sent, recv, String(syn), out], output: [] });
}

/* ------------------------------------------------------------------ registry */
export const NUMBER_SYSTEMS: MethodInfo[] = [
  { id: 'base', name: 'Base conversion', code: BASE_CODE, time: 'O(number of digits)', fields: [{ label: 'Number', hint: 'up to 12 digits; letters A to F for hexadecimal' }, { label: 'From base', hint: '2, 8, 10 or 16' }, { label: 'To base', hint: '2, 8, 10 or 16' }],
    examples: [{ label: '1101 binary to decimal', values: ['1101', '2', '10'] }, { label: '255 decimal to hex', values: ['255', '10', '16'] }, { label: 'Hex to binary', values: ['2F', '16', '2'] }, { label: 'Octal to decimal', values: ['757', '8', '10'] }],
    summary: 'Convert a number between binary, octal, decimal and hexadecimal, showing the place values and the repeated division.', rule: 'To decimal: add digit × base^position. From decimal: divide by the new base again and again; the remainders, read from last to first, are the digits.', shortcut: 'Binary to hex: group the bits in fours from the right, each group is one hex digit. Binary to octal: groups of three.', mistake: 'Reading the remainders in the order they were found. The first remainder is the last digit.',
    run: (v) => { const f = num(v[1], 'From base', 2, 16), t = num(v[2], 'To base', 2, 16); if (![2, 8, 10, 16].includes(f) || ![2, 8, 10, 16].includes(t)) throw new Error('Bases: choose 2, 8, 10 or 16'); return traceBase(v[0], f, t); } },
  { id: 'twos', name: "Two's complement", code: TWOS_CODE, time: 'O(bits)', fields: [{ label: 'Value', hint: 'a whole number that fits the bits' }, { label: 'Bits', hint: 'from 3 to 8' }],
    examples: [{ label: '-5 in 8 bits', values: ['-5', '8'] }, { label: '13 in 8 bits', values: ['13', '8'] }, { label: '-1 in 4 bits', values: ['-1', '4'] }, { label: 'Smallest in 4 bits', values: ['-8', '4'] }],
    summary: 'Write a negative whole number in binary the way a computer stores it: flip the bits and add 1.', rule: 'With n bits the range is −2ⁿ⁻¹ to 2ⁿ⁻¹ − 1. For a negative number: write its size in binary, flip every bit, add 1.', shortcut: 'The left-most bit counts as −2ⁿ⁻¹. Adding works the same for signed and unsigned numbers.', mistake: 'Writing only a sign bit plus the size ("sign-magnitude"). Computers do not use that for whole numbers.',
    run: (v) => traceTwos(num(v[0], 'Value', -128, 127), num(v[1], 'Bits', 3, 8)) },
  { id: 'add', name: 'Binary addition and overflow', code: ADD_CODE, time: 'O(bits)', fields: [{ label: 'First number', hint: 'a whole number that fits the bits' }, { label: 'Second number', hint: 'a whole number that fits the bits' }, { label: 'Bits', hint: 'from 3 to 8' }],
    examples: [{ label: '5 + 3 in 4 bits', values: ['5', '3', '4'] }, { label: '5 + (-3)', values: ['5', '-3', '4'] }, { label: 'Overflow 6 + 5', values: ['6', '5', '4'] }, { label: 'Both negative', values: ['-7', '-6', '4'] }],
    summary: 'Add two signed numbers column by column with carries, and detect overflow.', rule: 'Each column: bit a + bit b + carry in. Write the right bit, carry the left bit. Signed overflow happens when the carry into the left-most column differs from the carry out of it.', shortcut: 'Two positives giving a negative, or two negatives giving a positive, always means overflow.', mistake: 'Treating any carry out of the last column as overflow. For signed numbers that carry is normal (for example −1 + 1).',
    run: (v) => { const b = num(v[2], 'Bits', 3, 8); return traceAdd(num(v[0], 'First number', -128, 127), num(v[1], 'Second number', -128, 127), b); } },
  { id: 'gray', name: 'Gray code', code: GRAY_CODE, time: 'O(2ⁿ · n)', fields: [{ label: 'Bits', hint: 'from 1 to 4' }],
    examples: [{ label: '3 bits', values: ['3'] }, { label: '2 bits', values: ['2'] }, { label: '4 bits', values: ['4'] }, { label: '1 bit', values: ['1'] }],
    summary: 'A counting order in which only one bit changes between neighbours.', rule: 'gray(i) = i XOR (i >> 1). To go back, XOR the bits cumulatively from the left.', shortcut: 'The rows and columns of a Karnaugh map are labelled in Gray order (00, 01, 11, 10).', mistake: 'Thinking Gray code is a different number. It is the same number written in a different pattern.',
    run: (v) => traceGray(num(v[0], 'Bits', 1, 4)) },
  { id: 'hamming', name: 'Hamming (7,4) code', code: HAMMING_CODE, time: 'O(1): seven bits', fields: [{ label: 'Data bits', hint: 'four bits, for example 1011', maxLength: 10 }, { label: 'Flipped position', hint: '0 for no error, or 1 to 7' }],
    examples: [{ label: 'Flip bit 5', values: ['1011', '5'] }, { label: 'No error', values: ['0110', '0'] }, { label: 'Flip a check bit', values: ['1111', '4'] }, { label: 'Flip bit 3', values: ['1001', '3'] }],
    summary: 'Add three check bits to four data bits so that one flipped bit can be found and repaired.', rule: 'Check bits sit at positions 1, 2, 4. Each makes its group (positions sharing that bit) have an even number of 1s. The three checks read as a binary number give the position of the error.', shortcut: 'Syndrome 0 means no single-bit error. A syndrome of k means "flip position k".', mistake: 'Two flipped bits fool this code: it repairs the wrong bit. It handles one error only.',
    run: (v) => traceHamming(bitString(v[0], 'Data bits', 4, 4), num(v[1], 'Flipped position', 0, 7)) },
];
