import { Steps, fmt, fmtP, lineOf, need, num, nums, row, sumOf, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';
import { fCdf, tCdf } from '../shared/special';

/** Simple linear regression, regression on two predictors (normal equations) and one-way ANOVA. */
export type RegId = 'slr' | 'mlr' | 'anova';
export const IDS: readonly RegId[] = ['slr', 'mlr', 'anova'];

export const SLR_CODE: readonly string[] = [
  'struct Fit { double slope, intercept, r, r2, sse, ssr, sst;',
  '            double t, F; };',
  '',
  'Fit regress(const vector<double>& x, const vector<double>& y) {',
  '    int n = x.size();',
  '    double mx = 0, my = 0;',
  '    for (int i = 0; i < n; i++) { mx += x[i]; my += y[i]; }',
  '    mx /= n; my /= n;',
  '    double sxx = 0, sxy = 0, syy = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        sxx += (x[i] - mx) * (x[i] - mx);',
  '        sxy += (x[i] - mx) * (y[i] - my);',
  '        syy += (y[i] - my) * (y[i] - my);',
  '    }',
  '    double slope = sxy / sxx;',
  '    double intercept = my - slope * mx;',
  '    double sse = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        double e = y[i] - (intercept + slope * x[i]);',
  '        sse += e * e;',
  '    }',
  '    double sst = syy, ssr = sst - sse;',
  '    double r = sxy / sqrt(sxx * syy);',
  '    double se = sqrt(sse / (n - 2) / sxx);',
  '    double t = slope / se;',
  '    double F = ssr / (sse / (n - 2));',
  '    return {slope, intercept, r, ssr / sst, sse, ssr, sst, t, F};',
  '}',
];
export const MLR_CODE: readonly string[] = [
  'typedef vector<vector<double>> Matrix;',
  '',
  'Matrix inverse(Matrix a) {          // Gauss-Jordan',
  '    int p = a.size();',
  '    Matrix inv(p, vector<double>(p, 0));',
  '    for (int i = 0; i < p; i++) inv[i][i] = 1;',
  '    for (int c = 0; c < p; c++) {',
  '        int best = c;',
  '        for (int r = c + 1; r < p; r++)',
  '            if (fabs(a[r][c]) > fabs(a[best][c])) best = r;',
  '        swap(a[c], a[best]); swap(inv[c], inv[best]);',
  '        double d = a[c][c];',
  '        for (int j = 0; j < p; j++) {',
  '            a[c][j] /= d;',
  '            inv[c][j] /= d;',
  '        }',
  '        for (int r = 0; r < p; r++) {',
  '            if (r == c) continue;',
  '            double f = a[r][c];',
  '            for (int j = 0; j < p; j++) {',
  '                a[r][j] -= f * a[c][j];',
  '                inv[r][j] -= f * inv[c][j];',
  '            }',
  '        }',
  '    }',
  '    return inv;',
  '}',
  '',
  'struct Fit { double b[3], se[3], r2, adj, sse, F; };',
  '',
  'Fit regress2(const vector<double>& x1, const vector<double>& x2,',
  '             const vector<double>& y) {',
  '    int n = y.size(), p = 3;',
  '    Matrix xtx(p, vector<double>(p, 0));',
  '    vector<double> xty(p, 0);',
  '    for (int i = 0; i < n; i++) {',
  '        double v[3] = {1, x1[i], x2[i]};',
  '        for (int a = 0; a < p; a++) {',
  '            xty[a] += v[a] * y[i];',
  '            for (int b = 0; b < p; b++) xtx[a][b] += v[a] * v[b];',
  '        }',
  '    }',
  '    Matrix inv = inverse(xtx);',
  '    Fit f;',
  '    for (int a = 0; a < p; a++) {',
  '        f.b[a] = 0;',
  '        for (int c = 0; c < p; c++) f.b[a] += inv[a][c] * xty[c];',
  '    }',
  '    double my = 0, sse = 0, sst = 0;',
  '    for (int i = 0; i < n; i++) my += y[i] / n;',
  '    for (int i = 0; i < n; i++) {',
  '        double e = y[i] - (f.b[0] + f.b[1]*x1[i] + f.b[2]*x2[i]);',
  '        sse += e * e;',
  '        sst += (y[i] - my) * (y[i] - my);',
  '    }',
  '    double s2 = sse / (n - p);',
  '    for (int a = 0; a < p; a++) f.se[a] = sqrt(s2 * inv[a][a]);',
  '    f.sse = sse;',
  '    f.r2 = 1 - sse / sst;',
  '    f.adj = 1 - (sse / (n - p)) / (sst / (n - 1));',
  '    f.F = ((sst - sse) / 2) / s2;',
  '    return f;',
  '}',
];
export const ANOVA_CODE: readonly string[] = [
  'struct Anova { double ssb, ssw, msb, msw, F; int df1, df2; };',
  '',
  'Anova oneWay(const vector<vector<double>>& g) {',
  '    int k = g.size(), n = 0;',
  '    double total = 0;',
  '    for (auto& grp : g) for (double v : grp) { total += v; n++; }',
  '    double grand = total / n, ssb = 0, ssw = 0;',
  '    for (auto& grp : g) {',
  '        double m = 0;',
  '        for (double v : grp) m += v;',
  '        m /= grp.size();',
  '        ssb += grp.size() * (m - grand) * (m - grand);',
  '        for (double v : grp) ssw += (v - m) * (v - m);',
  '    }',
  '    int df1 = k - 1, df2 = n - k;',
  '    double msb = ssb / df1, msw = ssw / df2;',
  '    return {ssb, ssw, msb, msw, msb / msw, df1, df2};',
  '}',
];
export const CODE: Readonly<Record<RegId, readonly string[]>> = { slr: SLR_CODE, mlr: MLR_CODE, anova: ANOVA_CODE };
export const LINES = {
  slr: { means: lineOf(SLR_CODE, 'mx /= n; my /= n;'), sums: lineOf(SLR_CODE, 'sxy += '), slope: lineOf(SLR_CODE, 'double slope = '), intercept: lineOf(SLR_CODE, 'double intercept = '), sse: lineOf(SLR_CODE, 'sse += e * e;'), sst: lineOf(SLR_CODE, 'double sst = syy'), r: lineOf(SLR_CODE, 'double r = '), t: lineOf(SLR_CODE, 'double t = slope / se;'), F: lineOf(SLR_CODE, 'double F = ') },
  mlr: { build: lineOf(MLR_CODE, 'xtx[a][b] += '), invert: lineOf(MLR_CODE, 'Matrix inv = inverse(xtx);'), coef: lineOf(MLR_CODE, 'f.b[a] += inv[a][c] * xty[c];'), sse: lineOf(MLR_CODE, 'sse += e * e;'), se: lineOf(MLR_CODE, 'f.se[a] = sqrt'), r2: lineOf(MLR_CODE, 'f.r2 = '), adj: lineOf(MLR_CODE, 'f.adj = '), F: lineOf(MLR_CODE, 'f.F = ') },
  anova: { grand: lineOf(ANOVA_CODE, 'double grand = '), ssb: lineOf(ANOVA_CODE, 'ssb += grp.size()'), ssw: lineOf(ANOVA_CODE, 'ssw += (v - m)'), df: lineOf(ANOVA_CODE, 'int df1 = k - 1'), ms: lineOf(ANOVA_CODE, 'double msb = '), F: lineOf(ANOVA_CODE, 'return {ssb') },
} as const;

const tP = (t: number, df: number) => (Number.isFinite(t) ? Math.min(1, 2 * (1 - tCdf(Math.abs(t), df))) : 0);
const fP = (F: number, d1: number, d2: number) => (Number.isFinite(F) ? Math.max(0, 1 - fCdf(F, d1, d2)) : 0);
const mean = (v: readonly number[]) => sumOf(v) / v.length;
const sig = (p: number) => (p < 0.05 ? 'significant at the 5% level' : 'not significant at the 5% level');

export function traceSlr(v: Readonly<Record<string, string>>): VizTrace {
  const x = nums(v.x, 'x'), y = nums(v.y, 'y');
  need(x.length === y.length, `x has ${x.length} values but y has ${y.length}; they must pair up`);
  const n = x.length;
  need(n >= 3 && n <= 60, 'Enter 3 to 60 pairs');
  const mx = mean(x), my = mean(y);
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); syy += (y[i] - my) ** 2; }
  need(sxx > 0, 'The x values are all equal, so no line can be fitted');
  need(syy > 0, 'The y values are all equal, so there is nothing to explain');
  const slope = sxy / sxx, intercept = my - slope * mx;
  const fit = x.map((xi) => intercept + slope * xi), res = y.map((yi, i) => yi - fit[i]);
  let sse = 0;
  for (const e of res) sse += e * e;
  const sst = syy, ssr = sst - sse, r = sxy / Math.sqrt(sxx * syy), r2 = ssr / sst;
  const se = Math.sqrt(sse / (n - 2) / sxx), t = slope / se, F = ssr / (sse / (n - 2));
  const p = tP(t, n - 2);
  const L = LINES.slr, s = new Steps();
  const eq = `ŷ = ${fmt(intercept)} + ${fmt(slope)}x`.replace('+ -', '− ');
  s.add(L.means, `x̄ = ${fmt(mx)}, ȳ = ${fmt(my)}`, `The least-squares line always passes through the point (x̄, ȳ) = (${fmt(mx)}, ${fmt(my)}).`, { plot: { kind: 'scatter', x, y }, results: [row('n', String(n)), row('x̄', fmt(mx)), row('ȳ', fmt(my))] });
  s.add(L.sums, `Sxx = ${fmt(sxx)}, Sxy = ${fmt(sxy)}, Syy = ${fmt(syy)}`, `Sxx adds up (x − x̄)², Sxy adds up (x − x̄)(y − ȳ) and Syy adds up (y − ȳ)². They measure the spread of x, how x and y move together, and the spread of y.`, { results: [row('Sxx', fmt(sxx)), row('Sxy', fmt(sxy)), row('Syy', fmt(syy))] });
  s.add(L.slope, `Slope b = ${fmt(sxy)} ÷ ${fmt(sxx)} = ${fmt(slope)}`, `The slope is Sxy ÷ Sxx = ${fmt(slope)}: each extra unit of x changes the predicted y by ${fmt(slope)}.`, { results: [row('Slope b', fmt(slope))] });
  s.add(L.intercept, `Intercept a = ${fmt(my)} − ${fmt(slope)} × ${fmt(mx)} = ${fmt(intercept)}`, `The intercept is ȳ − b x̄ = ${fmt(intercept)}, so the line is ${eq}.`, { plot: { kind: 'scatter', x, y, line: { a: intercept, b: slope } }, results: [row('Intercept a', fmt(intercept))] });
  s.add(L.sse, `SSE = ${fmt(sse)}`, `Each residual e = y − ŷ is the vertical gap between a point and the line. Squaring and adding them gives SSE = ${fmt(sse)}. The line is the one that makes this as small as possible.`, { plot: { kind: 'scatter', x, y, line: { a: intercept, b: slope }, residuals: true }, table: { headers: ['x', 'y', 'ŷ', 'e'], rows: x.map((xi, i) => [fmt(xi), fmt(y[i]), fmt(fit[i]), fmt(res[i])]) }, results: [row('SSE', fmt(sse))] });
  s.add(L.sst, `SST = ${fmt(sst)}, SSR = ${fmt(ssr)}`, `SST = Σ(y − ȳ)² = ${fmt(sst)} is the total variation in y. SSR = SST − SSE = ${fmt(ssr)} is the part the line explains.`, { results: [row('SST', fmt(sst)), row('SSR', fmt(ssr)), row('R²', fmt(r2))] });
  s.add(L.r, `r = ${fmt(r)}, R² = ${fmt(r2)}`, `r = Sxy ÷ √(Sxx Syy) = ${fmt(r)}. R² = SSR ÷ SST = ${fmt(r2)}: the line explains ${fmt(r2 * 100)}% of the variation in y.`, { results: [row('r', fmt(r))] });
  s.add(L.t, `t = ${fmt(slope)} ÷ ${fmt(se)} = ${fmt(t)}, p = ${fmtP(p)}`, `Is the slope really different from 0? The standard error of the slope is √(SSE ÷ (n − 2) ÷ Sxx) = ${fmt(se)}, so t = ${fmt(t)} with ${n - 2} degrees of freedom and a two-tailed p-value of ${fmtP(p)}: ${sig(p)}.`, { results: [row('SE of slope', fmt(se)), row('t', fmt(t)), row('p-value', fmtP(p))] });
  s.add(L.F, `F = ${fmt(F)} (= t²)`, `F = SSR ÷ (SSE ÷ (n − 2)) = ${fmt(F)}. With one predictor it equals t² = ${fmt(t * t)}, so it gives the same p-value.`, { results: [row('F', fmt(F))] });
  const xn = v.xnew.trim() === '' ? null : num(v.xnew, 'the x to predict');
  const ans = `${eq}, r = ${fmt(r)}, R² = ${fmt(r2)}, slope p-value ${fmtP(p)}`;
  return s.finish(xn === null ? ans : `${ans}; at x = ${fmt(xn)} the prediction is ${fmt(intercept + slope * xn)}`, { slope, intercept, r, r2, sse, ssr, sst, se, t, F, p, ...(xn === null ? {} : { predicted: intercept + slope * xn }) });
}

