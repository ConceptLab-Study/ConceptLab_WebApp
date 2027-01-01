import { Rec, at, num, plural, strip, sup, type CellTone, type DTrace, type MethodInfo } from './common';

/* ------------------------------------------------------------------ listings */
export const GCD_CODE = [
  'int gcd(int a, int b) {',
  '  while (b != 0) {',
  '    int r = a % b;',
  '    a = b;',
  '    b = r;',
  '  }',
  '  return a;',
  '}',
] as const;
export const EXT_CODE = [
  'int extgcd(int a, int b, int &x, int &y) {',
  '  if (b == 0) { x = 1; y = 0; return a; }',
  '  int x1, y1;',
  '  int g = extgcd(b, a % b, x1, y1);',
  '  x = y1;',
  '  y = x1 - (a / b) * y1;',
  '  return g;',
  '}',
] as const;
export const SIEVE_CODE = [
  'vector<int> sieve(int n) {',
  '  vector<bool> prime(n + 1, true);',
  '  prime[0] = prime[1] = false;',
  '  for (int p = 2; p * p <= n; p++)',
  '    if (prime[p])',
  '      for (int m = p * p; m <= n; m += p)',
  '        prime[m] = false;',
  '  vector<int> out;',
  '  for (int i = 2; i <= n; i++)',
  '    if (prime[i]) out.push_back(i);',
  '  return out;',
  '}',
] as const;
export const POW_CODE = [
  'long long power(long long b, long long e, long long m) {',
  '  long long r = 1;',
  '  b %= m;',
  '  while (e > 0) {',
  '    if (e & 1) r = r * b % m;',
  '    b = b * b % m;',
  '    e >>= 1;',
  '  }',
  '  return r;',
  '}',
] as const;
export const FACTOR_CODE = [
  'vector<int> factor(int n) {',
  '  vector<int> f;',
  '  for (int d = 2; d * d <= n; d++)',
  '    while (n % d == 0) {',
  '      f.push_back(d);',
  '      n /= d;',
  '    }',
  '  if (n > 1) f.push_back(n);',
  '  return f;',
  '}',
] as const;
export const CRT_CODE = [
  'int crt(int a1, int m1, int a2, int m2) {',
  '  for (int k = 0; k < m2; k++) {',
  '    int x = a1 + m1 * k;',
  '    if (x % m2 == a2) return x;',
  '  }',
  '  return -1;',
  '}',
] as const;

const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));

/* ------------------------------------------------------------------ gcd */
export function traceGcd(a0: number, b0: number): DTrace {
  if (a0 === 0 && b0 === 0) throw new Error('a and b: at least one of them must be above 0');
  const L = { loop: at(GCD_CODE, 'while (b != 0)'), mod: at(GCD_CODE, 'int r = a % b;'), shift: at(GCD_CODE, 'a = b;'), ret: at(GCD_CODE, 'return a;') };
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]) => ({ title: 'Each round', head: ['Round', 'a', 'b', 'a mod b'], rows: rows.map((r) => [...r]), hot });
  let a = a0, b = b0, round = 0;
  rec.snap(undefined, `Find gcd(${a0}, ${b0})`, `The greatest common divisor is the biggest number that divides both. Euclid's idea: gcd(a, b) = gcd(b, a mod b), because any number that divides a and b also divides the remainder. Keep going until the second number is 0.`, { table: tbl([]), facts: [{ label: 'a', value: String(a) }, { label: 'b', value: String(b) }] });
  while (b !== 0) {
    round++;
    const r = a % b, q = Math.floor(a / b);
    rec.snap(L.loop, `b = ${b} is not 0, go on`, `The second number is still above 0, so another round is needed.`, { facts: [{ label: 'a', value: String(a) }, { label: 'b', value: String(b) }] });
    rows.push([String(round), String(a), String(b), String(r)]);
    rec.snap(L.mod, `${a} mod ${b} = ${r}`, `${a} = ${q} × ${b} + ${r}. Any common divisor of ${a} and ${b} also divides ${r}, so gcd(${a}, ${b}) = gcd(${b}, ${r}).`, { table: tbl([rows.length - 1]) });
    a = b; b = r;
    rec.snap(L.shift, `a = ${a}, b = ${b}`, `Slide along: the old b becomes a, and the remainder becomes b.`, { facts: [{ label: 'a', value: String(a) }, { label: 'b', value: String(b) }] });
  }
  const lcm = (a0 / a) * b0;
  rec.snap(L.ret, `gcd = ${a}`, `b reached 0, so the answer is a = ${a}. The least common multiple follows from gcd × lcm = a × b: lcm = ${a0} × ${b0} ÷ ${a} = ${lcm}.`, { table: tbl([rows.length - 1]), facts: [{ label: 'gcd', value: String(a) }, { label: 'lcm', value: String(lcm) }], end: true });
  return rec.done({ answer: `gcd(${a0}, ${b0}) = ${a}. The lcm is ${lcm}.${a === 1 ? ' They are coprime.' : ''}`, final: [String(a)], output: [] });
}

