import type { ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';
import { Rec, type DcResult, type DcState, type LevelRow } from './core';

/** Karatsuba multiplication: three smaller multiplications instead of four. Whole numbers up to 9 digits so the C++ long long holds the answer. */
export const KARATSUBA_LIMITS = { digits: 9, cutoffs: [1, 2, 4], shown: [2, 3, 4] } as const;

export const KARATSUBA_CODE: readonly string[] = [
  'long long pow10(int k) {',
  '    long long r = 1;',
  '    while (k--) r *= 10;',
  '    return r;',
  '}',
  '',
  'long long karatsuba(long long x, long long y) {',
  '    int nx = to_string(x).size(), ny = to_string(y).size();',
  '    if (min(nx, ny) <= CUTOFF) return x * y;   // base case',
  '    int n = max(nx, ny);',
  '    if (n % 2) n++;                   // pad to an even length',
  '    int half = n / 2;',
  '    long long p = pow10(half);        // 10^half',
  '    long long a = x / p, b = x % p;   // x = a*10^half + b',
  '    long long c = y / p, d = y % p;   // y = c*10^half + d',
  '    long long ac = karatsuba(a, c);',
  '    long long bd = karatsuba(b, d);',
  '    // cross = ad + bc, found without a fourth product',
  '    long long cross = karatsuba(a + b, c + d) - ac - bd;',
  '    return ac * p * p + cross * p + bd;',
  '}',
];

const lineOf = (text: string): number => {
  const i = KARATSUBA_CODE.findIndex((l) => l.includes(text));
  if (i < 0) throw new Error(`line "${text}" not found`);
  return i + 1;
};
export const KARATSUBA_LINES = {
  base: lineOf('if (min(nx, ny) <= CUTOFF)'),
  split: lineOf('long long a = x / p, b = x % p;'),
  three: lineOf('long long ac = karatsuba(a, c);'),
  combine: lineOf('return ac * p * p + cross * p + bd;'),
} as const;

const len = (v: bigint) => v.toString().length;

/** Plain recursion, counted per level (calls, calls that did not split, widest operand), for every level. */
export function karatsubaLevels(x: bigint, y: bigint, cutoff: number): LevelRow[] {
  const rows: LevelRow[] = [];
  const rec = (x: bigint, y: bigint, depth: number): bigint => {
    const row = (rows[depth] ??= { level: depth, calls: 0, base: 0, digits: 0 });
    row.calls++;
    row.digits = Math.max(row.digits ?? 0, len(x), len(y));
    if (Math.min(len(x), len(y)) <= cutoff) { row.base++; return x * y; }
    let n = Math.max(len(x), len(y));
    if (n % 2) n++;
    const p = 10n ** BigInt(n / 2);
    const [a, b, c, d] = [x / p, x % p, y / p, y % p];
    const ac = rec(a, c, depth + 1); const bd = rec(b, d, depth + 1);
    const cross = rec(a + b, c + d, depth + 1) - ac - bd;
    return ac * p * p + cross * p + bd;
  };
  rec(x, y, 0);
  return rows;
}

export function traceKaratsuba(xIn: number, yIn: number, cutoff: number, shown: number): ExecutionTrace<DcState, DcResult> {
  const okNum = (v: number) => Number.isInteger(v) && v >= 0 && String(v).length <= KARATSUBA_LIMITS.digits;
  if (!okNum(xIn) || !okNum(yIn)) throw new RangeError(`Both numbers must be whole numbers from 0 to ${'9'.repeat(KARATSUBA_LIMITS.digits)} (at most ${KARATSUBA_LIMITS.digits} digits)`);
  if (!(KARATSUBA_LIMITS.cutoffs as readonly number[]).includes(cutoff)) throw new RangeError('The base-case size must be 1, 2 or 4 digits');
  if (!(KARATSUBA_LIMITS.shown as readonly number[]).includes(shown)) throw new RangeError('Levels shown must be 2, 3 or 4');
  const x0 = BigInt(xIn); const y0 = BigInt(yIn);
  const L = KARATSUBA_LINES;
  const r = new Rec([]);
  const f = (v: bigint) => v.toString();

  const rec = (x: bigint, y: bigint, depth: number, label: string): bigint => {
    r.enter(label);
    const where = r.nodes.length > 1 ? `Call ${path(r)}` : 'The whole problem';
    const head = `${where}   (level ${depth})\n${'-'.repeat(30)}\n`;
    if (Math.min(len(x), len(y)) <= cutoff) {
      const v = x * y;
      r.leave(f(v));
      r.snap(L.base, `Base case: ${f(x)} × ${f(y)} = ${f(v)}`, `The smaller number has at most ${plural(cutoff, 'digit')}, so it is multiplied directly: ${f(x)} × ${f(y)} = ${f(v)}.`, null, null, 'running',
        { calc: `${head}x = ${f(x)}\ny = ${f(y)}\n\nThe smaller number has at most ${plural(cutoff, 'digit')} (base case),\nso multiply directly:\n\n  x × y = ${f(v)}` });
      return v;
    }
    if (depth >= shown) {
      const v = x * y;
      r.leave(f(v));
      r.snap(L.three, `Deeper level: ${f(x)} × ${f(y)} = ${f(v)}`, `This call and everything under it split and combine in exactly the same way, but only the top ${shown} levels are drawn. Result: ${f(x)} × ${f(y)} = ${f(v)}.`, null, null, 'running',
        { calc: `${head}x = ${f(x)}\ny = ${f(y)}\n\nThis call and everything below it follow the\nsame split and combine steps, but only the top\n${shown} levels are shown.\n\nResult: x × y = ${f(v)}` });
      return v;
    }
    const longest = Math.max(len(x), len(y));
    let n = longest; const padded = n % 2 === 1; if (padded) n++;
    const half = n / 2; const p = 10n ** BigInt(half);
    const [a, b, c, d] = [x / p, x % p, y / p, y % p];
    r.snap(L.split, `Split ${f(x)} and ${f(y)} at ${plural(half, 'digit')}`,
      `The longest number has ${plural(longest, 'digit')}${padded ? `, padded to ${n} so both halves are the same size` : ''}. Split each number into a left part and a right part of ${plural(half, 'digit')}: ${f(x)} = ${f(a)} × 10^${half} + ${f(b)} and ${f(y)} = ${f(c)} × 10^${half} + ${f(d)}. Ordinary multiplication would need four smaller products (ac, ad, bc, bd). Karatsuba needs only three.`, null, null, 'running',
      { calc: `${head}x = ${f(x)}\ny = ${f(y)}\n\nLongest number: ${plural(longest, 'digit')}${padded ? ` (padded to ${n})` : ''}, so split at half = ${half}:\n\n  x = a × 10^${half} + b\n  y = c × 10^${half} + d\n\n  a = ${f(a)}   b = ${f(b)}\n  c = ${f(c)}   d = ${f(d)}\n\nOnly three multiplications are needed:\n  1) ac\n  2) bd\n  3) (a+b)(c+d) = ${f(a + b)} × ${f(c + d)}\n\nNext: solve them one by one.` });
    const ac = rec(a, c, depth + 1, 'ac');
    const bd = rec(b, d, depth + 1, 'bd');
    const mid = rec(a + b, c + d, depth + 1, '(a+b)(c+d)');
    const cross = mid - ac - bd;
    const v = ac * p * p + cross * p + bd;
    r.leave(f(v));
    r.snap(L.combine, `Combine: ${f(x)} × ${f(y)} = ${f(v)}`,
      `The three products are ac = ${f(ac)}, bd = ${f(bd)} and (a+b)(c+d) = ${f(mid)}. The cross term ad + bc comes free: ${f(mid)} − ${f(ac)} − ${f(bd)} = ${f(cross)}, with no fourth multiplication. Then ac × 10^${2 * half} + (ad+bc) × 10^${half} + bd = ${f(v)}.`, null, null, 'running',
      { calc: `${head}The three products are ready:\n  ac         = ${f(ac)}\n  bd         = ${f(bd)}\n  (a+b)(c+d) = ${f(mid)}\n\nCross term, with no fourth multiplication:\n  ad + bc = (a+b)(c+d) - ac - bd\n          = ${f(cross)}\n\nCombine:\n  x × y = ac × 10^${2 * half} + (ad+bc) × 10^${half} + bd\n        = ${f(v)}\n\nCheck against x × y: ${v === x * y ? 'MATCH' : 'MISMATCH'}` });
    return v;
  };

  const product = rec(x0, y0, 0, 'x × y');
  const check = product === x0 * y0;
  const levels = karatsubaLevels(x0, y0, cutoff);
  const bases = levels.reduce((s, l) => s + l.base, 0);
  r.snap(undefined, `${xIn} × ${yIn} = ${product}`,
    `Done: ${product}. This used ${plural(bases, 'ordinary multiplication')} of small numbers across ${plural(levels.length, 'level')}. Each split makes 3 calls (not 4), so the work grows like n^1.58 instead of n².`,
    null, null, 'done', { calc: `${xIn} × ${yIn} = ${product}\n\nCheck against ordinary multiplication: ${check ? 'MATCH' : 'MISMATCH'}` });
  return { steps: r.steps, result: { value: Number(product), calls: r.calls, depth: r.maxDepth, check, levels, shown: `${xIn} × ${yIn} = ${product}` } };
}

/** The chain of labels from the first call down to the one just entered, for example "x × y → ac → (a+b)(c+d)". */
function path(r: Rec): string {
  const names: string[] = [];
  let i = r.nodes.length - 1;
  while (i >= 0) { names.push(r.nodes[i].label); i = r.nodes[i].parent; }
  return names.reverse().join('  →  ');
}
