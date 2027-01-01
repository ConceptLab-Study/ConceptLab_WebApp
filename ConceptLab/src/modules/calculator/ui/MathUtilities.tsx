import { Fragment, useState, type ReactNode } from 'react';
import {
  combinations, decreaseByPercent, factorize, gcdOf, increaseByPercent, isPrime, lcmOf,
  percentChange, percentOf, permutations, whatPercent,
} from '../solvers/numberTheory';
import { mean, median, mode, standardDeviation, variance } from '../solvers/stats';
import * as M from '../solvers/matrix';
import { parseMatrix, parseNumberList } from '../solvers/parse';
import { formatNumber } from '../format';
import { ErrorText, Field, ResultBox, fieldClass } from './shared';

type ToolId = 'gcdlcm' | 'prime' | 'combinatorics' | 'percent' | 'stats' | 'matrix';
const TOOLS: { id: ToolId; label: string }[] = [
  { id: 'gcdlcm', label: 'GCD and LCM' },
  { id: 'prime', label: 'Prime check and factors' },
  { id: 'combinatorics', label: 'Permutations and combinations' },
  { id: 'percent', label: 'Percentages' },
  { id: 'stats', label: 'Mean, median, mode, standard deviation' },
  { id: 'matrix', label: 'Matrices and determinants' },
];

/** Runs `compute` on every render; thrown Errors become the visible message. */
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

