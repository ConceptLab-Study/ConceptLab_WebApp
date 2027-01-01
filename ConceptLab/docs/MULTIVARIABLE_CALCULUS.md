# Multivariable calculus page

> **0.19.0:** this page is now a textbook worked solution (Given, Required, numbered steps, Answer, figure) in IEEE-style notation typeset with KaTeX. The step playback and C++ panel described below are no longer shown on the page; the traces and listings remain in the code and tests. The solution builders live in `solution.ts` next to `solver.ts`.


Route `/algorithms/multivariable`. Formulas use `x` and `y` (same safe parser as the calculus page). Surfaces are drawn from above as a heat map, darker = higher (no 3D library).

- **Gradient**: partials, ∇f as an arrow, directional derivative along any direction, tangent plane.
- **Critical points**: Newton's method on ∇f = 0 from a 7 × 7 grid of starting points inside a box, classified by the second-derivative test (minimum, maximum, saddle, unclear).
- **Gradient descent**: the path is drawn on the heat map; stops on a flat gradient, after the step limit, or reports divergence when the rate is too big.
- **Double integral**: Simpson in both directions over `x from … to …` with `y from … to …` given as formulas that may use x (so triangles and curved regions work). Compared with twice as many slices.
- **Lagrange multipliers**: solves ∇f = λ∇g, g = c by Newton's method from the same grid of seeds; the constraint curve is drawn (marching squares).

Seed-based searches can miss a solution; this is said on the page. Tests include a bowl, saddle, `sin(x)cos(y)`, `x³ − 3x + y²`, the minimum at (16/7, −4/7), descent divergence, Fubini (swapping the order), area under y = x², max/min of xy on the unit circle (±1/2) and the closest point on a line.
