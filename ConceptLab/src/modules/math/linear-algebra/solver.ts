import { Steps, lineOf, need, nums, row, type VizTrace } from '../../statistics/shared/viz';
import type { AlgoInfo, PageConfig } from '../../statistics/shared/StatsPage';
import { g, isFin } from '../shared/helpers';
import { ONE, ZERO, Fr, clone, eqMat, identity, matMul, parseMatrix, type FMat } from './frac';
import { DET_CODE, EIGEN_CODE, GAUSS_CODE, GRAM_CODE, INVERSE_CODE, LU_CODE, MATMUL_CODE, VECTORS_CODE } from './code';

/**
 * Linear algebra with exact fractions (BigInt): Gaussian elimination, determinant, inverse, LU, matrix product.
 * Eigenvalues, vectors and Gram-Schmidt use ordinary decimals because their answers are not fractions in general.
 */
export type LinId = 'gauss' | 'det' | 'inverse' | 'lu' | 'matmul' | 'eigen' | 'vectors' | 'gramschmidt';
export const IDS: readonly LinId[] = ['gauss', 'det', 'inverse', 'lu', 'matmul', 'eigen', 'vectors', 'gramschmidt'];

export const LINES = {
  gauss: { find: lineOf(GAUSS_CODE, 'while (p < rows && m[p][c].n == 0) p++;'), swap: lineOf(GAUSS_CODE, 'swap(m[p], m[r]);'), scale: lineOf(GAUSS_CODE, 'for (auto& x : m[r]) x = x / pivot;'), elim: lineOf(GAUSS_CODE, 'm[i][j] = m[i][j] - k * m[r][j];'), free: lineOf(GAUSS_CODE, 'if (p == rows) continue;'), rank: lineOf(GAUSS_CODE, 'return r;') },
  det: { find: lineOf(DET_CODE, 'while (p < n && m[p][c].n == 0) p++;'), zero: lineOf(DET_CODE, 'if (p == n) return Frac(0);'), swap: lineOf(DET_CODE, 'det = det * Frac(-1);'), mul: lineOf(DET_CODE, 'det = det * m[c][c];'), elim: lineOf(DET_CODE, 'm[i][j] = m[i][j] - k * m[c][j];'), end: lineOf(DET_CODE, 'return det;') },
  inverse: { build: lineOf(INVERSE_CODE, 'aug[i][n + i] = Frac(1);'), find: lineOf(INVERSE_CODE, 'while (p < rows && m[p][c].n == 0) p++;'), swap: lineOf(INVERSE_CODE, 'swap(m[p], m[r]);'), scale: lineOf(INVERSE_CODE, 'for (auto& x : m[r]) x = x / pivot;'), elim: lineOf(INVERSE_CODE, 'm[i][j] = m[i][j] - k * m[r][j];'), singular: lineOf(INVERSE_CODE, 'if (rref(aug, n) < n) return false;'), take: lineOf(INVERSE_CODE, 'inv[i][j] = aug[i][n + j];') },
  lu: { find: lineOf(LU_CODE, 'while (p < n && r.U[p][c].n == 0) p++;'), swap: lineOf(LU_CODE, 'swap(r.perm[p], r.perm[c]);'), mult: lineOf(LU_CODE, 'r.L[i][c] = k;'), elim: lineOf(LU_CODE, 'r.U[i][j] = r.U[i][j] - k * r.U[c][j];'), end: lineOf(LU_CODE, 'return r;') },
  matmul: { cell: lineOf(MATMUL_CODE, 'c[i][j] = c[i][j] + a[i][k] * b[k][j];'), end: lineOf(MATMUL_CODE, 'return c;') },
  eigen: { poly: lineOf(EIGEN_CODE, 'double disc = t * t - 4 * det;'), cubic: lineOf(EIGEN_CODE, 'double q = -2 * t * t * t / 27 + t * s / 3 - d;'), roots: lineOf(EIGEN_CODE, 'sort(y, y + 3, greater<double>());'), vec: lineOf(EIGEN_CODE, 'v[pivotCol[i]] = -m[i][f];'), unit: lineOf(EIGEN_CODE, 'for (double& x : v) x /= sqrt(len);') },
  vectors: { dot: lineOf(VECTORS_CODE, 's += u[i] * v[i];'), norm: lineOf(VECTORS_CODE, 'double norm(const Vec& u)'), angle: lineOf(VECTORS_CODE, 'return acos(c) * 180 / M_PI;'), proj: lineOf(VECTORS_CODE, 'double k = dot(u, v) / dot(v, v);'), cross: lineOf(VECTORS_CODE, 'return {u[1] * v[2] - u[2] * v[1],') },
  gramschmidt: { sub: lineOf(GRAM_CODE, 'w[k] -= dot * e[k];'), norm: lineOf(GRAM_CODE, 'norm = sqrt(norm);'), skip: lineOf(GRAM_CODE, 'if (norm < 1e-9) continue;'), unit: lineOf(GRAM_CODE, 'for (double& x : w) x /= norm;'), end: lineOf(GRAM_CODE, 'return q;') },
};
const L = LINES;
export const CODE_BY_ID = { gauss: GAUSS_CODE, det: DET_CODE, inverse: INVERSE_CODE, lu: LU_CODE, matmul: MATMUL_CODE, eigen: EIGEN_CODE, vectors: VECTORS_CODE, gramschmidt: GRAM_CODE } as const;

const tbl = (m: FMat, headers: readonly string[], hi: readonly number[] = []) => ({ headers, rows: m.map((r) => r.map((x) => x.toString())), highlight: hi });
const colNames = (n: number, withB: boolean) => [...Array.from({ length: n }, (_, j) => `x${j + 1}`), ...(withB ? ['b'] : [])];

