# Regression and ANOVA page

Route `/algorithms/regression-anova`.

- **Simple linear regression**: Sxx, Sxy, Syy, slope, intercept, residual table, SSE/SSR/SST, r, R², t test of the slope and F (= t²). Optional prediction at a new x.
- **Two predictors**: normal equations (XᵀX)b = Xᵀy solved by Gauss-Jordan elimination with partial pivoting; standard errors from (XᵀX)⁻¹, t and p for each slope, R², adjusted R² and the overall F test. Perfectly related predictors are reported, not divided by zero.
- **One-way ANOVA**: 2–8 groups (one per line, an optional `Name:` label), SSB, SSW, degrees of freedom, mean squares, F and p, shown as the usual table. For two groups F equals the pooled t² (tested).

Needs at least 3 pairs (5 rows for two predictors). Residuals add to 0 and are orthogonal to every predictor (tested on random data).