/* ------------------------------------------------------------------ extended gcd */
export function traceExtGcd(a0: number, b0: number): DTrace {
  const L = { base: at(EXT_CODE, 'if (b == 0)'), call: at(EXT_CODE, 'int g = extgcd('), x: at(EXT_CODE, 'x = y1;'), y: at(EXT_CODE, 'y = x1 -'), ret: at(EXT_CODE, 'return g;') };
  const frames: { a: number; b: number; q: number }[] = [];
  for (let a = a0, b = b0; ; ) { frames.push({ a, b, q: b === 0 ? 0 : Math.floor(a / b) }); if (b === 0) break; [a, b] = [b, a % b]; }
  const xs: (number | null)[] = frames.map(() => null), ys: (number | null)[] = frames.map(() => null);
  const rec = new Rec();
  const tbl = (hot: number) => ({ title: 'Calls (top to bottom), then answers filled in from the bottom up', head: ['Call', 'a', 'b', 'a ÷ b', 'x', 'y'], rows: frames.map((f, i) => [`#${i + 1}`, String(f.a), String(f.b), i === frames.length - 1 ? '–' : String(f.q), xs[i] === null ? '?' : String(xs[i]), ys[i] === null ? '?' : String(ys[i])]), hot: [hot] });
  rec.snap(undefined, `Find x and y with ${a0}·x + ${b0}·y = gcd`, `Bézout's identity says gcd(a, b) can always be written as a·x + b·y. The extended Euclid algorithm finds x and y: run Euclid down to b = 0, then rebuild x and y on the way back up.`, { table: tbl(0) });
  frames.forEach((f, i) => {
    if (f.b === 0) rec.snap(L.base, `Call #${i + 1}: b = 0, so x = 1 and y = 0`, `The bottom: gcd(${f.a}, 0) = ${f.a}, and ${f.a}·1 + 0·0 = ${f.a}. Now the answers travel back up.`, { table: (() => { xs[i] = 1; ys[i] = 0; return tbl(i); })() });
    else rec.snap(L.call, `Call #${i + 1}: extgcd(${f.a}, ${f.b}) calls extgcd(${f.b}, ${f.a % f.b})`, `${f.a} = ${f.q} × ${f.b} + ${f.a % f.b}, so we ask the same question for (${f.b}, ${f.a % f.b}).`, { table: tbl(i) });
  });
  for (let i = frames.length - 2; i >= 0; i--) {
    const f = frames[i], x1 = xs[i + 1]!, y1 = ys[i + 1]!;
    xs[i] = y1; ys[i] = x1 - f.q * y1;
    rec.snap(L.y, `Call #${i + 1}: x = ${xs[i]}, y = ${ys[i]}`, `From the call below: x1 = ${x1}, y1 = ${y1}. New x = y1 = ${y1}. New y = x1 − (${f.a} ÷ ${f.b}) × y1 = ${x1} − ${f.q} × ${y1} = ${ys[i]}.`, { table: tbl(i) });
  }
  const g = frames[frames.length - 1].a, x = xs[0]!, y = ys[0]!;
  const inv = g === 1 && b0 > 1 ? ` So ${a0} has the inverse ${((x % b0) + b0) % b0} modulo ${b0}.` : '';
  rec.snap(L.ret, `gcd = ${g}, with ${a0}·(${x}) + ${b0}·(${y}) = ${g}`, `Check: ${a0} × ${x} = ${a0 * x} and ${b0} × ${y} = ${b0 * y}; together ${a0 * x + b0 * y}.${inv}`, { table: tbl(0), facts: [{ label: 'gcd', value: String(g) }, { label: 'x', value: String(x) }, { label: 'y', value: String(y) }], end: true });
  return rec.done({ answer: `gcd(${a0}, ${b0}) = ${g} = ${a0}·(${x}) + ${b0}·(${y}).${inv}`, final: [String(g), String(x), String(y)], output: [] });
}

