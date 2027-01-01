import { useState, type ReactNode } from 'react';
import * as Z from '../solvers/complex';
import { solvePolynomial, solveSystem } from '../solvers/equations';
import { findRealRoots, type AngleMode } from '../solvers/scientific';
import { parseMatrix, parseNumberList } from '../solvers/parse';
import { formatNumber } from '../format';
import { ErrorText, Field, ResultBox, fieldClass } from './shared';

function useOutcome(compute: () => ReactNode | null): { out: ReactNode | null; error: string | null } {
  try { return { out: compute(), error: null }; }
  catch (e) { return { out: null, error: e instanceof Error ? e.message : 'Could not compute' }; }
}
function Outcome({ out, error }: { out: ReactNode | null; error: string | null }) {
  return (<>
    <ErrorText message={error} />
    {out && <ResultBox>{out}</ResultBox>}
  </>);
}
const sub = (i: number) => String(i).split('').map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');

/* ----------------------------------------------------------- complex numbers */

type ComplexOp = 'add' | 'sub' | 'mul' | 'div' | 'conj' | 'polar' | 'pow' | 'root' | 'exp' | 'ln' | 'recip';
const OPS: { id: ComplexOp; label: string; needsB: boolean; bLabel?: string }[] = [
  { id: 'add', label: 'A + B', needsB: true, bLabel: 'B' },
  { id: 'sub', label: 'A - B', needsB: true, bLabel: 'B' },
  { id: 'mul', label: 'A × B', needsB: true, bLabel: 'B' },
  { id: 'div', label: 'A ÷ B', needsB: true, bLabel: 'B' },
  { id: 'conj', label: 'Conjugate of A', needsB: false },
  { id: 'polar', label: 'Size and angle of A (polar form)', needsB: false },
  { id: 'recip', label: '1 / A', needsB: false },
  { id: 'pow', label: 'A to a whole-number power', needsB: true, bLabel: 'Power (a whole number)' },
  { id: 'root', label: 'All n-th roots of A', needsB: true, bLabel: 'n (1 to 12)' },
  { id: 'exp', label: 'e to the power A', needsB: false },
  { id: 'ln', label: 'Natural log of A (principal value)', needsB: false },
];

function realInteger(text: string, name: string): number {
  const z = Z.parseComplex(text, name);
  if (z.im !== 0 || !Number.isInteger(z.re)) throw new Error(`${name} must be a whole number`);
  return z.re;
}

