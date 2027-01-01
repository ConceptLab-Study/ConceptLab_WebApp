const need = (values: number[], min = 1): void => {
  if (values.length < min) {
    throw new Error(min === 1 ? 'Enter at least one number' : `Enter at least ${min} numbers`);
  }
};

export function mean(values: number[]): number {
  need(values);
  return values.reduce((s, v) => s + v, 0) / values.length;
}

export function median(values: number[]): number {
  need(values);
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

/** All most-frequent values, ascending. Empty when no value repeats. */
export function mode(values: number[]): number[] {
  need(values);
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const top = Math.max(...counts.values());
  if (top === 1) return [];
  return [...counts].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b);
}

export function variance(values: number[], kind: 'population' | 'sample' = 'population'): number {
  need(values, kind === 'sample' ? 2 : 1);
  const m = mean(values);
  const ss = values.reduce((s, v) => s + (v - m) ** 2, 0);
  return ss / (kind === 'sample' ? values.length - 1 : values.length);
}

export const standardDeviation = (values: number[], kind: 'population' | 'sample' = 'population'): number =>
  Math.sqrt(variance(values, kind));
