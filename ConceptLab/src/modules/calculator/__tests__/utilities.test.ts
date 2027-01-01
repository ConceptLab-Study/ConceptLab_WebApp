import { describe, expect, it } from 'vitest';
import {
  combinations, decreaseByPercent, factorize, gcd, gcdOf, increaseByPercent, isPrime, lcm, lcmOf,
  percentChange, percentOf, permutations, whatPercent,
} from '../solvers/numberTheory';
import { mean, median, mode, standardDeviation, variance } from '../solvers/stats';
import * as M from '../solvers/matrix';
import { parseMatrix, parseNumberList } from '../solvers/parse';

describe('gcd / lcm', () => {
  it('computes gcd and lcm', () => {
    expect(gcd(48, 18)).toBe(6);
    expect(gcd(-48, 18)).toBe(6);
    expect(gcd(0, 5)).toBe(5);
    expect(gcd(0, 0)).toBe(0);
    expect(lcm(4, 6)).toBe(12);
    expect(lcm(0, 5)).toBe(0);
    expect(gcdOf([12, 18, 24])).toBe(6);
    expect(lcmOf([2, 3, 4, 5])).toBe(60);
  });
  it('rejects non-integers, empty lists and overflow', () => {
    expect(() => gcd(1.5, 2)).toThrow(/whole number/);
    expect(() => gcdOf([])).toThrow();
    expect(() => lcm(9007199254740881, 9007199254740847)).toThrow(/too large/);
  });
});

describe('primes and factorisation', () => {
  it('checks primality', () => {
    const primes = [2, 3, 5, 7, 11, 13, 97, 7919, 2147483647];
    const composites = [0, 1, 4, 9, 15, 25, 49, 91, 561, 7917];
    primes.forEach((p) => expect(isPrime(p), String(p)).toBe(true));
    composites.forEach((c) => expect(isPrime(c), String(c)).toBe(false));
    expect(isPrime(-7)).toBe(false);
    expect(isPrime(9007199254740881)).toBe(true);
  });
  it('factorises', () => {
    expect(factorize(360)).toEqual([{ prime: 2, exponent: 3 }, { prime: 3, exponent: 2 }, { prime: 5, exponent: 1 }]);
    expect(factorize(97)).toEqual([{ prime: 97, exponent: 1 }]);
    expect(factorize(2)).toEqual([{ prime: 2, exponent: 1 }]);
    expect(factorize(1024)).toEqual([{ prime: 2, exponent: 10 }]);
    expect(factorize(600851475143).map((f) => f.prime)).toEqual([71, 839, 1471, 6857]);
  });
  it('rejects invalid input', () => {
    expect(() => factorize(1)).toThrow();
    expect(() => factorize(0)).toThrow();
    expect(() => factorize(2.5)).toThrow();
  });
});

describe('permutations and combinations', () => {
  it('computes exact values', () => {
    expect(permutations(5, 2)).toBe(20n);
    expect(permutations(5, 0)).toBe(1n);
    expect(permutations(5, 5)).toBe(120n);
    expect(combinations(5, 2)).toBe(10n);
    expect(combinations(52, 5)).toBe(2598960n);
    expect(combinations(10, 0)).toBe(1n);
    expect(combinations(10, 10)).toBe(1n);
    expect(combinations(100, 50)).toBe(100891344545564193334812497256n);
  });
  it('rejects bad input', () => {
    expect(() => combinations(3, 5)).toThrow(/larger/);
    expect(() => permutations(-1, 0)).toThrow(/negative/);
    expect(() => combinations(2.5, 1)).toThrow();
    expect(() => combinations(5000, 2)).toThrow(/at most/);
  });
});

describe('percentages', () => {
  it('computes the common cases', () => {
    expect(percentOf(15, 200)).toBe(30);
    expect(whatPercent(30, 200)).toBe(15);
    expect(percentChange(50, 75)).toBe(50);
    expect(percentChange(80, 60)).toBe(-25);
    expect(increaseByPercent(200, 10)).toBeCloseTo(220, 10);
    expect(decreaseByPercent(200, 10)).toBeCloseTo(180, 10);
  });
  it('rejects zero denominators and non-numbers', () => {
    expect(() => whatPercent(1, 0)).toThrow(/zero/);
    expect(() => percentChange(0, 5)).toThrow(/zero/);
    expect(() => percentOf(NaN, 5)).toThrow();
  });
});

