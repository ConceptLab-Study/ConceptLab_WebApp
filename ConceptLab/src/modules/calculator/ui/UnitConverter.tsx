import { useState } from 'react';
import { CATEGORIES, convert, getCategory, type CategoryId } from '../solvers/units';
import { formatNumber } from '../format';
import { ErrorText, Field, ResultBox, fieldClass } from './shared';

export function UnitConverter() {
  const [category, setCategory] = useState<CategoryId>('length');
  const cat = getCategory(category);
  const [from, setFrom] = useState(cat.units[0].id);
  const [to, setTo] = useState(cat.units[2]?.id ?? cat.units[1].id);
  const [text, setText] = useState('1');

  const onCategory = (id: CategoryId) => {
    const c = getCategory(id);
    setCategory(id);
    setFrom(c.units[0].id);
    setTo(c.units[1].id);
  };

  let output = '';
  let error: string | null = null;
  const parsed = text.trim() === '' ? NaN : Number(text);
  if (text.trim() === '') error = 'Enter a value';
  else if (!Number.isFinite(parsed)) error = `"${text.trim()}" is not a number`;
  else {
    try { output = formatNumber(convert(parsed, category, from, to)); }
    catch (e) { error = e instanceof Error ? e.message : 'Could not convert'; }
  }

  return (
    <div className="space-y-3">
      <Field label="Quantity">
        <select className={fieldClass} value={category} onChange={(e) => onCategory(e.target.value as CategoryId)}>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </Field>
      <Field label="Value">
        <input className={`${fieldClass} font-mono`} value={text} onChange={(e) => setText(e.target.value)} inputMode="decimal" aria-label="Value to convert" />
      </Field>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <Field label="From">
          <select className={fieldClass} value={from} onChange={(e) => setFrom(e.target.value)}>
            {cat.units.map((u) => <option key={u.id} value={u.id}>{u.id} – {u.label}</option>)}
          </select>
        </Field>
        <button
          type="button"
          aria-label="Swap units"
          onClick={() => { setFrom(to); setTo(from); }}
          className="mb-0.5 min-h-10 rounded-md border border-slate-300 bg-slate-100 px-3 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          ⇄
        </button>
        <Field label="To">
          <select className={fieldClass} value={to} onChange={(e) => setTo(e.target.value)}>
            {cat.units.map((u) => <option key={u.id} value={u.id}>{u.id} – {u.label}</option>)}
          </select>
        </Field>
      </div>
      <ErrorText message={error} />
      {!error && (
        <ResultBox>
          <p className="text-sm text-slate-600">{formatNumber(parsed)} {from} =</p>
          <p className="text-2xl font-semibold tabular-nums break-all">{output} {to}</p>
        </ResultBox>
      )}
    </div>
  );
}
