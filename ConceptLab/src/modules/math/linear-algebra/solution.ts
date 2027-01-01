import { need, nums } from '../../statistics/shared/viz';
import { isFin } from '../shared/helpers';
import { eq, emptySolution, frTex, mat, matN, n, nt, p, table, vec, type Block, type Solution } from '../shared/solution';
import type { MathConfig } from '../shared/MathPage';
import { ONE, ZERO, Fr, clone, eqMat, identity, matMul, parseMatrix, type FMat } from './frac';
import { CONFIG as OLD, eigenvalues2, eigenvalues3, gramCore, luCore, nullspace, type LinId } from './solver';

const fm = (m: FMat, bar?: number) => mat(m.map((r) => r.map(frTex)), bar);
const dims = (m: FMat) => `${m.length}\\times${m[0].length}`;
const cf = (x: Fr) => (x.n < 0n ? `(${frTex(x)})` : frTex(x));
const rl = (i: number) => `R_{${i + 1}}`;
const dot = (u: number[], v: number[]) => u.reduce((s, x, i) => s + x * v[i], 0);
const cx = (re: number, im: number) => (Math.abs(im) < 1e-9 ? n(re) : `${n(re)} ${im < 0 ? '-' : '+'} ${n(Math.abs(im))}\\,j`);

const sysTex = (A: FMat, b: FMat) => `\\begin{aligned}${A.map((r, i) => `${r.map((x, j) => (x.zero ? '' : `${r.slice(0, j).some((y) => !y.zero) && x.n > 0n ? '+' : ''}${x.one ? '' : x.n === -1n && x.d === 1n ? '-' : frTex(x)}x_{${j + 1}}`)).join('') || '0'}&=${frTex(b[i][0])}`).join('\\\\')}\\end{aligned}`;
/** Row reduction to RREF, writing every row operation as a step. */
function reduce(m: FMat, cols: number, bar?: number) {
  const out: Block[] = [eq(fm(m, bar))], rows = m.length, pivots: number[] = [];
  let r = 0;
  for (let c = 0; c < cols && r < rows; c++) {
    let q = r;
    while (q < rows && m[q][c].zero) q++;
    if (q === rows) continue;
    if (q !== r) { [m[q], m[r]] = [m[r], m[q]]; out.push(eq(`\\xrightarrow{${rl(q)}\\leftrightarrow ${rl(r)}} ${fm(m, bar)}`)); }
    const pv = m[r][c];
    if (!pv.one) { m[r] = m[r].map((x) => x.div(pv)); out.push(eq(`\\xrightarrow{${rl(r)}\\leftarrow ${rl(r)}\\div ${cf(pv)}} ${fm(m, bar)}`)); }
    for (let i = 0; i < rows; i++) {
      if (i === r || m[i][c].zero) continue;
      const k = m[i][c];
      m[i] = m[i].map((x, j) => x.sub(k.mul(m[r][j])));
      out.push(eq(`\\xrightarrow{${rl(i)}\\leftarrow ${rl(i)}-${k.one ? '' : `${cf(k)}\\,`}${rl(r)}} ${fm(m, bar)}`));
    }
    pivots.push(c); r++;
  }
  return { out, rank: r, pivots };
}

