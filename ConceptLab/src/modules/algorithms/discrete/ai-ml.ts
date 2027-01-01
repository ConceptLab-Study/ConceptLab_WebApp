import { Rec, at, plural, strip, type CellTone, type DTrace, type MethodInfo, type Table } from './common';

/**
 * AI and machine-learning basics on tiny data: gradient descent for a line, k-means, k-nearest neighbours,
 * the perceptron, the best split of a decision tree, naive Bayes, confusion-matrix scores and logistic regression.
 * Everything here is plain arithmetic that follows the C++ listing; no AI service is involved.
 */
export const grid = (title: string, head: readonly (string | number)[], rows: readonly (readonly (string | number)[])[], hot: number[] = []): Table => ({ title, head: head.map(String), rows: rows.map((r) => r.map(String)), hot });
export const f4 = (x: number) => { const s = x.toFixed(4); return s === '-0.0000' ? '0.0000' : s; };
export const f6 = (x: number) => x.toFixed(6);
const LIMIT = 1e9;

/* ------------------------------------------------------------- input parsing */

const DEC = /^-?(\d+\.?\d*|\.\d+)$/;
export function dec(text: string, label: string, lo: number, hi: number): number {
  const t = (text ?? '').trim();
  if (!DEC.test(t)) throw new Error(`${label}: enter one number`);
  const v = Number(t);
  if (v < lo || v > hi) throw new RangeError(`${label}: use a number from ${lo} to ${hi}`);
  return v;
}
export function decList(text: string, label: string, min: number, max: number, lo: number, hi: number): number[] {
  const parts = (text ?? '').split(/[\s,;]+/).filter(Boolean);
  if (parts.length < min) throw new Error(`${label}: enter at least ${plural(min, 'number')}`);
  if (parts.length > max) throw new RangeError(`${label}: enter at most ${max} numbers`);
  return parts.map((p) => { if (!DEC.test(p)) throw new Error(`${label}: "${p}" is not a number`); const v = Number(p); if (v < lo || v > hi) throw new RangeError(`${label}: use numbers from ${lo} to ${hi}`); return v; });
}
export function whole(text: string, label: string, lo: number, hi: number): number {
  const t = (text ?? '').trim();
  if (!/^-?\d+$/.test(t)) throw new Error(`${label}: enter one whole number`);
  const v = Number(t);
  if (v < lo || v > hi) throw new RangeError(`${label}: use a number from ${lo} to ${hi}`);
  return v;
}
export function ints(text: string, label: string, min: number, max: number, lo: number, hi: number): number[] {
  const v = decList(text, label, min, max, lo, hi);
  v.forEach((x) => { if (!Number.isInteger(x)) throw new Error(`${label}: "${x}" is not a whole number`); });
  return v;
}
function letters(text: string, label: string, n: number): string {
  const t = (text ?? '').replace(/[\s,;]+/g, '').toUpperCase();
  if (!/^[AB]+$/.test(t)) throw new Error(`${label}: use only the letters A and B`);
  if (t.length !== n) throw new Error(`${label}: give ${plural(n, 'letter')}, one for each point (you gave ${t.length})`);
  return t;
}
export const same = (a: number, b: number, what: string) => { if (a !== b) throw new Error(`${what} need the same number of values`); };

/* ----------------------------------------------- gradient descent for a line */

export const GD_CODE = [
  'void descend(const vector<double>& x, const vector<double>& y,',
  '             double lr, int steps, double& w, double& b) {',
  '    int n = x.size();',
  '    w = 0; b = 0;',
  '    for (int s = 0; s < steps; s++) {',
  '        double dw = 0, db = 0;',
  '        for (int i = 0; i < n; i++) {',
  '            double err = w * x[i] + b - y[i];',
  '            dw += 2 * err * x[i] / n;',
  '            db += 2 * err / n;',
  '        }',
  '        w -= lr * dw;',
  '        b -= lr * db;',
  '    }',
  '}',
];
function traceGd(x: number[], y: number[], lr: number, steps: number): DTrace {
  const C = GD_CODE, n = x.length;
  const L = { init: at(C, 'w = 0; b = 0;'), grad: at(C, 'dw += 2 * err * x[i] / n;'), upd: at(C, 'w -= lr * dw;'), end: at(C, 'b -= lr * db;') };
  const rec = new Rec();
  let w = 0, b = 0;
  const mse = () => x.reduce((s, xi, i) => s + (w * xi + b - y[i]) ** 2, 0) / n;
  const rows: string[][] = [['0', f4(w), f4(b), f4(mse())]];
  const tbl = (hot: number[] = []) => grid('Each step of gradient descent', ['Step', 'w', 'b', 'Loss (mean squared error)'], rows, hot);
  const facts = () => [{ label: 'Line', value: `y = ${f4(w)}·x + ${f4(b)}` }, { label: 'Loss', value: f4(mse()) }];
  rec.snap(L.init, 'Start with the flat line y = 0', `Gradient descent searches for the line y = w·x + b that fits the points. It starts with w = 0 and b = 0, and repeatedly nudges both a little in the direction that makes the loss (the average squared error) smaller. The learning rate ${lr} sets how big each nudge is.`, { strips: [strip('x', x), strip('y (the real values)', y)], table: tbl([0]), facts: facts() });
  for (let s = 1; s <= steps; s++) {
    let dw = 0, db = 0; const errs: number[] = [];
    for (let i = 0; i < n; i++) { const err = w * x[i] + b - y[i]; errs.push(err); dw += (2 * err * x[i]) / n; db += (2 * err) / n; }
    rec.snap(L.grad, `Step ${s}: slopes dw = ${f4(dw)}, db = ${f4(db)}`, `With w = ${f4(w)} and b = ${f4(b)} the line predicts ${x.map((xi) => f4(w * xi + b)).join(', ')}. The errors (prediction − real) are ${errs.map(f4).join(', ')}. Averaging them gives the slopes of the loss: dw = (2/n)·Σ err·x = ${f4(dw)} and db = (2/n)·Σ err = ${f4(db)}. A positive slope means the loss grows when that number grows.`, { strips: [strip('Prediction − real', errs.map(f4), Object.fromEntries(errs.map((e, i) => [i, Math.abs(e) < 1e-9 ? 'done' : 'bad'] as [number, CellTone])))], table: tbl(), facts: facts() });
    w -= lr * dw; b -= lr * db;
    if (!Number.isFinite(w) || !Number.isFinite(b) || Math.abs(w) > LIMIT || Math.abs(b) > LIMIT) throw new RangeError('The numbers grow without limit: use a smaller learning rate');
    rows.push([String(s), f4(w), f4(b), f4(mse())]);
    rec.snap(L.upd, `Step ${s}: w = ${f4(w)}, b = ${f4(b)}`, `Move against the slopes: w = w − ${lr}·${f4(dw)} = ${f4(w)}, b = b − ${lr}·${f4(db)} = ${f4(b)}. The loss is now ${f4(mse())}.`, { strips: [strip('x', x), strip('Prediction', x.map((xi) => f4(w * xi + b)))], table: tbl([rows.length - 1]), facts: facts() });
  }
  rec.snap(L.end, `After ${steps} steps: y = ${f4(w)}·x + ${f4(b)}`, `The loss went from ${rows[0][3]} to ${rows[rows.length - 1][3]}. If it were still falling you could run more steps; if it went up, the learning rate is too big. The exact best line (least squares) is what gradient descent approaches.`, { strips: [strip('x', x), strip('Prediction', x.map((xi) => f4(w * xi + b))), strip('y (the real values)', y)], table: tbl([rows.length - 1]), facts: facts(), end: true });
  return rec.done({ answer: `After ${plural(steps, 'step')}: y = ${f4(w)}·x + ${f4(b)}, loss ${f4(mse())}`, final: [f6(w), f6(b)], output: [] });
}

