# Calculator module

Location: `src/modules/calculator/`. Browser-only, no backend, no accounts.

## Structure

| Path | Role |
| --- | --- |
| `format.ts` | Number display: 12 significant digits, trailing zeros trimmed, scientific notation at 1e15 and above or below 1e-6 |
| `solvers/scientific.ts` | Expression evaluation (math.js, sandboxed), DEG/RAD, answer memory, history reducer |
| `solvers/programmer.ts` | Fixed-width integer maths on BigInt: bases, widths 8/16/32/64, signed/unsigned, bitwise ops, shifts, arithmetic with overflow flag |
| `solvers/units.ts` | Ten unit categories, table-driven; temperature handled separately |
| `solvers/numberTheory.ts` | GCD, LCM, primality, factorisation, P(n,r), C(n,r) (exact BigInt), percentages |
| `solvers/stats.ts` | Mean, median, mode, variance, standard deviation (population and sample) |
| `solvers/matrix.ts` | Determinant, transpose, add, multiply, inverse |
| `solvers/parse.ts` | Number-list and matrix text parsing |
| `ui/` | React components only; they call the solvers and never calculate on their own |
| `__tests__/` | Vitest tests: solvers without React, plus UI tests with Testing Library |

The solvers import nothing from React. The UI renders what the solvers return.

## Behaviour decisions

- **No `eval()`.** Expressions go through math.js. `import`, `createUnit`, `evaluate`, `parse`, `simplify`, `derivative`, `resolve`, `compile`, `rationalize` and `reviver` are disabled. Expressions are capped at 500 characters.
- **Real numbers only.** Complex, matrix, string and boolean results are rejected with a message. `sqrt(-4)` reports an error instead of returning `2i`.
- **DEG is the default angle mode.** In DEG mode multiples of 90 are exact (`sin(180)` is 0, not 1.2e-16). Inverse trig returns degrees in DEG mode.
- **`log` is base 10, `ln` is natural**, and `log(x, base)` is accepted.
- **`%` and `mod` are modulo**, with the sign of the divisor. Percentage calculations are in Math tools.
- **Division by zero**, modulo by zero, overflow and undefined results each produce a message and are not added to history.
- **History** keeps the last 50 successful calculations in `localStorage` (key `conceptlab:calculator:history`). Storage failures are ignored.
- **Programmer calculator.** Decimal and negative input is range-checked for the chosen width and signedness. Plain BIN/OCT/HEX input is a raw bit pattern. Changing width keeps the numeric value. Add, subtract, multiply and divide report overflow when the exact result does not fit, and the stored bits wrap. Division truncates toward zero. Shift amounts of the width or more shift every bit out.
- **Units.** KB/MB/GB/TB are powers of 1000; KiB/MiB/GiB/TiB are powers of 1024. Temperatures below absolute zero are rejected. Gallon, cup, spoon and fluid ounce are US units.
- **Math tools limits.** GCD/LCM, primes and factorisation use JavaScript safe integers (up to 9,007,199,254,740,991). `n` for P and C is capped at 2000. Matrix results are cleaned to 12 significant digits.
- **Floating calculator.** The panel stays mounted while closed, so state survives minimising. Escape closes it. Small screens get a bottom sheet.

## Tests

85 tests. Solver tests cover normal, boundary, empty, invalid and large inputs, a round-trip of every unit pair, and a list of injection attempts. UI tests cover the keypad, errors, DEG/RAD, history persistence, live base conversion, width errors, overflow, bit flipping, unit conversion, matrix errors, tab state and the floating panel.

## Complex and Equations tabs (0.41.0)

- **Complex**: numbers are written a+bi (also j). Operations: + − × ÷, conjugate, polar form, 1/A, A to a whole-number power (−100 to 100, exact for whole numbers), all n-th roots (n 1 to 12), e^A, ln A (principal value). Numbers are parsed by hand in `solvers/complex.ts`; there is no eval. Parts smaller than 1e-12 of the number's size are shown as 0.
- **Equations**: polynomials of degree 1 to 3 (`solvers/equations.ts`: quadratic with a stable formula, cubic by Cardano or the trigonometric method followed by two Newton steps), linear systems of 2 to 4 equations (Gaussian elimination with partial pivoting, rank used to tell "no solution" from "infinitely many"), and a numerical solver for any equation in x (`findRealRoots` in `solvers/scientific.ts`, which reuses the sandboxed math.js scope; 4,000-point scan, bisection, minimisation for double roots).
