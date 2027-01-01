/**
 * Number formatting used across the calculator module.
 * Rule: 12 significant digits, trailing zeros removed, scientific notation
 * for |n| >= 1e15 or |n| < 1e-6.
 */
export const DEFAULT_SIGNIFICANT_DIGITS = 12;

export function formatNumber(n: number, significant = DEFAULT_SIGNIFICANT_DIGITS): string {
  if (Number.isNaN(n)) return 'NaN';
  if (!Number.isFinite(n)) return n > 0 ? 'Infinity' : '-Infinity';
  if (n === 0) return '0'; // also normalises -0
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) {
    const [mantissa, exponent] = n.toExponential(significant - 1).split('e');
    const m = mantissa.includes('.') ? mantissa.replace(/\.?0+$/, '') : mantissa;
    return `${m}e${exponent.replace('+', '')}`;
  }
  return Number(n.toPrecision(significant)).toString();
}