// ---------------- Gaussian elimination (shared by gauss and inverse) ----------------
interface RrefLines { find: number; swap: number; scale: number; elim: number; free?: number }
export function rrefSteps(s: Steps, m: FMat, cols: number, headers: readonly string[], ln: RrefLines, rowLabel = (i: number) => `R${i + 1}`) {
  const rows = m.length;
  let r = 0;
  const pivots: number[] = [];
  for (let c = 0; c < cols && r < rows; c++) {
    let p = r;
    while (p < rows && m[p][c].zero) p++;
    if (p === rows) { s.add(ln.free ?? ln.find, `Column ${c + 1}: no pivot`, `Every entry from row ${r + 1} down in column ${c + 1} is 0, so there is nothing to use as a pivot. This column is a free column: its variable can take any value.`, { table: tbl(m, headers) }); continue; }
    s.add(ln.find, `Column ${c + 1}: pivot ${m[p][c]} in row ${p + 1}`, `Look down column ${c + 1} from row ${r + 1} for the first non-zero entry. It is ${m[p][c]} in row ${p + 1}. A pivot is the number we use to clear the rest of its column.`, { table: tbl(m, headers, [p]) });
    if (p !== r) { [m[p], m[r]] = [m[r], m[p]]; s.add(ln.swap, `Swap ${rowLabel(p)} and ${rowLabel(r)}`, `The pivot must sit in row ${r + 1}, so swap rows ${p + 1} and ${r + 1}. Swapping rows never changes the solutions.`, { table: tbl(m, headers, [r]) }); }
    const pv = m[r][c];
    m[r] = m[r].map((x) => x.div(pv));
    s.add(ln.scale, `${rowLabel(r)} ÷ ${pv}`, `Divide row ${r + 1} by the pivot ${pv} so that the pivot becomes 1.`, { table: tbl(m, headers, [r]) });
    for (let i = 0; i < rows; i++) {
      if (i === r || m[i][c].zero) continue;
      const k = m[i][c];
      m[i] = m[i].map((x, j) => x.sub(k.mul(m[r][j])));
      s.add(ln.elim, `${rowLabel(i)} − (${k}) × ${rowLabel(r)}`, `Subtract ${k} times row ${r + 1} from row ${i + 1} to make the entry in column ${c + 1} equal to 0.`, { table: tbl(m, headers, [i]) });
    }
    pivots.push(c);
    r++;
  }
  return { rank: r, pivots };
}

export function traceGauss(A: FMat, b: FMat | null): VizTrace {
  const n = A[0].length, rows = A.length;
  if (b) { need(b.length === rows && b.every((x) => x.length === 1), `b needs ${rows} number(s), one per row of A`); }
  const m = A.map((r, i) => (b ? [...r, b[i][0]] : [...r]));
  const hd = colNames(n, !!b);
  const s = new Steps();
  s.add(undefined, b ? `Augmented matrix [A | b], ${rows} equations, ${n} unknowns` : `Row-reduce A (${rows} × ${n})`, b ? 'Each row is one equation, with the numbers in front of x₁, x₂, … and the right-hand side b. Gaussian elimination uses three safe moves (swap rows, scale a row, add a multiple of one row to another) to reach a form where the answer can be read off.' : 'Row reduction uses three safe moves: swap two rows, scale a row, add a multiple of one row to another. It reaches reduced row echelon form (RREF), where each pivot is 1 and is the only non-zero entry in its column.', { table: tbl(m, hd), plot: line2d(A, b) });
  const { rank, pivots } = rrefSteps(s, m, n, hd, L.gauss);
  const free = Array.from({ length: n }, (_, j) => j).filter((j) => !pivots.includes(j));
  let consistent = true;
  if (b) for (let i = rank; i < rows; i++) if (!m[i][n].zero) consistent = false;
  const results = [row('Rank', String(rank)), row('Pivot columns', pivots.map((p) => `x${p + 1}`).join(', ') || 'none'), row('Free variables', free.map((p) => `x${p + 1}`).join(', ') || 'none')];
  let answer: string, expl: string;
  const vals: Record<string, number> = { rank, free: free.length, consistent: b ? (consistent ? 1 : 0) : 1 };
  if (!b) {
    answer = `rank = ${rank}; ${n - rank} free column(s); ${rank === n && rank === rows ? 'A is invertible' : 'A is not invertible'}`;
    expl = `RREF has ${rank} pivot(s), so the rank is ${rank}. The nullity (dimension of the null space) is n − rank = ${n - rank}.`;
  } else if (!consistent) {
    answer = 'No solution (inconsistent)';
    expl = `A row reads 0 = ${m.slice(rank).find((r) => !r[n].zero)?.[n]}, which is impossible, so the equations contradict each other: there is no solution. (Rank of A is ${rank} but the rank of [A | b] is ${rank + 1}.)`;
  } else if (free.length === 0) {
    answer = `Unique solution: ${m.slice(0, n).map((r, i) => `x${i + 1} = ${r[n]}`).join(', ')}`;
    expl = `Every unknown has a pivot, so reading the last column gives the one solution: ${answer.replace('Unique solution: ', '')}. Substituting it into the original equations makes every one true.`;
    results.push(...m.slice(0, n).map((r, i) => row(`x${i + 1}`, r[n].toString())));
    m.slice(0, n).forEach((r, i) => { vals[`x${i + 1}`] = r[n].num(); });
  } else {
    const term = (c: Fr, f: number) => (c.zero ? '' : ` ${c.n < 0n ? '+' : '−'} ${(c.n < 0n ? c.neg() : c).one ? '' : `${c.n < 0n ? c.neg() : c}·`}x${f + 1}`);
    const parts = pivots.map((pc, i) => `x${pc + 1} = ${m[i][n]}${free.map((f) => term(m[i][f], f)).join('')}`);
    answer = `Infinitely many solutions: ${parts.join(', ')} (${free.map((f) => `x${f + 1}`).join(', ')} free)`;
    expl = `There are ${free.length} free variable(s), so the system has infinitely many solutions: pick any values for ${free.map((f) => `x${f + 1}`).join(', ')} and the rest follow: ${parts.join('; ')}.`;
  }
  s.add(L.gauss.rank, answer, expl, { table: tbl(m, hd), results, plot: b && n === 2 && rows === 2 && consistent ? line2d(A, b, free.length === 0 ? [m[0][2].num(), m[1][2].num()] : undefined) : undefined });
  return s.finish(answer, vals);
}

/** For a 2×2 system, the two lines a·x + b·y = c and the point where they cross. */
function line2d(A: FMat, b: FMat | null, sol?: [number, number]) {
  if (!b || A.length !== 2 || A[0].length !== 2) return null;
  const xs = Array.from({ length: 61 }, (_, i) => -6 + (12 * i) / 60);
  const curves = A.map((r, i) => ({ xs, ys: xs.map((x) => (r[1].zero ? NaN : (b[i][0].num() - r[0].num() * x) / r[1].num())), label: `row ${i + 1}`, tone: (i === 0 ? 'a' : 'b') as 'a' | 'b' }));
  const vlines = A.flatMap((r, i) => (r[1].zero && !r[0].zero ? [{ x: b[i][0].num() / r[0].num(), label: `row ${i + 1}`, tone: (i === 0 ? 'a' : 'b') as 'a' | 'b' }] : []));
  return { kind: 'fn' as const, xs, ys: xs.map(() => NaN), curves, vlines, points: sol ? [{ x: sol[0], y: sol[1], label: 'solution', tone: 'c' as const }] : undefined };
}

