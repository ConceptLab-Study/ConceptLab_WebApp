import { describe, expect, it } from 'vitest';
import { CATEGORIES, convert, convertFormatted } from '../solvers/units';

describe('unit converter', () => {
  it('converts length, mass, time', () => {
    expect(convert(1, 'length', 'mi', 'km')).toBeCloseTo(1.609344, 10);
    expect(convert(12, 'length', 'in', 'ft')).toBeCloseTo(1, 12);
    expect(convert(1, 'mass', 'lb', 'kg')).toBeCloseTo(0.45359237, 12);
    expect(convert(90, 'time', 'min', 'h')).toBeCloseTo(1.5, 12);
  });
  it('converts speed, area, volume, pressure, energy', () => {
    expect(convert(36, 'speed', 'km/h', 'm/s')).toBeCloseTo(10, 12);
    expect(convert(1, 'area', 'ha', 'm²')).toBe(10000);
    expect(convert(1, 'volume', 'gal', 'L')).toBeCloseTo(3.785411784, 9);
    expect(convert(1, 'pressure', 'atm', 'kPa')).toBeCloseTo(101.325, 9);
    expect(convert(1, 'energy', 'kcal', 'kJ')).toBeCloseTo(4.184, 12);
    expect(convert(1, 'energy', 'kWh', 'J')).toBe(3.6e6);
  });
  it('distinguishes decimal and binary data units', () => {
    expect(convert(1, 'data', 'KiB', 'B')).toBe(1024);
    expect(convert(1, 'data', 'KB', 'B')).toBe(1000);
    expect(convert(1, 'data', 'GB', 'MB')).toBe(1000);
    expect(convert(1, 'data', 'GiB', 'MiB')).toBe(1024);
    expect(convert(1, 'data', 'B', 'bit')).toBe(8);
  });
  it('converts temperature including negatives and absolute zero', () => {
    expect(convertFormatted(100, 'temperature', 'C', 'F')).toBe('212');
    expect(convertFormatted(32, 'temperature', 'F', 'C')).toBe('0');
    expect(convertFormatted(0, 'temperature', 'C', 'K')).toBe('273.15');
    expect(convertFormatted(-40, 'temperature', 'C', 'F')).toBe('-40');
    expect(convertFormatted(-273.15, 'temperature', 'C', 'K')).toBe('0');
    expect(() => convert(-300, 'temperature', 'C', 'K')).toThrow(/absolute zero/);
    expect(() => convert(-1, 'temperature', 'K', 'C')).toThrow(/absolute zero/);
  });
  it('round-trips every unit in every category', () => {
    for (const cat of CATEGORIES) {
      for (const a of cat.units) {
        for (const b of cat.units) {
          const there = convert(250, cat.id, a.id, b.id);
          const back = convert(there, cat.id, b.id, a.id);
          expect(back).toBeCloseTo(250, 6);
        }
      }
    }
  });
  it('rejects bad input', () => {
    expect(() => convert(NaN, 'length', 'm', 'km')).toThrow();
    expect(() => convert(Infinity, 'length', 'm', 'km')).toThrow();
    expect(() => convert(1, 'length', 'm', 'kg')).toThrow(/Unknown unit/);
  });
  it('handles zero and negatives for non-temperature', () => {
    expect(convert(0, 'length', 'km', 'm')).toBe(0);
    expect(convert(-2, 'length', 'km', 'm')).toBe(-2000);
  });
});