/* ------------------------------------------------------------------ k-means */

export const KM_CODE = [
  'vector<int> kmeans(const vector<double>& px,',
  '                   const vector<double>& py, int k,',
  '                   vector<double>& cx, vector<double>& cy) {',
  '    int n = px.size();',
  '    cx.assign(px.begin(), px.begin() + k);',
  '    cy.assign(py.begin(), py.begin() + k);',
  '    vector<int> lab(n, -1);',
  '    bool moved = true;',
  '    while (moved) {',
  '        moved = false;',
  '        for (int i = 0; i < n; i++) {',
  '            int best = 0;',
  '            double bd = 1e18;',
  '            for (int c = 0; c < k; c++) {',
  '                double dx = px[i] - cx[c], dy = py[i] - cy[c];',
  '                double d = dx * dx + dy * dy;',
  '                if (d < bd) { bd = d; best = c; }',
  '            }',
  '            if (lab[i] != best) { lab[i] = best; moved = true; }',
  '        }',
  '        for (int c = 0; c < k; c++) {',
  '            double sx = 0, sy = 0;',
  '            int m = 0;',
  '            for (int i = 0; i < n; i++) {',
  '                if (lab[i] != c) continue;',
  '                sx += px[i]; sy += py[i]; m++;',
  '            }',
  '            if (m > 0) { cx[c] = sx / m; cy[c] = sy / m; }',
  '        }',
  '    }',
  '    return lab;',
  '}',
];
function traceKmeans(px: number[], py: number[], k: number): DTrace {
  const C = KM_CODE, n = px.length;
  const L = { init: at(C, 'cx.assign('), assign: at(C, 'if (lab[i] != best)'), upd: at(C, 'if (m > 0)'), ret: at(C, 'return lab;') };
  const rec = new Rec();
  const cx = px.slice(0, k), cy = py.slice(0, k); const lab = Array(n).fill(-1);
  const rows: string[][] = [];
  const name = (c: number) => `C${c + 1}`;
  const pts = () => strip('Points (x, y) → cluster', px.map((x, i) => `(${x},${py[i]})${lab[i] >= 0 ? ' → ' + name(lab[i]) : ''}`), Object.fromEntries(lab.map((l, i) => [i, l < 0 ? 'default' : l === 0 ? 'done' : l === 1 ? 'active' : 'dim'] as [number, CellTone])));
  const cents = () => strip('Centres (x, y)', cx.map((x, c) => `${name(c)} (${f4(x)}, ${f4(cy[c])})`));
  const tbl = (hot: number[] = []) => grid('Centres after each round', ['Round', ...Array.from({ length: k }, (_, c) => name(c))], rows, hot);
  rows.push(['start', ...cx.map((x, c) => `(${f4(x)}, ${f4(cy[c])})`)]);
  rec.snap(L.init, `The first ${k} points become the starting centres`, `k-means splits the points into ${k} groups. It begins by taking the first ${k} points as centres (real programs often pick them at random). Then it repeats two moves: put every point in the group of its nearest centre, then move each centre to the average of its group. It stops when no point changes group.`, { strips: [pts(), cents()], table: tbl([0]) });
  let moved = true, round = 0;
  while (moved) {
    moved = false; round++;
    const notes: string[] = [];
    for (let i = 0; i < n; i++) {
      let best = 0, bd = 1e18; const ds: number[] = [];
      for (let c = 0; c < k; c++) { const dx = px[i] - cx[c], dy = py[i] - cy[c]; const d = dx * dx + dy * dy; ds.push(d); if (d < bd) { bd = d; best = c; } }
      if (lab[i] !== best) { lab[i] = best; moved = true; }
      notes.push(`(${px[i]},${py[i]}): ${ds.map((d, c) => `${name(c)} ${f4(d)}`).join(', ')} → ${name(best)}`);
    }
    rec.snap(L.assign, `Round ${round}: ${moved ? 'assign every point' : 'no point changes group'}`, `Squared distances to each centre (no square root needed to compare): ${notes.join('; ')}. ${moved ? 'At least one point changed group, so the centres must be recomputed.' : 'Nothing moved, so the groups are final.'}`, { strips: [pts(), cents()], table: tbl() });
    for (let c = 0; c < k; c++) {
      let sx = 0, sy = 0, m = 0;
      for (let i = 0; i < n; i++) if (lab[i] === c) { sx += px[i]; sy += py[i]; m++; }
      if (m > 0) { cx[c] = sx / m; cy[c] = sy / m; }
    }
    rows.push([String(round), ...cx.map((x, c) => `(${f4(x)}, ${f4(cy[c])})`)]);
    rec.snap(L.upd, `Round ${round}: move each centre to its group's average`, `Each centre becomes the mean of the points in its group: ${cx.map((x, c) => `${name(c)} = (${f4(x)}, ${f4(cy[c])})`).join(', ')}. A group with no points keeps its old centre.`, { strips: [pts(), cents()], table: tbl([rows.length - 1]) });
    if (round > 50) throw new Error('k-means did not settle');
  }
  const sizes = Array.from({ length: k }, (_, c) => lab.filter((l) => l === c).length);
  rec.snap(L.ret, `Done after ${round} rounds`, `Group sizes: ${sizes.map((s, c) => `${name(c)} ${s}`).join(', ')}. Note that k-means can end in different groupings from different starting centres; it finds a good grouping, not always the best one.`, { strips: [pts(), cents()], table: tbl([rows.length - 1]), end: true });
  return rec.done({ answer: `${plural(k, 'group')} after ${plural(round, 'round')}: ${lab.map((l, i) => `(${px[i]},${py[i]})→${name(l)}`).join(' ')}`, final: [...lab.map((l) => String(l)), ...cx.map(f6), ...cy.map(f6)], output: [] });
}

/* ----------------------------------------------------------------------- kNN */