export function traceDet(A: FMat): VizTrace {
  need(A.length === A[0].length, `The determinant needs a square matrix, but this is ${A.length} × ${A[0].length}`);
  const n = A.length, m = clone(A), hd = colNames(n, false);
  const s = new Steps();
  let det = ONE;
  s.add(undefined, `Determinant of a ${n} × ${n} matrix`, `The determinant is one number that says how the matrix scales area (2×2) or volume (3×3), and whether it can be inverted (non-zero) or not (zero). We reduce to a triangle: swapping rows flips the sign, adding a multiple of one row to another changes nothing, and the determinant of a triangular matrix is the product of its diagonal.`, { table: tbl(m, hd) });
  for (let c = 0; c < n; c++) {
    let p = c;
    while (p < n && m[p][c].zero) p++;
    if (p === n) { s.add(L.det.zero, `Column ${c + 1} is all zeros below the diagonal: det = 0`, 'No pivot is available, so the matrix is singular and its determinant is 0 (the rows are dependent; no inverse exists).', { table: tbl(m, hd), results: [row('det', '0')] }); return s.finish('det = 0 (singular)', { det: 0 }); }
    s.add(L.det.find, `Column ${c + 1}: pivot ${m[p][c]} in row ${p + 1}`, `The first non-zero entry on or below the diagonal in column ${c + 1} is ${m[p][c]} (row ${p + 1}).`, { table: tbl(m, hd, [p]) });
    if (p !== c) { [m[p], m[c]] = [m[c], m[p]]; det = det.mul(new Fr(-1)); s.add(L.det.swap, `Swap rows ${p + 1} and ${c + 1}: sign flips`, `A row swap multiplies the determinant by −1. The running product is now ${det}.`, { table: tbl(m, hd, [c]) }); }
    det = det.mul(m[c][c]);
    s.add(L.det.mul, `Multiply by the pivot ${m[c][c]}: running product ${det}`, `The determinant is the product of the pivots (with the sign changes). So far: ${det}.`, { table: tbl(m, hd, [c]) });
    for (let i = c + 1; i < n; i++) {
      if (m[i][c].zero) continue;
      const k = m[i][c].div(m[c][c]);
      m[i] = m[i].map((x, j) => (j < c ? x : x.sub(k.mul(m[c][j]))));
      s.add(L.det.elim, `R${i + 1} − (${k}) × R${c + 1}`, `Subtract ${k} times row ${c + 1} from row ${i + 1} to clear column ${c + 1}. This does not change the determinant.`, { table: tbl(m, hd, [i]) });
    }
  }
  const ans = `det = ${det}${det.zero ? '' : det.n < 0n ? ' (negative: the matrix flips orientation)' : ''}`;
  s.add(L.det.end, ans, `The determinant is ${det}. ${n === 2 ? `Check with the 2 × 2 formula ad − bc = ${A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0]))}.` : n === 3 ? 'For a 3 × 3 matrix you can check it with the rule of Sarrus.' : ''} A non-zero determinant means the matrix is invertible.`, { results: [row('det A', det.toString()), row('Invertible?', det.zero ? 'no' : 'yes')] });
  return s.finish(ans, { det: det.num() });
}

export function traceInverse(A: FMat): VizTrace {
  need(A.length === A[0].length, `Only a square matrix can have an inverse, but this is ${A.length} × ${A[0].length}`);
  const n = A.length, hd = [...colNames(n, false), ...Array.from({ length: n }, (_, j) => `e${j + 1}`)];
  const m = A.map((r, i) => [...r, ...identity(n)[i]]);
  const s = new Steps();
  s.add(L.inverse.build, 'Write [A | I]', 'To find the inverse, put the identity matrix I next to A. Row operations that turn A into I will, at the same time, turn I into A⁻¹.', { table: tbl(m, hd) });
  const { rank } = rrefSteps(s, m, n, hd, L.inverse);
  if (rank < n) {
    s.add(L.inverse.singular, 'A has no inverse', `Only ${rank} pivot(s) were found for ${n} columns: the rows of A depend on each other (its determinant is 0), so A cannot be turned into I and has no inverse.`, { table: tbl(m, hd), results: [row('Rank', String(rank)), row('Invertible?', 'no')] });
    return s.finish('Singular: no inverse exists', { invertible: 0, rank });
  }
  const inv = m.map((r) => r.slice(n));
  const check = eqMat(matMul(A, inv), identity(n));
  s.add(L.inverse.take, 'The right half is A⁻¹', `A became I, so the right half is the inverse. Check: A × A⁻¹ = I is ${check ? 'true' : 'FALSE'} (computed exactly).`, { table: tbl(inv, colNames(n, false).map((c) => `A⁻¹ ${c}`)), results: [row('A × A⁻¹ = I?', check ? 'yes' : 'no')] });
  return s.finish(`Inverse found (A × A⁻¹ = I: ${check ? 'verified' : 'FAILED'})`, { invertible: 1, verified: check ? 1 : 0 });
}

