/** Rounds away floating-point noise such as 0.30000000000000004 for display. */
export const fmt = (x: number): string => String(Math.round(x * 1e10) / 1e10);

/** "1 item", "2 items". */
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/**
 * Colours for telling processes or tasks apart. Fixed hex values with white text (every pair is at
 * least 4.5:1), so they look the same in light and dark mode.
 */
export const PALETTE: readonly string[] = [
  '#0f766e', '#4338ca', '#b45309', '#be123c', '#0369a1',
  '#6d28d9', '#4d7c0f', '#a21caf', '#374151', '#9a3412',
];
export const colorFor = (index: number): string => PALETTE[index % PALETTE.length];