/** Gauss-Jordan inverse with partial pivoting, the same steps as the C++ listing. */
export function inverse(m: readonly (readonly number[])[]): number[][] {
  const p = m.length, a = m.map((r) => [...r]), inv = a.map((_, i) => a.map((__, j) => (i === j ? 1 : 0)));
  let scale = 0;
  for (const r of a) for (const x of r) scale = Math.max(scale, Math.abs(x));
  for (let c = 0; c < p; c++) {
    let best = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(a[r][c]) > Math.abs(a[best][c])) best = r;
    need(Math.abs(a[best][c]) > 1e-10 * scale, 'The two predictors are perfectly related (or one is constant), so their separate effects cannot be told apart');
    [a[c], a[best]] = [a[best], a[c]]; [inv[c], inv[best]] = [inv[best], inv[c]];
    const d = a[c][c];
    for (let j = 0; j < p; j++) { a[c][j] /= d; inv[c][j] /= d; }
    for (let r = 0; r < p; r++) {
      if (r === c) continue;
      const f = a[r][c];
      for (let j = 0; j < p; j++) { a[r][j] -= f * a[c][j]; inv[r][j] -= f * inv[c][j]; }
    }
  }
  return inv;
}

export function traceMlr(v: Readonly<Record<string, string>>): VizTrace {
  const x1 = nums(v.x1, 'x₁'), x2 = nums(v.x2, 'x₂'), y = nums(v.ym, 'y');
  need(x1.length === x2.length && x2.length === y.length, `x₁ has ${x1.length}, x₂ has ${x2.length} and y has ${y.length} values; they must be the same length`);
  const n = y.length, p = 3;
  need(n >= 5 && n <= 60, 'Enter 5 to 60 rows (a model with 3 coefficients needs at least 2 degrees of freedom)');
  const xtx = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], xty = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const r = [1, x1[i], x2[i]];
    for (let a = 0; a < p; a++) { xty[a] += r[a] * y[i]; for (let b = 0; b < p; b++) xtx[a][b] += r[a] * r[b]; }
  }
  const s = new Steps(), L = LINES.mlr;
  s.add(L.build, 'Build XᵀX and Xᵀy', `Write the model as y = b₀ + b₁x₁ + b₂x₂. Stacking a column of 1s, x₁ and x₂ into a matrix X, the best coefficients solve the normal equations (XᵀX)b = Xᵀy. XᵀX is the 3 × 3 table of sums below.`, { plot: { kind: 'scatter', x: x1, y }, table: { headers: ['', '1', 'x₁', 'x₂', 'Xᵀy'], rows: xtx.map((r, i) => [['1', 'x₁', 'x₂'][i], ...r.map(fmt), fmt(xty[i])]) }, results: [row('n', String(n))] });
  const inv = inverse(xtx);
  s.add(L.invert, 'Invert XᵀX', 'Gauss-Jordan elimination turns XᵀX into the identity while the same row operations turn an identity matrix into the inverse (XᵀX)⁻¹.', { table: { headers: ['(XᵀX)⁻¹', '1', 'x₁', 'x₂'], rows: inv.map((r, i) => [['1', 'x₁', 'x₂'][i], ...r.map(fmt)]) } });
  const b = [0, 0, 0];
  for (let a = 0; a < p; a++) for (let c = 0; c < p; c++) b[a] += inv[a][c] * xty[c];
  s.add(L.coef, `b = (${b.map(fmt).join(', ')})`, `b = (XᵀX)⁻¹ Xᵀy gives the model ŷ = ${fmt(b[0])} + ${fmt(b[1])}·x₁ + ${fmt(b[2])}·x₂. Each slope is the change in y for one unit of that predictor with the other held fixed.`, { results: [row('b₀', fmt(b[0])), row('b₁', fmt(b[1])), row('b₂', fmt(b[2]))] });
  const my = mean(y), fit = y.map((_, i) => b[0] + b[1] * x1[i] + b[2] * x2[i]);
  let sse = 0, sst = 0;
  for (let i = 0; i < n; i++) { sse += (y[i] - fit[i]) ** 2; sst += (y[i] - my) ** 2; }
  need(sst > 0, 'The y values are all equal, so there is nothing to explain');
  s.add(L.sse, `SSE = ${fmt(sse)}, SST = ${fmt(sst)}`, 'The fitted values compared with the real y give the residuals. SSE adds their squares, SST adds the squares around the mean of y.', { plot: { kind: 'scatter', x: fit, y, line: { a: 0, b: 1 } }, table: { headers: ['y', 'ŷ', 'e'], rows: y.map((yi, i) => [fmt(yi), fmt(fit[i]), fmt(yi - fit[i])]) }, results: [row('SSE', fmt(sse)), row('SST', fmt(sst))] });
  const df = n - p, s2 = sse / df, se = [0, 1, 2].map((a) => Math.sqrt(s2 * inv[a][a]));
  const ts = b.map((bi, a) => bi / se[a]), ps = ts.map((t) => tP(t, df));
  s.add(L.se, 'Standard errors, t and p', `The error variance is s² = SSE ÷ (n − 3) = ${fmt(s2)}. The standard error of each coefficient is √(s² × the matching diagonal of (XᵀX)⁻¹). Then t = b ÷ SE with ${df} degrees of freedom.`, { table: { headers: ['', 'b', 'SE', 't', 'p'], rows: [0, 1, 2].map((a) => [['b₀', 'b₁', 'b₂'][a], fmt(b[a]), fmt(se[a]), fmt(ts[a]), fmtP(ps[a])]) }, results: [row('p (b₁)', fmtP(ps[1])), row('p (b₂)', fmtP(ps[2]))] });
  const r2 = 1 - sse / sst;
  s.add(L.r2, `R² = ${fmt(r2)}`, `R² = 1 − SSE ÷ SST = ${fmt(r2)}: the two predictors together explain ${fmt(r2 * 100)}% of the variation in y.`, { results: [row('R²', fmt(r2))] });
  const adj = 1 - sse / df / (sst / (n - 1));
  s.add(L.adj, `Adjusted R² = ${fmt(adj)}`, `Plain R² never drops when you add a predictor. Adjusted R² divides by degrees of freedom, so it only rises if the new predictor really helps: ${fmt(adj)}.`, { results: [row('Adjusted R²', fmt(adj))] });
  const F = (sst - sse) / 2 / s2, pF = fP(F, 2, df);
  s.add(L.F, `F = ${fmt(F)}, p = ${fmtP(pF)}`, `The overall F test asks whether at least one slope is not 0: F = (SSR ÷ 2) ÷ s² = ${fmt(F)} with (2, ${df}) degrees of freedom, p = ${fmtP(pF)} (${sig(pF)}).`, { results: [row('F', fmt(F)), row('p (overall)', fmtP(pF))] });
  return s.finish(`ŷ = ${fmt(b[0])} + ${fmt(b[1])}x₁ + ${fmt(b[2])}x₂, R² = ${fmt(r2)}, adjusted R² = ${fmt(adj)}, overall p-value ${fmtP(pF)}`.replace(/\+ -/g, '− '), { b0: b[0], b1: b[1], b2: b[2], se0: se[0], se1: se[1], se2: se[2], t0: ts[0], t1: ts[1], t2: ts[2], p0: ps[0], p1: ps[1], p2: ps[2], r2, adj, sse, sst, F, p: pF });
}