export interface LUResult { L: FMat; U: FMat; perm: number[] }
export function luCore(a: FMat): LUResult {
  const n = a.length;
  const Lm: FMat = Array.from({ length: n }, () => Array.from({ length: n }, () => ZERO)), U = clone(a), perm = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n; i++) Lm[i][i] = ONE;
  for (let c = 0; c < n; c++) {
    let p = c;
    while (p < n && U[p][c].zero) p++;
    if (p === n) continue;
    if (p !== c) { [U[p], U[c]] = [U[c], U[p]]; [perm[p], perm[c]] = [perm[c], perm[p]]; for (let j = 0; j < c; j++) [Lm[p][j], Lm[c][j]] = [Lm[c][j], Lm[p][j]]; }
    for (let i = c + 1; i < n; i++) {
      const k = U[i][c].div(U[c][c]);
      Lm[i][c] = k;
      for (let j = c; j < n; j++) U[i][j] = U[i][j].sub(k.mul(U[c][j]));
    }
  }
  return { L: Lm, U, perm };
}
export function traceLU(A: FMat): VizTrace {
  need(A.length === A[0].length, `LU needs a square matrix, but this is ${A.length} × ${A[0].length}`);
  const n = A.length;
  const Lm: FMat = Array.from({ length: n }, () => Array.from({ length: n }, () => ZERO)), U = clone(A), perm = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n; i++) Lm[i][i] = ONE;
  const hd = [...Array.from({ length: n }, (_, j) => `L${j + 1}`), ...Array.from({ length: n }, (_, j) => `U${j + 1}`)];
  const both = () => ({ headers: hd, rows: Lm.map((r, i) => [...r.map((x) => x.toString()), ...U[i].map((x) => x.toString())]) });
  const s = new Steps();
  s.add(undefined, 'Factor A as P⁻¹ L U', 'LU decomposition records Gaussian elimination as two triangular matrices: U (upper, the result of elimination) and L (lower, holding the multipliers used). Triangular systems are quick to solve, so once A = LU is known, solving A x = b is cheap for many different b. If rows had to be swapped we also track the permutation P, so that P A = L U.', { table: both() });
  for (let c = 0; c < n; c++) {
    let p = c;
    while (p < n && U[p][c].zero) p++;
    if (p === n) { s.add(L.lu.find, `Column ${c + 1}: no pivot`, 'Everything below the diagonal in this column is already 0 (or the column is empty), so there is nothing to eliminate; A is singular.', { table: both() }); continue; }
    s.add(L.lu.find, `Column ${c + 1}: pivot ${U[p][c]} in row ${p + 1}`, `The first non-zero entry on or below the diagonal is ${U[p][c]} in row ${p + 1}.`, { table: { ...both(), highlight: [p] } });
    if (p !== c) { [U[p], U[c]] = [U[c], U[p]]; [perm[p], perm[c]] = [perm[c], perm[p]]; for (let j = 0; j < c; j++) [Lm[p][j], Lm[c][j]] = [Lm[c][j], Lm[p][j]]; s.add(L.lu.swap, `Swap rows ${p + 1} and ${c + 1}`, `A row swap is recorded in the permutation P (now ${perm.map((x) => x + 1).join(', ')}). The multipliers already stored in L move with their rows.`, { table: both() }); }
    for (let i = c + 1; i < n; i++) {
      const k = U[i][c].div(U[c][c]);
      Lm[i][c] = k;
      s.add(L.lu.mult, `Multiplier L${i + 1}${c + 1} = ${k}`, `To clear U[${i + 1}][${c + 1}] we need k = ${U[i][c]} ÷ ${U[c][c]} = ${k}. Store it in L.`, { table: { ...both(), highlight: [i] } });
      for (let j = c; j < n; j++) U[i][j] = U[i][j].sub(k.mul(U[c][j]));
      s.add(L.lu.elim, `R${i + 1} − (${k}) × R${c + 1}`, `Subtract ${k} times row ${c + 1} from row ${i + 1}.`, { table: { ...both(), highlight: [i] } });
    }
  }
  const P: FMat = perm.map((pi) => Array.from({ length: n }, (_, j) => (j === pi ? ONE : ZERO)));
  const ok = eqMat(matMul(P, A), matMul(Lm, U));
  s.add(L.lu.end, `Check: P A = L U is ${ok ? 'true' : 'FALSE'}`, `Multiplying L and U back together gives exactly P A (computed exactly with fractions). L is lower triangular with 1s on the diagonal; U is upper triangular. The permutation P sends row i of A to position ${perm.map((x) => x + 1).join(', ')}.`, { results: [row('P A = L U?', ok ? 'yes' : 'no'), row('Row order', perm.map((x) => x + 1).join(', '))] });
  return s.finish(`P A = L U ${ok ? 'verified' : 'FAILED'}`, { verified: ok ? 1 : 0 });
}

export function traceMatMul(A: FMat, B: FMat): VizTrace {
  need(A[0].length === B.length, `A has ${A[0].length} columns but B has ${B.length} rows: they must be equal to multiply A × B`);
  const m = A.length, n = B.length, p = B[0].length;
  const C: string[][] = Array.from({ length: m }, () => Array.from({ length: p }, () => '?'));
  const hd = Array.from({ length: p }, (_, j) => `C${j + 1}`);
  const s = new Steps();
  s.add(undefined, `A (${m} × ${n}) times B (${n} × ${p}) gives C (${m} × ${p})`, `Each entry of C is a row of A dotted with a column of B: C[i][j] = Σ A[i][k] · B[k][j]. This only works because A has ${n} columns and B has ${n} rows. Matrix multiplication is not commutative: B × A is usually different (or not even possible).`, { table: { headers: hd, rows: C.map((r) => [...r]) } });
  const out: FMat = [];
  for (let i = 0; i < m; i++) {
    const rowV: Fr[] = [];
    for (let j = 0; j < p; j++) {
      let sum = ZERO;
      for (let k = 0; k < n; k++) sum = sum.add(A[i][k].mul(B[k][j]));
      rowV.push(sum); C[i][j] = sum.toString();
    }
    out.push(rowV);
    s.add(L.matmul.cell, `Row ${i + 1} of C = (${rowV.map(String).join(', ')})`, `Row ${i + 1} of A is (${A[i].map(String).join(', ')}). Dot it with each column of B. For example C[${i + 1}][1] = ${A[i].map((x, k) => `${x}·${B[k][0]}`).join(' + ')} = ${rowV[0]}.`, { table: { headers: hd, rows: C.map((r) => [...r]), highlight: [i] } });
  }
  s.add(L.matmul.end, 'Product C = A × B', `All ${m * p} entries are filled in. The work was ${m * p * n} multiplications.`, { results: [row('Size of C', `${m} × ${p}`), ...(m === p ? [row('trace C', out.reduce((t, r, i) => t.add(r[i]), ZERO).toString())] : [])] });
  return s.finish(`C = A × B is ${m} × ${p}: [${out.map((r) => r.map(String).join(' ')).join(' ; ')}]`, { rows: m, cols: p, c00: out[0][0].num() });
}