export const KNN_CODE = [
  'char knn(const vector<double>& px, const vector<double>& py,',
  '         const string& lab, double qx, double qy, int k) {',
  '    int n = px.size();',
  '    vector<int> idx(n);',
  '    vector<double> d(n);',
  '    for (int i = 0; i < n; i++) {',
  '        idx[i] = i;',
  '        double dx = px[i] - qx, dy = py[i] - qy;',
  '        d[i] = dx * dx + dy * dy;',
  '    }',
  '    stable_sort(idx.begin(), idx.end(),',
  '                [&](int a, int b) { return d[a] < d[b]; });',
  '    map<char, int> votes;',
  '    for (int j = 0; j < k; j++) votes[lab[idx[j]]]++;',
  '    char best = lab[idx[0]];',
  '    for (auto& v : votes)',
  '        if (v.second > votes[best]) best = v.first;',
  '    return best;',
  '}',
];
function traceKnn(px: number[], py: number[], lab: string, qx: number, qy: number, k: number): DTrace {
  const C = KNN_CODE, n = px.length;
  const L = { dist: at(C, 'd[i] = dx * dx + dy * dy;'), sort: at(C, 'stable_sort(idx.begin()'), vote: at(C, 'votes[lab[idx[j]]]++;'), best: at(C, 'if (v.second > votes[best])'), ret: at(C, 'return best;') };
  const rec = new Rec();
  const d = px.map((x, i) => (x - qx) * (x - qx) + (py[i] - qy) * (py[i] - qy));
  const pts = (tones: Record<number, CellTone> = {}) => strip('Training points (x, y) class', px.map((x, i) => `(${x},${py[i]}) ${lab[i]}`), tones);
  const idx = [...Array(n).keys()].sort((a, b) => d[a] - d[b] || a - b);
  rec.snap(L.dist, `Distance from the new point (${qx}, ${qy}) to each training point`, `k-nearest neighbours classifies a new point by looking at the ${k} closest training points and letting them vote. Squared distances (dx² + dy²; the square root would not change the order): ${d.map((v, i) => `(${px[i]},${py[i]}): ${f4(v)}`).join('; ')}.`, { strips: [pts(), strip('Squared distance', d.map(f4))] });
  rec.snap(L.sort, 'Sort by distance', `Nearest first: ${idx.map((i) => `(${px[i]},${py[i]}) ${lab[i]} at ${f4(d[i])}`).join(', ')}. Points at the same distance keep their original order.`, { strips: [strip('Order (nearest first)', idx.map((i) => `${lab[i]} ${f4(d[i])}`), Object.fromEntries(idx.map((_, j) => [j, j < k ? 'active' : 'dim'] as [number, CellTone])))] });
  const votes: Record<string, number> = {};
  for (let j = 0; j < k; j++) {
    const c = lab[idx[j]]; votes[c] = (votes[c] ?? 0) + 1;
    rec.snap(L.vote, `Neighbour ${j + 1} votes ${c}`, `The ${j + 1}${['st', 'nd', 'rd'][j] ?? 'th'} nearest point is (${px[idx[j]]},${py[idx[j]]}) of class ${c}. Votes so far: ${Object.entries(votes).map(([a, b]) => `${a} ${b}`).join(', ')}.`, { strips: [strip('Order (nearest first)', idx.map((i) => `${lab[i]} ${f4(d[i])}`), Object.fromEntries(idx.map((_, q) => [q, q < j ? 'done' : q === j ? 'active' : 'dim'] as [number, CellTone])))], facts: Object.entries(votes).map(([a, b]) => ({ label: `Votes for ${a}`, value: String(b) })) });
  }
  let best = lab[idx[0]];
  for (const [c, v] of Object.entries(votes)) if (v > (votes[best] ?? 0)) best = c;
  rec.snap(L.best, `Winner: ${best}`, `${Object.entries(votes).map(([a, b]) => `${a} has ${b}`).join(' and ')}. ${Object.values(votes).length === 2 && new Set(Object.values(votes)).size === 1 ? `That is a tie, so the class of the nearest point (${lab[idx[0]]}) wins. An odd k avoids ties with two classes.` : `The class with more votes wins.`}`, { strips: [pts({ [idx[0]]: 'active' })], facts: Object.entries(votes).map(([a, b]) => ({ label: `Votes for ${a}`, value: String(b) })) });
  rec.snap(L.ret, `The new point is class ${best}`, `With k = ${k} the point (${qx}, ${qy}) is classified as ${best}. A small k follows the data closely but is easily fooled by one odd point; a large k smooths over it.`, { strips: [pts()], end: true });
  return rec.done({ answer: `(${qx}, ${qy}) is class ${best} (k = ${k})`, final: [best], output: [] });
}

/* ---------------------------------------------------------------- perceptron */

export const PER_CODE = [
  'int perceptron(const vector<int>& x1, const vector<int>& x2,',
  '               const vector<int>& y, int maxEpochs, int w[3]) {',
  '    int n = x1.size();',
  '    w[0] = w[1] = w[2] = 0;',
  '    for (int e = 1; e <= maxEpochs; e++) {',
  '        int mistakes = 0;',
  '        for (int i = 0; i < n; i++) {',
  '            int s = w[0] * x1[i] + w[1] * x2[i] + w[2];',
  '            if (y[i] * s <= 0) {',
  '                w[0] += y[i] * x1[i];',
  '                w[1] += y[i] * x2[i];',
  '                w[2] += y[i];',
  '                mistakes++;',
  '            }',
  '        }',
  '        if (mistakes == 0) return e;',
  '    }',
  '    return -1;',
  '}',
];
function tracePerceptron(x1: number[], x2: number[], y: number[], maxE: number): DTrace {
  const C = PER_CODE, n = x1.length;
  const L = { init: at(C, 'w[0] = w[1] = w[2] = 0;'), test: at(C, 'int s = w[0]'), fix: at(C, 'w[2] += y[i];'), ok: at(C, 'if (y[i] * s <= 0) {'), done: at(C, 'if (mistakes == 0) return e;'), none: at(C, 'return -1;') };
  const rec = new Rec();
  const w = [0, 0, 0]; const rows: string[][] = [['start', '0', '0', '0', '']];
  const tbl = (hot: number[] = []) => grid('Weights as the perceptron learns', ['After', 'w1', 'w2', 'bias', 'Mistake?'], rows, hot);
  const pts = (tones: Record<number, CellTone> = {}) => strip('Points (x1, x2) → label', x1.map((a, i) => `(${a},${x2[i]}) → ${y[i] > 0 ? '+1' : '−1'}`), tones);
  const facts = () => [{ label: 'Weights', value: `w1 = ${w[0]}, w2 = ${w[1]}, bias = ${w[2]}` }];
  rec.snap(L.init, 'All weights start at 0', `A perceptron decides with s = w1·x1 + w2·x2 + bias: s > 0 means label +1, otherwise −1. It looks at the points one by one. If a point is classified wrongly (or sits exactly on the line, s = 0), it adds the point (times its label) to the weights, which tilts the line toward it. One full pass is an epoch; it stops after an epoch with no mistake.`, { strips: [pts()], table: tbl([0]), facts: facts() });
  for (let e = 1; e <= maxE; e++) {
    let mistakes = 0;
    for (let i = 0; i < n; i++) {
      const s = w[0] * x1[i] + w[1] * x2[i] + w[2];
      if (y[i] * s <= 0) {
        w[0] += y[i] * x1[i]; w[1] += y[i] * x2[i]; w[2] += y[i]; mistakes++;
        rows.push([`epoch ${e}, point ${i + 1}`, String(w[0]), String(w[1]), String(w[2]), 'yes, corrected']);
        rec.snap(L.fix, `Epoch ${e}, point ${i + 1}: wrong, fix the weights`, `s = ${s} but the label is ${y[i] > 0 ? '+1' : '−1'}, so y·s = ${y[i] * s} is not positive. Add label × point: w1 += ${y[i] * x1[i]}, w2 += ${y[i] * x2[i]}, bias += ${y[i]}. New weights: ${w.join(', ')}.`, { strips: [pts({ [i]: 'bad' })], table: tbl([rows.length - 1]), facts: facts() });
      } else {
        rows.push([`epoch ${e}, point ${i + 1}`, String(w[0]), String(w[1]), String(w[2]), 'no']);
        rec.snap(L.ok, `Epoch ${e}, point ${i + 1}: correct`, `s = ${s} has the same sign as the label ${y[i] > 0 ? '+1' : '−1'} (y·s = ${y[i] * s} > 0), so nothing changes.`, { strips: [pts({ [i]: 'done' })], table: tbl([rows.length - 1]), facts: facts() });
      }
    }
    if (mistakes === 0) {
      rec.snap(L.done, `Epoch ${e} had no mistakes: finished`, `Every point is on the correct side of the line ${w[0]}·x1 + ${w[1]}·x2 + ${w[2]} = 0. The perceptron has learned the rule after ${plural(e - 1, 'correcting epoch')}.`, { strips: [pts(Object.fromEntries(x1.map((_, i) => [i, 'done'] as [number, CellTone])))], table: tbl([rows.length - 1]), facts: facts(), end: true });
      return rec.done({ answer: `Learned after ${plural(e, 'epoch')}: ${w[0]}·x1 + ${w[1]}·x2 + ${w[2]} = 0`, final: [String(e), ...w.map(String)], output: [] });
    }
  }
  rec.snap(L.none, `Not learned in ${maxE} epochs`, `Still making mistakes after ${maxE} epochs. If the two classes cannot be separated by one straight line (like XOR) the perceptron never settles, however long it runs.`, { strips: [pts()], table: tbl([rows.length - 1]), facts: facts(), end: true });
  return rec.done({ answer: `Not learned in ${plural(maxE, 'epoch')}: the points may not be separable by a line`, final: ['-1', ...w.map(String)], output: [] });
}

