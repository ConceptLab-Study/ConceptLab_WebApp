import type { ReactNode } from 'react';

export const fieldClass =
  'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder:text-slate-400 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600';

type KeyVariant = 'digit' | 'fn' | 'op' | 'primary' | 'danger';
const keyStyles: Record<KeyVariant, string> = {
  digit: 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-100',
  fn: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 text-sm',
  op: 'bg-slate-200 text-slate-900 border-slate-300 hover:bg-slate-300',
  primary: 'bg-brand-700 text-white border-brand-hover hover:bg-brand-hover',
  danger: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100',
};

export function Key(props: {
  children: ReactNode;
  onClick: () => void;
  variant?: KeyVariant;
  label?: string;
  className?: string;
}) {
  const { children, onClick, variant = 'digit', label, className = '' } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`min-h-11 rounded-md border px-1 py-2 font-medium tabular-nums transition-colors active:translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${keyStyles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field(props: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">{props.label}</span>
        {props.children}
      </label>
      {props.hint && <span className="mt-1 block text-xs text-slate-500">{props.hint}</span>}
    </div>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {message}
    </p>
  );
}

export function ResultBox({ children }: { children: ReactNode }) {
  return (
    <div aria-live="polite" className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-slate-900">
      {children}
    </div>
  );
}

/** localStorage that never throws (private mode, disabled storage, SSR). */
export const safeStorage = {
  get(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string): void {
    try { window.localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  },
};
