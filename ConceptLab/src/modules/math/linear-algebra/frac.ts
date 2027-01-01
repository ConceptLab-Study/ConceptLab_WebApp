/** Exact fractions with BigInt, so row reduction never suffers rounding error. */
const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a; };

export class Fr {
  readonly n: bigint;
  readonly d: bigint;
  constructor(n: bigint | number, d: bigint | number = 1n) {
    let nn = BigInt(n), dd = BigInt(d);
    if (dd === 0n) throw new RangeError('Division by zero');
    const g = gcd(nn, dd) || 1n;
    if (dd < 0n) { nn = -nn; dd = -dd; }
    this.n = nn / g; this.d = dd / g;
  }
  add(o: Fr) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o: Fr) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o: Fr) { return new Fr(this.n * o.n, this.d * o.d); }
  div(o: Fr) { return new Fr(this.n * o.d, this.d * o.n); }
  neg() { return new Fr(-this.n, this.d); }
  get zero() { return this.n === 0n; }
  get one() { return this.n === 1n && this.d === 1n; }
  num() { return Number(this.n) / Number(this.d); }
  toString() { return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`; }
}
export const ZERO = new Fr(0), ONE = new Fr(1);

/** "3", "-2.5", "3/4" or "0.5/2" → an exact fraction. */
export function parseFr(text: string): Fr {
  const t = text.trim();
  if (t.length > 14) throw new RangeError(`"${t}" is too long`);
  const one = (s: string): Fr => {
    const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (!m) throw new RangeError(`"${text}" is not a number or a fraction such as 3/4`);
    const frac = m[3] ?? '';
    const v = new Fr(BigInt(m[2] + frac), 10n ** BigInt(frac.length));
    return m[1] === '-' ? v.neg() : v;
  };
  const parts = t.split('/');
  if (parts.length === 1) return one(parts[0]);
  if (parts.length === 2) { const b = one(parts[1]); if (b.zero) throw new RangeError('A denominator cannot be 0'); return one(parts[0]).div(b); }
  throw new RangeError(`"${text}" is not a number or a fraction such as 3/4`);
}
export type FMat = Fr[][];

/** One row per line (or separated by ;), entries separated by spaces or commas. */
export function parseMatrix(text: string, what: string, max = 6): FMat {
  const lines = text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new RangeError(`Enter ${what}`);
  if (lines.length > max) throw new RangeError(`${what} can have at most ${max} rows`);
  const m = lines.map((l) => l.split(/[\s,]+/).filter(Boolean).map(parseFr));
  if (m[0].length > max) throw new RangeError(`${what} can have at most ${max} columns`);
  if (!m.every((r) => r.length === m[0].length)) throw new RangeError(`Every row of ${what} needs the same number of entries`);
  return m;
}
export const clone = (m: FMat): FMat => m.map((r) => [...r]);
export const identity = (n: number): FMat => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO)));
export const matMul = (a: FMat, b: FMat): FMat => a.map((r) => b[0].map((_, j) => r.reduce((s, x, k) => s.add(x.mul(b[k][j])), ZERO)));
export const eqMat = (a: FMat, b: FMat) => a.length === b.length && a.every((r, i) => r.every((x, j) => x.sub(b[i][j]).zero));