/* ------------------------------------------------------------------ sieve */
export function traceSieve(n: number): DTrace {
  const L = { init: at(SIEVE_CODE, 'vector<bool> prime'), outer: at(SIEVE_CODE, 'for (int p = 2'), cross: at(SIEVE_CODE, 'prime[m] = false;'), collect: at(SIEVE_CODE, 'if (prime[i])'), ret: at(SIEVE_CODE, 'return out;') };
  const rec = new Rec();
  const alive: boolean[] = new Array<boolean>(n + 1).fill(true); alive[0] = alive[1] = false;
  const view = (active: Record<number, CellTone> = {}, ptr: Record<number, string> = {}) => {
    const tones: Record<number, CellTone> = {};
    for (let i = 2; i <= n; i++) tones[i - 2] = alive[i] ? 'default' : 'bad';
    for (const [k, v] of Object.entries(active)) tones[Number(k) - 2] = v;
    const p: Record<number, string> = {}; for (const [k, v] of Object.entries(ptr)) p[Number(k) - 2] = v;
    return [strip(`Numbers 2 to ${n} (red = crossed out)`, Array.from({ length: n - 1 }, (_, i) => i + 2), tones, p)];
  };
  rec.snap(L.init, `Start with every number from 2 to ${n}`, `The sieve of Eratosthenes finds all primes up to ${n}. Assume every number is prime, then cross out the multiples of each prime we find. 0 and 1 are not prime.`, { strips: view() });
  for (let p = 2; p * p <= n; p++) {
    if (!alive[p]) { rec.snap(L.outer, `${p} is crossed out, skip it`, `${p} was crossed out earlier, so it is not prime and its multiples are already gone (they are multiples of a smaller prime).`, { strips: view({}, { [p]: 'p' }) }); continue; }
    const hit: number[] = [];
    for (let m = p * p; m <= n; m += p) if (alive[m]) { alive[m] = false; hit.push(m); }
    const all: number[] = []; for (let m = p * p; m <= n; m += p) all.push(m);
    const act: Record<number, CellTone> = {}; all.forEach((m) => { act[m] = 'active'; }); act[p] = 'done';
    rec.snap(L.cross, `${p} is prime: cross out ${all.join(', ')}`, `${p} is still standing, so it is prime. Cross out its multiples starting at ${p}² = ${p * p}, because smaller multiples like ${p}×2 were already removed by smaller primes.${hit.length < all.length ? ` (${all.length - hit.length} of them were already crossed out.)` : ''}`, { strips: view(act, { [p]: 'p' }) });
  }
  const primes: number[] = []; for (let i = 2; i <= n; i++) if (alive[i]) primes.push(i);
  const dn: Record<number, CellTone> = {}; primes.forEach((p) => { dn[p] = 'done'; });
  rec.snap(L.collect, `The ${plural(primes.length, 'number')} left standing are prime`, `Every p with p × p > ${n} has no more multiples to cross out that are not already gone, so we can stop. What is left is prime.`, { strips: view(dn), output: primes.map(String) });
  rec.snap(L.ret, `${plural(primes.length, 'prime')} up to ${n}`, `Primes up to ${n}: ${primes.join(', ')}.`, { strips: view(dn), facts: [{ label: 'Primes', value: String(primes.length) }], output: primes.map(String), end: true });
  return rec.done({ answer: `${plural(primes.length, 'prime')} up to ${n}: ${primes.join(', ')}`, final: primes.map(String), output: [] });
}

