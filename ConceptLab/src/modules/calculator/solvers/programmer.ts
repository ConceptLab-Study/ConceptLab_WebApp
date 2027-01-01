/** Programmer calculator: fixed-width integer arithmetic on BigInt. */
export const WIDTHS = [8, 16, 32, 64] as const;
export type Width = (typeof WIDTHS)[number];
export type Base = 2 | 8 | 10 | 16;

export type Op =
  | 'AND' | 'OR' | 'XOR' | 'NOT'
  | 'SHL' | 'SHR' | 'SAR'
  | 'ADD' | 'SUB' | 'MUL' | 'DIV' | 'MOD';

export interface Representations {
  bin: string; // grouped in nibbles, padded to the width
  oct: string;
  dec: string; // interpreted per signed/unsigned
  hex: string; // padded to the width
  unsignedValue: bigint;
  signedValue: bigint;
}

export interface OpResult {
  bits: bigint; // unsigned bit pattern of the result
  overflow: boolean;
}

const maskFor = (w: Width) => (1n << BigInt(w)) - 1n;

export function valueRange(w: Width, signed: boolean): { min: bigint; max: bigint } {
  return signed
    ? { min: -(1n << BigInt(w - 1)), max: (1n << BigInt(w - 1)) - 1n }
    : { min: 0n, max: maskFor(w) };
}

/** Wrap any integer into the unsigned bit pattern for the width. */
export const toBits = (value: bigint, w: Width): bigint => value & maskFor(w);

/** Read a bit pattern as signed or unsigned. */
export function interpret(bits: bigint, w: Width, signed: boolean): bigint {
  return signed && bits >= 1n << BigInt(w - 1) ? bits - (1n << BigInt(w)) : bits;
}

const DIGITS: Record<Base, RegExp> = {
  2: /^[01]+$/,
  8: /^[0-7]+$/,
  10: /^[0-9]+$/,
  16: /^[0-9a-fA-F]+$/,
};
const PREFIX: Record<Base, string> = { 2: '0b', 8: '0o', 10: '', 16: '0x' };
const BASE_NAME: Record<Base, string> = { 2: 'binary', 8: 'octal', 10: 'decimal', 16: 'hexadecimal' };

/** Parse an integer in the given base. Accepts spaces, underscores and a matching 0b/0o/0x prefix. */
export function parseInteger(text: string, base: Base): bigint {
  let t = text.trim().replace(/[\s_]/g, '');
  if (t === '') throw new Error('Enter a value');
  const negative = t.startsWith('-');
  if (negative) t = t.slice(1);
  if (PREFIX[base] && t.toLowerCase().startsWith(PREFIX[base])) t = t.slice(2);
  if (!DIGITS[base].test(t)) throw new Error(`"${text.trim()}" is not a valid ${BASE_NAME[base]} number`);
  const value = BigInt(base === 10 ? t : PREFIX[base] + t);
  return negative ? -value : value;
}

/**
 * Parse text into a bit pattern for the width. Decimal and negative input are
 * range-checked against the signed/unsigned range; plain BIN/OCT/HEX input is
 * treated as a raw bit pattern.
 */
export function parseToBits(text: string, base: Base, w: Width, signed: boolean): bigint {
  const value = parseInteger(text, base);
  const asPattern = base !== 10 && value >= 0n;
  if (asPattern) {
    if (value > maskFor(w)) throw new Error(`Value does not fit in ${w} bits`);
    return value;
  }
  const { min, max } = valueRange(w, signed);
  if (value < min || value > max) {
    throw new Error(`Value is outside the ${w}-bit ${signed ? 'signed' : 'unsigned'} range (${min} to ${max})`);
  }
  return toBits(value, w);
}

export function representations(bits: bigint, w: Width, signed: boolean): Representations {
  const raw = bits.toString(2).padStart(w, '0');
  const bin = raw.match(/.{1,4}/g)!.join(' ');
  return {
    bin,
    oct: bits.toString(8),
    dec: interpret(bits, w, signed).toString(),
    hex: bits.toString(16).toUpperCase().padStart(w / 4, '0'),
    unsignedValue: bits,
    signedValue: interpret(bits, w, true),
  };
}

/** Flip one bit (index 0 is the least significant bit). */
export function toggleBit(bits: bigint, index: number, w: Width): bigint {
  if (!Number.isInteger(index) || index < 0 || index >= w) throw new Error('Bit index out of range');
  return bits ^ (1n << BigInt(index));
}

/** Keep the numeric value when the width changes; it wraps if it no longer fits. */
export function changeWidth(bits: bigint, from: Width, to: Width, signed: boolean): bigint {
  return toBits(interpret(bits, from, signed), to);
}

export function compute(op: Op, a: bigint, b: bigint | undefined, w: Width, signed: boolean): OpResult {
  const mask = maskFor(w);
  const needB = () => {
    if (b === undefined) throw new Error('This operation needs a second value');
    return b;
  };
  const { min, max } = valueRange(w, signed);
  const arith = (exact: bigint): OpResult => ({
    bits: toBits(exact, w),
    overflow: exact < min || exact > max,
  });
  const va = interpret(a, w, signed);

  switch (op) {
    case 'AND': return { bits: a & needB(), overflow: false };
    case 'OR': return { bits: a | needB(), overflow: false };
    case 'XOR': return { bits: a ^ needB(), overflow: false };
    case 'NOT': return { bits: ~a & mask, overflow: false };
    case 'SHL':
    case 'SHR':
    case 'SAR': {
      const raw = needB();
      if (raw < 0n) throw new Error('Shift amount cannot be negative');
      const amount = raw > BigInt(w) ? BigInt(w) : raw; // anything >= width shifts everything out
      if (op === 'SHL') return { bits: (a << amount) & mask, overflow: false };
      if (op === 'SHR') return { bits: a >> amount, overflow: false };
      return { bits: toBits(interpret(a, w, true) >> amount, w), overflow: false };
    }
    case 'ADD': return arith(va + interpret(needB(), w, signed));
    case 'SUB': return arith(va - interpret(needB(), w, signed));
    case 'MUL': return arith(va * interpret(needB(), w, signed));
    case 'DIV':
    case 'MOD': {
      const vb = interpret(needB(), w, signed);
      if (vb === 0n) throw new Error('Division by zero');
      return arith(op === 'DIV' ? va / vb : va % vb); // truncates toward zero
    }
  }
}
