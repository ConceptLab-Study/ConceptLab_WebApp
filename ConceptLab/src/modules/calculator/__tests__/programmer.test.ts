import { describe, expect, it } from 'vitest';
import {
  changeWidth, compute, interpret, parseInteger, parseToBits, representations, toBits, toggleBit, valueRange,
  type Width,
} from '../solvers/programmer';

describe('parsing', () => {
  it('parses each base, with separators and prefixes', () => {
    expect(parseInteger('1010', 2)).toBe(10n);
    expect(parseInteger('0b1010', 2)).toBe(10n);
    expect(parseInteger('1010 1111', 2)).toBe(175n);
    expect(parseInteger('777', 8)).toBe(511n);
    expect(parseInteger('255', 10)).toBe(255n);
    expect(parseInteger('ff', 16)).toBe(255n);
    expect(parseInteger('0xFF', 16)).toBe(255n);
    expect(parseInteger('FFFF_FFFF', 16)).toBe(4294967295n);
    expect(parseInteger('-5', 10)).toBe(-5n);
  });
  it('rejects bad digits and empty input', () => {
    expect(() => parseInteger('102', 2)).toThrow(/not a valid binary/);
    expect(() => parseInteger('8', 8)).toThrow(/octal/);
    expect(() => parseInteger('12a', 10)).toThrow(/decimal/);
    expect(() => parseInteger('xyz', 16)).toThrow(/hexadecimal/);
    expect(() => parseInteger('', 10)).toThrow(/Enter a value/);
    expect(() => parseInteger('1.5', 10)).toThrow();
  });
});

describe('width and signedness', () => {
  it('computes ranges', () => {
    expect(valueRange(8, true)).toEqual({ min: -128n, max: 127n });
    expect(valueRange(8, false)).toEqual({ min: 0n, max: 255n });
    expect(valueRange(64, true).max).toBe(9223372036854775807n);
    expect(valueRange(64, false).max).toBe(18446744073709551615n);
  });
  it('wraps and interprets two\'s complement', () => {
    expect(toBits(-1n, 8)).toBe(255n);
    expect(toBits(256n, 8)).toBe(0n);
    expect(interpret(255n, 8, true)).toBe(-1n);
    expect(interpret(255n, 8, false)).toBe(255n);
    expect(interpret(128n, 8, true)).toBe(-128n);
    expect(interpret(127n, 8, true)).toBe(127n);
  });
  it('parses negatives and range-checks decimals', () => {
    expect(parseToBits('-1', 10, 8, true)).toBe(255n);
    expect(parseToBits('-128', 10, 8, true)).toBe(128n);
    expect(() => parseToBits('-129', 10, 8, true)).toThrow(/outside/);
    expect(() => parseToBits('128', 10, 8, true)).toThrow(/outside/);
    expect(() => parseToBits('-1', 10, 8, false)).toThrow(/outside/);
    expect(parseToBits('255', 10, 8, false)).toBe(255n);
    expect(() => parseToBits('256', 10, 8, false)).toThrow(/outside/);
  });
  it('treats BIN/OCT/HEX as raw bit patterns', () => {
    expect(parseToBits('FF', 16, 8, true)).toBe(255n);
    expect(() => parseToBits('1FF', 16, 8, true)).toThrow(/does not fit/);
    expect(parseToBits('11111111', 2, 8, true)).toBe(255n);
    expect(() => parseToBits('100000000', 2, 8, false)).toThrow(/does not fit/);
  });
  it('handles all four widths including 64-bit extremes', () => {
    for (const w of [8, 16, 32, 64] as Width[]) {
      const { min, max } = valueRange(w, true);
      expect(interpret(toBits(min, w), w, true)).toBe(min);
      expect(interpret(toBits(max, w), w, true)).toBe(max);
    }
  });
  it('keeps the value when width changes', () => {
    expect(changeWidth(255n, 8, 16, true)).toBe(65535n); // -1 stays -1
    expect(changeWidth(255n, 8, 16, false)).toBe(255n);
    expect(changeWidth(300n, 16, 8, false)).toBe(44n); // wraps
  });
});