/* ------------------------------------------------------------------ fast power */
export function tracePower(b0: number, e0: number, m: number): DTrace {
  const L = { init: at(POW_CODE, 'long long r = 1;'), mod: at(POW_CODE, 'b %= m;'), loop: at(POW_CODE, 'while (e > 0)'), mul: at(POW_CODE, 'if (e & 1)'), sq: at(POW_CODE, 'b = b * b % m;'), shift: at(POW_CODE, 'e >>= 1;'), ret: at(POW_CODE, 'return r;') };
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]) => ({ title: 'One row per bit of the exponent, lowest bit first', head: ['e', 'e in binary', 'bit', 'r after', 'b after'], rows: rows.map((r) => [...r]), hot });
  let r = 1, b = b0 % m, e = e0;
  rec.snap(L.init, `Compute ${b0}${sup(e0)} mod ${m}`, `Multiplying ${b0} by itself ${e0} times is slow for big exponents. Instead use the binary form of the exponent ${e0} = ${e0.toString(2)}₂: square b at every step, and multiply it into the answer r only when the current bit is 1. That takes about log₂ e steps.`, { table: tbl([]), facts: [{ label: 'r', value: '1' }] });
  rec.snap(L.mod, `b = ${b0} mod ${m} = ${b}`, `Reduce the base first so numbers stay small.`, { facts: [{ label: 'r', value: String(r) }, { label: 'b', value: String(b) }, { label: 'e', value: String(e) }] });
  while (e > 0) {
    const bit = e & 1; const eb = e.toString(2); const oldR = r, oldB = b;
    if (bit) r = (r * b) % m;
    rec.snap(L.mul, bit ? `Bit is 1: r = ${oldR} × ${oldB} mod ${m} = ${r}` : `Bit is 0: r stays ${r}`, bit ? `The lowest bit of ${e} (${eb}₂) is 1, so this power of b belongs in the answer: r = ${oldR} × ${oldB} = ${oldR * oldB}, and ${oldR * oldB} mod ${m} = ${r}.` : `The lowest bit of ${e} (${eb}₂) is 0, so this power of b is not needed.`, { facts: [{ label: 'r', value: String(r) }, { label: 'b', value: String(b) }, { label: 'e', value: String(e) }] });
    b = (b * b) % m;
    rec.snap(L.sq, `b = ${oldB} × ${oldB} mod ${m} = ${b}`, `Square b: ${oldB}² = ${oldB * oldB}, and ${oldB * oldB} mod ${m} = ${b}. This is the next power in the series b, b², b⁴, b⁸, …`, { facts: [{ label: 'r', value: String(r) }, { label: 'b', value: String(b) }, { label: 'e', value: String(e) }] });
    const ne = e >> 1;
    rows.push([String(e), eb, String(bit), String(r), String(b)]);
    rec.snap(L.shift, `e = ${e} ÷ 2 = ${ne}`, `Drop the lowest bit of the exponent (shift right).`, { table: tbl([rows.length - 1]), facts: [{ label: 'r', value: String(r) }, { label: 'b', value: String(b) }, { label: 'e', value: String(ne) }] });
    e = ne;
  }
  rec.snap(L.ret, `${b0}${sup(e0)} mod ${m} = ${r}`, `e reached 0, so r holds the answer.`, { facts: [{ label: 'Answer', value: String(r) }], end: true });
  return rec.done({ answer: `${b0}${sup(e0)} mod ${m} = ${r}`, final: [String(r)], output: [] });
}