function gauss(A: FMat, b: FMat | null): Solution {
  const rows = A.length, cols = A[0].length, s = emptySolution();
  if (b) need(b.length === rows && b.every((x) => x.length === 1), `b needs ${rows} number(s), one per row of A`);
  const m = A.map((r, i) => (b ? [...r, b[i][0]] : [...r]));
  const names = Array.from({ length: cols }, (_, j) => `x_{${j + 1}}`);
  s.given = b ? [eq(`\\mathbf{A}=${fm(A)}, \\qquad \\mathbf{b}=${vec(b.map((x) => frTex(x[0])))}`)] : [eq(`\\mathbf{A}=${fm(A)}`)];
  s.required = [p(b ? 'Solve the linear system $\\mathbf{A}\\mathbf{x}=\\mathbf{b}$.' : 'Row-reduce $\\mathbf{A}$ and find its rank.')];
  const { out, rank, pivots } = reduce(m, cols, b ? cols : undefined);
  s.steps = [...(b ? [p('Step 1, the system written as equations, one row per equation:'), eq(sysTex(A, b))] : []), p(b ? 'Step 2, write the augmented matrix $[\\,\\mathbf{A}\\,|\\,\\mathbf{b}\\,]$ and apply elementary row operations until it is in reduced row-echelon form (RREF):' : 'Apply elementary row operations until the matrix is in reduced row-echelon form (RREF):'), ...out];
  const free = Array.from({ length: cols }, (_, j) => j).filter((j) => !pivots.includes(j));
  s.steps.push(p(`Pivot columns: ${pivots.map((q) => `$x_{${q + 1}}$`).join(', ') || 'none'}; free columns: ${free.map((q) => `$x_{${q + 1}}$`).join(', ') || 'none'}; $\\operatorname{rank}=${rank}$.`));
  let ok = true;
  if (b) for (let i = rank; i < rows; i++) if (!m[i][cols].zero) ok = false;
  if (!b) {
    s.steps.push(p(`There are ${rank} pivot(s), so $\\operatorname{rank}(\\mathbf{A})=${rank}$ and the nullity is $n-r=${cols - rank}$.`));
    s.answer = [eq(`\\operatorname{rank}(\\mathbf{A})=${rank}`), p(rank === rows && rank === cols ? '$\\mathbf{A}$ is invertible.' : '$\\mathbf{A}$ is not invertible.')];
  } else if (!ok) {
    s.steps.push(p(`A row of the form $0=${frTex(m.slice(rank).find((r) => !r[cols].zero)![cols])}$ is impossible, so $\\operatorname{rank}(\\mathbf{A})=${rank}<\\operatorname{rank}[\\mathbf{A}|\\mathbf{b}]=${rank + 1}$.`));
    s.answer = [p('The system is inconsistent: it has no solution.')];
  } else if (free.length === 0) {
    s.steps.push(p(`Every unknown has a pivot (rank $=${rank}=n$), so the solution is unique and can be read from the last column:`), eq(m.slice(0, cols).map((r, i) => `x_{${i + 1}}=${frTex(r[cols])}`).join(', \\quad ')));
    const x = m.slice(0, cols).map((r) => r[cols]);
    s.steps.push(eq(`\\mathbf{x}=${vec(x.map(frTex))}`));
    const chk = A.map((r) => r.reduce((t, a, j) => t.add(a.mul(x[j])), ZERO));
    s.steps.push(p('Check by substituting into $\\mathbf{A}\\mathbf{x}$:'), eq(`\\mathbf{A}\\mathbf{x}=${vec(chk.map(frTex))}=\\mathbf{b}`));
    s.answer = [eq(`\\mathbf{x}=${vec(x.map(frTex))}`)];
  } else {
    const expr = (i: number) => `${frTex(m[i][cols])}${free.map((f) => (m[i][f].zero ? '' : ` ${m[i][f].n < 0n ? '+' : '-'} ${(m[i][f].n < 0n ? m[i][f].neg() : m[i][f]).one ? '' : frTex(m[i][f].n < 0n ? m[i][f].neg() : m[i][f])}${names[f]}`)).join('')}`;
    const lines = names.map((nm, j) => (pivots.includes(j) ? `${nm}&=${expr(pivots.indexOf(j))}` : `${nm}&=t_{${free.indexOf(j) + 1}}\\ \\text{(free)}`));
    s.steps.push(p(`${free.length} variable(s) are free (no pivot). Let them be parameters $t_k$ and solve for the pivot variables:`), eq(`\\begin{aligned}${lines.join('\\\\')}\\end{aligned}`));
    s.answer = [eq(`\\begin{aligned}${lines.join('\\\\')}\\end{aligned}`), p('The system has infinitely many solutions.')];
  }
  if (b && cols === 2 && rows === 2) {
    const xs = Array.from({ length: 61 }, (_, i) => -6 + (12 * i) / 60);
    const curves = A.map((r, i) => ({ xs, ys: xs.map((x) => (r[1].zero ? NaN : (b[i][0].num() - r[0].num() * x) / r[1].num())), label: `eq. ${i + 1}`, tone: (i ? 'b' : 'a') as 'a' | 'b' }));
    const vlines = A.flatMap((r, i) => (r[1].zero && !r[0].zero ? [{ x: b[i][0].num() / r[0].num(), label: `eq. ${i + 1}`, tone: (i ? 'b' : 'a') as 'a' | 'b' }] : []));
    s.figures = [{ plot: { kind: 'fn', xs, ys: xs.map(() => NaN), curves, vlines, points: ok && free.length === 0 ? [{ x: m[0][2].num(), y: m[1][2].num(), label: 'solution', tone: 'c' }] : undefined }, caption: 'The two equations drawn as lines; the solution is where they cross.' }];
  }
  return s;
}