describe('statistics', () => {
  it('mean, median, mode', () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([7])).toBe(7);
    expect(mode([1, 2, 2, 3])).toEqual([2]);
    expect(mode([1, 1, 2, 2, 3])).toEqual([1, 2]);
    expect(mode([1, 2, 3])).toEqual([]);
  });
  it('variance and standard deviation (population and sample)', () => {
    const d = [2, 4, 4, 4, 5, 5, 7, 9];
    expect(variance(d)).toBe(4);
    expect(standardDeviation(d)).toBe(2);
    expect(variance([1, 2, 3, 4], 'sample')).toBeCloseTo(1.6666666667, 9);
    expect(standardDeviation([5, 5, 5])).toBe(0);
  });
  it('rejects empty and too-short input', () => {
    expect(() => mean([])).toThrow();
    expect(() => median([])).toThrow();
    expect(() => mode([])).toThrow();
    expect(() => variance([3], 'sample')).toThrow(/at least 2/);
  });
  it('does not mutate its input', () => {
    const d = [3, 1, 2];
    median(d);
    expect(d).toEqual([3, 1, 2]);
  });
});

describe('parsing helpers', () => {
  it('parses lists and matrices', () => {
    expect(parseNumberList('1, 2  3;4\n5.5')).toEqual([1, 2, 3, 4, 5.5]);
    expect(parseNumberList('')).toEqual([]);
    expect(() => parseNumberList('1, x')).toThrow(/not a number/);
    expect(parseMatrix('1 2\n3 4')).toEqual([[1, 2], [3, 4]]);
    expect(parseMatrix('1,2; 3,4')).toEqual([[1, 2], [3, 4]]);
    expect(() => parseMatrix('1 2\n3')).toThrow(/same number/);
    expect(() => parseMatrix('')).toThrow();
  });
});

describe('matrices', () => {
  it('determinant', () => {
    expect(M.determinant([[5]])).toBe(5);
    expect(M.determinant([[1, 2], [3, 4]])).toBe(-2);
    expect(M.determinant([[2, 0, 1], [1, 3, 2], [1, 1, 2]])).toBe(6);
    expect(M.determinant([[1, 2], [2, 4]])).toBe(0);
    expect(M.determinant([[0, 1], [1, 0]])).toBe(-1);
    expect(M.determinant([[1, 2, 3], [4, 5, 6], [7, 8, 9]])).toBe(0);
    expect(M.determinant([[2, 0, 0, 0], [0, 3, 0, 0], [0, 0, 4, 0], [0, 0, 0, 5]])).toBe(120);
  });
  it('transpose, add, multiply', () => {
    expect(M.transpose([[1, 2, 3], [4, 5, 6]])).toEqual([[1, 4], [2, 5], [3, 6]]);
    expect(M.add([[1, 2], [3, 4]], [[5, 6], [7, 8]])).toEqual([[6, 8], [10, 12]]);
    expect(M.multiply([[1, 2], [3, 4]], [[5, 6], [7, 8]])).toEqual([[19, 22], [43, 50]]);
    expect(M.multiply([[1, 2, 3]], [[1], [2], [3]])).toEqual([[14]]);
  });
  it('inverse', () => {
    expect(M.inverse([[4, 7], [2, 6]])).toEqual([[0.6, -0.7], [-0.2, 0.4]]);
    const a = [[2, 0, 1], [1, 3, 2], [1, 1, 2]];
    expect(M.multiply(a, M.inverse(a))).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    expect(M.inverse([[0, 1], [1, 0]])).toEqual([[0, 1], [1, 0]]); // needs a row swap
  });
  it('reports shape and singularity errors', () => {
    expect(() => M.determinant([[1, 2, 3], [4, 5, 6]])).toThrow(/square/);
    expect(() => M.inverse([[1, 2], [2, 4]])).toThrow(/singular/);
    expect(() => M.add([[1]], [[1, 2]])).toThrow(/same size/);
    expect(() => M.multiply([[1, 2]], [[1, 2]])).toThrow(/Cannot multiply/);
    expect(() => M.transpose([])).toThrow(/empty/);
    expect(() => M.determinant([[1, 2], [3]])).toThrow(/same number/);
  });
});
