import { useState } from 'react';
import {
  WIDTHS, changeWidth, compute, parseInteger, parseToBits, representations, toggleBit, valueRange,
  type Base, type Op, type Width,
} from '../solvers/programmer';
import { ErrorText, Field, ResultBox, fieldClass } from './shared';

const BASES: { base: Base; label: string }[] = [
  { base: 16, label: 'HEX' }, { base: 10, label: 'DEC' }, { base: 8, label: 'OCT' }, { base: 2, label: 'BIN' },
];
const OPS: { op: Op; label: string; unary?: boolean }[] = [
  { op: 'AND', label: 'AND' }, { op: 'OR', label: 'OR' }, { op: 'XOR', label: 'XOR' }, { op: 'NOT', label: 'NOT', unary: true },
  { op: 'SHL', label: '<<' }, { op: 'SHR', label: '>>' }, { op: 'SAR', label: '>>>' },
  { op: 'ADD', label: '+' }, { op: 'SUB', label: '−' }, { op: 'MUL', label: '×' }, { op: 'DIV', label: '÷' }, { op: 'MOD', label: 'mod' },
];

export function ProgrammerCalculator() {
  const [width, setWidth] = useState<Width>(32);
  const [signed, setSigned] = useState(true);
  const [bits, setBits] = useState(0n);
  const [editing, setEditing] = useState<{ base: Base; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [operand, setOperand] = useState('');
  const [operandBase, setOperandBase] = useState<Base>(10);
  const [last, setLast] = useState<{ label: string; bits: bigint; overflow: boolean } | null>(null);

  const reps = representations(bits, width, signed);
  const shown: Record<Base, string> = { 2: reps.bin, 8: reps.oct, 10: reps.dec, 16: reps.hex };

  const onType = (base: Base, text: string) => {
    setEditing({ base, text });
    if (text.trim() === '') { setBits(0n); setError(null); return; }
    try {
      setBits(parseToBits(text, base, width, signed));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid value');
    }
  };

  const onWidth = (w: Width) => { setBits(changeWidth(bits, width, w, signed)); setWidth(w); setEditing(null); setError(null); setLast(null); };
  const onSigned = (s: boolean) => { setSigned(s); setEditing(null); setError(null); setLast(null); };

  const run = (op: Op, label: string, unary?: boolean) => {
    try {
      let b: bigint | undefined;
      if (!unary) {
        if (operand.trim() === '') throw new Error('Enter the second value');
        const isShift = op === 'SHL' || op === 'SHR' || op === 'SAR';
        // a shift amount is a plain count, not a bit pattern
        b = isShift ? parseInteger(operand, operandBase) : parseToBits(operand, operandBase, width, signed);
      }
      const r = compute(op, bits, b, width, signed);
      setLast({ label, bits: r.bits, overflow: r.overflow });
      setError(null);
    } catch (e) {
      setLast(null);
      setError(e instanceof Error ? e.message : 'Could not compute');
    }
  };

  const { min, max } = valueRange(width, signed);
  const lastReps = last ? representations(last.bits, width, signed) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Width">
          <select className={fieldClass} value={width} onChange={(e) => onWidth(Number(e.target.value) as Width)}>
            {WIDTHS.map((w) => <option key={w} value={w}>{w}-bit</option>)}
          </select>
        </Field>
        <Field label="Interpretation">
          <select className={fieldClass} value={signed ? 'signed' : 'unsigned'} onChange={(e) => onSigned(e.target.value === 'signed')}>
            <option value="signed">Signed (two’s complement)</option>
            <option value="unsigned">Unsigned</option>
          </select>
        </Field>
      </div>
      <p className="text-xs text-slate-500">Range: {min.toString()} to {max.toString()}</p>

      <div className="space-y-2">
        {BASES.map(({ base, label }) => (
          <Field key={base} label={label}>
            <input
              className={`${fieldClass} font-mono`}
              value={editing?.base === base ? editing.text : shown[base]}
              onChange={(e) => onType(base, e.target.value)}
              onBlur={() => { setEditing(null); setError(null); }}
              spellCheck={false}
              autoComplete="off"
              aria-label={label}
            />
          </Field>
        ))}
      </div>
      <ErrorText message={error} />

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">Bits (tap to flip)</legend>
        <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
          {Array.from({ length: width }, (_, i) => width - 1 - i).map((index) => {
            const on = ((bits >> BigInt(index)) & 1n) === 1n;
            return (
              <button
                key={index}
                type="button"
                aria-pressed={on}
                aria-label={`Bit ${index}`}
                onClick={() => { setBits(toggleBit(bits, index, width)); setEditing(null); setError(null); }}
                className={`min-h-8 rounded border py-1 font-mono text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  on ? 'border-brand-hover bg-brand-700 text-white' : 'border-slate-300 bg-slate-50 text-slate-600'
                }`}
              >
                {on ? 1 : 0}
              </button>
            );
          })}
        </div>
      </fieldset>

      <section className="space-y-2" aria-label="Operations">
        <h3 className="text-sm font-medium text-slate-700">Operate on the value above</h3>
        <div className="flex gap-2">
          <input
            className={`${fieldClass} font-mono`}
            value={operand}
            onChange={(e) => setOperand(e.target.value)}
            placeholder="Second value"
            aria-label="Second value"
            spellCheck={false}
          />
          <select
            aria-label="Base of second value"
            className={`${fieldClass} w-24`}
            value={operandBase}
            onChange={(e) => setOperandBase(Number(e.target.value) as Base)}
          >
            {BASES.map((b) => <option key={b.base} value={b.base}>{b.label}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {OPS.map(({ op, label, unary }) => (
            <button
              key={op}
              type="button"
              onClick={() => run(op, label, unary)}
              aria-label={op}
              className="min-h-10 rounded-md border border-slate-300 bg-slate-100 px-2 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              {label}
            </button>
          ))}
        </div>
        {last && lastReps && (
          <ResultBox>
            <p className="text-sm text-slate-600">Result of {last.label}</p>
            <p className="font-mono text-sm break-all">HEX {lastReps.hex}  ·  DEC {lastReps.dec}</p>
            <p className="font-mono text-sm break-all">BIN {lastReps.bin}</p>
            {last.overflow && <p className="mt-1 text-sm font-medium text-amber-800">Overflow: the exact result did not fit, so the bits wrapped.</p>}
            <button
              type="button"
              onClick={() => { setBits(last.bits); setLast(null); setEditing(null); }}
              className="mt-2 rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-600"
            >
              Use as value
            </button>
          </ResultBox>
        )}
      </section>
    </div>
  );
}