// ---------------- eigenvalues (decimals) ----------------
export interface Roots { re: number[]; im: number[] }
export function eigenvalues2(a: number, b: number, c: number, d: number): Roots {
  const t = a + d, det = a * d - b * c, disc = t * t - 4 * det;
  if (disc >= 0) { const sq = Math.sqrt(disc); return { re: [(t + sq) / 2, (t - sq) / 2], im: [0, 0] }; }
  const sq = Math.sqrt(-disc) / 2;
  return { re: [t / 2, t / 2], im: [sq, -sq] };
}
const det3n = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
export function eigenvalues3(m: number[][]): Roots {
  const t = m[0][0] + m[1][1] + m[2][2];
  const s = m[0][0] * m[1][1] - m[0][1] * m[1][0] + m[0][0] * m[2][2] - m[0][2] * m[2][0] + m[1][1] * m[2][2] - m[1][2] * m[2][1];
  const d = det3n(m);
  const p = s - (t * t) / 3, q = (-2 * t * t * t) / 27 + (t * s) / 3 - d;
  const disc = (q * q) / 4 + (p * p * p) / 27, scale = Math.max((q * q) / 4, Math.abs((p * p * p) / 27)), sh = t / 3;
  if (disc > 1e-10 * Math.max(scale, 1e-30)) {
    const sq = Math.sqrt(disc), u = Math.cbrt(-q / 2 + sq), v = Math.cbrt(-q / 2 - sq), w = ((u - v) * Math.sqrt(3)) / 2, re = -(u + v) / 2 + sh;
    return { re: [u + v + sh, re, re], im: [0, w, -w] };
  }
  const y = [Math.cbrt(-q), Math.cbrt(-q), Math.cbrt(-q)];
  if (p < -1e-12) {
    const mm = 2 * Math.sqrt(-p / 3), arg = Math.max(-1, Math.min(1, (3 * q) / (p * mm))), th = Math.acos(arg) / 3;
    for (let k = 0; k < 3; k++) y[k] = mm * Math.cos(th - (2 * Math.PI * k) / 3);
  }
  y.sort((a, b) => b - a);
  return { re: [y[0] + sh, y[1] + sh, y[2] + sh], im: [0, 0, 0] };
}
export function nullspace(mIn: number[][]): number[][] {
  const m = mIn.map((r) => [...r]), rows = m.length, cols = m[0].length;
  let r = 0, big = 0;
  for (const rw of m) for (const x of rw) big = Math.max(big, Math.abs(x));
  const tol = 1e-7 * (1 + big), pivotCol: number[] = [];
  for (let c = 0; c < cols && r < rows; c++) {
    let p = r;
    for (let i = r; i < rows; i++) if (Math.abs(m[i][c]) > Math.abs(m[p][c])) p = i;
    if (Math.abs(m[p][c]) < tol) continue;
    [m[p], m[r]] = [m[r], m[p]];
    const pv = m[r][c];
    m[r] = m[r].map((x) => x / pv);
    for (let i = 0; i < rows; i++) { if (i === r) continue; const k = m[i][c]; for (let j = 0; j < cols; j++) m[i][j] -= k * m[r][j]; }
    pivotCol.push(c); r++;
  }
  const basis: number[][] = [];
  for (let f = 0; f < cols; f++) {
    if (pivotCol.includes(f)) continue;
    const v = new Array<number>(cols).fill(0);
    v[f] = 1;
    for (let i = 0; i < pivotCol.length; i++) v[pivotCol[i]] = -m[i][f];
    const len = Math.sqrt(v.reduce((a, x) => a + x * x, 0));
    basis.push(v.map((x) => x / len));
  }
  return basis;
}
const cx = (re: number, im: number) => (Math.abs(im) < 1e-12 ? g(re) : `${g(re)} ${im < 0 ? '−' : '+'} ${g(Math.abs(im))}i`);

export function traceEigen(A: FMat): VizTrace {
  need(A.length === A[0].length && (A.length === 2 || A.length === 3), 'Eigenvalues here work for a 2 × 2 or 3 × 3 square matrix');
  const n = A.length, a = A.map((r) => r.map((x) => x.num()));
  need(a.flat().every(isFin), 'Entries are too large');
  const tr = a.reduce((t, r, i) => t + r[i], 0);
  const detE = traceDetExact(A);
  const sumMinors = n === 3 ? A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0])).add(A[0][0].mul(A[2][2]).sub(A[0][2].mul(A[2][0]))).add(A[1][1].mul(A[2][2]).sub(A[1][2].mul(A[2][1]))) : null;
  const roots = n === 2 ? eigenvalues2(a[0][0], a[0][1], a[1][0], a[1][1]) : eigenvalues3(a);
  const s = new Steps();
  const hd = colNames(n, false);
  s.add(undefined, `Eigenvectors keep their direction`, `An eigenvector v of A is a non-zero vector that A only stretches: A v = λ v. The stretch factor λ is the eigenvalue. To find them we solve det(A − λI) = 0, the characteristic equation, and then, for each λ, solve (A − λI) v = 0.`, { table: tbl(A, hd), plot: n === 2 ? squarePlot(a) : undefined });
  const poly = n === 2 ? `λ² − (${A[0][0].add(A[1][1])})λ + (${detE}) = 0` : `λ³ − (${A[0][0].add(A[1][1]).add(A[2][2])})λ² + (${sumMinors})λ − (${detE}) = 0`;
  s.add(n === 2 ? L.eigen.poly : L.eigen.cubic, `Characteristic equation: ${poly}`, `det(A − λI) expands to a polynomial in λ. The coefficients are the trace (sum of the diagonal) = ${A.reduce((t, r, i) => t.add(r[i]), ZERO)}${n === 3 ? `, the sum of the principal 2 × 2 minors = ${sumMinors}` : ''} and the determinant = ${detE}. Its roots are the eigenvalues.`, { results: [row('Trace', A.reduce((t, r, i) => t.add(r[i]), ZERO).toString()), row('Determinant', detE.toString()), row('Equation', poly)] });
  const real = roots.re.map((r, i) => ({ r, im: roots.im[i] }));
  s.add(L.eigen.roots, `Eigenvalues: ${real.map((x) => cx(x.r, x.im)).join(', ')}`, `${real.every((x) => Math.abs(x.im) < 1e-12) ? 'All eigenvalues are real.' : 'Some eigenvalues are complex (they come in conjugate pairs). That means the matrix turns every vector (a rotation is mixed in), so no real direction stays fixed.'} Check: they add up to the trace (${g(roots.re.reduce((x, y) => x + y, 0))} versus ${g(tr)}) and multiply to the determinant.`, { results: real.map((x, i) => row(`λ${i + 1}`, cx(x.r, x.im))) });
  // eigenvectors for each distinct real eigenvalue
  const distinct: { r: number; mult: number }[] = [];
  real.filter((x) => Math.abs(x.im) < 1e-9).forEach((x) => { const f = distinct.find((d) => Math.abs(d.r - x.r) < 1e-6 * (1 + Math.abs(x.r))); if (f) f.mult++; else distinct.push({ r: x.r, mult: 1 }); });
  const vecs: { r: number; v: number[] }[] = [];
  let worst = 0;
  distinct.forEach((d) => {
    const M = a.map((r, i) => r.map((x, j) => x - (i === j ? d.r : 0)));
    const basis = nullspace(M);
    const res = Math.max(0, ...basis.map((v) => Math.max(...a.map((r, i) => Math.abs(r.reduce((t, x, j) => t + x * v[j], 0) - d.r * v[i])))));
    worst = Math.max(worst, res);
    basis.forEach((v) => vecs.push({ r: d.r, v }));
    s.add(L.eigen.vec, `λ = ${g(d.r)}: ${basis.length === 0 ? 'no eigenvector found' : `eigenvector ${basis.map((v) => `(${v.map(g).join(', ')})`).join(' and ')}`}`, basis.length === 0 ? `Solving (A − ${g(d.r)}I) v = 0 gave only v = 0 within rounding.` : `Subtract ${g(d.r)} from the diagonal and solve (A − λI) v = 0 by row reduction. The free variable gives the direction ${basis.map((v) => `(${v.map(g).join(', ')})`).join(' and ')} (scaled to length 1). Check A v = λ v: the biggest difference is ${res.toExponential(1)}. ${basis.length < d.mult ? `The eigenvalue appears ${d.mult} times but has only ${basis.length} independent eigenvector(s): the matrix is defective (not diagonalisable).` : ''}`, { results: [row(`Eigenvectors for λ = ${g(d.r)}`, basis.map((v) => `(${v.map(g).join(', ')})`).join(' ; ') || 'none')], plot: n === 2 ? squarePlot(a, vecs.map((q) => ({ ...q }))) : undefined });
  });
  const cplx = real.some((x) => Math.abs(x.im) >= 1e-9);
  s.add(L.eigen.unit, 'Summary', `${cplx ? 'The complex eigenvalues have complex eigenvectors, which are not shown here. ' : ''}In the picture (2 × 2 case) the dashed square is the unit square and the solid shape is where A sends it. Eigenvectors are the directions that stay on their own line.`, { results: [row('Largest |A v − λv|', worst.toExponential(1))] });
  return s.finish(`Eigenvalues: ${real.map((x) => cx(x.r, x.im)).join(', ')}`, { l1: roots.re[0], l2: roots.re[1], ...(n === 3 ? { l3: roots.re[2] } : {}), im1: roots.im[0], im2: roots.im[1], residual: worst });
}
function traceDetExact(A: FMat): Fr {
  if (A.length === 2) return A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0]));
  const [a, b, c] = A[0], [d, e, f] = A[1], [h, i, j] = A[2];
  return a.mul(e.mul(j).sub(f.mul(i))).sub(b.mul(d.mul(j).sub(f.mul(h)))).add(c.mul(d.mul(i).sub(e.mul(h))));
}
function squarePlot(a: number[][], vecs: { r: number; v: number[] }[] = []) {
  const img = (x: number, y: number): [number, number] => [a[0][0] * x + a[0][1] * y, a[1][0] * x + a[1][1] * y];
  const corners: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const pts = corners.map(([x, y]) => img(x, y));
  const m = Math.max(1, ...pts.flat().map(Math.abs), ...vecs.flatMap((q) => [Math.abs(q.r) * Math.abs(q.v[0]), Math.abs(q.r) * Math.abs(q.v[1])]));
  const range = Math.ceil(m + 0.5);
  return { kind: 'vectors' as const, range, polygons: [{ pts: corners, tone: 'a' as const, dashed: true }, { pts, tone: 'b' as const }], vectors: [...vecs.slice(0, 3).flatMap((q, i) => [{ x: q.v[0], y: q.v[1], label: `v${i + 1}`, tone: 'c' as const }, { x: q.r * q.v[0], y: q.r * q.v[1], label: `λ v${i + 1}`, tone: 'b' as const }])] };
}