/* ------------------------------------------------------------------ factorisation */
export function traceFactor(n0: number): DTrace {
  const L = { loop: at(FACTOR_CODE, 'for (int d = 2'), div: at(FACTOR_CODE, 'while (n % d == 0)'), push: at(FACTOR_CODE, 'f.push_back(d);'), rest: at(FACTOR_CODE, 'if (n > 1)'), ret: at(FACTOR_CODE, 'return f;') };
  const rec = new Rec();
  const f: number[] = [];
  const facts = (n: number) => [{ label: 'n left', value: String(n) }];
  rec.snap(undefined, `Factor ${n0}`, `Every whole number above 1 is a product of primes in exactly one way. Trial division: try d = 2, 3, 4, … and divide out each d as often as it fits. Only d with d × d ≤ n are needed, because a bigger factor would pair with a smaller one we already tried.`, { facts: facts(n0), output: [] });
  let n = n0;
  for (let d = 2; d * d <= n; d++) {
    if (n % d !== 0) { rec.snap(L.loop, `${d} does not divide ${n}`, `${n} mod ${d} = ${n % d}, not 0, so ${d} is not a factor. Next d.`, { facts: facts(n) }); continue; }
    while (n % d === 0) {
      rec.snap(L.div, `${d} divides ${n}`, `${n} mod ${d} = 0, so ${d} is a prime factor.`, { facts: facts(n) });
      f.push(d); const before = n; n /= d;
      rec.snap(L.push, `Record ${d}, n = ${before} ÷ ${d} = ${n}`, `Keep ${d} in the list and divide it out. Try ${d} again in case it divides more than once.`, { facts: facts(n), output: f.map(String) });
    }
  }
  if (n > 1) { f.push(n); rec.snap(L.rest, `${n} is left over, so it is prime`, `d × d went above ${n}, so nothing smaller divides it. What remains is a prime factor itself.`, { facts: facts(1), output: f.map(String) }); }
  const groups: [number, number][] = []; f.forEach((p) => { const g = groups[groups.length - 1]; if (g && g[0] === p) g[1]++; else groups.push([p, 1]); });
  const text = groups.map(([p, c]) => (c > 1 ? `${p}${sup(c)}` : String(p))).join(' × ');
  const divisors = groups.reduce((s, [, c]) => s * (c + 1), 1);
  rec.snap(L.ret, `${n0} = ${text}`, `Number of divisors: add 1 to each exponent and multiply: ${groups.map(([, c]) => `(${c} + 1)`).join(' × ')} = ${divisors}.${f.length === 1 ? ` ${n0} is prime.` : ''}`, { facts: [{ label: 'Divisors', value: String(divisors) }], output: f.map(String), end: true });
  return rec.done({ answer: `${n0} = ${text}${f.length === 1 ? ' (prime)' : ''}. It has ${divisors} divisors.`, final: f.map(String), output: [] });
}

/* ------------------------------------------------------------------ Chinese remainder */
export function traceCrt(a1: number, m1: number, a2: number, m2: number): DTrace {
  if (a1 >= m1 || a2 >= m2) throw new Error('Remainders must be smaller than their moduli');
  if (gcdOf(m1, m2) !== 1) throw new Error(`The moduli ${m1} and ${m2} must be coprime (their gcd is ${gcdOf(m1, m2)})`);
  const L = { loop: at(CRT_CODE, 'for (int k = 0'), x: at(CRT_CODE, 'int x = a1'), test: at(CRT_CODE, 'if (x % m2'), ret: at(CRT_CODE, 'return x;') };
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[]) => ({ title: `Numbers that leave remainder ${a1} when divided by ${m1}`, head: ['k', `x = ${a1} + ${m1}·k`, `x mod ${m2}`, `need ${a2}?`], rows: rows.map((r) => [...r]), hot });
  rec.snap(undefined, `Solve x ≡ ${a1} (mod ${m1}) and x ≡ ${a2} (mod ${m2})`, `The Chinese remainder theorem says that when the moduli are coprime there is exactly one answer modulo ${m1} × ${m2} = ${m1 * m2}. Method: every x with x ≡ ${a1} (mod ${m1}) has the form ${a1} + ${m1}·k, so try k = 0, 1, 2, … until x also leaves remainder ${a2} when divided by ${m2}.`, { table: tbl([]) });
  for (let k = 0; k < m2; k++) {
    const x = a1 + m1 * k, r = x % m2;
    rec.snap(L.x, `k = ${k}: x = ${a1} + ${m1} × ${k} = ${x}`, `This x already satisfies the first condition.`, { table: tbl(rows.length ? [rows.length - 1] : []) });
    rows.push([String(k), String(x), String(r), r === a2 ? 'yes' : 'no']);
    if (r === a2) {
      rec.snap(L.test, `${x} mod ${m2} = ${r}, a match`, `${x} = ${Math.floor(x / m2)} × ${m2} + ${r}, and ${r} is the remainder we wanted. So x = ${x}. All solutions are ${x} + ${m1 * m2}·t.`, { table: tbl([rows.length - 1]) });
      rec.snap(L.ret, `x = ${x}`, `Check: ${x} mod ${m1} = ${x % m1} and ${x} mod ${m2} = ${x % m2}.`, { table: tbl([rows.length - 1]), facts: [{ label: 'x', value: String(x) }, { label: 'Modulus', value: String(m1 * m2) }], end: true });
      return rec.done({ answer: `x ≡ ${x} (mod ${m1 * m2})`, final: [String(x)], output: [] });
    }
    rec.snap(L.test, `${x} mod ${m2} = ${r}, not ${a2}`, `Not the remainder we need, try the next k.`, { table: tbl([rows.length - 1]) });
  }
  throw new Error('No solution found');
}

