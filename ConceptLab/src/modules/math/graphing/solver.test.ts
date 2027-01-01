import { describe, expect, it } from 'vitest';
import { autoY, buildPlot, keyPoints, meets, niceStep, sample } from './solver';

const V = { x0: -10, x1: 10, y0: -10, y1: 10 };

describe('graphing', () => {
  it('finds both roots and the valley of a parabola', () => {
    const k = keyPoints(buildPlot('x^2 - 4'), V);
    expect(k.filter((p) => p.label === 'Root').map((p) => p.x)).toEqual([-2, 2]);
    expect(k.find((p) => p.label === 'Valley')).toMatchObject({ x: 0, y: -4 });
    expect(k.find((p) => p.label === 'y-intercept')).toMatchObject({ x: 0, y: -4 });
  });
  it('finds the peak of -x^2 + 4x', () => {
    expect(keyPoints(buildPlot('-x^2 + 4x'), V).find((p) => p.label === 'Peak')).toMatchObject({ x: 2, y: 4 });
  });
  it('does not call a pole a root, and breaks the curve there', () => {
    const p = buildPlot('1/x');
    expect(keyPoints(p, V).filter((q) => q.label === 'Root')).toEqual([]);
    expect(sample(p.fn!, V).length).toBeGreaterThanOrEqual(2);
  });
  it('breaks tan(x) at its asymptotes', () => {
    expect(sample(buildPlot('tan(x)').fn!, V).length).toBeGreaterThan(4);
  });
  it('leaves a gap where sqrt is undefined', () => {
    const pieces = sample(buildPlot('sqrt(x)').fn!, V);
    expect(pieces).toHaveLength(1);
    expect(pieces[0][0][0]).toBeGreaterThanOrEqual(0);
  });
  it('finds where two curves meet', () => {
    expect(meets(buildPlot('x^2'), buildPlot('x + 2'), V).map((p) => p.x)).toEqual([-1, 2]);
  });
  it('reports bad formulas in plain words and refuses unsafe ones', () => {
    expect(buildPlot('2x +').error).toMatch(/could not read/i);
    expect(buildPlot('import("fs")').error).toBeTruthy();
    expect(buildPlot('y + 1').error).toMatch(/Unknown name/);
    expect(buildPlot('').error).toBeNull();
  });
  it('fits the y range and picks round grid steps', () => {
    const [a, b] = autoY([buildPlot('x^2')], -3, 3);
    expect(a).toBeLessThan(0.01); expect(b).toBeGreaterThan(9);
    expect(niceStep(20)).toBe(2);
    expect(niceStep(0.7)).toBe(0.1);
  });
});
