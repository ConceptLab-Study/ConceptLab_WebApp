import { Rec, at, plural, strip, type CellTone, type DTrace, type MethodInfo } from './common';
import { dec, decList, f4, f6, grid, ints, same, whole } from './ai-ml';

/**
 * Neural-network basics on tiny examples: one neuron, activation functions, a 2-2-1 network forward pass,
 * backpropagation, softmax with cross-entropy, and gradient descent on a curve (learning-rate effects).
 */
const sig = (z: number) => 1 / (1 + Math.exp(-z));
const ACTS = ['sigmoid', 'relu', 'tanh'];
const actName = (t: string) => {
  const a = (t ?? '').trim().toLowerCase();
  if (!ACTS.includes(a)) throw new Error('Activation: write sigmoid, relu or tanh');
  return ACTS.indexOf(a);
};
const apply = (act: number, z: number) => (act === 0 ? sig(z) : act === 1 ? (z > 0 ? z : 0) : Math.tanh(z));

/* --------------------------------------------------------------- one neuron */

export const NEURON_CODE = [
  'double neuron(const vector<double>& x, const vector<double>& w,',
  '              double b, int act) {',
  '    double z = b;',
  '    for (size_t i = 0; i < x.size(); i++)',
  '        z += w[i] * x[i];',
  '    if (act == 0) return 1 / (1 + exp(-z));',
  '    if (act == 1) return z > 0 ? z : 0;',
  '    return tanh(z);',
  '}',
];
function traceNeuron(x: number[], w: number[], b: number, act: number): DTrace {
  const C = NEURON_CODE;
  const L = { start: at(C, 'double z = b;'), add: at(C, 'z += w[i] * x[i];'), act: [at(C, 'if (act == 0)'), at(C, 'if (act == 1)'), at(C, 'return tanh(z);')] };
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[] = []) => grid('Adding up the inputs', ['Input', 'Weight', 'Product', 'Running total z'], rows, hot);
  let z = b;
  rec.snap(L.start, `Start the total at the bias ${f4(b)}`, `A neuron multiplies each input by its weight, adds everything up together with a bias, and passes the total z through an activation function. The bias is a number added regardless of the inputs; it shifts how easily the neuron switches on.`, { strips: [strip('Inputs x', x.map(f4)), strip('Weights w', w.map(f4))], table: tbl(), facts: [{ label: 'z', value: f4(z) }] });
  x.forEach((xi, i) => {
    z += w[i] * xi;
    rows.push([f4(xi), f4(w[i]), f4(w[i] * xi), f4(z)]);
    rec.snap(L.add, `Input ${i + 1}: ${f4(w[i])} × ${f4(xi)} = ${f4(w[i] * xi)}`, `Add the product ${f4(w[i] * xi)} to the total: z = ${f4(z)}.`, { strips: [strip('Inputs x', x.map(f4), { [i]: 'active' } as Record<number, CellTone>), strip('Weights w', w.map(f4), { [i]: 'active' } as Record<number, CellTone>)], table: tbl([rows.length - 1]), facts: [{ label: 'z', value: f4(z) }] });
  });
  const out = apply(act, z);
  const how = [`sigmoid: 1 / (1 + e^−z) = 1 / (1 + e^${f4(-z)}) = ${f4(out)}. It squeezes any number into 0 to 1, so the output can be read as a chance.`, `ReLU: the larger of 0 and z, so ${f4(z)} gives ${f4(out)}. It passes positive totals unchanged and switches off for negative ones.`, `tanh: (e^z − e^−z) / (e^z + e^−z) = ${f4(out)}. Like sigmoid, but squeezes into −1 to 1.`][act];
  rec.snap(L.act[act], `Apply ${ACTS[act]}: output ${f4(out)}`, how, { strips: [strip('Inputs x', x.map(f4)), strip('Output', [f4(out)], { 0: 'done' })], table: tbl([rows.length - 1]), facts: [{ label: 'z', value: f4(z) }, { label: 'Output', value: f4(out) }], end: true });
  return rec.done({ answer: `z = ${f4(z)}, ${ACTS[act]} output ${f4(out)}`, final: [f6(z), f6(out)], output: [] });
}

