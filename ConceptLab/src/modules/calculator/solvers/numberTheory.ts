/** GCD/LCM, primes, factorisation, permutations/combinations and percentages. */
const requireInt = (n: number, name = 'Value'): void => {
  if (!Number.isSafeInteger(n)) throw new Error(`${name} must be a whole number`);
};

export function gcd(a: number, b: number): number {
  requireInt(a); requireInt(b);
  let x = Math.abs(a), y = Math.abs(b);
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

export function lcm(a: number, b: number): number {
  requireInt(a); requireInt(b);
  if (a === 0 || b === 0) return 0;
  const result = (Math.abs(a) / gcd(a, b)) * Math.abs(b);
  if (!Number.isSafeInteger(result)) throw new Error('Result is too large to represent exactly');
  return result;
}

export const gcdOf = (values: number[]): number => {
  if (values.length === 0) throw new Error('Enter at least one number');
  return values.reduce(gcd);
};
export const lcmOf = (values: number[]): number => {
  if (values.length === 0) throw new Error('Enter at least one number');
  return values.reduce(lcm);
};

export function isPrime(n: number): boolean {
  requireInt(n);
  if (n < 2) return false;
  if (n < 4) return true;
  if (n % 2 === 0 || n % 3 === 0) return false;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) return false;
  }
  return true;
}

export interface PrimeFactor { prime: number; exponent: number }

export function factorize(n: number): PrimeFactor[] {
  requireInt(n);
  if (n < 2) throw new Error('Enter a whole number of 2 or more');
  const out: PrimeFactor[] = [];
  let rest = n;
  const take = (p: number) => {
    let exponent = 0;
    while (rest % p === 0) { rest /= p; exponent++; }
    if (exponent) out.push({ prime: p, exponent });
  };
  take(2); take(3);
  for (let i = 5; i * i <= rest; i += 6) { take(i); take(i + 2); }
  if (rest > 1) out.push({ prime: rest, exponent: 1 });
  return out;
}

const MAX_COMBINATORICS_N = 2000;
function checkNR(n: number, r: number): void {
  requireInt(n, 'n'); requireInt(r, 'r');
  if (n < 0 || r < 0) throw new Error('n and r must not be negative');
  if (r > n) throw new Error('r cannot be larger than n');
  if (n > MAX_COMBINATORICS_N) throw new Error(`n must be at most ${MAX_COMBINATORICS_N}`);
}

/** Exact permutations P(n, r) as a BigInt. */
export function permutations(n: number, r: number): bigint {
  checkNR(n, r);
  let result = 1n;
  for (let i = 0; i < r; i++) result *= BigInt(n - i);
  return result;
}

/** Exact combinations C(n, r) as a BigInt. */
export function combinations(n: number, r: number): bigint {
  checkNR(n, r);
  const k = Math.min(r, n - r);
  let result = 1n;
  for (let i = 1; i <= k; i++) result = (result * BigInt(n - k + i)) / BigInt(i);
  return result;
}

const finite = (x: number, name: string): void => {
  if (!Number.isFinite(x)) throw new Error(`${name} must be a number`);
};

/** p% of x */
export function percentOf(p: number, x: number): number {
  finite(p, 'Percentage'); finite(x, 'Value');
  return (p / 100) * x;
}
/** part is what percent of whole */
export function whatPercent(part: number, whole: number): number {
  finite(part, 'Part'); finite(whole, 'Whole');
  if (whole === 0) throw new Error('Whole cannot be zero');
  return (part / whole) * 100;
}
/** percentage change from oldValue to newValue */
export function percentChange(oldValue: number, newValue: number): number {
  finite(oldValue, 'Old value'); finite(newValue, 'New value');
  if (oldValue === 0) throw new Error('Old value cannot be zero');
  return ((newValue - oldValue) / Math.abs(oldValue)) * 100;
}
export const increaseByPercent = (x: number, p: number): number => x + percentOf(p, x);
export const decreaseByPercent = (x: number, p: number): number => x - percentOf(p, x);
