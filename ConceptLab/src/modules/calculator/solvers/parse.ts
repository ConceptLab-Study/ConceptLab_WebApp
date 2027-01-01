import { parseNumberList } from '../../../utils/numberList';

export { parseNumberList };

/** Rows split by newline or ";", columns by comma or whitespace. */
export function parseMatrix(text: string): number[][] {
  const rows = text.split(/[\n;]+/).map((r) => r.trim()).filter((r) => r !== '');
  if (rows.length === 0) throw new Error('Enter a matrix');
  const matrix = rows.map((r) => parseNumberList(r));
  const width = matrix[0].length;
  if (matrix.some((r) => r.length !== width)) throw new Error('Every row must have the same number of columns');
  return matrix;
}