/* --------------------------------------------------- activation functions */

export const ACT_CODE = [
  'void activations(double x, double out[4]) {',
  '    out[0] = 1 / (1 + exp(-x));',
  '    out[1] = tanh(x);',
  '    out[2] = x > 0 ? x : 0;',
  '    out[3] = x > 0 ? x : 0.1 * x;',
  '}',
];
function traceActs(xs: number[]): DTrace {
  const C = ACT_CODE;
  const L = [at(C, 'out[0] ='), at(C, 'out[1] ='), at(C, 'out[2] ='), at(C, 'out[3] =')];
  const names = ['Sigmoid', 'Tanh', 'ReLU', 'Leaky ReLU'];
  const why = ['squeezes into 0 to 1; flat for large |x|', 'squeezes into −1 to 1; centred on 0', 'zero for negative x, unchanged for positive x', 'like ReLU but lets a tenth of negative x through, so it never fully switches off'];
  const rec = new Rec();
  const rows: string[][] = [];
  const final: string[] = [];
  const tbl = (hot: number[] = []) => grid('Activation functions', ['x', ...names], rows, hot);
  xs.forEach((x) => {
    const o = [sig(x), Math.tanh(x), x > 0 ? x : 0, x > 0 ? x : 0.1 * x];
    const row = [f4(x)];
    const slot = rows.length; rows.push(row);
    o.forEach((v, k) => {
      row.push(f4(v)); final.push(f6(v));
      rec.snap(L[k], `x = ${f4(x)}: ${names[k]} gives ${f4(v)}`, `${names[k]} ${why[k]}. For x = ${f4(x)} the value is ${f4(v)}.`, { strips: [strip('x', xs.map(f4), { [xs.indexOf(x)]: 'active' } as Record<number, CellTone>)], table: tbl([slot]), end: false });
    });
  });
  rec.snap(L[3], 'All four functions compared', 'Activation functions give a network its power: without one, stacking neurons would just be one big straight-line rule. Sigmoid and tanh saturate (their slope fades for large |x|), which slows learning; ReLU does not, which is why it is the usual choice in big networks.', { strips: [strip('x', xs.map(f4))], table: tbl(), end: true });
  return rec.done({ answer: `Compared four activation functions at ${plural(xs.length, 'value')}`, final, output: [] });
}

/* --------------------------------------------------- 2-2-1 forward pass */

