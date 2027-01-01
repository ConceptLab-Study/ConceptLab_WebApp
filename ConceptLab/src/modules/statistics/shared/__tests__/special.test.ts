import { describe, expect, it } from 'vitest';
import { betaI, betaInv, binomPmf, chi2Cdf, chi2Inv, chi2Pdf, fCdf, fInv, fPdf, gammaP, geomPmf, invert, logGamma, normCdf, normInv, normPdf, poissonPmf, tCdf, tInv, tPdf } from '../special';

const near = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(tol);
/** Simpson's rule: an independent check of each cdf against its pdf. */
const integrate = (f: (x: number) => number, a: number, b: number, n = 4000) => {
  const h = (b - a) / n; let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
};

describe('special functions', () => {
  it('log-gamma matches factorials and the half-integer value', () => {
    near(logGamma(1), 0, 1e-12); near(logGamma(5), Math.log(24), 1e-12); near(logGamma(0.5), Math.log(Math.sqrt(Math.PI)), 1e-12);
    near(logGamma(21), Math.log(2432902008176640000), 1e-9);
  });
  it('normal table values', () => {
    near(normCdf(0), 0.5, 1e-12); near(normCdf(1.96), 0.9750021048517795, 1e-12); near(normCdf(-1.96), 0.0249978951482205, 1e-12);
    near(normCdf(1), 0.8413447460685429, 1e-12); near(normInv(0.975), 1.959963984540054, 1e-9);
    expect(normCdf(-12)).toBeGreaterThan(0); expect(normCdf(-12)).toBeLessThan(1e-30);
  });
  it('t, chi-square and F critical values from the tables', () => {
    near(tInv(0.975, 10), 2.2281388519649385, 1e-8); near(tInv(0.975, 1), 12.706204736432095, 1e-6); near(tInv(0.995, 30), 2.750, 1e-3);
    near(chi2Inv(0.95, 1), 3.841458820694124, 1e-8); near(chi2Inv(0.95, 10), 18.307038053275146, 1e-7); near(chi2Inv(0.05, 5), 1.1454762260617695, 1e-8);
    near(fInv(0.95, 5, 10), 3.325834530413123, 1e-7); near(fInv(0.95, 1, 20), 4.351243, 1e-5);
  });
  it('each cdf agrees with numerically integrating its pdf', () => {
    near(integrate(normPdf, -8, 1.3), normCdf(1.3), 1e-9);
    near(integrate((x) => tPdf(x, 7), -60, 1.7, 20000), tCdf(1.7, 7), 1e-5);
    near(integrate((x) => chi2Pdf(x, 6), 1e-9, 7.5, 20000), chi2Cdf(7.5, 6), 1e-7);
    near(integrate((x) => fPdf(x, 4, 9), 1e-9, 2.5, 20000), fCdf(2.5, 4, 9), 1e-6);
  });
  it('symmetry, ranges and incomplete beta identities', () => {
    near(tCdf(1.3, 8) + tCdf(-1.3, 8), 1, 1e-12); near(betaI(0.3, 2, 5), 1 - betaI(0.7, 5, 2), 1e-12);
    near(gammaP(1, 2), 1 - Math.exp(-2), 1e-12); near(betaI(0.5, 1, 1), 0.5, 1e-12);
    near(fCdf(0, 3, 4), 0, 1e-12);
  });
  it('inverses round-trip', () => {
    for (const p of [0.001, 0.05, 0.5, 0.9, 0.999]) {
      near(normCdf(normInv(p)), p, 1e-12); near(tCdf(tInv(p, 5), 5), p, 1e-12); near(chi2Cdf(chi2Inv(p, 3), 3), p, 1e-12);
      near(betaI(betaInv(p, 2, 3), 2, 3), p, 1e-12); near(fCdf(fInv(p, 3, 7), 3, 7), p, 1e-12);
    }
    expect(() => invert(normCdf, 1, -1, 1)).toThrow('strictly between');
  });
  it('discrete pmfs sum to 1 and match small cases', () => {
    near(binomPmf(3, 10, 0.5), 120 / 1024, 1e-12); near([...Array(11).keys()].reduce((a, k) => a + binomPmf(k, 10, 0.3), 0), 1, 1e-12);
    near(poissonPmf(2, 3), 0.22404180765538775, 1e-12); near([...Array(80).keys()].reduce((a, k) => a + poissonPmf(k, 4), 0), 1, 1e-12);
    near(geomPmf(3, 0.2), 0.8 * 0.8 * 0.2, 1e-12); expect(binomPmf(0, 5, 0)).toBe(1); expect(binomPmf(5, 5, 1)).toBe(1);
  });
});