// ---------------- vectors ----------------
const dotV = (u: number[], v: number[]) => u.reduce((s, x, i) => s + x * v[i], 0);
export function traceVectors(u: number[], v: number[]): VizTrace {
  need(u.length === v.length && (u.length === 2 || u.length === 3), 'Use two vectors, both with 2 or both with 3 numbers');
  need(u.concat(v).every((x) => Math.abs(x) <= 1e6), 'Numbers must be at most 1,000,000 in size');
  const d = dotV(u, v), nu = Math.sqrt(dotV(u, u)), nv = Math.sqrt(dotV(v, v));
  const s = new Steps();
  const range = Math.max(2, Math.ceil(Math.max(...u.map(Math.abs), ...v.map(Math.abs)) + 1));
  const base = u.length === 2 ? { kind: 'vectors' as const, range, vectors: [{ x: u[0], y: u[1], label: 'u', tone: 'a' as const }, { x: v[0], y: v[1], label: 'v', tone: 'b' as const }], polygons: [] as { pts: [number, number][]; tone?: 'a' | 'b' | 'c'; dashed?: boolean }[] } : null;
  s.add(undefined, `u = (${u.join(', ')}), v = (${v.join(', ')})`, 'Vectors have a length and a direction. The dot product, the angle, the projection and (in 3D) the cross product all describe how two vectors relate.', { plot: base });
  s.add(L.vectors.dot, `u · v = ${g(d)}`, `Multiply matching entries and add: ${u.map((x, i) => `${g(x)}·${g(v[i])}`).join(' + ')} = ${g(d)}. ${d === 0 ? 'Zero means the vectors are perpendicular (orthogonal).' : d > 0 ? 'Positive means the angle between them is less than 90°.' : 'Negative means the angle is more than 90°.'}`, { results: [row('u · v', g(d))] });
  s.add(L.vectors.norm, `|u| = ${g(nu)}, |v| = ${g(nv)}`, `The length is the square root of the sum of squares: |u| = √(u · u) = ${g(nu)} and |v| = ${g(nv)}.`, { results: [row('|u|', g(nu)), row('|v|', g(nv))] });
  need(nu > 0 && nv > 0, 'A zero vector has no direction: the angle and projection are undefined');
  const c = Math.max(-1, Math.min(1, d / (nu * nv))), ang = (Math.acos(c) * 180) / Math.PI;
  s.add(L.vectors.angle, `Angle = ${g(ang)}°`, `From u · v = |u||v| cos θ, cos θ = ${g(c)}, so θ = ${g(ang)}°.`, { results: [row('Angle', `${g(ang)}°`)] });
  const k = d / dotV(v, v), proj = v.map((x) => x * k), perp = u.map((x, i) => x - proj[i]);
  const plot2 = base ? { ...base, vectors: [...base.vectors, { x: proj[0], y: proj[1], label: 'proj', tone: 'c' as const }, { x: perp[0], y: perp[1], label: 'rest', tone: 'c' as const, from: [proj[0], proj[1]] as const }] } : null;
  s.add(L.vectors.proj, `Projection of u onto v = (${proj.map(g).join(', ')})`, `The part of u that points along v is (u · v ÷ v · v) v = ${g(k)} · v = (${proj.map(g).join(', ')}). What is left over, u − proj = (${perp.map(g).join(', ')}), is perpendicular to v (its dot product with v is ${g(Math.abs(dotV(perp, v)) < 1e-9 ? 0 : dotV(perp, v))}).`, { plot: plot2, results: [row('proj_v u', `(${proj.map(g).join(', ')})`)] });
  const vals: Record<string, number> = { dot: d, normU: nu, normV: nv, angle: ang, projScale: k };
  let answer = `u · v = ${g(d)}, angle = ${g(ang)}°`;
  if (u.length === 3) {
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = Math.sqrt(dotV(cr, cr));
    s.add(L.vectors.cross, `u × v = (${cr.map(g).join(', ')})`, `The cross product is a vector perpendicular to both u and v. Its length ${g(area)} equals the area of the parallelogram they span. Check: (u × v) · u = ${g(dotV(cr, u))} and (u × v) · v = ${g(dotV(cr, v))} (both 0).`, { results: [row('u × v', `(${cr.map(g).join(', ')})`), row('Parallelogram area', g(area))] });
    vals.crossLen = area; answer += `, u × v = (${cr.map(g).join(', ')})`;
  } else {
    const area = u[0] * v[1] - u[1] * v[0];
    s.add(L.vectors.cross, `2D cross value = ${g(area)}`, `In 2D the cross product is a single number u₁v₂ − u₂v₁ = ${g(area)}. Its absolute value ${g(Math.abs(area))} is the area of the parallelogram (dashed) spanned by u and v. ${area > 0 ? 'Positive: v is counter-clockwise from u.' : area < 0 ? 'Negative: v is clockwise from u.' : 'Zero: the vectors are parallel.'}`, { plot: { ...plot2!, polygons: [{ pts: [[0, 0], [u[0], u[1]], [u[0] + v[0], u[1] + v[1]], [v[0], v[1]]], tone: 'a', dashed: true }] }, results: [row('u₁v₂ − u₂v₁', g(area))] });
    vals.crossLen = Math.abs(area);
  }
  return s.finish(answer, vals);
}