/* ------------------------------------------------------ decision-tree split */

export const GINI_CODE = [
  'double gini(int a, int b) {',
  '    double n = a + b;',
  '    if (n == 0) return 0;',
  '    double p = a / n, q = b / n;',
  '    return 1 - p * p - q * q;',
  '}',
  'double bestSplit(const vector<int>& v, const string& lab,',
  '                 double& gOut) {',
  '    int n = v.size();',
  '    vector<int> idx(n);',
  '    iota(idx.begin(), idx.end(), 0);',
  '    stable_sort(idx.begin(), idx.end(),',
  '                [&](int a, int b) { return v[a] < v[b]; });',
  '    double bestT = 0, bestG = 1e18;',
  '    for (int i = 0; i + 1 < n; i++) {',
  '        if (v[idx[i]] == v[idx[i + 1]]) continue;',
  '        double t = (v[idx[i]] + v[idx[i + 1]]) / 2.0;',
  '        int la = 0, lb = 0, ra = 0, rb = 0;',
  '        for (int j = 0; j < n; j++) {',
  '            bool left = v[j] <= t, isA = lab[j] == \'A\';',
  '            if (left) { if (isA) la++; else lb++; }',
  '            else { if (isA) ra++; else rb++; }',
  '        }',
  '        double nl = la + lb, nr = ra + rb;',
  '        double g = (nl * gini(la, lb) + nr * gini(ra, rb)) / n;',
  '        if (g < bestG) { bestG = g; bestT = t; }',
  '    }',
  '    gOut = bestG;',
  '    return bestT;',
  '}',
];
function traceGini(v: number[], lab: string): DTrace {
  const C = GINI_CODE, n = v.length;
  const L = { sort: at(C, 'stable_sort(idx.begin()'), cand: at(C, 'double t = (v[idx[i]]'), count: at(C, 'int la = 0, lb = 0'), score: at(C, 'double g = (nl * gini'), best: at(C, 'if (g < bestG)'), ret: at(C, 'return bestT;') };
  const gini = (a: number, b: number) => { const m = a + b; if (m === 0) return 0; const p = a / m, q = b / m; return 1 - p * p - q * q; };
  const rec = new Rec();
  const idx = [...Array(n).keys()].sort((a, b) => v[a] - v[b] || a - b);
  const sortedStrip = (tones: Record<number, CellTone> = {}) => strip('Sorted values with class', idx.map((i) => `${v[i]} ${lab[i]}`), tones);
  const rows: string[][] = []; let bestT = 0, bestG = 1e18; let bestRow = -1;
  const tbl = (hot: number[] = []) => grid('Every possible split (rule: value ≤ threshold goes left)', ['Threshold', 'Left A/B', 'Right A/B', 'Gini left', 'Gini right', 'Weighted Gini'], rows, hot);
  const nA = [...lab].filter((c) => c === 'A').length;
  rec.snap(L.sort, 'Sort the values, then try a cut between neighbours', `A decision tree asks a yes/no question about a feature, like "value ≤ t?". A good question separates the classes cleanly. The impurity of a group is its Gini index 1 − p² − q² (p and q are the shares of A and B): 0 for a pure group, 0.5 for a 50/50 mix. For each possible cut halfway between two different neighbouring values, the weighted Gini of the two sides is computed, and the lowest wins. The whole data set has ${nA} A and ${n - nA} B, Gini ${f4(gini(nA, n - nA))}.`, { strips: [sortedStrip()], table: tbl() });
  for (let i = 0; i + 1 < n; i++) {
    if (v[idx[i]] === v[idx[i + 1]]) continue;
    const t = (v[idx[i]] + v[idx[i + 1]]) / 2;
    rec.snap(L.cand, `Try the cut ${t}`, `Between ${v[idx[i]]} and ${v[idx[i + 1]]} the halfway point is ${t}. Points with value ≤ ${t} go left, the rest go right.`, { strips: [sortedStrip(Object.fromEntries(idx.map((_, q) => [q, q <= i ? 'active' : 'dim'] as [number, CellTone])))], table: tbl() });
    let la = 0, lb = 0, ra = 0, rb = 0;
    for (let j = 0; j < n; j++) { const left = v[j] <= t, isA = lab[j] === 'A'; if (left) { if (isA) la++; else lb++; } else if (isA) ra++; else rb++; }
    const nl = la + lb, nr = ra + rb;
    const g = (nl * gini(la, lb) + nr * gini(ra, rb)) / n;
    rows.push([String(t), `${la}/${lb}`, `${ra}/${rb}`, f4(gini(la, lb)), f4(gini(ra, rb)), f4(g)]);
    rec.snap(L.score, `Cut ${t}: weighted Gini ${f4(g)}`, `Left has ${la} A and ${lb} B (Gini ${f4(gini(la, lb))}), right has ${ra} A and ${rb} B (Gini ${f4(gini(ra, rb))}). Weight each side by its size: (${nl}·${f4(gini(la, lb))} + ${nr}·${f4(gini(ra, rb))}) / ${n} = ${f4(g)}.`, { strips: [sortedStrip()], table: tbl([rows.length - 1]) });
    if (g < bestG) { bestG = g; bestT = t; bestRow = rows.length - 1; rec.snap(L.best, `New best cut: ${t}`, `${f4(g)} is lower than anything before, so ${t} is the best cut so far.`, { strips: [sortedStrip()], table: tbl([bestRow]) }); }
  }
  if (bestRow < 0) throw new Error('Values: they are all equal, so there is nothing to split');
  rec.snap(L.ret, `Best question: value ≤ ${bestT}?`, `The lowest weighted Gini is ${f4(bestG)} at the cut ${bestT}. A real tree would now repeat the same search inside each side until the groups are pure or small.`, { strips: [sortedStrip()], table: tbl([bestRow]), end: true });
  return rec.done({ answer: `Best split: value ≤ ${bestT}, weighted Gini ${f4(bestG)}`, final: [f6(bestT), f6(bestG)], output: [] });
}