/** Determinant by elimination below the pivots, tracking row swaps. */
function detSteps(A: FMat) {
  const m = clone(A), N = m.length, out: Block[] = [eq(fm(m))];
  let sign = 1, zero = false;
  const piv: Fr[] = [];
  for (let c = 0; c < N; c++) {
    let q = c;
    while (q < N && m[q][c].zero) q++;
    if (q === N) { zero = true; out.push(p(`Column ${c + 1} has no non-zero entry on or below the diagonal, so a diagonal entry of the triangular form is $0$.`)); break; }
    if (q !== c) { [m[q], m[c]] = [m[c], m[q]]; sign = -sign; out.push(eq(`\\xrightarrow{${rl(q)}\\leftrightarrow ${rl(c)}} ${fm(m)}`), p('A row swap changes the sign of the determinant.')); }
    piv.push(m[c][c]);
    for (let i = c + 1; i < N; i++) {
      if (m[i][c].zero) continue;
      const k = m[i][c].div(m[c][c]);
      m[i] = m[i].map((x, j) => x.sub(k.mul(m[c][j])));
      out.push(eq(`\\xrightarrow{${rl(i)}\\leftarrow ${rl(i)}-${k.one ? '' : `${cf(k)}\\,`}${rl(c)}} ${fm(m)}`));
    }
  }
  const d = zero ? ZERO : piv.reduce((t, x) => t.mul(x), sign < 0 ? new Fr(-1) : ONE);
  return { out, piv, sign, zero, d };
}
function det(A: FMat): Solution {
  need(A.length === A[0].length, 'The determinant needs a square matrix');
  const s = emptySolution(), N = A.length, r = detSteps(A);
  s.given = [eq(`\\mathbf{A}=${fm(A)}`)];
  s.required = [p('The determinant $\\det\\mathbf{A}$ and whether $\\mathbf{A}$ is invertible.')];
  s.steps = [p('Reduce $\\mathbf{A}$ to upper-triangular form using row operations of the type $R_i\\leftarrow R_i-k R_j$ (these do not change the determinant):'), ...r.out];
  s.steps.push(r.zero ? p('A diagonal entry is $0$, hence $\\det\\mathbf{A}=0$.') : p('The determinant of a triangular matrix is the product of its diagonal entries, with the sign from the row swaps:'));
  if (!r.zero) s.steps.push(eq(`\\det\\mathbf{A}=${r.sign < 0 ? '(-1)' : '(+1)'}\\cdot${r.piv.map(cf).join('\\cdot')}=${frTex(r.d)}`));
  if (N === 3) {
    const [a, b2, c] = A[0], [d, e, f] = A[1], [g, h, k] = A[2], m1 = e.mul(k).sub(f.mul(h)), m2 = d.mul(k).sub(f.mul(g)), m3 = d.mul(h).sub(e.mul(g));
    s.steps.push(p('Check by cofactor expansion along the first row, $\\det\\mathbf{A}=a_{11}M_{11}-a_{12}M_{12}+a_{13}M_{13}$:'), eq(`\\det\\mathbf{A}=${cf(a)}(${frTex(m1)})-${cf(b2)}(${frTex(m2)})+${cf(c)}(${frTex(m3)})=${frTex(a.mul(m1).sub(b2.mul(m2)).add(c.mul(m3)))}`));
  }
  if (N === 2) s.steps.push(p('Check with the $2\\times2$ formula $ad-bc$:'), eq(`\\det\\mathbf{A}=${cf(A[0][0])}${cf(A[1][1])}-${cf(A[0][1])}${cf(A[1][0])}=${frTex(A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0])))}`));
  s.answer = [eq(`\\det\\mathbf{A}=${frTex(r.d)}`), p(r.d.zero ? '$\\mathbf{A}$ is singular (not invertible).' : '$\\mathbf{A}$ is invertible.')];
  return s;
}