export function ComplexCalculator() {
  const [a, setA] = useState('3+4i');
  const [b, setB] = useState('1-2i');
  const [op, setOp] = useState<ComplexOp>('mul');
  const info = OPS.find((o) => o.id === op)!;
  const r = useOutcome(() => {
    const A = Z.parseComplex(a, 'A');
    const show = (z: Z.Complex) => (<><p className="text-xl font-semibold tabular-nums">{Z.formatComplex(z)}</p><p className="text-sm text-slate-600">{Z.formatPolar(z)}</p></>);
    if (op === 'root') {
      const n = realInteger(b, 'n');
      return (<ul className="space-y-1">{Z.roots(A, n).map((z, i) => <li key={i} className="font-mono tabular-nums">z{sub(i + 1)} = {Z.formatComplex(z)}</li>)}</ul>);
    }
    if (op === 'polar') return (<><p className="font-mono">{Z.formatPolar(A)}</p><p className="text-sm text-slate-600">In the form r(cos θ + i sin θ), so {Z.formatComplex(A)} means r = √({formatNumber(A.re)}² + {formatNumber(A.im)}²).</p></>);
    if (op === 'conj') return show(Z.conj(A));
    if (op === 'recip') return show(Z.div(Z.C(1), A));
    if (op === 'exp') return show(Z.exp(A));
    if (op === 'ln') return show(Z.ln(A));
    if (op === 'pow') return show(Z.powInt(A, realInteger(b, 'The power')));
    const B = Z.parseComplex(b, 'B');
    return show(op === 'add' ? Z.add(A, B) : op === 'sub' ? Z.sub(A, B) : op === 'mul' ? Z.mul(A, B) : Z.div(A, B));
  });
  return (
    <div className="space-y-3">
      <Field label="Operation">
        <select className={fieldClass} value={op} onChange={(e) => setOp(e.target.value as ComplexOp)}>
          {OPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </Field>
      <Field label="A" hint="Write it like 3+4i, 2-i, 5i or 7"><input className={`${fieldClass} font-mono`} value={a} onChange={(e) => setA(e.target.value)} aria-label="A" /></Field>
      {info.needsB && <Field label={info.bLabel ?? 'B'}><input className={`${fieldClass} font-mono`} value={b} onChange={(e) => setB(e.target.value)} aria-label={info.bLabel ?? 'B'} /></Field>}
      <Outcome {...r} />
    </div>
  );
}

/* --------------------------------------------------------------- equations */

type EqTool = 'poly' | 'system' | 'numeric';

function Polynomial() {
  const [text, setText] = useState('1 -6 11 -6');
  const r = useOutcome(() => {
    const c = parseNumberList(text);
    if (c.length < 2) throw new Error('Enter at least 2 coefficients, highest power first');
    const s = solvePolynomial(c);
    return (<>
      <ul className="mb-2 list-disc space-y-0.5 pl-5 text-sm text-slate-700">{s.steps.map((t, i) => <li key={i}>{t}</li>)}</ul>
      <ul className="space-y-1">{s.roots.map((z, i) => <li key={i} className="font-mono tabular-nums">x{s.roots.length > 1 ? sub(i + 1) : ''} = {Z.formatComplex(z)}</li>)}</ul>
      {s.note && <p className="mt-1 text-sm text-slate-600">This is a {s.note}.</p>}
    </>);
  });
  return (<div className="space-y-2">
    <Field label="Coefficients, highest power first" hint="1 -6 11 -6 means x³ - 6x² + 11x - 6 = 0. Up to degree 3."><input className={`${fieldClass} font-mono`} value={text} onChange={(e) => setText(e.target.value)} inputMode="decimal" /></Field>
    <Outcome {...r} />
  </div>);
}

function LinearSystem() {
  const [text, setText] = useState('2 1 5\n1 -1 1');
  const r = useOutcome(() => {
    const m = parseMatrix(text);
    const res = solveSystem(m);
    if (res.kind === 'none') return <p>No solution: the equations contradict each other.</p>;
    if (res.kind === 'infinite') return <p>Infinitely many solutions: the equations are not independent (rank {res.rank} of {m.length}).</p>;
    return (<ul className="space-y-1">{res.x.map((v, i) => <li key={i} className="font-mono tabular-nums">x{sub(i + 1)} = {formatNumber(v)}</li>)}</ul>);
  });
  return (<div className="space-y-2">
    <Field label="One equation per line: the coefficients, then the number on the right" hint="2 1 5 means 2x₁ + 1x₂ = 5. Use 2 to 4 equations with as many unknowns."><textarea className={`${fieldClass} font-mono`} rows={3} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    <Outcome {...r} />
  </div>);
}

function NumericEquation() {
  const [eq, setEq] = useState('x^3 - 2x - 5 = 0');
  const [lo, setLo] = useState('-10');
  const [hi, setHi] = useState('10');
  const [mode, setMode] = useState<AngleMode>('RAD');
  const r = useOutcome(() => {
    const sides = eq.split('=');
    if (sides.length > 2) throw new Error('Use only one "=" sign');
    const l = Number(lo), h = Number(hi);
    if (lo.trim() === '' || hi.trim() === '' || !Number.isFinite(l) || !Number.isFinite(h)) throw new Error('Enter the search range as two numbers');
    const roots = findRealRoots(sides[0], sides.length === 2 ? sides[1] : '0', l, h, mode);
    if (roots.length === 0) return <p>No real solution found between {formatNumber(l)} and {formatNumber(h)}. Try a wider range.</p>;
    return (<ul className="space-y-1">{roots.map((x, i) => <li key={i} className="font-mono tabular-nums">x{roots.length > 1 ? sub(i + 1) : ''} = {formatNumber(x)}</li>)}</ul>);
  });
  return (<div className="space-y-2">
    <Field label="Equation in x" hint="For example x^2 = 2, sin(x) = x/2, e^x = 3x. Only real solutions are found."><input className={`${fieldClass} font-mono`} value={eq} onChange={(e) => setEq(e.target.value)} /></Field>
    <div className="grid grid-cols-3 gap-2">
      <Field label="Search from"><input className={`${fieldClass} font-mono`} value={lo} onChange={(e) => setLo(e.target.value)} inputMode="decimal" /></Field>
      <Field label="to"><input className={`${fieldClass} font-mono`} value={hi} onChange={(e) => setHi(e.target.value)} inputMode="decimal" /></Field>
      <Field label="Angles"><select className={fieldClass} value={mode} onChange={(e) => setMode(e.target.value as AngleMode)}><option value="RAD">Radians</option><option value="DEG">Degrees</option></select></Field>
    </div>
    <Outcome {...r} />
  </div>);
}

export function EquationSolver() {
  const [tool, setTool] = useState<EqTool>('poly');
  return (
    <div className="space-y-3">
      <Field label="Kind of equation">
        <select className={fieldClass} value={tool} onChange={(e) => setTool(e.target.value as EqTool)}>
          <option value="poly">Polynomial: linear, quadratic, cubic</option>
          <option value="system">System of linear equations</option>
          <option value="numeric">Any equation in x (numerical)</option>
        </select>
      </Field>
      {tool === 'poly' && <Polynomial />}
      {tool === 'system' && <LinearSystem />}
      {tool === 'numeric' && <NumericEquation />}
    </div>
  );
}