/* --------------------------------------------------------------- naive Bayes */

export const NB_CODE = [
  'char bayes(const vector<int>& f1, const vector<int>& f2,',
  '           const string& cls, int q1, int q2, double p[2]) {',
  '    int n = cls.size();',
  '    const char names[2] = {\'A\', \'B\'};',
  '    double score[2], total = 0;',
  '    for (int c = 0; c < 2; c++) {',
  '        int nc = 0, m1 = 0, m2 = 0;',
  '        for (int i = 0; i < n; i++)',
  '            if (cls[i] == names[c]) {',
  '                nc++;',
  '                m1 += f1[i] == q1;',
  '                m2 += f2[i] == q2;',
  '            }',
  '        double prior = (double)nc / n;',
  '        double l1 = (m1 + 1.0) / (nc + 2.0);',
  '        double l2 = (m2 + 1.0) / (nc + 2.0);',
  '        score[c] = prior * l1 * l2;',
  '        total += score[c];',
  '    }',
  '    for (int c = 0; c < 2; c++) p[c] = score[c] / total;',
  '    return p[1] > p[0] ? \'B\' : \'A\';',
  '}',
];
function traceBayes(f1: number[], f2: number[], cls: string, q1: number, q2: number): DTrace {
  const C = NB_CODE, n = cls.length;
  const L = { count: at(C, 'nc++;'), prior: at(C, 'double prior = (double)nc / n;'), like: at(C, 'double l1 = (m1 + 1.0)'), score: at(C, 'score[c] = prior * l1 * l2;'), norm: at(C, 'for (int c = 0; c < 2; c++) p[c]'), ret: at(C, 'return p[1] > p[0]') };
  const rec = new Rec();
  const names = ['A', 'B'] as const; const score = [0, 0]; let total = 0;
  const rows: string[][] = [];
  const data = strip('Training rows: (feature 1, feature 2) class', f1.map((a, i) => `(${a},${f2[i]}) ${cls[i]}`));
  const tbl = (hot: number[] = []) => grid(`Scores for the new example (${q1}, ${q2})`, ['Class', 'Rows', 'Prior', `P(f1=${q1})`, `P(f2=${q2})`, 'Score'], rows, hot);
  const counts: { nc: number; m1: number; m2: number }[] = [];
  names.forEach((nm, c) => {
    let nc = 0, m1 = 0, m2 = 0;
    for (let i = 0; i < n; i++) if (cls[i] === nm) { nc++; m1 += f1[i] === q1 ? 1 : 0; m2 += f2[i] === q2 ? 1 : 0; }
    counts.push({ nc, m1, m2 });
    const prior = nc / n, l1 = (m1 + 1) / (nc + 2), l2 = (m2 + 1) / (nc + 2);
    score[c] = prior * l1 * l2; total += score[c];
    const tones = Object.fromEntries(cls.split('').map((ch, i) => [i, ch === nm ? 'active' : 'dim'] as [number, CellTone]));
    rec.snap(L.count, `Class ${nm}: ${nc} of ${n} rows; feature 1 matches ${m1}, feature 2 matches ${m2}`, `Among the ${nc} rows of class ${nm}, ${m1} have feature 1 = ${q1} and ${m2} have feature 2 = ${q2}. Naive Bayes assumes the two features are independent given the class, which is why it can multiply their chances.`, { strips: [strip(data.label, data.items, tones)], table: tbl() });
    rows.push([nm, String(nc), `${nc}/${n} = ${f4(prior)}`, `(${m1}+1)/(${nc}+2) = ${f4(l1)}`, `(${m2}+1)/(${nc}+2) = ${f4(l2)}`, f4(score[c])]);
    rec.snap(L.score, `Class ${nm}: score ${f4(score[c])}`, `Prior ${f4(prior)} (how common the class is), times ${f4(l1)} and ${f4(l2)}. The "+1" and "+2" are Laplace smoothing: they stop a feature that never appeared with this class from making the whole score 0.`, { strips: [data], table: tbl([rows.length - 1]) });
  });
  const p = score.map((s) => s / total);
  rec.snap(L.norm, 'Turn the scores into probabilities', `The scores do not add up to 1, so divide each by the total ${f4(total)}: P(A) = ${f4(p[0])}, P(B) = ${f4(p[1])}.`, { strips: [data], table: tbl(), facts: [{ label: 'P(A)', value: f4(p[0]) }, { label: 'P(B)', value: f4(p[1]) }] });
  const best = p[1] > p[0] ? 'B' : 'A';
  rec.snap(L.ret, `Class ${best}`, `Class ${best} has the higher probability, so the example (${q1}, ${q2}) is classified as ${best} (a tie goes to A).`, { strips: [data], table: tbl([best === 'A' ? 0 : 1]), facts: [{ label: 'P(A)', value: f4(p[0]) }, { label: 'P(B)', value: f4(p[1]) }], end: true });
  return rec.done({ answer: `Class ${best} (P(A) = ${f4(p[0])}, P(B) = ${f4(p[1])})`, final: [best, f6(p[0]), f6(p[1])], output: [] });
}

/* ------------------------------------------------------- confusion matrix */

