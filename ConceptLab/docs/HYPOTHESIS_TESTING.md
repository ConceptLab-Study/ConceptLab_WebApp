# Hypothesis testing page

Route `/algorithms/hypothesis-testing`.

Tests: z (σ known), one-sample t, two-sample t (Welch, or pooled with `equalvar = yes`), paired t, one proportion (normal approximation), chi-square goodness of fit, chi-square test of independence, and the power of a z test.

Every test shows: H₀ and H₁, the statistic, the null distribution with the p-value shaded, the critical value, and the decision at the chosen α (0 < α < 0.5). The tail can be two, left or right. The p-value rule and the critical-value rule always agree (tested on 300 random cases).

Goodness of fit: 2 to 12 categories; expected values may be left blank (all equal), or given as counts that add up to the observed total. Independence: a table of counts, 2–5 by 2–5. The page warns when expected counts are below 5.