/* ------------------------------------------------------------------ registry */
export const NUMBER_THEORY: MethodInfo[] = [
  { id: 'gcd', name: 'GCD (Euclid)', code: GCD_CODE, time: 'O(log min(a, b)) rounds', fields: [{ label: 'a', hint: 'whole number from 0 to 100000' }, { label: 'b', hint: 'whole number from 0 to 100000' }],
    examples: [{ label: '48 and 18', values: ['48', '18'] }, { label: 'Coprime', values: ['35', '64'] }, { label: 'Large', values: ['1071', '462'] }, { label: 'One is zero', values: ['12', '0'] }],
    summary: 'The greatest common divisor by repeated remainders, and the least common multiple that comes with it.', rule: 'gcd(a, b) = gcd(b, a mod b), and gcd(a, 0) = a. lcm(a, b) = a × b ÷ gcd(a, b).', shortcut: 'The remainder at least halves every two rounds, so even huge numbers finish in a few dozen rounds. Two numbers with gcd 1 are called coprime.', mistake: 'Dividing a × b first can overflow. Compute a ÷ gcd × b instead.',
    run: (v) => traceGcd(num(v[0], 'a', 0, 100000), num(v[1], 'b', 0, 100000)) },
  { id: 'extgcd', name: 'Extended Euclid', code: EXT_CODE, time: 'O(log min(a, b)) calls', fields: [{ label: 'a', hint: 'whole number from 1 to 9999' }, { label: 'b', hint: 'whole number from 1 to 9999' }],
    examples: [{ label: '240 and 46', values: ['240', '46'] }, { label: 'Inverse of 3 mod 11', values: ['3', '11'] }, { label: 'Inverse of 17 mod 3120', values: ['17', '3120'] }, { label: 'Not coprime', values: ['12', '18'] }],
    summary: 'Find x and y with a·x + b·y = gcd(a, b). When the gcd is 1, x is the inverse of a modulo b.', rule: 'Recurse like Euclid. At the bottom x = 1, y = 0. Going back up: x = y1 and y = x1 − (a ÷ b) × y1.', shortcut: 'If gcd(a, m) = 1 then a·x ≡ 1 (mod m), so x mod m is the modular inverse. This is how RSA keys are computed.', mistake: 'x can be negative. Add the modulus to get the inverse in the range 0 to m − 1.',
    run: (v) => traceExtGcd(num(v[0], 'a', 1, 9999), num(v[1], 'b', 1, 9999)) },
  { id: 'sieve', name: 'Sieve of Eratosthenes', code: SIEVE_CODE, time: 'O(n log log n)', fields: [{ label: 'n', hint: 'whole number from 2 to 60' }],
    examples: [{ label: 'Up to 30', values: ['30'] }, { label: 'Up to 60', values: ['60'] }, { label: 'Up to 10', values: ['10'] }, { label: 'Up to 2', values: ['2'] }],
    summary: 'List all primes up to n by crossing out the multiples of each prime.', rule: 'For each prime p with p × p ≤ n, cross out p², p² + p, p² + 2p, … up to n. Numbers never crossed out are prime.', shortcut: 'Start crossing out at p², not 2p: the smaller multiples were already removed by smaller primes.', mistake: 'Crossing out p itself. Start at p × p.',
    run: (v) => traceSieve(num(v[0], 'n', 2, 60)) },
  { id: 'power', name: 'Fast modular power', code: POW_CODE, time: 'O(log e) multiplications', fields: [{ label: 'Base', hint: 'whole number from 0 to 9999' }, { label: 'Exponent', hint: 'whole number from 0 to 100000' }, { label: 'Modulus', hint: 'whole number from 2 to 9999' }],
    examples: [{ label: '3 to the 13 mod 7', values: ['3', '13', '7'] }, { label: '2 to the 10 mod 1000', values: ['2', '10', '1000'] }, { label: '7 to the 128 mod 13', values: ['7', '128', '13'] }, { label: 'Exponent 0', values: ['5', '0', '9'] }],
    summary: 'Compute b to the power e, mod m, with about log₂ e multiplications by squaring.', rule: 'Read the exponent in binary from the lowest bit. Square b every step. Multiply b into r when the bit is 1. Take mod m after every multiplication.', shortcut: 'This is how a computer does b^e mod m even when e has hundreds of digits (cryptography).', mistake: 'Computing b^e first and taking mod at the end. The number becomes far too large.',
    run: (v) => tracePower(num(v[0], 'Base', 0, 9999), num(v[1], 'Exponent', 0, 100000), num(v[2], 'Modulus', 2, 9999)) },
  { id: 'factor', name: 'Prime factorisation', code: FACTOR_CODE, time: 'O(√n) trial divisions', fields: [{ label: 'n', hint: 'whole number from 2 to 999' }],
    examples: [{ label: '360', values: ['360'] }, { label: 'A prime', values: ['97'] }, { label: 'Two primes', values: ['391'] }, { label: 'Power of 2', values: ['512'] }],
    summary: 'Break a number into primes by trial division, then count its divisors.', rule: 'Try d = 2, 3, 4, … while d × d ≤ n. Divide out each d as many times as possible. If n is still above 1, it is a prime factor.', shortcut: 'The number of divisors is the product of (exponent + 1) over the prime factors.', mistake: 'Stopping at n instead of √n makes it slow, and forgetting the leftover prime above √n loses a factor.',
    run: (v) => traceFactor(num(v[0], 'n', 2, 999)) },
  { id: 'crt', name: 'Chinese remainder theorem', code: CRT_CODE, time: 'O(m2) tries', fields: [{ label: 'Remainder a1', hint: 'smaller than m1' }, { label: 'Modulus m1', hint: 'from 2 to 30' }, { label: 'Remainder a2', hint: 'smaller than m2' }, { label: 'Modulus m2', hint: 'from 2 to 30, coprime with m1' }],
    examples: [{ label: 'Classic (2 mod 3, 3 mod 5)', values: ['2', '3', '3', '5'] }, { label: '1 mod 4, 2 mod 9', values: ['1', '4', '2', '9'] }, { label: '0 mod 7, 4 mod 8', values: ['0', '7', '4', '8'] }, { label: 'Not coprime', values: ['1', '4', '3', '6'] }],
    summary: 'Find the number that leaves given remainders for two coprime moduli.', rule: 'x ≡ a1 (mod m1) means x = a1 + m1·k. Try k until x mod m2 = a2. The answer is unique modulo m1 × m2.', shortcut: 'For many congruences, solve two at a time and use the combined answer as the next one.', mistake: 'The moduli must be coprime. With a common factor there may be no answer or several.',
    run: (v) => traceCrt(num(v[0], 'Remainder a1', 0, 29), num(v[1], 'Modulus m1', 2, 30), num(v[2], 'Remainder a2', 0, 29), num(v[3], 'Modulus m2', 2, 30)) },
];