describe('representations', () => {
  it('formats all bases', () => {
    const r = representations(0xa5n, 8, false);
    expect(r.bin).toBe('1010 0101');
    expect(r.hex).toBe('A5');
    expect(r.oct).toBe('245');
    expect(r.dec).toBe('165');
    expect(representations(0xa5n, 8, true).dec).toBe('-91');
    expect(representations(1n, 16, false).hex).toBe('0001');
    expect(representations(0xffffffffffffffffn, 64, true).dec).toBe('-1');
  });
  it('toggles bits and rejects bad indices', () => {
    expect(toggleBit(0n, 7, 8)).toBe(128n);
    expect(toggleBit(128n, 7, 8)).toBe(0n);
    expect(() => toggleBit(0n, 8, 8)).toThrow();
    expect(() => toggleBit(0n, -1, 8)).toThrow();
  });
});

describe('bitwise operations', () => {
  it('AND, OR, XOR, NOT', () => {
    expect(compute('AND', 0b1100n, 0b1010n, 8, false).bits).toBe(0b1000n);
    expect(compute('OR', 0b1100n, 0b1010n, 8, false).bits).toBe(0b1110n);
    expect(compute('XOR', 0b1100n, 0b1010n, 8, false).bits).toBe(0b0110n);
    expect(compute('NOT', 0b00001111n, undefined, 8, false).bits).toBe(0b11110000n);
    expect(compute('NOT', 0n, undefined, 64, false).bits).toBe(0xffffffffffffffffn);
  });
  it('shifts: logical left/right and arithmetic right', () => {
    expect(compute('SHL', 1n, 3n, 8, false).bits).toBe(8n);
    expect(compute('SHL', 0b10000001n, 1n, 8, false).bits).toBe(0b00000010n);
    expect(compute('SHR', 0b10000000n, 7n, 8, false).bits).toBe(1n);
    expect(compute('SAR', 0b10000000n, 3n, 8, true).bits).toBe(0b11110000n);
    expect(compute('SAR', 0b01000000n, 3n, 8, true).bits).toBe(0b00001000n);
    expect(compute('SHL', 1n, 100n, 8, false).bits).toBe(0n);
    expect(compute('SHR', 255n, 100n, 8, false).bits).toBe(0n);
    expect(compute('SAR', 0x80n, 100n, 8, true).bits).toBe(255n);
    expect(() => compute('SHL', 1n, -1n, 8, false)).toThrow(/negative/);
  });
  it('requires a second operand where needed', () => {
    expect(() => compute('AND', 1n, undefined, 8, false)).toThrow(/second value/);
  });
});

describe('binary arithmetic', () => {
  it('adds with overflow detection (unsigned)', () => {
    expect(compute('ADD', 200n, 55n, 8, false)).toEqual({ bits: 255n, overflow: false });
    expect(compute('ADD', 200n, 56n, 8, false)).toEqual({ bits: 0n, overflow: true });
  });
  it('adds with overflow detection (signed)', () => {
    expect(compute('ADD', 127n, 1n, 8, true)).toEqual({ bits: 128n, overflow: true });
    expect(compute('ADD', 127n, 255n, 8, true)).toEqual({ bits: 126n, overflow: false }); // 127 + -1
  });
  it('subtracts, multiplies', () => {
    expect(compute('SUB', 5n, 10n, 8, false)).toEqual({ bits: 251n, overflow: true });
    expect(compute('SUB', 5n, 10n, 8, true)).toEqual({ bits: 251n, overflow: false }); // -5
    expect(compute('MUL', 16n, 16n, 8, false)).toEqual({ bits: 0n, overflow: true });
    expect(compute('MUL', 15n, 15n, 8, false)).toEqual({ bits: 225n, overflow: false });
    expect(compute('MUL', 0xffffffffn, 0xffffffffn, 64, false).overflow).toBe(false);
  });
  it('divides toward zero and takes the remainder', () => {
    expect(compute('DIV', 7n, 2n, 8, false).bits).toBe(3n);
    expect(compute('DIV', toBits(-7n, 8), 2n, 8, true).bits).toBe(toBits(-3n, 8));
    expect(compute('MOD', toBits(-7n, 8), 3n, 8, true).bits).toBe(toBits(-1n, 8));
    expect(compute('DIV', 128n, 255n, 8, true)).toEqual({ bits: 128n, overflow: true }); // -128 / -1
  });
  it('rejects division by zero', () => {
    expect(() => compute('DIV', 1n, 0n, 8, false)).toThrow(/Division by zero/);
    expect(() => compute('MOD', 1n, 0n, 8, true)).toThrow(/Division by zero/);
  });
});