const wholeNumber = (text: string, name: string): number => {
  if (text.trim() === '') throw new Error(`Enter ${name}`);
  const n = Number(text);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number`);
  return n;
};
const numberOrThrow = (text: string, name: string): number => wholeNumber(text, name);

function GcdLcm() {
  const [text, setText] = useState('12, 18, 24');
  const r = useOutcome(() => {
    const v = parseNumberList(text);
    if (v.length < 2) throw new Error('Enter at least two whole numbers');
    return (<><p>GCD = <b>{gcdOf(v)}</b></p><p>LCM = <b>{lcmOf(v)}</b></p></>);
  });
  return (<div className="space-y-2">
    <Field label="Numbers" hint="Separate with commas or spaces"><input className={`${fieldClass} font-mono`} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    <Outcome {...r} />
  </div>);
}

function PrimeTool() {
  const [text, setText] = useState('360');
  const r = useOutcome(() => {
    const n = wholeNumber(text, 'a number');
    const prime = isPrime(n);
    if (n < 2) return <p>{n} is not prime and has no prime factorisation.</p>;
    const f = factorize(n);
    const expr = f.map((x) => (x.exponent > 1 ? `${x.prime}^${x.exponent}` : `${x.prime}`)).join(' × ');
    return (<><p>{n} is <b>{prime ? 'prime' : 'not prime'}</b>.</p><p className="font-mono">{n} = {expr}</p></>);
  });
  return (<div className="space-y-2">
    <Field label="Whole number"><input className={`${fieldClass} font-mono`} value={text} onChange={(e) => setText(e.target.value)} inputMode="numeric" /></Field>
    <Outcome {...r} />
  </div>);
}

function Combinatorics() {
  const [n, setN] = useState('10');
  const [k, setK] = useState('3');
  const r = useOutcome(() => {
    const nn = wholeNumber(n, 'n'), rr = wholeNumber(k, 'r');
    return (<><p>P({nn}, {rr}) = <b className="break-all">{permutations(nn, rr).toString()}</b></p>
      <p>C({nn}, {rr}) = <b className="break-all">{combinations(nn, rr).toString()}</b></p></>);
  });
  return (<div className="space-y-2">
    <div className="grid grid-cols-2 gap-2">
      <Field label="n"><input className={`${fieldClass} font-mono`} value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" /></Field>
      <Field label="r"><input className={`${fieldClass} font-mono`} value={k} onChange={(e) => setK(e.target.value)} inputMode="numeric" /></Field>
    </div>
    <Outcome {...r} />
  </div>);
}

type PercentMode = 'of' | 'what' | 'change' | 'up' | 'down';
function Percentages() {
  const [mode, setMode] = useState<PercentMode>('of');
  const [a, setA] = useState('15');
  const [b, setB] = useState('200');
  const labels: Record<PercentMode, [string, string, string]> = {
    of: ['What is X% of Y', 'X (%)', 'Y'],
    what: ['X is what percent of Y', 'X', 'Y'],
    change: ['Percent change from X to Y', 'X (old)', 'Y (new)'],
    up: ['Increase X by Y%', 'X', 'Y (%)'],
    down: ['Decrease X by Y%', 'X', 'Y (%)'],
  };
  const r = useOutcome(() => {
    const x = numberOrThrow(a, labels[mode][1]), y = numberOrThrow(b, labels[mode][2]);
    const text =
      mode === 'of' ? `${formatNumber(percentOf(x, y))}`
      : mode === 'what' ? `${formatNumber(whatPercent(x, y))}%`
      : mode === 'change' ? `${formatNumber(percentChange(x, y))}%`
      : mode === 'up' ? `${formatNumber(increaseByPercent(x, y))}`
      : `${formatNumber(decreaseByPercent(x, y))}`;
    return <p className="text-xl font-semibold tabular-nums">{text}</p>;
  });
  return (<div className="space-y-2">
    <Field label="Calculation">
      <select className={fieldClass} value={mode} onChange={(e) => setMode(e.target.value as PercentMode)}>
        {(Object.keys(labels) as PercentMode[]).map((m) => <option key={m} value={m}>{labels[m][0]}</option>)}
      </select>
    </Field>
    <div className="grid grid-cols-2 gap-2">
      <Field label={labels[mode][1]}><input className={`${fieldClass} font-mono`} value={a} onChange={(e) => setA(e.target.value)} inputMode="decimal" /></Field>
      <Field label={labels[mode][2]}><input className={`${fieldClass} font-mono`} value={b} onChange={(e) => setB(e.target.value)} inputMode="decimal" /></Field>
    </div>
    <Outcome {...r} />
  </div>);
}

function Statistics() {
  const [text, setText] = useState('2, 4, 4, 4, 5, 5, 7, 9');
  const r = useOutcome(() => {
    const v = parseNumberList(text);
    const modes = mode(v);
    const rows: [string, string][] = [
      ['Count', String(v.length)],
      ['Mean', formatNumber(mean(v))],
      ['Median', formatNumber(median(v))],
      ['Mode', modes.length ? modes.map((x) => formatNumber(x)).join(', ') : 'none'],
      ['Population std dev', formatNumber(standardDeviation(v))],
      ['Population variance', formatNumber(variance(v))],
      ['Sample std dev', v.length > 1 ? formatNumber(standardDeviation(v, 'sample')) : 'needs 2 or more numbers'],
    ];
    return (<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {rows.map(([k, val]) => (<Fragment key={k}><dt className="text-slate-600">{k}</dt><dd className="font-mono tabular-nums">{val}</dd></Fragment>))}
    </dl>);
  });
  return (<div className="space-y-2">
    <Field label="Numbers" hint="Separate with commas, spaces or new lines"><textarea className={`${fieldClass} font-mono`} rows={3} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    <Outcome {...r} />
  </div>);
}

function MatrixTable({ m }: { m: M.Matrix }) {
  return (
    <div className="overflow-x-auto">
      <table className="font-mono tabular-nums">
        <tbody>{m.map((row, i) => (<tr key={i}>{row.map((v, j) => <td key={j} className="px-2 py-0.5 text-right">{formatNumber(v)}</td>)}</tr>))}</tbody>
      </table>
    </div>
  );
}

type MatrixOp = 'det' | 'transpose' | 'inverse' | 'add' | 'multiply';
function Matrices() {
  const [a, setA] = useState('1 2\n3 4');
  const [b, setB] = useState('5 6\n7 8');
  const [op, setOp] = useState<MatrixOp>('det');
  const needsB = op === 'add' || op === 'multiply';
  const r = useOutcome(() => {
    const A = parseMatrix(a);
    if (op === 'det') return <p>det(A) = <b>{formatNumber(M.determinant(A))}</b></p>;
    if (op === 'transpose') return <MatrixTable m={M.transpose(A)} />;
    if (op === 'inverse') return <MatrixTable m={M.inverse(A)} />;
    const B = parseMatrix(b);
    return <MatrixTable m={op === 'add' ? M.add(A, B) : M.multiply(A, B)} />;
  });
  return (<div className="space-y-2">
    <Field label="Operation">
      <select className={fieldClass} value={op} onChange={(e) => setOp(e.target.value as MatrixOp)}>
        <option value="det">Determinant of A</option>
        <option value="transpose">Transpose of A</option>
        <option value="inverse">Inverse of A</option>
        <option value="add">A + B</option>
        <option value="multiply">A × B</option>
      </select>
    </Field>
    <Field label="Matrix A" hint="One row per line; separate entries with spaces or commas"><textarea className={`${fieldClass} font-mono`} rows={3} value={a} onChange={(e) => setA(e.target.value)} /></Field>
    {needsB && <Field label="Matrix B"><textarea className={`${fieldClass} font-mono`} rows={3} value={b} onChange={(e) => setB(e.target.value)} /></Field>}
    <Outcome {...r} />
  </div>);
}

export function MathUtilities() {
  const [tool, setTool] = useState<ToolId>('gcdlcm');
  return (
    <div className="space-y-3">
      <Field label="Tool">
        <select className={fieldClass} value={tool} onChange={(e) => setTool(e.target.value as ToolId)}>
          {TOOLS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </Field>
      {tool === 'gcdlcm' && <GcdLcm />}
      {tool === 'prime' && <PrimeTool />}
      {tool === 'combinatorics' && <Combinatorics />}
      {tool === 'percent' && <Percentages />}
      {tool === 'stats' && <Statistics />}
      {tool === 'matrix' && <Matrices />}
    </div>
  );
}