function inverse(A: FMat): Solution {
  need(A.length === A[0].length, 'The inverse needs a square matrix');
  const N = A.length, s = emptySolution(), m = A.map((r, i) => [...r, ...identity(N)[i]]);
  s.given = [eq(`\\mathbf{A}=${fm(A)}`)];
  s.required = [p('The inverse $\\mathbf{A}^{-1}$, or a reason why it does not exist.')];
  const dd = detSteps(A);
  const { out, rank } = reduce(m, N, N);
  s.steps = [p('Step 1, a matrix has an inverse exactly when $\\det\\mathbf{A}\\ne0$:'), eq(`\\det\\mathbf{A}=${frTex(dd.d)}`), p('Step 2, Gauss–Jordan method: row-reduce $[\\,\\mathbf{A}\\,|\\,\\mathbf{I}\\,]$ until the left half becomes $\\mathbf{I}$; the right half is then $\\mathbf{A}^{-1}$.'), ...out];
  if (rank < N) {
    s.steps.push(p(`Only ${rank} pivot(s) were found for ${N} rows, so $\\operatorname{rank}(\\mathbf{A})<n$ and $\\det\\mathbf{A}=0$.`));
    s.answer = [p('$\\mathbf{A}$ is singular: $\\mathbf{A}^{-1}$ does not exist.')];
    return s;
  }
  const inv = m.map((r) => r.slice(N));
  if (N === 2) s.steps.push(p('Check with the $2\\times2$ formula $\\mathbf{A}^{-1}=\\frac{1}{\\det\\mathbf{A}}\\begin{bmatrix}d&-b\\\\-c&a\\end{bmatrix}$:'), eq(`\\mathbf{A}^{-1}=\\frac{1}{${frTex(dd.d)}}${fm([[A[1][1], A[0][1].neg()], [A[1][0].neg(), A[0][0]]])}`));
  s.steps.push(p('Check that $\\mathbf{A}\\mathbf{A}^{-1}=\\mathbf{I}$:'), eq(`\\mathbf{A}\\mathbf{A}^{-1}=${fm(matMul(A, inv))}${eqMat(matMul(A, inv), identity(N)) ? '=\\mathbf{I}' : ''}`));
  s.answer = [eq(`\\mathbf{A}^{-1}=${fm(inv)}`)];
  return s;
}

function lu(A: FMat): Solution {
  need(A.length === A[0].length, 'LU needs a square matrix');
  const N = A.length, s = emptySolution(), r = luCore(A);
  const P: FMat = r.perm.map((pi) => Array.from({ length: N }, (_, j) => (j === pi ? ONE : ZERO)));
  s.given = [eq(`\\mathbf{A}=${fm(A)}`)];
  s.required = [p('Factorise $\\mathbf{PA}=\\mathbf{LU}$ with $\\mathbf{L}$ unit lower-triangular and $\\mathbf{U}$ upper-triangular.')];
  const swapped = r.perm.some((x, i) => x !== i);
  s.steps = [
    p('Eliminate below each pivot. The multiplier $\\ell_{ij}=u_{ij}/u_{jj}$ used to clear an entry is stored in $\\mathbf{L}$.'),
    ...(swapped ? [p('Rows had to be swapped to get non-zero pivots; the swaps are recorded in the permutation matrix:'), eq(`\\mathbf{P}=${fm(P)}`)] : [p('No row swaps were needed, so $\\mathbf{P}=\\mathbf{I}$.')]),
    eq(`\\mathbf{L}=${fm(r.L)}, \\qquad \\mathbf{U}=${fm(r.U)}`),
    p('The multipliers stored below the diagonal of $\\mathbf{L}$:'),
    eq(r.L.flatMap((row, i) => row.slice(0, i).map((x, j) => `\\ell_{${i + 1}${j + 1}}=${frTex(x)}`)).join(', \\quad ') || '\\text{none}'),
    p('To solve $\\mathbf{A}\\mathbf{x}=\\mathbf{b}$ with this factorisation: solve $\\mathbf{L}\\mathbf{y}=\\mathbf{P}\\mathbf{b}$ by forward substitution, then $\\mathbf{U}\\mathbf{x}=\\mathbf{y}$ by back substitution. The determinant also follows:'),
    eq(`\\det\\mathbf{A}=\\pm\\prod u_{ii}=${frTex(detSteps(A).d)}`),
    p('Check:'), eq(`\\mathbf{PA}=${fm(matMul(P, A))}, \\qquad \\mathbf{LU}=${fm(matMul(r.L, r.U))}`),
    p(eqMat(matMul(P, A), matMul(r.L, r.U)) ? 'The two products are equal, so the factorisation is correct.' : 'The products differ.'),
  ];
  s.answer = [eq(`\\mathbf{L}=${fm(r.L)}, \\quad \\mathbf{U}=${fm(r.U)}`), ...(swapped ? [eq(`\\mathbf{P}=${fm(P)}`)] : [])];
  return s;
}