export const FWD_CODE = [
  'double forward(double x1, double x2, const double p[9],',
  '               double h[2]) {',
  '    for (int j = 0; j < 2; j++) {',
  '        double z = p[3*j] * x1 + p[3*j+1] * x2 + p[3*j+2];',
  '        h[j] = 1 / (1 + exp(-z));',
  '    }',
  '    double z = p[6] * h[0] + p[7] * h[1] + p[8];',
  '    return 1 / (1 + exp(-z));',
  '}',
];
function traceForward(x1: number, x2: number, p: number[]): DTrace {
  const C = FWD_CODE;
  const L = { hid: at(C, 'h[j] = 1 / (1 + exp(-z));'), out: at(C, 'return 1 / (1 + exp(-z));') };
  const rec = new Rec();
  const rows: string[][] = [];
  const tbl = (hot: number[] = []) => grid('Values flowing through the network', ['Neuron', 'Total z', 'Output'], rows, hot);
  const wstrip = () => strip('Weights (w11 w12 b1 | w21 w22 b2 | v1 v2 c)', p.map(f4));
  const h: number[] = [];
  for (let j = 0; j < 2; j++) {
    const z = p[3 * j] * x1 + p[3 * j + 1] * x2 + p[3 * j + 2]; h.push(sig(z));
    rows.push([`Hidden ${j + 1}`, f4(z), f4(h[j])]);
    rec.snap(L.hid, `Hidden neuron ${j + 1}: output ${f4(h[j])}`, `z = ${f4(p[3 * j])}·${f4(x1)} + ${f4(p[3 * j + 1])}·${f4(x2)} + ${f4(p[3 * j + 2])} = ${f4(z)}. Sigmoid of that is ${f4(h[j])}. A network is just neurons feeding neurons: these hidden outputs become the inputs of the next layer.`, { strips: [strip('Inputs', [f4(x1), f4(x2)]), wstrip(), strip('Hidden outputs', h.map(f4), { [j]: 'active' } as Record<number, CellTone>)], table: tbl([rows.length - 1]) });
  }
  const z = p[6] * h[0] + p[7] * h[1] + p[8], o = sig(z);
  rows.push(['Output', f4(z), f4(o)]);
  rec.snap(L.out, `Output neuron: ${f4(o)}`, `z = ${f4(p[6])}·${f4(h[0])} + ${f4(p[7])}·${f4(h[1])} + ${f4(p[8])} = ${f4(z)}, and sigmoid gives ${f4(o)}. Reading it as a chance, the network says ${f4(o * 100)} % for class 1. Computing from the inputs to the output like this is called the forward pass.`, { strips: [strip('Inputs', [f4(x1), f4(x2)]), wstrip(), strip('Output', [f4(o)], { 0: 'done' })], table: tbl([rows.length - 1]), end: true });
  return rec.done({ answer: `Output ${f4(o)} (hidden ${f4(h[0])}, ${f4(h[1])})`, final: [f6(h[0]), f6(h[1]), f6(o)], output: [] });
}

/* ---------------------------------------------------------- backpropagation */