// ---------------- Gram-Schmidt ----------------
export function gramCore(v: number[][]): { q: number[][]; kept: number[] } {
  const q: number[][] = [], kept: number[] = [];
  v.forEach((a, idx) => {
    const w = [...a];
    for (const e of q) { const dot = dotV(a, e); for (let k = 0; k < a.length; k++) w[k] -= dot * e[k]; }
    const norm = Math.sqrt(w.reduce((t, x) => t + x * x, 0));
    if (norm < 1e-9) return;
    q.push(w.map((x) => x / norm)); kept.push(idx);
  });
  return { q, kept };
}
export function traceGram(v: number[][]): VizTrace {
  need(v.length >= 2 && v.length <= 4, 'Use 2 to 4 vectors');
  const dim = v[0].length;
  need(dim >= 2 && dim <= 4 && v.every((x) => x.length === dim), 'Every vector needs the same number of entries (2 to 4)');
  need(v.flat().every((x) => Math.abs(x) <= 1e6), 'Numbers must be at most 1,000,000 in size');
  const s = new Steps();
  const q: number[][] = [];
  const range = Math.max(2, Math.ceil(Math.max(...v.flat().map(Math.abs)) + 1));
  const plot = () => (dim === 2 ? { kind: 'vectors' as const, range, vectors: [...v.map((a, i) => ({ x: a[0], y: a[1], label: `a${i + 1}`, tone: 'a' as const })), ...q.map((e, i) => ({ x: e[0], y: e[1], label: `q${i + 1}`, tone: 'c' as const }))] } : null);
  s.add(undefined, `${v.length} vectors in ${dim} dimensions`, 'Gram-Schmidt turns a set of vectors into an orthonormal set: vectors that are perpendicular to each other and have length 1. It handles them one at a time: remove from each vector the parts that point along the earlier results, then scale to length 1.', { plot: plot(), table: { headers: Array.from({ length: dim }, (_, j) => `x${j + 1}`), rows: v.map((a) => a.map(g)) } });
  const kept: number[] = [];
  v.forEach((a, idx) => {
    const w = [...a];
    q.forEach((e, ei) => {
      const dot = dotV(a, e);
      for (let k = 0; k < dim; k++) w[k] -= dot * e[k];
      s.add(L.gramschmidt.sub, `a${idx + 1}: remove ${g(dot)} × q${ei + 1}`, `The part of a${idx + 1} along q${ei + 1} is (a${idx + 1} · q${ei + 1}) q${ei + 1} = ${g(dot)} q${ei + 1}. Subtracting it leaves (${w.map(g).join(', ')}).`, { plot: plot() });
    });
    const norm = Math.sqrt(w.reduce((t, x) => t + x * x, 0));
    s.add(L.gramschmidt.norm, `|a${idx + 1} remainder| = ${g(norm)}`, `What is left has length ${g(norm)}.`, {});
    if (norm < 1e-9) { s.add(L.gramschmidt.skip, `a${idx + 1} is dependent: skipped`, `Nothing is left: a${idx + 1} is a combination of the earlier vectors, so it adds no new direction.`, { results: [row(`a${idx + 1}`, 'dependent')] }); return; }
    q.push(w.map((x) => x / norm)); kept.push(idx);
    s.add(L.gramschmidt.unit, `q${q.length} = (${q[q.length - 1].map(g).join(', ')})`, `Divide by the length to get a unit vector q${q.length} = (${q[q.length - 1].map(g).join(', ')}).`, { plot: plot(), results: [row(`q${q.length}`, `(${q[q.length - 1].map(g).join(', ')})`)] });
  });
  const worst = Math.max(0, ...q.flatMap((a, i) => q.map((b, j) => Math.abs(dotV(a, b) - (i === j ? 1 : 0)))));
  s.add(L.gramschmidt.end, `${q.length} orthonormal vector(s)`, `The result q is orthonormal: every q · q = 1 and every different pair has q · q = 0 (largest deviation ${worst.toExponential(1)}). ${q.length < v.length ? `${v.length - q.length} input vector(s) were dependent, so the rank is ${q.length}.` : 'The inputs were independent.'}`, { results: [row('Rank', String(q.length)), row('Largest deviation', worst.toExponential(1))] });
  return s.finish(`${q.length} orthonormal vector(s) from ${v.length}`, { rank: q.length, deviation: worst });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<LinId, AlgoInfo>> = {
  gauss: info('Gaussian elimination', 'Solve A x = b by row operations, and read off the rank.', 'Three safe moves: swap rows, scale a row, add a multiple of a row to another. Reduce to RREF, then read the answer.', 'rank(A) = rank([A | b]) means a solution exists; it is unique when rank equals the number of unknowns.', 'Forgetting to apply an operation to the whole row, including the b column.', 'O(n³)', 'O(n²)', GAUSS_CODE),
  det: info('Determinant', 'One number that says how A scales area or volume, and whether A is invertible.', 'Reduce to triangular form: det = ± product of the pivots (each row swap flips the sign).', '2 × 2: ad − bc. det A = 0 exactly when A has no inverse.', 'Forgetting that a row swap changes the sign, or that scaling a row scales the determinant.', 'O(n³)', 'O(n²)', DET_CODE),
  inverse: info('Inverse by Gauss-Jordan', 'Find A⁻¹ so that A A⁻¹ = I, or learn that none exists.', 'Reduce [A | I] to [I | A⁻¹].', 'A is invertible exactly when its rank equals n.', 'Trying to invert a singular matrix, or multiplying in the wrong order: (AB)⁻¹ = B⁻¹A⁻¹.', 'O(n³)', 'O(n²)', INVERSE_CODE),
  lu: info('LU decomposition', 'Factor A into lower and upper triangular matrices (with row swaps tracked).', 'P A = L U: U is the result of elimination, L holds the multipliers.', 'Once A = LU is known, A x = b takes two quick triangular solves.', 'Forgetting that L needs 1s on its diagonal and that swapped rows must be tracked in P.', 'O(n³)', 'O(n²)', LU_CODE),
  matmul: info('Matrix multiplication', 'Multiply A (m × n) by B (n × p).', 'C[i][j] = Σₖ A[i][k] B[k][j].', 'Inner sizes must match; the result has the outer sizes.', 'Assuming AB = BA.', 'O(m n p)', 'O(m p)', MATMUL_CODE),
  eigen: info('Eigenvalues and eigenvectors', 'The directions that a matrix only stretches, and by how much (2 × 2 and 3 × 3).', 'det(A − λI) = 0 gives the eigenvalues; (A − λI) v = 0 gives the eigenvectors.', 'Sum of eigenvalues = trace, product = determinant.', 'Expecting real eigenvalues for every matrix: a rotation has complex ones.', 'O(1)', 'O(1)', EIGEN_CODE),
  vectors: info('Vectors: dot, cross, projection', 'Lengths, angles and projections of two vectors in 2D or 3D.', 'u · v = |u||v| cos θ; proj_v u = (u · v ÷ v · v) v; in 3D u × v is perpendicular to both.', 'u · v = 0 means perpendicular.', 'Using degrees where radians are needed, or taking the cross product in 2D as a vector.', 'O(n)', 'O(n)', VECTORS_CODE),
  gramschmidt: info('Gram-Schmidt', 'Turn vectors into an orthonormal set.', 'q = (a − Σ (a · qᵢ) qᵢ) ÷ its length.', 'A vector that leaves zero remainder depends on the earlier ones.', 'Subtracting projections onto the original vectors instead of the new orthonormal ones.', 'O(k² n)', 'O(k n)', GRAM_CODE),
};

const parseVec = (t: string, what: string) => nums(t, what);
export const CONFIG: PageConfig<LinId> = {
  title: 'Linear algebra',
  intro: 'Solve systems, find determinants and inverses, factor matrices, and see eigenvectors and vectors move. Matrices are solved with exact fractions, so 1/3 stays 1/3.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'A', label: 'Matrix A', hint: 'one row per line, entries separated by spaces; fractions like 1/3 are fine', initial: '2 1 -1\n-3 -1 2\n-2 1 2', multiline: true, rows: 4, for: ['gauss', 'det', 'inverse', 'lu', 'matmul', 'eigen'] },
    { key: 'b', label: 'Right side b', hint: 'optional, one number per row of A (leave empty to just row-reduce)', initial: '8 -11 -3', for: ['gauss'] },
    { key: 'B', label: 'Matrix B', hint: 'its number of rows must equal the columns of A', initial: '1 0\n0 1\n2 2', multiline: true, rows: 3, for: ['matmul'] },
    { key: 'u', label: 'Vector u', hint: '2 or 3 numbers', initial: '3, 4', for: ['vectors'] },
    { key: 'v', label: 'Vector v', hint: 'same length as u', initial: '4, -1', for: ['vectors'] },
    { key: 'vs', label: 'Vectors', hint: 'one vector per line, 2 to 4 vectors', initial: '3 1\n2 2', multiline: true, rows: 3, for: ['gramschmidt'] },
  ],
  examples: [
    { label: 'No solution', id: 'gauss', patch: { A: '1 1\n2 2', b: '1 3' } },
    { label: 'Many solutions', id: 'gauss', patch: { A: '1 2 3\n2 4 6\n1 0 1', b: '1 2 3' } },
    { label: 'Singular det', id: 'det', patch: { A: '1 2 3\n4 5 6\n7 8 9' } },
    { label: 'Inverse 2×2', id: 'inverse', patch: { A: '4 7\n2 6' } },
    { label: 'No inverse', id: 'inverse', patch: { A: '1 2\n2 4' } },
    { label: 'LU with a swap', id: 'lu', patch: { A: '0 1 2\n1 2 3\n2 1 1' } },
    { label: 'Rotation', id: 'eigen', patch: { A: '0 -1\n1 0' } },
    { label: 'Stretch', id: 'eigen', patch: { A: '3 1\n0 2' } },
    { label: 'Perpendicular', id: 'vectors', patch: { u: '2, 1', v: '-1, 2' } },
    { label: 'Cross product 3D', id: 'vectors', patch: { u: '1, 0, 0', v: '0, 1, 0' } },
    { label: 'Dependent set', id: 'gramschmidt', patch: { vs: '1 0 0\n1 1 0\n2 1 0' } },
  ],
  run(id, v) {
    switch (id) {
      case 'gauss': { const A = parseMatrix(v.A, 'A'); const bt = v.b.trim(); return traceGauss(A, bt ? parseMatrix(bt.split(/[\s,;]+/).filter(Boolean).join('\n'), 'b') : null); }
      case 'det': return traceDet(parseMatrix(v.A, 'A'));
      case 'inverse': return traceInverse(parseMatrix(v.A, 'A'));
      case 'lu': return traceLU(parseMatrix(v.A, 'A'));
      case 'matmul': return traceMatMul(parseMatrix(v.A, 'A'), parseMatrix(v.B, 'B'));
      case 'eigen': return traceEigen(parseMatrix(v.A, 'A', 3));
      case 'vectors': return traceVectors(parseVec(v.u, 'u'), parseVec(v.v, 'v'));
      case 'gramschmidt': return traceGram(v.vs.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean).map((l) => parseVec(l, 'the vectors')));
    }
  },
};