export const CM_CODE = [
  'void metrics(const vector<int>& act, const vector<int>& pred,',
  '             int c[4], double m[4]) {',
  '    int tp = 0, fp = 0, fn = 0, tn = 0;',
  '    for (size_t i = 0; i < act.size(); i++) {',
  '        if (pred[i] && act[i]) tp++;',
  '        else if (pred[i]) fp++;',
  '        else if (act[i]) fn++;',
  '        else tn++;',
  '    }',
  '    c[0] = tp; c[1] = fp; c[2] = fn; c[3] = tn;',
  '    double n = act.size();',
  '    m[0] = (tp + tn) / n;',
  '    m[1] = tp + fp > 0 ? (double)tp / (tp + fp) : 0;',
  '    m[2] = tp + fn > 0 ? (double)tp / (tp + fn) : 0;',
  '    double s = m[1] + m[2];',
  '    m[3] = s > 0 ? 2 * m[1] * m[2] / s : 0;',
  '}',
];
function traceCm(act: number[], pred: number[]): DTrace {
  const C = CM_CODE, n = act.length;
  const L = { tp: at(C, 'if (pred[i] && act[i]) tp++;'), fp: at(C, 'else if (pred[i]) fp++;'), fn: at(C, 'else if (act[i]) fn++;'), tn: at(C, 'else tn++;'), acc: at(C, 'm[0] = (tp + tn) / n;'), prec: at(C, 'm[1] = tp + fp'), rec: at(C, 'm[2] = tp + fn'), f1: at(C, 'm[3] = s > 0') };
  const rec = new Rec();
  let tp = 0, fp = 0, fn = 0, tn = 0;
  const tones: Record<number, CellTone> = {};
  const rows = () => [['Actual 1', String(tp), String(fn)], ['Actual 0', String(fp), String(tn)]];
  const tbl = (hot: number[] = []) => grid('Confusion matrix (columns: what the model said)', ['', 'Said 1', 'Said 0'], rows(), hot);
  const strips = () => [strip('Actual', act, tones), strip('Predicted', pred, tones)];
  for (let i = 0; i < n; i++) {
    const a = act[i], p = pred[i];
    let line: number, name: string, why: string;
    if (p && a) { tp++; line = L.tp; name = 'true positive'; why = 'The model said 1 and it really is 1.'; }
    else if (p) { fp++; line = L.fp; name = 'false positive'; why = 'The model said 1 but it is really 0 (a false alarm).'; }
    else if (a) { fn++; line = L.fn; name = 'false negative'; why = 'The model said 0 but it is really 1 (a miss).'; }
    else { tn++; line = L.tn; name = 'true negative'; why = 'The model said 0 and it really is 0.'; }
    tones[i] = p === a ? 'done' : 'bad';
    rec.snap(line, `Example ${i + 1}: ${name}`, `${why} Counts so far: TP ${tp}, FP ${fp}, FN ${fn}, TN ${tn}.`, { strips: strips(), table: tbl([a ? 0 : 1]), facts: [{ label: 'TP', value: String(tp) }, { label: 'FP', value: String(fp) }, { label: 'FN', value: String(fn) }, { label: 'TN', value: String(tn) }] });
  }
  const acc = (tp + tn) / n, prec = tp + fp > 0 ? tp / (tp + fp) : 0, recall = tp + fn > 0 ? tp / (tp + fn) : 0, s = prec + recall, f1 = s > 0 ? (2 * prec * recall) / s : 0;
  rec.snap(L.acc, `Accuracy ${f4(acc)}`, `Accuracy = (TP + TN) / all = (${tp} + ${tn}) / ${n} = ${f4(acc)}: the share of right answers. It can look good even when the model is useless, for example when almost every example is 0.`, { strips: strips(), table: tbl(), facts: [{ label: 'Accuracy', value: f4(acc) }] });
  rec.snap(L.prec, `Precision ${f4(prec)}`, `Precision = TP / (TP + FP) = ${tp} / ${tp + fp}${tp + fp === 0 ? ' (the model never said 1, so it is shown as 0)' : ''} = ${f4(prec)}: when the model says 1, how often is it right?`, { strips: strips(), table: tbl([0]), facts: [{ label: 'Precision', value: f4(prec) }] });
  rec.snap(L.rec, `Recall ${f4(recall)}`, `Recall = TP / (TP + FN) = ${tp} / ${tp + fn}${tp + fn === 0 ? ' (there is no real 1, so it is shown as 0)' : ''} = ${f4(recall)}: of all the real 1s, how many did the model find?`, { strips: strips(), table: tbl([0]), facts: [{ label: 'Recall', value: f4(recall) }] });
  rec.snap(L.f1, `F1 score ${f4(f1)}`, `F1 is the harmonic mean of precision and recall: 2·P·R / (P + R) = ${f4(f1)}. It is low unless both are high, so it cannot be raised by trading one for the other.`, { strips: strips(), table: tbl(), facts: [{ label: 'Accuracy', value: f4(acc) }, { label: 'Precision', value: f4(prec) }, { label: 'Recall', value: f4(recall) }, { label: 'F1', value: f4(f1) }], end: true });
  return rec.done({ answer: `Accuracy ${f4(acc)}, precision ${f4(prec)}, recall ${f4(recall)}, F1 ${f4(f1)}`, final: [String(tp), String(fp), String(fn), String(tn), f6(acc), f6(prec), f6(recall), f6(f1)], output: [] });
}

/* ------------------------------------------------------ logistic regression */

export const LOG_CODE = [
  'void logistic(const vector<double>& x, const vector<int>& y,',
  '              double lr, int steps, double& w, double& b) {',
  '    int n = x.size();',
  '    w = 0; b = 0;',
  '    for (int s = 0; s < steps; s++) {',
  '        double dw = 0, db = 0;',
  '        for (int i = 0; i < n; i++) {',
  '            double p = 1 / (1 + exp(-(w * x[i] + b)));',
  '            dw += (p - y[i]) * x[i] / n;',
  '            db += (p - y[i]) / n;',
  '        }',
  '        w -= lr * dw;',
  '        b -= lr * db;',
  '    }',
  '}',
];
function traceLogistic(x: number[], y: number[], lr: number, steps: number): DTrace {
  const C = LOG_CODE, n = x.length;
  const L = { init: at(C, 'w = 0; b = 0;'), grad: at(C, 'dw += (p - y[i]) * x[i] / n;'), upd: at(C, 'w -= lr * dw;'), end: at(C, 'b -= lr * db;') };
  const sig = (z: number) => 1 / (1 + Math.exp(-z));
  const rec = new Rec();
  let w = 0, b = 0;
  const loss = () => -x.reduce((s, xi, i) => { const p = sig(w * xi + b); return s + (y[i] ? Math.log(p) : Math.log(1 - p)); }, 0) / n;
  const rows: string[][] = [['0', f4(w), f4(b), f4(loss())]];
  const tbl = (hot: number[] = []) => grid('Each step of training', ['Step', 'w', 'b', 'Log loss'], rows, hot);
  const probs = () => strip('P(class 1) for each point', x.map((xi) => f4(sig(w * xi + b))), Object.fromEntries(x.map((xi, i) => [i, (sig(w * xi + b) >= 0.5) === (y[i] === 1) ? 'done' : 'bad'] as [number, CellTone])));
  const facts = () => [{ label: 'Rule', value: `p = σ(${f4(w)}·x + ${f4(b)})` }, { label: 'Log loss', value: f4(loss()) }];
  rec.snap(L.init, 'Start by guessing 0.5 for everything', `Logistic regression predicts the chance that the class is 1: p = σ(w·x + b), where the sigmoid σ(z) = 1 / (1 + e^(−z)) squeezes any number into 0 to 1. With w = 0 and b = 0 every p is 0.5. Training then nudges w and b to make the real labels more likely (it lowers the log loss).`, { strips: [strip('x', x), strip('Real class (0 or 1)', y), probs()], table: tbl([0]), facts: facts() });
  for (let s = 1; s <= steps; s++) {
    let dw = 0, db = 0; const ps: number[] = [];
    for (let i = 0; i < n; i++) { const p = sig(w * x[i] + b); ps.push(p); dw += ((p - y[i]) * x[i]) / n; db += (p - y[i]) / n; }
    rec.snap(L.grad, `Step ${s}: slopes dw = ${f4(dw)}, db = ${f4(db)}`, `The predicted chances are ${ps.map(f4).join(', ')}. The slope of the log loss has the same simple form as for a line: dw = mean of (p − y)·x = ${f4(dw)}, db = mean of (p − y) = ${f4(db)}.`, { strips: [strip('x', x), strip('Real class (0 or 1)', y), strip('(p − y)', ps.map((p, i) => f4(p - y[i])))], table: tbl(), facts: facts() });
    w -= lr * dw; b -= lr * db;
    rows.push([String(s), f4(w), f4(b), f4(loss())]);
    rec.snap(L.upd, `Step ${s}: w = ${f4(w)}, b = ${f4(b)}`, `w = w − ${lr}·${f4(dw)} = ${f4(w)} and b = b − ${lr}·${f4(db)} = ${f4(b)}. The log loss is now ${f4(loss())}.`, { strips: [strip('x', x), strip('Real class (0 or 1)', y), probs()], table: tbl([rows.length - 1]), facts: facts() });
  }
  const pred = x.map((xi) => (sig(w * xi + b) >= 0.5 ? 1 : 0)); const right = pred.filter((p, i) => p === y[i]).length;
  rec.snap(L.end, `After ${steps} steps ${right} of ${n} points are classified right`, `Using the rule "class 1 if p ≥ 0.5", the model gets ${right} of ${n} points right. The boundary where p = 0.5 is x = ${w !== 0 ? f4(-b / w) : 'undefined'}. More steps would push the probabilities closer to 0 and 1.`, { strips: [strip('x', x), strip('Real class (0 or 1)', y), probs()], table: tbl([rows.length - 1]), facts: facts(), end: true });
  return rec.done({ answer: `After ${plural(steps, 'step')}: p = σ(${f4(w)}·x + ${f4(b)}), ${right} of ${n} right`, final: [f6(w), f6(b)], output: [] });
}