function matmul(A: FMat, B: FMat): Solution {
  need(A[0].length === B.length, `A has ${A[0].length} columns but B has ${B.length} rows: the product is not defined`);
  const C = matMul(A, B), s = emptySolution(), terms = A[0].map((_, k) => `${cf(A[0][k])}\\cdot${cf(B[k][0])}`).join('+');
  s.given = [eq(`\\mathbf{A}=${fm(A)}, \\qquad \\mathbf{B}=${fm(B)}`)];
  s.required = [p('The product $\\mathbf{C}=\\mathbf{AB}$.')];
  s.steps = [
    p(`$\\mathbf{A}$ is $${dims(A)}$ and $\\mathbf{B}$ is $${dims(B)}$; the inner sizes agree, so $\\mathbf{C}$ is $${A.length}\\times${B[0].length}$. Each entry is a row of $\\mathbf{A}$ times a column of $\\mathbf{B}$:`),
    eq('c_{ij}=\\sum_{k}a_{ik}\\,b_{kj}'),
    p('For example, the first entry:'), eq(`c_{11}=${terms}=${frTex(C[0][0])}`),
    p('Every entry computed in the same way:'),
    table(['entry', 'calculation', 'value'], C.flatMap((row, i) => row.map((x, j) => [`$c_{${i + 1}${j + 1}}$`, `$${A[i].map((_, k) => `${cf(A[i][k])}\\cdot${cf(B[k][j])}`).join('+')}$`, `$${frTex(x)}$`]))),
    eq(`\\mathbf{C}=${fm(C)}`),
  ];
  s.answer = [eq(`\\mathbf{AB}=${fm(C)}`)];
  return s;
}

function eigen(A: FMat): Solution {
  need(A.length === A[0].length && (A.length === 2 || A.length === 3), 'Eigenvalues here work for a 2 × 2 or 3 × 3 square matrix');
  const N = A.length, a = A.map((r) => r.map((x) => x.num())), s = emptySolution();
  need(a.flat().every(isFin), 'Entries are too large');
  const tr = A.reduce((t, r, i) => t.add(r[i]), ZERO);
  const dt = detSteps(A).d;
  const sm = N === 3 ? A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0])).add(A[0][0].mul(A[2][2]).sub(A[0][2].mul(A[2][0]))).add(A[1][1].mul(A[2][2]).sub(A[1][2].mul(A[2][1]))) : null;
  const roots = N === 2 ? eigenvalues2(a[0][0], a[0][1], a[1][0], a[1][1]) : eigenvalues3(a);
  s.given = [eq(`\\mathbf{A}=${fm(A)}`)];
  s.required = [p('The eigenvalues $\\lambda$ and eigenvectors $\\mathbf{v}$ of $\\mathbf{A}$, i.e. $\\mathbf{A}\\mathbf{v}=\\lambda\\mathbf{v}$.')];
  const sg = (x: Fr) => `${x.n < 0n ? '-' : '+'} ${frTex(x.n < 0n ? x.neg() : x)}`;
  const poly = N === 2 ? `\\lambda^{2} ${sg(tr.neg())}\\lambda ${sg(dt)}=0` : `\\lambda^{3} ${sg(tr.neg())}\\lambda^{2} ${sg(sm!)}\\lambda ${sg(dt.neg())}=0`;
  s.steps = [
    p('Step 1, $\\mathbf{A}\\mathbf{v}=\\lambda\\mathbf{v}$ means $(\\mathbf{A}-\\lambda\\mathbf{I})\\mathbf{v}=\\mathbf{0}$ has a non-zero solution, which requires $\\mathbf{A}-\\lambda\\mathbf{I}$ to be singular:'),
    eq(`\\mathbf{A}-\\lambda\\mathbf{I}=${mat(A.map((row, i) => row.map((x, j) => (i === j ? `${frTex(x)}-\\lambda` : frTex(x)))))}`),
    p('Step 2, the eigenvalues are the roots of the characteristic equation:'),
    eq('\\det(\\mathbf{A}-\\lambda\\mathbf{I})=0'),
    p(N === 2 ? 'For a $2\\times2$ matrix this is $\\lambda^2-\\operatorname{tr}(\\mathbf{A})\\lambda+\\det\\mathbf{A}=0$ with' : 'For a $3\\times3$ matrix this is $\\lambda^3-\\operatorname{tr}(\\mathbf{A})\\lambda^2+S\\lambda-\\det\\mathbf{A}=0$, where $S$ is the sum of the principal $2\\times2$ minors, with'),
    eq(`\\operatorname{tr}(\\mathbf{A})=${frTex(tr)}, \\quad ${N === 3 ? `S=${frTex(sm!)}, \\quad ` : ''}\\det\\mathbf{A}=${frTex(dt)}`),
    eq(poly),
    p('Step 3, solving the characteristic equation:'), eq(roots.re.map((r, i) => `\\lambda_{${i + 1}}=${cx(r, roots.im[i])}`).join(', \\quad ')),
  ];
  const complex = roots.im.some((x) => Math.abs(x) >= 1e-9);
  const vecs: { r: number; v: number[] }[] = [];
  if (complex) s.steps.push(p('Some eigenvalues are complex (a rotation is involved), so no real direction is left unchanged; complex eigenvectors are not shown.'));
  const distinct: number[] = [];
  roots.re.forEach((r, i) => { if (Math.abs(roots.im[i]) < 1e-9 && !distinct.some((d) => Math.abs(d - r) < 1e-6 * (1 + Math.abs(r)))) distinct.push(r); });
  distinct.forEach((r) => {
    const M = a.map((row, i) => row.map((x, j) => x - (i === j ? r : 0)));
    const basis = nullspace(M);
    s.steps.push(p(`For $\\lambda=${n(r)}$ solve $(\\mathbf{A}-\\lambda\\mathbf{I})\\mathbf{v}=\\mathbf{0}$:`), eq(`\\begin{bmatrix}${M.map((row) => row.map(n).join('&')).join('\\\\')}\\end{bmatrix}\\mathbf{v}=\\mathbf{0}`));
    if (!basis.length) s.steps.push(p('Only $\\mathbf{v}=\\mathbf{0}$ was found within rounding error.'));
    basis.forEach((v) => { vecs.push({ r, v }); s.steps.push(eq(`\\mathbf{v}=${vec(v)}\\quad(\\text{unit length})`), eq(`\\mathbf{A}\\mathbf{v}=${vec(a.map((row) => row.reduce((t2, x, j) => t2 + x * v[j], 0)))}=${n(r)}\\mathbf{v}`)); });
  });
  let pr = { re: 1, im: 0 };
  roots.re.forEach((r, i) => { pr = { re: pr.re * r - pr.im * roots.im[i], im: pr.re * roots.im[i] + pr.im * r }; });
  s.steps.push(p('Check: the sum of the eigenvalues equals the trace and their product equals the determinant:'), eq(`\\sum\\lambda_i=${n(roots.re.reduce((x, y) => x + y, 0))}=\\operatorname{tr}(\\mathbf{A}), \\qquad \\prod\\lambda_i=${n(pr.re)}=\\det\\mathbf{A}`));
  s.answer = [eq(roots.re.map((r, i) => `\\lambda_{${i + 1}}=${cx(r, roots.im[i])}`).join(', \\quad ')), ...vecs.map((q) => eq(`\\lambda=${n(q.r)}:\\ \\mathbf{v}=${vec(q.v)}`))];
  if (N === 2) {
    const img = (x: number, y: number): [number, number] => [a[0][0] * x + a[0][1] * y, a[1][0] * x + a[1][1] * y];
    const cs: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]], pts = cs.map(([x, y]) => img(x, y));
    const range = Math.ceil(Math.max(1, ...pts.flat().map(Math.abs), ...vecs.flatMap((q) => [Math.abs(q.r * q.v[0]), Math.abs(q.r * q.v[1])])) + 0.5);
    s.figures = [{ plot: { kind: 'vectors', range, polygons: [{ pts: cs, tone: 'a', dashed: true }, { pts, tone: 'b' }], vectors: vecs.slice(0, 3).map((q, i) => ({ x: q.v[0], y: q.v[1], label: `v${i + 1}`, tone: 'c' as const })) }, caption: 'The unit square (dashed) and its image under $\\mathbf{A}$; the arrows are the eigenvectors.' }];
  }
  return s;
}

