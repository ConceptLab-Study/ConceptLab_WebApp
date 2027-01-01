import { describe, expect, it } from 'vitest';
import { applyCalculation, createScientificState, evaluateExpression } from '../solvers/scientific';
import { formatNumber } from '../format';

const val = (e: string, o?: Parameters<typeof evaluateExpression>[1]) => {
  const r = evaluateExpression(e, o);
  if (!r.ok) throw new Error(`unexpected error: ${r.error}`);
  return r.value;
};
const err = (e: string, o?: Parameters<typeof evaluateExpression>[1]) => {
  const r = evaluateExpression(e, o);
  expect(r.ok).toBe(false);
  return r.ok ? '' : r.error;
};

describe('arithmetic', () => {
  it('follows precedence and parentheses', () => {
    expect(val('2+3*4')).toBe(14);
    expect(val('(2+3)*4')).toBe(20);
    expect(val('2^3^2')).toBe(512);
    expect(val('-2^2')).toBe(-4);
  });
  it('handles decimals without float noise in the display', () => {
    const r = evaluateExpression('0.1+0.2');
    expect(r.ok && r.text).toBe('0.3');
  });
  it('accepts display symbols', () => {
    expect(val('6×7')).toBe(42);
    expect(val('8÷2')).toBe(4);
    expect(val('5−3')).toBe(2);
    expect(val('2π')).toBeCloseTo(6.283185307, 8);
    expect(val('√16')).toBe(4);
    expect(val('√(9+16)')).toBe(5);
  });
  it('supports roots, powers, factorial, abs, modulo', () => {
    expect(val('sqrt(144)')).toBe(12);
    expect(val('cbrt(27)')).toBe(3);
    expect(val('2^10')).toBe(1024);
    expect(val('5!')).toBe(120);
    expect(val('0!')).toBe(1);
    expect(val('abs(-7.5)')).toBe(7.5);
    expect(val('17 mod 5')).toBe(2);
    expect(val('17 % 5')).toBe(2);
    expect(val('mod(-7, 3)')).toBe(2);
  });
  it('supports scientific notation', () => {
    expect(val('1.5e3')).toBe(1500);
    expect(val('2E-3')).toBe(0.002);
    expect(formatNumber(1.5e20)).toBe('1.5e20');
    expect(formatNumber(1.5e-9)).toBe('1.5e-9');
  });
});

describe('trigonometry and angle mode', () => {
  it('uses degrees by default with exact special angles', () => {
    expect(val('sin(30)')).toBeCloseTo(0.5, 12);
    expect(val('sin(180)')).toBe(0);
    expect(val('sin(90)')).toBe(1);
    expect(val('cos(90)')).toBe(0);
    expect(val('cos(180)')).toBe(-1);
    expect(val('tan(45)')).toBeCloseTo(1, 12);
    expect(val('sin(-90)')).toBe(-1);
    expect(val('sin(450)')).toBe(1);
  });
  it('uses radians when asked', () => {
    expect(val('sin(pi/6)', { angleMode: 'RAD' })).toBeCloseTo(0.5, 12);
    expect(val('sin(pi)', { angleMode: 'RAD' })).toBe(0);
    expect(val('cos(pi)', { angleMode: 'RAD' })).toBe(-1);
  });
  it('inverse trig returns the active unit', () => {
    expect(val('asin(1)')).toBeCloseTo(90, 10);
    expect(val('acos(0.5)')).toBeCloseTo(60, 10);
    expect(val('atan(1)')).toBeCloseTo(45, 10);
    expect(val('atan(1)', { angleMode: 'RAD' })).toBeCloseTo(Math.PI / 4, 12);
  });
  it('rejects tan at poles and out-of-domain inverse trig', () => {
    expect(err('tan(90)')).toMatch(/undefined/);
    expect(err('asin(2)')).toMatch(/between -1 and 1/);
    expect(err('acos(-1.5)')).toMatch(/between -1 and 1/);
  });
  it('supports hyperbolic functions', () => {
    expect(val('sinh(0)')).toBe(0);
    expect(val('cosh(0)')).toBe(1);
    expect(val('tanh(0)')).toBe(0);
    expect(val('asinh(0)')).toBe(0);
    expect(val('acosh(1)')).toBe(0);
    expect(val('atanh(0)')).toBe(0);
    expect(err('acosh(0.5)')).toMatch(/at least 1/);
  });
});

