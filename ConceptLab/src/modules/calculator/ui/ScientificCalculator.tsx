import { useEffect, useRef, useState } from 'react';
import {
  applyCalculation, createScientificState, type AngleMode, type HistoryEntry, type ScientificState,
} from '../solvers/scientific';
import { ErrorText, Key, safeStorage, fieldClass } from './shared';

const HISTORY_KEY = 'conceptlab:calculator:history';

function loadState(): ScientificState {
  const base = createScientificState('DEG');
  const raw = safeStorage.get(HISTORY_KEY);
  if (!raw) return base;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return base;
    const history = (parsed as HistoryEntry[]).filter(
      (h) => typeof h?.expression === 'string' && typeof h?.text === 'string' && typeof h?.value === 'number',
    );
    return { ...base, history, ans: history[0]?.value ?? 0 };
  } catch {
    return base;
  }
}

// [label shown, text inserted, optional accessible name]
type KeyDef = [string, string, string?];
const FN_KEYS: KeyDef[] = [
  ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['π', 'π', 'pi'],
  ['asin', 'asin('], ['acos', 'acos('], ['atan', 'atan('], ['e', 'e', 'Euler’s number'],
  ['sinh', 'sinh('], ['cosh', 'cosh('], ['tanh', 'tanh('], ['Ans', 'ans', 'Ans (previous answer)'],
  ['log', 'log(', 'Log base 10'], ['ln', 'ln(', 'ln (natural log)'], ['√', '√(', 'Square root'], ['x²', '^2', 'x² (square)'],
  ['xʸ', '^', 'xʸ (power)'], ['n!', '!', 'n! (factorial)'], ['|x|', 'abs(', '|x| (absolute value)'], ['mod', ' mod ', 'mod (modulo)'],
];

export function ScientificCalculator() {
  const [state, setState] = useState<ScientificState>(loadState);
  const [expr, setExpr] = useState('');
  const [resultText, setResultText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);

  useEffect(() => {
    safeStorage.set(HISTORY_KEY, JSON.stringify(state.history));
  }, [state.history]);

  useEffect(() => {
    if (caretRef.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(caretRef.current, caretRef.current);
      caretRef.current = null;
    }
  });

  const insert = (text: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? expr.length;
    const end = el?.selectionEnd ?? expr.length;
    setExpr(expr.slice(0, start) + text + expr.slice(end));
    caretRef.current = start + text.length;
    setError(null);
    el?.focus();
  };

  /** "×10ⁿ": 2 then ×10ⁿ then 3 gives 2E3, which means 2 × 10³ = 2000. With no number before it, a 1 is added so the E is not read as the constant e. */
  const insertPower = () => {
    const el = inputRef.current;
    const before = expr.slice(0, el?.selectionStart ?? expr.length);
    insert(/[0-9.]$/.test(before) ? 'E' : /\)$/.test(before) ? '×1E' : '1E');
  };

  const backspace = () => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? expr.length;
    const end = el?.selectionEnd ?? expr.length;
    if (start !== end) return insert('');
    if (start === 0) return;
    setExpr(expr.slice(0, start - 1) + expr.slice(end));
    caretRef.current = start - 1;
    el?.focus();
  };

  const calculate = () => {
    const { state: next, result } = applyCalculation(state, expr);
    if (result.ok) {
      setState(next);
      setResultText(result.text);
      setError(null);
    } else {
      setError(result.error);
    }
  };

  const clear = () => { setExpr(''); setResultText(''); setError(null); inputRef.current?.focus(); };
  const setMode = (m: AngleMode) => setState((s) => ({ ...s, angleMode: m }));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div role="group" aria-label="Angle mode" className="inline-flex overflow-hidden rounded-md border border-slate-300">
          {(['DEG', 'RAD'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={state.angleMode === m}
              onClick={() => setMode(m)}
              className={`px-3 py-1 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                state.angleMode === m ? 'bg-brand-700 text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setState((s) => ({ ...s, history: [] }))}
          className="text-sm text-slate-600 underline-offset-2 hover:underline disabled:opacity-40"
          disabled={state.history.length === 0}
        >
          Clear history
        </button>
      </div>

      <input
        ref={inputRef}
        value={expr}
        onChange={(e) => { setExpr(e.target.value); setError(null); }}
        onKeyDown={(e) => { if (e.key === 'Enter') calculate(); }}
        placeholder="Type or tap an expression"
        aria-label="Expression"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        className={`${fieldClass} font-mono text-lg`}
      />
      <div aria-live="polite" className="min-h-9 text-right text-3xl font-semibold tabular-nums text-slate-900">
        {resultText}
      </div>
      <ErrorText message={error} />

      <div className="grid grid-cols-4 gap-1.5">
        {FN_KEYS.map(([label, text, name]) => (
          <Key key={label} variant="fn" label={name} onClick={() => insert(text)}>{label}</Key>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        <Key variant="danger" onClick={clear} label="AC (all clear)">AC</Key>
        <Key variant="op" onClick={backspace} label="Backspace">⌫</Key>
        <Key variant="op" onClick={() => insert('(')}>(</Key>
        <Key variant="op" onClick={() => insert(')')}>)</Key>
        {['7', '8', '9'].map((d) => <Key key={d} onClick={() => insert(d)}>{d}</Key>)}
        <Key variant="op" onClick={() => insert('÷')} label="Divide">÷</Key>
        {['4', '5', '6'].map((d) => <Key key={d} onClick={() => insert(d)}>{d}</Key>)}
        <Key variant="op" onClick={() => insert('×')} label="Multiply">×</Key>
        {['1', '2', '3'].map((d) => <Key key={d} onClick={() => insert(d)}>{d}</Key>)}
        <Key variant="op" onClick={() => insert('−')} label="Subtract">−</Key>
        <Key onClick={() => insert('0')}>0</Key>
        <Key onClick={() => insert('.')} label="Decimal point">.</Key>
        <Key variant="op" onClick={insertPower} label="×10ⁿ (times ten to the power)">×10ⁿ</Key>
        <Key variant="op" onClick={() => insert('+')}>+</Key>
        <Key variant="primary" className="col-span-4" onClick={calculate} label="Calculate">=</Key>
      </div>
      <p className="text-xs text-slate-600">×10ⁿ: type a number, press ×10ⁿ, then the power. 2 ×10ⁿ 3 shows as 2E3 and means 2 × 10³ = 2000.</p>

      {state.history.length > 0 && (
        <section aria-label="History">
          <h3 className="mb-1 text-sm font-medium text-slate-700">History</h3>
          <ul tabIndex={0} className="max-h-40 divide-y divide-slate-200 overflow-y-auto rounded-md border border-slate-200">
            {state.history.map((h, i) => (
              <li key={`${i}-${h.expression}`}>
                <button
                  type="button"
                  onClick={() => { setExpr(h.expression); setResultText(h.text); setError(null); }}
                  className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
                >
                  <span className="truncate font-mono text-sm text-slate-700">{h.expression}</span>
                  <span className="shrink-0 font-semibold tabular-nums">= {h.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
