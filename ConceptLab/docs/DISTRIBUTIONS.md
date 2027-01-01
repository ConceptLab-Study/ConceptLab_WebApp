# Distributions page

Route `/algorithms/distributions`. Ten distributions: binomial, Poisson, geometric, normal, uniform, exponential, t, chi-square, F, and the central limit theorem simulation.

- Discrete: probability mass bars, the value asked for, and the cumulative probability.
- Continuous: the density curve with the asked region shaded (limits may be `-inf` or `inf`), plus an optional percentile (inverse CDF).
- t, chi-square and F use the regularised incomplete beta and gamma functions (`shared/special.ts`, Lanczos log-gamma, accurate to about 1e-12). Quantiles are found by bisection.
- CLT: sample means of a seeded generator from a chosen source (uniform, exponential, or a skewed coin with p = 0.2) shown as a histogram against the normal curve. This is a simulation, not an exact result.

The C++ listings contain the special functions (`betaI`, `gammaP`) so each is a complete program piece. Cross-checked on 3,000 random cases.
