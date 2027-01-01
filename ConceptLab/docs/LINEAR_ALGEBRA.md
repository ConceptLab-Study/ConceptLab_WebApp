# Linear algebra page

> **0.19.0:** this page is now a textbook worked solution (Given, Required, numbered steps, Answer, figure) in IEEE-style notation typeset with KaTeX. The step playback and C++ panel described below are no longer shown on the page; the traces and listings remain in the code and tests. The solution builders live in `solution.ts` next to `solver.ts`.


Route `/algorithms/linear-algebra`. Matrices up to 6 × 6, one row per line; entries can be integers, decimals or fractions such as `1/3`. Row operations, determinant, inverse, LU and the matrix product use **exact fractions** (BigInt), so nothing is rounded.

- **Gaussian elimination**: every pivot search, swap, scaling and elimination is a step. Reports rank, free variables, unique / infinitely many / no solution. A 2 × 2 system also draws its two lines.
- **Determinant**: by elimination (sign flips on swaps, product of pivots).
- **Inverse**: Gauss-Jordan on `[A | I]`, verified exactly by A × A⁻¹ = I; reports singular matrices.
- **LU**: `P A = L U` with row swaps tracked, verified exactly.
- **Matrix product**: row by row with the dot products shown.
- **Eigenvalues and eigenvectors** (2 × 2 and 3 × 3): characteristic polynomial, roots (complex ones reported), eigenvectors from the null space; the 2 × 2 case draws the unit square and its image.
- **Vectors** (2D or 3D): dot, lengths, angle, projection, cross product or signed area.
- **Gram-Schmidt**: 2 to 4 vectors in 2 to 4 dimensions; dependent vectors are skipped.

Eigenvalues, eigenvectors and Gram-Schmidt use ordinary decimals (their answers are not fractions in general). The C++ listings use `long long` fractions, which can overflow for large entries. Tests include the textbook system, cofactor expansion on 80 random matrices, det(AB) = det A · det B, exact A·A⁻¹ = I, PA = LU on 100 random matrices and eigen-residuals on 200 random 3 × 3 matrices.
