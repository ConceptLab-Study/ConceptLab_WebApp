export interface CallPos { depth: number; col: number }

/**
 * Places a tree whose nodes are listed parent-first. Leaves get consecutive columns from the left and a parent sits
 * over the middle of its first and last child, so nothing overlaps. Pure.
 */
export function layoutCallTree(parents: readonly number[]): CallPos[] {
  const n = parents.length;
  const children: number[][] = Array.from({ length: n }, () => []);
  const depth: number[] = Array.from({ length: n }, () => 0);
  parents.forEach((p, i) => {
    if (p >= 0 && p < i) { children[p].push(i); depth[i] = depth[p] + 1; }
  });
  const col: number[] = Array.from({ length: n }, () => 0);
  let next = 0;
  const place = (i: number): void => {
    if (children[i].length === 0) { col[i] = next++; return; }
    children[i].forEach(place);
    col[i] = (col[children[i][0]] + col[children[i][children[i].length - 1]]) / 2;
  };
  parents.forEach((p, i) => { if (p < 0 || p >= i) place(i); });
  return parents.map((_, i) => ({ depth: depth[i], col: col[i] }));
}