describe('logs, constants, memory', () => {
  it('log is base 10, ln is natural, log accepts a base', () => {
    expect(val('log(1000)')).toBeCloseTo(3, 12);
    expect(val('ln(e)')).toBeCloseTo(1, 12);
    expect(val('log(8, 2)')).toBeCloseTo(3, 12);
    expect(err('log(0)')).toMatch(/positive/);
    expect(err('ln(-1)')).toMatch(/positive/);
  });
  it('knows pi and e', () => {
    expect(val('pi')).toBe(Math.PI);
    expect(val('e')).toBe(Math.E);
  });
  it('uses the previous answer', () => {
    expect(val('ans*2', { ans: 21 })).toBe(42);
    expect(val('Ans+1', { ans: 1 })).toBe(2);
  });
});

describe('errors', () => {
  it('reports empty and malformed input', () => {
    expect(err('')).toMatch(/Enter/);
    expect(err('   ')).toMatch(/Enter/);
    err('2+');
    err('(1+2');
    err('1+*2');
    err('foo(3)');
  });
  it('reports division by zero, undefined and overflow', () => {
    expect(err('1/0')).toMatch(/Division by zero/);
    expect(err('5 mod 0')).toMatch(/Division by zero/);
    expect(err('mod(5, 0)')).toMatch(/Division by zero/);
    expect(err('0/0')).toMatch(/undefined/);
    expect(err('10^1000')).toMatch(/overflow/);
    expect(err('200!')).toMatch(/overflow/);
  });
  it('rejects results that are not real numbers', () => {
    expect(err('sqrt(-4)')).toMatch(/negative/);
    expect(err('(-8)^(1/2)')).toMatch(/not a real number/);
    expect(err('[1,2,3]')).toMatch(/not a real number/);
    expect(err('"abc"')).toMatch(/not a real number/);
    expect(err('3 > 2')).toMatch(/not a real number/);
  });
  it('rejects very long expressions', () => {
    expect(err('1+'.repeat(300) + '1')).toMatch(/longer than/);
  });
});

describe('safety: user text never runs as code', () => {
  const attacks = [
    'import({x: 1}, {override: true})',
    'evaluate("1+1")',
    'parse("1+1")',
    'createUnit("foo")',
    'simplify("2x+x")',
    'derivative("x^2","x")',
    'process.exit()',
    'constructor.constructor("return 1")()',
    '(1).constructor',
    'globalThis',
    'eval("1+1")',
  ];
  for (const a of attacks) {
    it(`blocks ${a}`, () => {
      const r = evaluateExpression(a);
      expect(r.ok).toBe(false);
    });
  }
});

describe('history reducer', () => {
  it('records successes, tracks ans, ignores failures', () => {
    let s = createScientificState('DEG');
    const a = applyCalculation(s, '2+2');
    s = a.state;
    expect(s.ans).toBe(4);
    s = applyCalculation(s, 'ans*3').state;
    expect(s.ans).toBe(12);
    const bad = applyCalculation(s, '1/0');
    expect(bad.result.ok).toBe(false);
    expect(bad.state).toBe(s);
    expect(s.history.map((h) => h.expression)).toEqual(['ans*3', '2+2']);
  });
  it('caps history at 50 entries', () => {
    let s = createScientificState();
    for (let i = 0; i < 60; i++) s = applyCalculation(s, `${i}+1`).state;
    expect(s.history).toHaveLength(50);
    expect(s.history[0].expression).toBe('59+1');
  });
});