function vectors(u: number[], v: number[]): Solution {
  need(u.length === v.length && (u.length === 2 || u.length === 3), 'Use two vectors, both with 2 or both with 3 numbers');
  need(u.concat(v).every((x) => Math.abs(x) <= 1e6), 'Numbers must be at most 1,000,000 in size');
  const s = emptySolution(), d = dot(u, v), nu = Math.sqrt(dot(u, u)), nv = Math.sqrt(dot(v, v));
  need(nu > 0 && nv > 0, 'A zero vector has no direction: the angle and projection are undefined');
  const c = Math.max(-1, Math.min(1, d / (nu * nv))), ang = (Math.acos(c) * 180) / Math.PI, k = d / dot(v, v), proj = v.map((x) => x * k);
  s.given = [eq(`\\mathbf{u}=${vec(u)}, \\qquad \\mathbf{v}=${vec(v)}`)];
  s.required = [p('The dot product, the lengths, the angle between them, the projection of $\\mathbf{u}$ on $\\mathbf{v}$' + (u.length === 3 ? ', and the cross product.' : ', and the 2D cross value.'))];
  s.steps = [
    eq(`\\mathbf{u}\\cdot\\mathbf{v}=${u.map((x, i) => `(${n(x)})(${n(v[i])})`).join('+')}=${n(d)}`),
    eq(`\\|\\mathbf{u}\\|=\\sqrt{${u.map((x) => `(${n(x)})^2`).join('+')}}=${n(nu)}, \\qquad \\|\\mathbf{v}\\|=${n(nv)}`),
    eq(`\\cos\\theta=\\frac{\\mathbf{u}\\cdot\\mathbf{v}}{\\|\\mathbf{u}\\|\\,\\|\\mathbf{v}\\|}=${n(c)} \\ \\Rightarrow\\ \\theta=${n(ang)}^{\\circ}`),
    eq(`\\hat{\\mathbf{u}}=\\frac{\\mathbf{u}}{\\|\\mathbf{u}\\|}=${vec(u.map((x) => x / nu))}, \\qquad \\hat{\\mathbf{v}}=\\frac{\\mathbf{v}}{\\|\\mathbf{v}\\|}=${vec(v.map((x) => x / nv))}`),
    p(Math.abs(d) < 1e-9 ? 'Since $\\mathbf{u}\\cdot\\mathbf{v}=0$ the vectors are perpendicular.' : Math.abs(Math.abs(c) - 1) < 1e-9 ? 'Since $|\\cos\\theta|=1$ the vectors are parallel.' : `Since $\\mathbf{u}\\cdot\\mathbf{v}${d > 0 ? '>' : '<'}0$ the angle is ${d > 0 ? 'acute' : 'obtuse'}.`),
    p('The projection of $\\mathbf{u}$ on $\\mathbf{v}$ (the part of $\\mathbf{u}$ along $\\mathbf{v}$):'),
    eq(`\\operatorname{proj}_{\\mathbf{v}}\\mathbf{u}=\\frac{\\mathbf{u}\\cdot\\mathbf{v}}{\\mathbf{v}\\cdot\\mathbf{v}}\\,\\mathbf{v}=${n(k)}\\,\\mathbf{v}=${vec(proj)}`),
  ];
  s.answer = [eq(`\\mathbf{u}\\cdot\\mathbf{v}=${n(d)}, \\quad \\theta=${n(ang)}^{\\circ}, \\quad \\operatorname{proj}_{\\mathbf{v}}\\mathbf{u}=${vec(proj)}`)];
  if (u.length === 3) {
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    s.steps.push(p('The cross product from the determinant rule:'), eq(`\\mathbf{u}\\times\\mathbf{v}=\\begin{vmatrix}\\mathbf{i}&\\mathbf{j}&\\mathbf{k}\\\\${u.map(n).join('&')}\\\\${v.map(n).join('&')}\\end{vmatrix}`), eq(`\\mathbf{u}\\times\\mathbf{v}=${vec(cr)}, \\qquad \\|\\mathbf{u}\\times\\mathbf{v}\\|=${n(Math.sqrt(dot(cr, cr)))}`), p('This vector is perpendicular to both $\\mathbf{u}$ and $\\mathbf{v}$; its length is the area of the parallelogram they span.'));
    s.answer.push(eq(`\\mathbf{u}\\times\\mathbf{v}=${vec(cr)}`));
  } else {
    const area = u[0] * v[1] - u[1] * v[0], range = Math.max(2, Math.ceil(Math.max(...u.map(Math.abs), ...v.map(Math.abs)) + 1));
    s.steps.push(eq(`u_1v_2-u_2v_1=${n(area)}`), p('Its absolute value is the area of the parallelogram spanned by the two vectors.'));
    s.answer.push(eq(`u_1v_2-u_2v_1=${n(area)}`));
    s.figures = [{ plot: { kind: 'vectors', range, vectors: [{ x: u[0], y: u[1], label: 'u', tone: 'a' }, { x: v[0], y: v[1], label: 'v', tone: 'b' }, { x: proj[0], y: proj[1], label: 'proj', tone: 'c' }] }, caption: 'The vectors $\\mathbf{u}$, $\\mathbf{v}$ and the projection of $\\mathbf{u}$ on $\\mathbf{v}$.' }];
  }
  return s;
}