export const BP_CODE = [
  'void train(double x1, double x2, double t, double p[9],',
  '           double lr, int steps) {',
  '    for (int s = 0; s < steps; s++) {',
  '        double h[2], z, g[9];',
  '        for (int j = 0; j < 2; j++) {',
  '            z = p[3*j]*x1 + p[3*j+1]*x2 + p[3*j+2];',
  '            h[j] = 1 / (1 + exp(-z));',
  '        }',
  '        z = p[6]*h[0] + p[7]*h[1] + p[8];',
  '        double o = 1 / (1 + exp(-z));',
  '        double d = (o - t) * o * (1 - o);',
  '        g[6] = d * h[0]; g[7] = d * h[1]; g[8] = d;',
  '        for (int j = 0; j < 2; j++) {',
  '            double e = d * p[6+j] * h[j] * (1 - h[j]);',
  '            g[3*j] = e * x1; g[3*j+1] = e * x2; g[3*j+2] = e;',
  '        }',
  '        for (int i = 0; i < 9; i++) p[i] -= lr * g[i];',
  '    }',
  '}',
];
function traceBackprop(x1: number, x2: number, t: number, p0: number[], lr: number, steps: number): DTrace {
  const C = BP_CODE;
  const L = { fwd: at(C, 'double o = 1 / (1 + exp(-z));'), d: at(C, 'double d = (o - t)'), e: at(C, 'double e = d * p[6+j]'), upd: at(C, 'p[i] -= lr * g[i];') };
  const rec = new Rec();
  const p = p0.slice();
  const rows: string[][] = [];
  const tbl = (hot: number[] = []) => grid('Training progress', ['Step', 'Output', 'Loss ½(o − t)²'], rows, hot);
  const wstrip = (tones: Record<number, CellTone> = {}) => strip('Weights (w11 w12 b1 | w21 w22 b2 | v1 v2 c)', p.map(f4), tones);
  const run = () => { const h = [0, 1].map((j) => sig(p[3 * j] * x1 + p[3 * j + 1] * x2 + p[3 * j + 2])); const o = sig(p[6] * h[0] + p[7] * h[1] + p[8]); return { h, o }; };
  for (let s = 1; s <= steps; s++) {
    const { h, o } = run();
    const loss = 0.5 * (o - t) ** 2;
    rows.push([String(s), f4(o), f4(loss)]);
    rec.snap(L.fwd, `Step ${s}: forward pass gives ${f4(o)} (target ${f4(t)})`, `Hidden outputs ${f4(h[0])} and ${f4(h[1])}, network output ${f4(o)}. The target is ${f4(t)}, so the loss is ½·(${f4(o)} − ${f4(t)})² = ${f4(loss)}. Backpropagation now works backwards from this error to find how much each weight is to blame.`, { strips: [strip('Inputs', [f4(x1), f4(x2)]), wstrip()], table: tbl([rows.length - 1]), facts: [{ label: 'Output', value: f4(o) }, { label: 'Loss', value: f4(loss) }] });
    const d = (o - t) * o * (1 - o);
    const g = Array(9).fill(0);
    g[6] = d * h[0]; g[7] = d * h[1]; g[8] = d;
    rec.snap(L.d, `Step ${s}: output error signal d = ${f4(d)}`, `d = (o − t)·o·(1 − o) = (${f4(o)} − ${f4(t)})·${f4(o)}·${f4(1 - o)} = ${f4(d)}. This is the slope of the loss with respect to the output neuron's total z (the factor o·(1 − o) is the slope of the sigmoid). Weights into the output neuron: v1 slope = d·h1 = ${f4(g[6])}, v2 slope = d·h2 = ${f4(g[7])}, c slope = d = ${f4(g[8])}.`, { strips: [wstrip({ 6: 'active', 7: 'active', 8: 'active' })], table: tbl([rows.length - 1]) });
    const es: number[] = [];
    for (let j = 0; j < 2; j++) { const e = d * p[6 + j] * h[j] * (1 - h[j]); es.push(e); g[3 * j] = e * x1; g[3 * j + 1] = e * x2; g[3 * j + 2] = e; }
    rec.snap(L.e, `Step ${s}: pass the blame back to the hidden neurons`, `Hidden neuron j gets d·v_j·h_j·(1 − h_j): ${es.map((e, j) => `neuron ${j + 1}: ${f4(d)}·${f4(p[6 + j])}·${f4(h[j])}·${f4(1 - h[j])} = ${f4(e)}`).join('; ')}. This is the chain rule: the blame travels back through the weight v_j and the hidden neuron's own sigmoid slope. Its weights' slopes are e·x1, e·x2 and e.`, { strips: [strip('Slopes g (same order as the weights)', g.map(f4))], table: tbl([rows.length - 1]) });
    for (let i = 0; i < 9; i++) p[i] -= lr * g[i];
    if (p.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e9)) throw new RangeError('The numbers grow without limit: use a smaller learning rate');
    rec.snap(L.upd, `Step ${s}: update all nine weights`, `Each weight moves against its slope: w = w − ${lr}·slope. New weights: ${p.map(f4).join(', ')}.`, { strips: [wstrip(Object.fromEntries(p.map((_, i) => [i, 'done'] as [number, CellTone])))], table: tbl([rows.length - 1]) });
  }
  const { o } = run(); const loss = 0.5 * (o - t) ** 2;
  rows.push([String(steps + 1), f4(o), f4(loss)]);
  rec.snap(L.upd, `After ${plural(steps, 'step')} the output is ${f4(o)}`, `The output moved from ${rows[0][1]} to ${f4(o)} (target ${f4(t)}) and the loss from ${rows[0][2]} to ${f4(loss)}. Real networks repeat this over many examples and many rounds.`, { strips: [wstrip()], table: tbl([rows.length - 1]), facts: [{ label: 'Output', value: f4(o) }, { label: 'Loss', value: f4(loss) }], end: true });
  return rec.done({ answer: `After ${plural(steps, 'step')}: output ${f4(o)} for target ${f4(t)}, loss ${f4(loss)}`, final: p.map(f6), output: [] });
}

/* ------------------------------------------------- softmax and cross-entropy */

