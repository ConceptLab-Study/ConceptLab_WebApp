# Calculus page

> **0.19.0:** this page is now a textbook worked solution (Given, Required, numbered steps, Answer, figure) in IEEE-style notation typeset with KaTeX. The step playback and C++ panel described below are no longer shown on the page; the traces and listings remain in the code and tests. The solution builders live in `solution.ts` next to `solver.ts`.


Route `/algorithms/calculus`. Type any formula in `x`; it is parsed by mathjs and checked against a whitelist (numbers, `x`, `pi`, `e`, `+ - * / ^`, brackets and sin, cos, tan, exp, log, sqrt, abs, asin, acos, atan, sinh, cosh, tanh; at most 100 characters). `eval` and `new Function` are never used.

- **Limits**: squeezes in from both sides with h = 0.1 … 1e-6 and compares the two sides. Detects jumps and blow-ups.
- **Derivative**: central-difference table beside the symbolic derivative; the tangent line is drawn.
- **Maxima and minima**: scans 400 pieces of `[a, b]` for sign changes of f′, bisects each (60 halvings), classifies with f″, then adds the end points for the global maximum and minimum.
- **Integral**: left, right, midpoint, trapezoid and Simpson with an even n, compared with Simpson at n = 2000. Rectangles are drawn (at most 40).
- **Newton's method**: tangent lines are drawn; stops on a flat tangent, on convergence or after the step limit.
- **Bisection**: needs a sign change; each halving is drawn.
- **Taylor series**: degree 0 to 8 around any centre; each degree is drawn over the function.

Derivatives are produced by mathjs from the checked formula. The C++ listings take `f`, `fprime` and `fsecond` as functions you provide. Tests include known limits, Simpson being exact for cubics, convergence orders of the five rules (about ×2, ×4, ×4, ×16 per doubling), √2 by both root finders and polynomial reproduction by Taylor.