function gram(vs: number[][]): Solution {
  need(vs.length >= 2 && vs.length <= 4, 'Use 2 to 4 vectors');
  const dim = vs[0].length;
  need(dim >= 2 && dim <= 4 && vs.every((x) => x.length === dim), 'Every vector needs the same number of entries (2 to 4)');
  need(vs.flat().every((x) => Math.abs(x) <= 1e6), 'Numbers must be at most 1,000,000 in size');
  const s = emptySolution(), q: number[][] = [];
  s.given = [eq(vs.map((a, i) => `\\mathbf{a}_{${i + 1}}=${vec(a)}`).join(', \\quad '))];
  s.required = [p('An orthonormal set $\\{\\mathbf{q}_i\\}$ spanning the same space.')];
  s.steps = [p('Gram–Schmidt: subtract from each vector its components along the earlier $\\mathbf{q}$ vectors, then divide by the length.'), eq('\\mathbf{w}_k=\\mathbf{a}_k-\\sum_{i<k}(\\mathbf{a}_k\\cdot\\mathbf{q}_i)\\,\\mathbf{q}_i, \\qquad \\mathbf{q}_k=\\mathbf{w}_k/\\|\\mathbf{w}_k\\|')];
  vs.forEach((a, idx) => {
    const w = [...a];
    q.forEach((e, ei) => { const c = dot(a, e); for (let k = 0; k < dim; k++) w[k] -= c * e[k]; s.steps.push(eq(`\\mathbf{a}_{${idx + 1}}\\cdot\\mathbf{q}_{${ei + 1}}=${n(c)}`)); });
    const len = Math.sqrt(dot(w, w));
    if (len < 1e-9) { s.steps.push(p(`Nothing is left of $\\mathbf{a}_{${idx + 1}}$: it is a combination of the earlier vectors, so it is skipped.`)); return; }
    s.steps.push(eq(`\\mathbf{w}_{${idx + 1}}=${vec(w)}, \\quad \\|\\mathbf{w}_{${idx + 1}}\\|=${n(len)}`));
    q.push(w.map((x) => x / len));
    s.steps.push(eq(`\\mathbf{q}_{${q.length}}=${vec(q[q.length - 1])}`));
  });
  if (q.length) s.steps.push(p('Check: the $\\mathbf{q}$ vectors are orthonormal, i.e. $\\mathbf{q}_i\\cdot\\mathbf{q}_j$ is $1$ when $i=j$ and $0$ otherwise:'), eq(`\\left[\\mathbf{q}_i\\cdot\\mathbf{q}_j\\right]=${matN(q.map((x) => q.map((y) => Math.round(dot(x, y) * 1e9) / 1e9)))}`));
  void gramCore;
  s.answer = q.map((e, i) => eq(`\\mathbf{q}_{${i + 1}}=${vec(e)}`));
  if (dim === 2) { const range = Math.max(2, Math.ceil(Math.max(...vs.flat().map(Math.abs)) + 1)); s.figures = [{ plot: { kind: 'vectors', range, vectors: [...vs.map((a, i) => ({ x: a[0], y: a[1], label: `a${i + 1}`, tone: 'a' as const })), ...q.map((e, i) => ({ x: e[0], y: e[1], label: `q${i + 1}`, tone: 'c' as const }))] }, caption: 'The original vectors $\\mathbf{a}_i$ and the orthonormal vectors $\\mathbf{q}_i$.' }]; }
  return s;
}