export const SM_CODE = [
  'void softmax(const vector<double>& z, int t,',
  '             vector<double>& p, double& loss) {',
  '    int n = z.size();',
  '    double mx = *max_element(z.begin(), z.end());',
  '    double sum = 0;',
  '    p.assign(n, 0);',
  '    for (int i = 0; i < n; i++) {',
  '        p[i] = exp(z[i] - mx);',
  '        sum += p[i];',
  '    }',
  '    for (int i = 0; i < n; i++) p[i] /= sum;',
  '    loss = -log(p[t]);',
  '}',
];
function traceSoftmax(z: number[], t: number): DTrace {
  const C = SM_CODE, n = z.length;
  const L = { mx: at(C, 'double mx ='), ex: at(C, 'p[i] = exp(z[i] - mx);'), div: at(C, 'p[i] /= sum;'), loss: at(C, 'loss = -log(p[t]);') };
  const rec = new Rec();
  const mx = Math.max(...z), e = z.map((v) => Math.exp(v - mx)), sum = e.reduce((a, b) => a + b, 0), p = e.map((v) => v / sum), loss = -Math.log(p[t]);
  const zs = (tones: Record<number, CellTone> = {}) => strip('Scores z (one per class)', z.map(f4), tones);
  rec.snap(L.mx, `Largest score is ${f4(mx)}`, `A network's last layer gives one raw score per class. Softmax turns the scores into probabilities that are positive and add up to 1. First subtract the largest score from all of them; this changes nothing in the result but stops e^z from overflowing for big scores.`, { strips: [zs({ [z.indexOf(mx)]: 'active' })] });
  rec.snap(L.ex, 'Exponentiate each score', `e^(z − ${f4(mx)}) for each class: ${e.map(f4).join(', ')}. Their sum is ${f4(sum)}. The exponential makes every value positive and makes bigger scores count disproportionately more.`, { strips: [zs(), strip('e^(z − max)', e.map(f4))], facts: [{ label: 'Sum', value: f4(sum) }] });
  rec.snap(L.div, 'Divide by the sum', `Probabilities: ${p.map((v, i) => `class ${i + 1}: ${f4(e[i])} / ${f4(sum)} = ${f4(v)}`).join('; ')}. They add up to 1.`, { strips: [zs(), strip('Probability', p.map(f4), Object.fromEntries(p.map((_, i) => [i, i === t ? 'done' : 'default'] as [number, CellTone])))], table: grid('Result', ['Class', 'Probability'], p.map((v, i) => [String(i + 1), f4(v)]), [t]) });
  rec.snap(L.loss, `Cross-entropy loss ${f4(loss)}`, `The true class is ${t + 1}, to which the network gave probability ${f4(p[t])}. The loss is −ln(${f4(p[t])}) = ${f4(loss)}. It is 0 when the network is certain and right, and grows without limit as the probability of the true class approaches 0, so confident wrong answers are punished hardest.`, { strips: [strip('Probability', p.map(f4), Object.fromEntries(p.map((_, i) => [i, i === t ? 'done' : 'default'] as [number, CellTone])))], table: grid('Result', ['Class', 'Probability'], p.map((v, i) => [String(i + 1), f4(v)]), [t]), facts: [{ label: 'Loss', value: f4(loss) }], end: true });
  void n;
  return rec.done({ answer: `P(true class ${t + 1}) = ${f4(p[t])}, loss ${f4(loss)}`, final: [...p.map(f6), f6(loss)], output: [] });
}

/* ------------------------------------------ gradient descent on a curve */