export function parseGroups(text: string): number[][] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  need(lines.length >= 2 && lines.length <= 8, 'Enter 2 to 8 groups, one per line');
  return lines.map((l, i) => {
    const g = nums(l.replace(/^[^:=]*[:=]/, ''), `group ${i + 1}`);
    need(g.length >= 2, `Group ${i + 1} needs at least 2 values`);
    return g;
  });
}
export function traceAnova(v: Readonly<Record<string, string>>): VizTrace {
  const g = parseGroups(v.groups), k = g.length, ns = g.map((x) => x.length), n = sumOf(ns);
  need(n - k >= 1, 'There are not enough values: the total must exceed the number of groups');
  const means = g.map(mean), grand = sumOf(g.map(sumOf)) / n;
  let ssb = 0, ssw = 0;
  g.forEach((grp, i) => { ssb += ns[i] * (means[i] - grand) ** 2; for (const x of grp) ssw += (x - means[i]) ** 2; });
  need(ssw > 0 || ssb > 0, 'All values are equal, so there is nothing to compare');
  const df1 = k - 1, df2 = n - k, msb = ssb / df1, msw = ssw / df2, F = msw === 0 ? Infinity : msb / msw, p = fP(F, df1, df2);
  const labels = g.map((_, i) => `G${i + 1}`), L = LINES.anova, s = new Steps();
  s.add(L.grand, `Grand mean = ${fmt(grand)}`, `Group means: ${means.map((m, i) => `${labels[i]} = ${fmt(m)}`).join(', ')}. The grand mean of all ${n} values is ${fmt(grand)}. ANOVA asks whether the group means differ by more than chance would explain.`, { plot: { kind: 'bars', labels, values: means }, table: { headers: ['Group', 'n', 'Mean'], rows: g.map((_, i) => [labels[i], String(ns[i]), fmt(means[i])]) }, results: [row('Groups k', String(k)), row('Total n', String(n)), row('Grand mean', fmt(grand))] });
  s.add(L.ssb, `SSB = ${fmt(ssb)}`, `The between-group sum of squares adds n × (group mean − grand mean)² over the groups: ${fmt(ssb)}. It measures how far apart the group means are.`, { results: [row('SSB', fmt(ssb))] });
  s.add(L.ssw, `SSW = ${fmt(ssw)}`, `The within-group sum of squares adds (value − its own group mean)² over every value: ${fmt(ssw)}. It measures the ordinary scatter inside the groups.`, { results: [row('SSW', fmt(ssw)), row('SST', fmt(ssb + ssw))] });
  s.add(L.df, `df between = ${df1}, df within = ${df2}`, `Between groups there are k − 1 = ${df1} degrees of freedom; within groups n − k = ${df2}.`, { results: [row('df between', String(df1)), row('df within', String(df2))] });
  s.add(L.ms, `MSB = ${fmt(msb)}, MSW = ${fmt(msw)}`, `A mean square is a sum of squares divided by its degrees of freedom: MSB = ${fmt(ssb)} ÷ ${df1} = ${fmt(msb)} and MSW = ${fmt(ssw)} ÷ ${df2} = ${fmt(msw)}.`, { results: [row('MSB', fmt(msb)), row('MSW', fmt(msw))] });
  s.add(L.F, `F = ${fmt(msb)} ÷ ${fmt(msw)} = ${fmt(F)}, p = ${fmtP(p)}`, `F = MSB ÷ MSW = ${fmt(F)}. Under the null hypothesis that all group means are equal, F follows an F distribution with (${df1}, ${df2}) degrees of freedom, so p = ${fmtP(p)}: ${sig(p)}. A significant F says some means differ, not which ones.`, { table: { headers: ['Source', 'SS', 'df', 'MS', 'F'], rows: [['Between', fmt(ssb), String(df1), fmt(msb), fmt(F)], ['Within', fmt(ssw), String(df2), fmt(msw), ''], ['Total', fmt(ssb + ssw), String(n - 1), '', '']] }, results: [row('F', fmt(F)), row('p-value', fmtP(p))] });
  return s.finish(`F(${df1}, ${df2}) = ${fmt(F)}, p-value = ${fmtP(p)}: group means ${p < 0.05 ? 'differ significantly' : 'do not differ significantly'} at the 5% level`, { ssb, ssw, sst: ssb + ssw, df1, df2, msb, msw, F, p, grand });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<RegId, AlgoInfo>> = {
  slr: info('Simple linear regression', 'The straight line ŷ = a + bx that comes closest to the points.', 'b = Sxy ÷ Sxx, a = ȳ − b x̄. R² = SSR ÷ SST. Test the slope with t = b ÷ SE.', 'The line always passes through (x̄, ȳ).', 'Calling a strong correlation proof of cause, or predicting far outside the x values you have.', 'O(n)', 'O(n)', SLR_CODE),
  mlr: info('Two predictors', 'Fit y = b₀ + b₁x₁ + b₂x₂ by solving the normal equations.', '(XᵀX)b = Xᵀy. SE(bⱼ) = √(s² [(XᵀX)⁻¹]ⱼⱼ). Adjusted R² = 1 − (SSE ÷ (n − 3)) ÷ (SST ÷ (n − 1)).', 'If R² is high but neither slope is significant, the predictors probably overlap.', 'Reading each slope alone: it only holds with the other predictor kept fixed.', 'O(n + p³)', 'O(p²)', MLR_CODE),
  anova: info('One-way ANOVA', 'Compares the means of several groups with a single F test.', 'F = MSB ÷ MSW with MSB = SSB ÷ (k − 1) and MSW = SSW ÷ (n − k).', 'F near 1 means the group means differ no more than chance would.', 'Running many t tests instead: the chance of a false alarm adds up.', 'O(n)', 'O(1)', ANOVA_CODE),
};

const f = (...ids: RegId[]) => ids as readonly string[];
export const CONFIG: PageConfig<RegId> = {
  title: 'Regression and ANOVA',
  intro: 'Fit a line, fit a model with two predictors, or compare the means of several groups, with every sum of squares shown.',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'x', label: 'x values', hint: 'numbers separated by spaces or commas', initial: '1, 2, 3, 4, 5, 6, 7, 8', for: f('slr') },
    { key: 'y', label: 'y values', initial: '2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1', for: f('slr') },
    { key: 'xnew', label: 'Predict at x', hint: 'optional', initial: '', for: f('slr') },
    { key: 'x1', label: 'Predictor x₁', initial: '1, 2, 3, 4, 5, 6, 7, 8', for: f('mlr') },
    { key: 'x2', label: 'Predictor x₂', initial: '2, 1, 4, 3, 6, 5, 8, 7', for: f('mlr') },
    { key: 'ym', label: 'Response y', initial: '5.1, 5.9, 10.2, 10.8, 16.1, 16.4, 21.9, 21.7', for: f('mlr') },
    { key: 'groups', label: 'Groups', hint: 'one group per line', initial: 'A: 23, 25, 21, 27, 24\nB: 30, 28, 33, 29, 31\nC: 22, 26, 24, 23, 25', multiline: true, rows: 5, for: f('anova') },
  ],
  examples: [
    { label: 'Study hours', id: 'slr', patch: { x: '1, 2, 3, 4, 5, 6, 7, 8', y: '2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1', xnew: '9' } },
    { label: 'Weak relation', id: 'slr', patch: { x: '1, 2, 3, 4, 5, 6, 7, 8', y: '4, 9, 3, 8, 5, 7, 2, 6', xnew: '' } },
    { label: 'House price', id: 'mlr', patch: { x1: '50, 60, 70, 80, 90, 100, 110, 120', x2: '1, 2, 1, 3, 2, 3, 4, 3', ym: '150, 190, 200, 260, 270, 310, 360, 350' } },
    { label: 'Three teaching methods', id: 'anova', patch: { groups: 'A: 23, 25, 21, 27, 24\nB: 30, 28, 33, 29, 31\nC: 22, 26, 24, 23, 25' } },
    { label: 'No difference', id: 'anova', patch: { groups: 'A: 5, 6, 7, 5\nB: 6, 5, 7, 6\nC: 7, 6, 5, 6' } },
  ],
  run(id, v) {
    const vals = { x: '', y: '', xnew: '', x1: '', x2: '', ym: '', groups: '', ...v };
    switch (id) {
      case 'slr': return traceSlr(vals);
      case 'mlr': return traceMlr(vals);
      case 'anova': return traceAnova(vals);
    }
  },
};
