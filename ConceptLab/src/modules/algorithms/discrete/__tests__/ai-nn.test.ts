import { describe, expect, it } from 'vitest';
import { NN_METHODS } from '../ai-nn';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const M = Object.fromEntries(NN_METHODS.map((m) => [m.id, m]));
const run = (id: string, ...v: string[]) => M[id].run(v).result;
const sig = (z: number) => 1 / (1 + Math.exp(-z));
const rd = (r: () => number, lo: number, hi: number) => Math.round((lo + r() * (hi - lo)) * 100) / 100;
const net = (p: number[], x1: number, x2: number) => { const h = [0, 1].map((j) => sig(p[3 * j] * x1 + p[3 * j + 1] * x2 + p[3 * j + 2])); return sig(p[6] * h[0] + p[7] * h[1] + p[8]); };

describe('neural network topics against independent models', () => {
  it('neuron and activations', () => {
    const r = rnd(1);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(r() * 5), x = Array.from({ length: n }, () => rd(r, -5, 5)), w = Array.from({ length: n }, () => rd(r, -3, 3)), b = rd(r, -3, 3);
      const z = b + x.reduce((a, xi, i) => a + xi * w[i], 0);
      const f = (name: string) => run('neuron', x.join(' '), w.join(' '), String(b), name).final.map(Number);
      expect(f('sigmoid')[1]).toBeCloseTo(sig(z), 5); expect(f('relu')[1]).toBeCloseTo(Math.max(0, z), 5); expect(f('tanh')[1]).toBeCloseTo(Math.tanh(z), 5); expect(f('relu')[0]).toBeCloseTo(z, 5);
      const a = run('acts', x.slice(0, 3).join(' ')).final.map(Number);
      x.slice(0, 3).forEach((v, i) => { expect(a[4 * i]).toBeCloseTo(sig(v), 5); expect(a[4 * i + 1]).toBeCloseTo(Math.tanh(v), 5); expect(a[4 * i + 2]).toBeCloseTo(Math.max(0, v), 5); expect(a[4 * i + 3]).toBeCloseTo(v > 0 ? v : 0.1 * v, 5); });
    }
  });
  it('forward pass matches the one-line formula, XOR weights solve XOR', () => {
    const r = rnd(2);
    for (let t = 0; t < 200; t++) {
      const p = Array.from({ length: 9 }, () => rd(r, -3, 3)), x1 = rd(r, -2, 2), x2 = rd(r, -2, 2);
      expect(Number(run('forward', `${x1} ${x2}`, p.join(' ')).final[2])).toBeCloseTo(net(p, x1, x2), 5);
    }
    const xor = '6 6 -3 4 4 -6 8 -8 -4';
    const o = (a: number, b: number) => Number(run('forward', `${a} ${b}`, xor).final[2]);
    expect(o(0, 0)).toBeLessThan(0.5); expect(o(1, 1)).toBeLessThan(0.5); expect(o(1, 0)).toBeGreaterThan(0.5); expect(o(0, 1)).toBeGreaterThan(0.5);
  });
  it('backprop gradients equal finite differences, and the loss falls with a small rate', () => {
    const r = rnd(3);
    for (let t = 0; t < 150; t++) {
      const p = Array.from({ length: 9 }, () => rd(r, -2, 2)), x1 = rd(r, -2, 2), x2 = rd(r, -2, 2), tg = rd(r, 0, 1), lr = 0.01;
      const loss = (q: number[]) => 0.5 * (net(q, x1, x2) - tg) ** 2;
      const got = run('backprop', `${x1} ${x2}`, String(tg), p.join(' '), String(lr), '1').final.map(Number);
      for (let i = 0; i < 9; i++) {
        const e = 1e-6, up = p.slice(), dn = p.slice(); up[i] += e; dn[i] -= e;
        const slope = (loss(up) - loss(dn)) / (2 * e);
        expect(got[i]).toBeCloseTo(p[i] - lr * slope, 4);
      }
      const many = run('backprop', `${x1} ${x2}`, String(tg), p.join(' '), '0.1', '5').final.map(Number);
      expect(loss(many)).toBeLessThanOrEqual(loss(p) + 1e-9);
    }
  });
  it('softmax sums to one and loss is minus log of the true class', () => {
    const r = rnd(4);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(r() * 5), z = Array.from({ length: n }, () => rd(r, -8, 8)), k = Math.floor(r() * n);
      const f = run('softmax', z.join(' '), String(k + 1)).final.map(Number);
      const e = z.map(Math.exp), s = e.reduce((a, b) => a + b, 0);
      f.slice(0, n).forEach((p, i) => expect(p).toBeCloseTo(e[i] / s, 5));
      expect(f.slice(0, n).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
      expect(f[n]).toBeCloseTo(-Math.log(e[k] / s), 4);
    }
  });
  it('gradient descent on a curve equals the closed form x_k = best + (1 − 2·a·lr)^k (x0 − best)', () => {
    const r = rnd(5);
    for (let t = 0; t < 200; t++) {
      const a = rd(r, 0.2, 3), b = rd(r, -6, 6), x0 = rd(r, -6, 6), lr = rd(r, 0.01, 0.3), s = 1 + Math.floor(r() * 20), best = -b / (2 * a);
      const f = run('curve', String(a), String(b), String(x0), String(lr), String(s)).final.map(Number);
      expect(f[0]).toBeCloseTo(best + (1 - 2 * a * lr) ** s * (x0 - best), 3);
    }
  });
  it('known answers and messages', () => {
    expect(run('neuron', '1 1', '10 10', '-15', 'sigmoid').final.map(Number)[0]).toBeCloseTo(5, 6);
    expect(run('softmax', '2 2', '1').final).toEqual(['0.500000', '0.500000', '0.693147']);
    expect(() => run('curve', '1', '-4', '0', '2', '20')).toThrow(/smaller learning rate/);
    expect(() => run('backprop', '1 0', '1', '5 5 5 5 5 5 5 5 5', '5', '5').final).not.toThrow();
    expect(() => run('neuron', '1 2', '1', '0', 'sigmoid')).toThrow(/same number/);
    expect(() => run('neuron', '1', '1', '0', 'swish')).toThrow(/sigmoid, relu or tanh/);
    expect(() => run('forward', '1 0', '1 2 3')).toThrow(/at least 9/);
    expect(() => run('softmax', '1 2', '3')).toThrow(/use a number/);
    expect(() => run('curve', '-1', '0', '1', '0.1', '3')).toThrow(/positive/);
  });
  for (const m of NN_METHODS) {
    it(`${m.id}: lines fit a phone, highlighted lines exist, examples run, ends done`, () => {
      m.code.forEach((l) => expect(l.length).toBeLessThanOrEqual(66));
      for (const ex of m.examples) {
        let tr; try { tr = m.run(ex.values); } catch (e) { expect((e as Error).message).toMatch(/smaller learning rate/); continue; }
        expect(tr.steps.at(-1)!.state.status).toBe('done');
        for (const s of tr.steps) if (s.line !== undefined) { expect(m.code[s.line - 1]?.trim().length).toBeGreaterThan(1); expect(m.code[s.line - 1].trim()).not.toBe('}'); }
      }
    });
  }
});