export const CURVE_CODE = [
  'double descend(double a, double b, double x,',
  '               double lr, int steps) {',
  '    for (int s = 0; s < steps; s++) {',
  '        double slope = 2 * a * x + b;',
  '        x -= lr * slope;',
  '    }',
  '    return x;',
  '}',
];
function traceCurve(a: number, b: number, x0: number, lr: number, steps: number): DTrace {
  const C = CURVE_CODE;
  const L = { slope: at(C, 'double slope ='), step: at(C, 'x -= lr * slope;'), ret: at(C, 'return x;') };
  if (a <= 0) throw new Error('a: use a positive number so the curve has a lowest point');
  const f = (x: number) => a * x * x + b * x;
  const best = -b / (2 * a);
  const rec = new Rec();
  let x = x0;
  const rows: string[][] = [['0', f4(x), f4(f(x))]];
  const tbl = (hot: number[] = []) => grid(`Walking down f(x) = ${f4(a)}x² + ${f4(b)}x`, ['Step', 'x', 'f(x)'], rows, hot);
  for (let s = 1; s <= steps; s++) {
    const slope = 2 * a * x + b;
    rec.snap(L.slope, `Step ${s}: slope at x = ${f4(x)} is ${f4(slope)}`, `The slope is f′(x) = 2·${f4(a)}·x + ${f4(b)} = ${f4(slope)}. ${slope > 0 ? 'Positive: the curve rises to the right, so move left.' : slope < 0 ? 'Negative: the curve falls to the right, so move right.' : 'Zero: this is the lowest point.'}`, { strips: [strip('x so far', rows.map((r) => r[1]))], table: tbl([rows.length - 1]), facts: [{ label: 'Lowest point at', value: f4(best) }] });
    x -= lr * slope;
    if (!Number.isFinite(x) || Math.abs(x) > 1e9) throw new RangeError('The numbers grow without limit: use a smaller learning rate');
    rows.push([String(s), f4(x), f4(f(x))]);
    rec.snap(L.step, `Step ${s}: x = ${f4(x)}`, `x = x − ${lr}·${f4(slope)} = ${f4(x)}, where f(x) = ${f4(f(x))}. The size of the step is the learning rate times the slope, so steps shrink as the curve flattens near the bottom.`, { strips: [strip('x so far', rows.map((r) => r[1]))], table: tbl([rows.length - 1]), facts: [{ label: 'Lowest point at', value: f4(best) }] });
  }
  const gap = Math.abs(x - best);
  rec.snap(L.ret, `Ended at x = ${f4(x)}`, `The true lowest point is x = −b / 2a = ${f4(best)}. After ${plural(steps, 'step')} you are ${f4(gap)} away. ${lr * 2 * a > 1 ? `Here the learning rate ${lr} times 2a is more than 1, so each step overshoots the bottom by more than it started away: the walk bounces from side to side, and with more than 2 it gets further away each time.` : 'A smaller rate is slower but steadier; a larger one is faster until it overshoots.'}`, { strips: [strip('x so far', rows.map((r) => r[1]))], table: tbl([rows.length - 1]), facts: [{ label: 'Lowest point at', value: f4(best) }], end: true });
  return rec.done({ answer: `x = ${f4(x)} after ${plural(steps, 'step')} (lowest point ${f4(best)})`, final: [f6(x), f6(f(x))], output: [] });
}

/* ------------------------------------------------------------ registry */

const w9 = (t: string) => decList(t, 'Weights', 9, 9, -10, 10);

