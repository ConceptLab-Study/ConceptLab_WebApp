export type Matrix = number[][];

const EPS = 1e-12;
const clean = (x: number): number => (Math.abs(x) < EPS ? 0 : Number(x.toPrecision(12)));
const cleanAll = (m: Matrix): Matrix => m.map((r) => r.map(clean));

function dims(m: Matrix): { rows: number; cols: number } {
  if (m.length === 0 || m[0].length === 0) throw new Error('Matrix is empty');
  const cols = m[0].length;
  if (m.some((r) => r.length !== cols)) throw new Error('Every row must have the same number of columns');
  return { rows: m.length, cols };
}

function requireSquare(m: Matrix): number {
  const { rows, cols } = dims(m);
  if (rows !== cols) throw new Error('Matrix must be square');
  return rows;
}

export function transpose(m: Matrix): Matrix {
  const { rows, cols } = dims(m);
  return Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => m[r][c]));
}

export function add(a: Matrix, b: Matrix): Matrix {
  const da = dims(a), db = dims(b);
  if (da.rows !== db.rows || da.cols !== db.cols) throw new Error('Matrices must have the same size to add');
  return cleanAll(a.map((row, i) => row.map((v, j) => v + b[i][j])));
}

export function multiply(a: Matrix, b: Matrix): Matrix {
  const da = dims(a), db = dims(b);
  if (da.cols !== db.rows) throw new Error(`Cannot multiply ${da.rows}×${da.cols} by ${db.rows}×${db.cols}`);
  return cleanAll(
    a.map((row) => Array.from({ length: db.cols }, (_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0))),
  );
}

/** Gaussian elimination with partial pivoting. */
export function determinant(m: Matrix): number {
  const n = requireSquare(m);
  const a = m.map((r) => [...r]);
  let det = 1;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    if (Math.abs(a[pivot][col]) < EPS) return 0;
    if (pivot !== col) { [a[pivot], a[col]] = [a[col], a[pivot]]; det = -det; }
    det *= a[col][col];
    for (let r = col + 1; r < n; r++) {
      const f = a[r][col] / a[col][col];
      for (let c = col; c < n; c++) a[r][c] -= f * a[col][c];
    }
  }
  return clean(det);
}

/** Gauss-Jordan inverse. */
export function inverse(m: Matrix): Matrix {
  const n = requireSquare(m);
  const a = m.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    if (Math.abs(a[pivot][col]) < EPS) throw new Error('Matrix is singular and has no inverse');
    [a[pivot], a[col]] = [a[col], a[pivot]];
    const p = a[col][col];
    for (let c = 0; c < 2 * n; c++) a[col][c] /= p;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r][col];
      for (let c = 0; c < 2 * n; c++) a[r][c] -= f * a[col][c];
    }
  }
  return cleanAll(a.map((r) => r.slice(n)));
}
