/** Parse "1, 2 3\n4" style text into numbers. Throws on anything that is not a number. */
export function parseNumberList(text: string): number[] {
  const parts = text.split(/[\s,;]+/).filter((p) => p !== '');
  return parts.map((p) => {
    const n = Number(p);
    if (!Number.isFinite(n)) throw new Error(`"${p}" is not a number`);
    return n;
  });
}