export const NN_METHODS: MethodInfo[] = [
  { id: 'neuron', name: 'One neuron', code: NEURON_CODE, time: 'O(inputs)', fields: [{ label: 'Inputs', hint: 'up to 5 numbers, from -10 to 10' }, { label: 'Weights', hint: 'one per input' }, { label: 'Bias', hint: 'one number' }, { label: 'Activation', hint: 'sigmoid, relu or tanh' }],
    examples: [{ label: 'Sigmoid', values: ['1 0.5 -1', '0.4 -0.6 0.2', '0.1', 'sigmoid'] }, { label: 'ReLU switches off', values: ['1 2', '-1 -0.5', '0.2', 'relu'] }, { label: 'tanh', values: ['2 1', '0.5 0.5', '-0.5', 'tanh'] }, { label: 'Logic gate AND', values: ['1 1', '10 10', '-15', 'sigmoid'] }],
    summary: 'Multiply each input by its weight, add the bias, then squeeze the total through an activation.', rule: 'z = w1·x1 + w2·x2 + … + b, then output = activation(z).', shortcut: 'Weights say how much each input matters; a negative weight makes an input count against.', mistake: 'Forgetting the bias, or forgetting that without an activation many neurons collapse into one.',
    run: (v) => { const x = decList(v[0], 'Inputs', 1, 5, -10, 10), w = decList(v[1], 'Weights', 1, 5, -10, 10); same(x.length, w.length, 'Inputs and weights'); return traceNeuron(x, w, dec(v[2], 'Bias', -20, 20), actName(v[3])); } },
  { id: 'acts', name: 'Activation functions', code: ACT_CODE, time: 'O(values)', fields: [{ label: 'x values', hint: 'up to 6 numbers, from -10 to 10' }],
    examples: [{ label: 'Around zero', values: ['-2 -1 0 1 2'] }, { label: 'Large values', values: ['-6 -3 3 6'] }, { label: 'One value', values: ['0.5'] }, { label: 'Negative only', values: ['-4 -2 -0.5'] }],
    summary: 'Compare sigmoid, tanh, ReLU and leaky ReLU on the same inputs.', rule: 'sigmoid = 1/(1 + e^−x); tanh = (e^x − e^−x)/(e^x + e^−x); ReLU = max(0, x); leaky ReLU = x if positive, else 0.1x.', shortcut: 'Sigmoid for a chance (0 to 1), tanh when negative values matter, ReLU as the default inside big networks.', mistake: 'Using sigmoid in every layer of a deep network: its slope fades and learning crawls.',
    run: (v) => traceActs(decList(v[0], 'x values', 1, 6, -10, 10)) },
  { id: 'forward', name: 'Network forward pass', code: FWD_CODE, time: 'O(1)', fields: [{ label: 'Inputs (x1 x2)', hint: 'two numbers' }, { label: 'Weights', hint: '9 numbers: w11 w12 b1, w21 w22 b2, v1 v2 c' }],
    examples: [{ label: 'Small weights', values: ['1 0', '0.5 -0.4 0.1 0.3 0.8 -0.2 0.7 -0.6 0.05'] }, { label: 'XOR-like weights', values: ['1 0', '6 6 -3 4 4 -6 8 -8 -4'] }, { label: 'Both inputs on', values: ['1 1', '6 6 -3 4 4 -6 8 -8 -4'] }, { label: 'Zero weights', values: ['1 1', '0 0 0 0 0 0 0 0 0'] }],
    summary: 'Run two inputs through two hidden sigmoid neurons into one output neuron.', rule: 'h_j = σ(w_j1·x1 + w_j2·x2 + b_j); output = σ(v1·h1 + v2·h2 + c).', shortcut: 'The output of one layer is just the input list of the next.', mistake: 'Mixing up the weight order; here it is w11 w12 b1, then w21 w22 b2, then v1 v2 c.',
    run: (v) => { const x = decList(v[0], 'Inputs (x1 x2)', 2, 2, -10, 10); return traceForward(x[0], x[1], w9(v[1])); } },
  { id: 'backprop', name: 'Backpropagation', code: BP_CODE, time: 'O(steps)', fields: [{ label: 'Inputs (x1 x2)', hint: 'two numbers' }, { label: 'Target', hint: 'a number from 0 to 1' }, { label: 'Weights', hint: '9 numbers: w11 w12 b1, w21 w22 b2, v1 v2 c' }, { label: 'Learning rate', hint: 'for example 0.5 (0.01 to 5)' }, { label: 'Steps', hint: 'a number from 1 to 5' }],
    examples: [{ label: 'Push the output up', values: ['1 0', '1', '0.5 -0.4 0.1 0.3 0.8 -0.2 0.7 -0.6 0.05', '0.5', '3'] }, { label: 'Push the output down', values: ['1 1', '0', '0.5 -0.4 0.1 0.3 0.8 -0.2 0.7 -0.6 0.05', '1', '3'] }, { label: 'Equal weights', values: ['1 1', '1', '0.2 0.2 0 0.2 0.2 0 0.2 0.2 0', '1', '4'] }, { label: 'Too big a rate', values: ['1 0', '1', '0.5 -0.4 0.1 0.3 0.8 -0.2 0.7 -0.6 0.05', '5', '5'] }],
    summary: 'Teach the network one example: find each weight\'s share of the error with the chain rule and nudge it.', rule: 'd = (o − t)·o·(1 − o) for the output; each hidden neuron gets d·v_j·h_j·(1 − h_j). A weight\'s slope is its neuron\'s error times the weight\'s input; then w −= rate·slope.', shortcut: 'Backpropagation is just the chain rule applied layer by layer from the output back.', mistake: 'Updating weights while still computing slopes; compute all slopes first, then update.',
    run: (v) => { const x = decList(v[0], 'Inputs (x1 x2)', 2, 2, -10, 10); return traceBackprop(x[0], x[1], dec(v[1], 'Target', 0, 1), w9(v[2]), dec(v[3], 'Learning rate', 0.01, 5), whole(v[4], 'Steps', 1, 5)); } },
  { id: 'softmax', name: 'Softmax and cross-entropy', code: SM_CODE, time: 'O(classes)', fields: [{ label: 'Scores', hint: '2 to 6 numbers, from -20 to 20' }, { label: 'True class (number)', hint: 'position of the right class, starting at 1' }],
    examples: [{ label: 'Right and confident', values: ['3 1 0.5', '1'] }, { label: 'Right but unsure', values: ['1 0.9 0.8', '1'] }, { label: 'Confidently wrong', values: ['4 0 0', '2'] }, { label: 'Two classes', values: ['2 -1', '1'] }],
    summary: 'Turn raw class scores into probabilities and score how well the true class did.', rule: 'p_i = e^(z_i − max) / Σ e^(z_j − max); loss = −ln(p of the true class).', shortcut: 'Loss 0 means certain and right; it explodes for confident wrong answers.', mistake: 'Skipping the subtraction of the maximum; large scores then overflow.',
    run: (v) => { const z = decList(v[0], 'Scores', 2, 6, -20, 20); const t = whole(v[1], 'True class (number)', 1, z.length); return traceSoftmax(z, t - 1); } },
  { id: 'curve', name: 'Gradient descent on a curve', code: CURVE_CODE, time: 'O(steps)', fields: [{ label: 'a (curve f(x) = a·x² + b·x)', hint: 'a positive number' }, { label: 'b', hint: 'a number' }, { label: 'Start x', hint: 'a number' }, { label: 'Learning rate', hint: 'for example 0.1 (0.001 to 2)' }, { label: 'Steps', hint: 'a number from 1 to 20' }],
    examples: [{ label: 'Steady walk', values: ['1', '-4', '0', '0.1', '12'] }, { label: 'Too slow', values: ['1', '-4', '0', '0.01', '12'] }, { label: 'Bouncing across', values: ['1', '-4', '0', '0.9', '10'] }, { label: 'Steep curve', values: ['3', '6', '2', '0.1', '10'] }],
    summary: 'Find the bottom of a bowl-shaped curve by repeatedly stepping against the slope.', rule: 'slope = 2·a·x + b, then x −= rate·slope. The bottom is at x = −b / 2a.', shortcut: 'Steps shrink by themselves near the bottom because the slope shrinks.', mistake: 'A learning rate above 1/a makes the walk overshoot; above 2/a it gets worse every step.',
    run: (v) => traceCurve(dec(v[0], 'a', -10, 10), dec(v[1], 'b', -20, 20), dec(v[2], 'Start x', -20, 20), dec(v[3], 'Learning rate', 0.001, 2), whole(v[4], 'Steps', 1, 20)) },
];
void ints;