const NAMES: Record<LinId, string> = { gauss: 'Gaussian elimination', det: 'Determinant', inverse: 'Inverse', lu: 'LU decomposition', matmul: 'Matrix multiplication', eigen: 'Eigenvalues and eigenvectors', vectors: 'Vectors', gramschmidt: 'Gram–Schmidt' };
const SUM: Record<LinId, string> = { gauss: 'Solve Ax = b by row operations and find the rank.', det: 'Determinant by triangularisation.', inverse: 'Inverse by the Gauss–Jordan method.', lu: 'Factor PA = LU.', matmul: 'Product of two matrices.', eigen: 'Eigenvalues and eigenvectors of a 2×2 or 3×3 matrix.', vectors: 'Dot, norm, angle, projection and cross product.', gramschmidt: 'Orthonormal basis from vectors.' };

export const LIN_CONFIG: MathConfig<LinId> = {
  title: 'Linear algebra',
  intro: 'Matrices and vectors solved the textbook way, with exact fractions where the answer is rational. Matrix entries may be fractions like 1/3.',
  ids: OLD.ids, names: NAMES, summaries: SUM, fields: OLD.fields, examples: OLD.examples,
  solve(id, v) {
    const vecList = (t: string, w: string) => nums(t, w);
    switch (id) {
      case 'gauss': { const bt = v.b.trim(); return gauss(parseMatrix(v.A, 'A'), bt ? parseMatrix(bt.split(/[\s,;]+/).filter(Boolean).join('\n'), 'b') : null); }
      case 'det': return det(parseMatrix(v.A, 'A'));
      case 'inverse': return inverse(parseMatrix(v.A, 'A'));
      case 'lu': return lu(parseMatrix(v.A, 'A'));
      case 'matmul': return matmul(parseMatrix(v.A, 'A'), parseMatrix(v.B, 'B'));
      case 'eigen': return eigen(parseMatrix(v.A, 'A', 3));
      case 'vectors': return vectors(vecList(v.u, 'u'), vecList(v.v, 'v'));
      case 'gramschmidt': return gram(v.vs.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean).map((l) => vecList(l, 'the vectors')));
    }
  },
};
void nt; void table;