/* ------------------------------------------------------------ registry */

const xyPoints = (xs: string, ys: string, max: number): { x: number[]; y: number[] } => {
  const x = ints(xs, 'x values', 1, max, 0, 20), y = ints(ys, 'y values', 1, max, 0, 20);
  same(x.length, y.length, 'x and y values');
  return { x, y };
};

export const ML_METHODS: MethodInfo[] = [
  { id: 'gd', name: 'Gradient descent for a line', code: GD_CODE, time: 'O(steps × points)', fields: [{ label: 'x values', hint: 'up to 8 numbers from -20 to 20' }, { label: 'y values', hint: 'the same count' }, { label: 'Learning rate', hint: 'for example 0.01 (0.0001 to 1)' }, { label: 'Steps', hint: 'a number from 1 to 20' }],
    examples: [{ label: 'Perfect line y = 2x', values: ['1 2 3 4', '2 4 6 8', '0.05', '10'] }, { label: 'Noisy points', values: ['1 2 3 4 5', '2 4 5 4 6', '0.02', '15'] }, { label: 'Falling line', values: ['0 1 2 3', '6 4 2 0', '0.1', '12'] }, { label: 'Too big a rate', values: ['1 2 3', '2 4 6', '0.5', '6'] }],
    summary: 'Fit y = w·x + b by repeatedly moving w and b downhill on the squared error.', rule: 'err = w·x + b − y. dw = (2/n)·Σ err·x, db = (2/n)·Σ err. Then w −= rate·dw and b −= rate·db.', shortcut: 'The loss should shrink every step. If it grows, the learning rate is too big.', mistake: 'Adding the slope instead of subtracting it; that climbs uphill and the error grows.',
    run: (v) => { const x = decList(v[0], 'x values', 1, 8, -20, 20), y = decList(v[1], 'y values', 1, 8, -20, 20); same(x.length, y.length, 'x and y values'); return traceGd(x, y, dec(v[2], 'Learning rate', 0.0001, 1), whole(v[3], 'Steps', 1, 20)); } },
  { id: 'kmeans', name: 'k-means clustering', code: KM_CODE, time: 'O(rounds × points × k)', fields: [{ label: 'x values', hint: 'up to 10 whole numbers from 0 to 20' }, { label: 'y values', hint: 'the same count' }, { label: 'k (number of groups)', hint: '2 or 3' }],
    examples: [{ label: 'Two clear groups', values: ['1 2 2 8 9 9', '1 2 1 8 9 8', '2'] }, { label: 'Three groups', values: ['1 2 8 9 15 16', '1 2 8 9 1 2', '3'] }, { label: 'A line of points', values: ['1 2 3 4 5 6', '1 1 1 1 1 1', '2'] }, { label: 'Several rounds', values: ['0 5 6 10 11 20', '0 5 6 10 11 20', '2'] }],
    summary: 'Split points into k groups by repeating "assign to the nearest centre" and "move the centre to the group average".', rule: 'Start with k centres. Assign each point to the nearest centre. Move each centre to the mean of its points. Repeat until nothing changes.', shortcut: 'Compare squared distances; the square root is not needed to find the nearest.', mistake: 'Expecting the same answer from every start. Different starting centres can give different final groups.',
    run: (v) => { const { x, y } = xyPoints(v[0], v[1], 10); const k = whole(v[2], 'k (number of groups)', 2, 3); if (x.length < k) throw new Error(`k (number of groups): you need at least ${k} points`); return traceKmeans(x, y, k); } },
  { id: 'knn', name: 'k-nearest neighbours', code: KNN_CODE, time: 'O(n log n)', fields: [{ label: 'x values', hint: 'up to 8 whole numbers from 0 to 20' }, { label: 'y values', hint: 'the same count' }, { label: 'Classes', hint: 'A or B for each point, like AABBA' }, { label: 'New point (x y)', hint: 'two numbers, like 4 5' }, { label: 'k', hint: 'a number from 1 to 5' }],
    examples: [{ label: 'Clear case', values: ['1 2 2 8 9 9', '1 2 1 8 9 8', 'AAABBB', '3 2', '3'] }, { label: 'Between the groups', values: ['1 2 3 7 8 9', '1 2 1 7 8 9', 'AAABBB', '5 5', '3'] }, { label: 'k changes the answer', values: ['1 2 6 7 8', '1 2 6 7 8', 'AABBB', '3 3', '1'] }, { label: 'A tie', values: ['1 2 5 6', '1 2 5 6', 'AABB', '3 3', '2'] }],
    summary: 'Classify a new point by the majority class among its k closest training points.', rule: 'Squared distance to every point, sort, take the k nearest, and the most common class wins (a tie goes to the nearest point).', shortcut: 'With two classes use an odd k so there are no ties.', mistake: 'Using k larger than the data supports; with k equal to all points the answer is just the majority class.',
    run: (v) => { const { x, y } = xyPoints(v[0], v[1], 8); const cls = letters(v[2], 'Classes', x.length); const q = ints(v[3], 'New point (x y)', 2, 2, 0, 20); const k = whole(v[4], 'k', 1, 5); if (k > x.length) throw new Error('k: it cannot be larger than the number of points'); return traceKnn(x, y, cls, q[0], q[1], k); } },
  { id: 'perceptron', name: 'Perceptron learning', code: PER_CODE, time: 'O(epochs × points)', fields: [{ label: 'x1 values', hint: 'up to 6 whole numbers from -5 to 5' }, { label: 'x2 values', hint: 'the same count' }, { label: 'Labels', hint: '1 or -1 for each point' }, { label: 'Most epochs', hint: 'a number from 1 to 10' }],
    examples: [{ label: 'AND gate', values: ['0 0 1 1', '0 1 0 1', '-1 -1 -1 1', '10'] }, { label: 'OR gate', values: ['0 0 1 1', '0 1 0 1', '-1 1 1 1', '10'] }, { label: 'XOR (impossible)', values: ['0 0 1 1', '0 1 0 1', '-1 1 1 -1', '6'] }, { label: 'Two clouds', values: ['1 2 3 -1 -2 -3', '1 2 1 -1 -1 -2', '1 1 1 -1 -1 -1', '10'] }],
    summary: 'The oldest learning rule: nudge the weights whenever a point is on the wrong side of the line.', rule: 's = w1·x1 + w2·x2 + bias. If label × s ≤ 0: w1 += label·x1, w2 += label·x2, bias += label. Stop after an epoch with no mistakes.', shortcut: 'If the classes can be separated by a straight line, it is guaranteed to stop.', mistake: 'Running it on data a line cannot separate (such as XOR); it keeps changing forever.',
    run: (v) => { const x1 = ints(v[0], 'x1 values', 1, 6, -5, 5), x2 = ints(v[1], 'x2 values', 1, 6, -5, 5), y = ints(v[2], 'Labels', 1, 6, -1, 1); same(x1.length, x2.length, 'x1 and x2 values'); same(x1.length, y.length, 'Points and labels'); if (y.some((q) => q === 0)) throw new Error('Labels: use 1 or -1'); return tracePerceptron(x1, x2, y, whole(v[3], 'Most epochs', 1, 10)); } },
  { id: 'gini', name: 'Decision tree: best split', code: GINI_CODE, time: 'O(n²)', fields: [{ label: 'Values', hint: 'up to 10 whole numbers from 0 to 50' }, { label: 'Classes', hint: 'A or B for each value, like AABBA' }],
    examples: [{ label: 'Clean split', values: ['1 2 3 7 8 9', 'AAABBB'], }, { label: 'Mixed', values: ['2 4 5 7 9 11 12 15', 'AABABBBB'] }, { label: 'Repeated values', values: ['1 1 2 2 3 3', 'AABABB'] }, { label: 'Almost pure', values: ['10 20 30 40 50', 'AAAAB'] }],
    summary: 'Find the yes/no question "value ≤ t?" that separates class A from class B best, using the Gini index.', rule: 'Gini of a group = 1 − p² − q². For each cut between neighbours, weighted Gini = (nL·GiniL + nR·GiniR) / n. Choose the cut with the smallest value.', shortcut: 'Gini is 0 for a pure group and 0.5 for an even mix; a perfect split scores 0.', mistake: 'Cutting at a value instead of between two different neighbouring values, or forgetting to weight by group size.',
    run: (v) => { const vals = ints(v[0], 'Values', 2, 10, 0, 50); return traceGini(vals, letters(v[1], 'Classes', vals.length)); } },
  { id: 'bayes', name: 'Naive Bayes', code: NB_CODE, time: 'O(n)', fields: [{ label: 'Feature 1', hint: 'up to 10 values, 0 or 1' }, { label: 'Feature 2', hint: 'the same count, 0 or 1' }, { label: 'Classes', hint: 'A or B for each row' }, { label: 'New example (f1 f2)', hint: 'two values, 0 or 1' }],
    examples: [{ label: 'Spam-like', values: ['1 1 0 1 0 0 1 0', '1 0 0 1 0 1 1 0', 'AAABAABB', '1 1'] }, { label: 'Clear signal', values: ['1 1 1 0 0 0', '1 1 0 0 0 1', 'AAABBB', '1 1'] }, { label: 'Zero count (smoothing)', values: ['1 1 1 0 0', '1 1 1 0 0', 'AAABB', '0 1'] }, { label: 'Tie', values: ['0 1', '0 1', 'AB', '0 0'] }],
    summary: 'Pick the class with the highest prior × chance of each feature, assuming the features are independent.', rule: 'score(class) = P(class) × P(f1 | class) × P(f2 | class), with Laplace smoothing (count + 1) / (rows + 2). Divide by the total to get probabilities.', shortcut: 'Counting is all the "training" it needs: no loops of improvement.', mistake: 'Skipping the smoothing: one unseen feature value then forces the whole score to 0.',
    run: (v) => { const f1 = ints(v[0], 'Feature 1', 1, 10, 0, 1), f2 = ints(v[1], 'Feature 2', 1, 10, 0, 1); same(f1.length, f2.length, 'Feature 1 and feature 2'); const cls = letters(v[2], 'Classes', f1.length); const q = ints(v[3], 'New example (f1 f2)', 2, 2, 0, 1); return traceBayes(f1, f2, cls, q[0], q[1]); } },
  { id: 'cm', name: 'Accuracy, precision, recall and F1', code: CM_CODE, time: 'O(n)', fields: [{ label: 'Real answers', hint: 'up to 14 values, 1 or 0' }, { label: 'Model answers', hint: 'the same count, 1 or 0' }],
    examples: [{ label: 'Typical', values: ['1 1 0 0 1 0 1 0', '1 0 0 1 1 0 1 0'] }, { label: 'Rare event', values: ['0 0 0 0 0 0 0 0 0 1', '0 0 0 0 0 0 0 0 0 0'] }, { label: 'Perfect', values: ['1 0 1 0', '1 0 1 0'] }, { label: 'Always says 1', values: ['1 0 0 1 0', '1 1 1 1 1'] }],
    summary: 'Count the four kinds of answer (TP, FP, FN, TN) and turn them into scores.', rule: 'Accuracy = (TP + TN) / all. Precision = TP / (TP + FP). Recall = TP / (TP + FN). F1 = 2PR / (P + R).', shortcut: 'Precision asks "when it says yes, is it right?"; recall asks "did it find all the yeses?".', mistake: 'Trusting accuracy alone on rare events: a model that always says 0 scores 90 % when only 1 in 10 is real.',
    run: (v) => { const a = ints(v[0], 'Real answers', 1, 14, 0, 1), p = ints(v[1], 'Model answers', 1, 14, 0, 1); same(a.length, p.length, 'Real and model answers'); return traceCm(a, p); } },
  { id: 'logistic', name: 'Logistic regression', code: LOG_CODE, time: 'O(steps × points)', fields: [{ label: 'x values', hint: 'up to 8 numbers from -10 to 10' }, { label: 'Classes', hint: '0 or 1 for each x' }, { label: 'Learning rate', hint: 'for example 0.5 (0.001 to 2)' }, { label: 'Steps', hint: 'a number from 1 to 15' }],
    examples: [{ label: 'Pass / fail by hours', values: ['1 2 3 4 5 6', '0 0 0 1 1 1', '0.5', '10'] }, { label: 'Overlap', values: ['1 2 3 4 5 6', '0 0 1 0 1 1', '0.5', '12'] }, { label: 'Negative side', values: ['-3 -2 -1 1 2 3', '0 0 0 1 1 1', '1', '8'] }, { label: 'Slow start', values: ['1 2 3 4', '0 0 1 1', '0.1', '15'] }],
    summary: 'Predict the chance of class 1 with p = σ(w·x + b) and learn w and b by gradient descent on the log loss.', rule: 'p = 1 / (1 + e^−(w·x + b)). dw = mean of (p − y)·x, db = mean of (p − y). w −= rate·dw, b −= rate·db.', shortcut: 'The update looks exactly like the one for a line; only the prediction changed from w·x + b to σ(w·x + b).', mistake: 'Calling it regression because of the name: it classifies, and its output is a probability.',
    run: (v) => { const x = decList(v[0], 'x values', 1, 8, -10, 10), y = ints(v[1], 'Classes', 1, 8, 0, 1); same(x.length, y.length, 'x values and classes'); return traceLogistic(x, y, dec(v[2], 'Learning rate', 0.001, 2), whole(v[3], 'Steps', 1, 15)); } },
];
