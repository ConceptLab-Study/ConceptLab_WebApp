export type CellTone = 'default' | 'done' | 'active' | 'bad' | 'dim';

interface Props {
  items: readonly string[];
  /** Tone per index. Anything not listed is `default`. */
  tones?: Readonly<Record<number, CellTone>>;
  /** Short caption under a cell (for example a pointer name), by index. */
  pointers?: Readonly<Record<number, string>>;
  label?: string;
  emptyText?: string;
}

export const toneClass: Record<CellTone, string> = {
  default: 'border-slate-300 bg-slate-50 text-slate-900',
  done: 'border-brand-200 bg-brand-50 text-slate-900',
  active: 'border-brand-hover bg-brand-700 text-white',
  bad: 'border-rose-200 bg-rose-100 text-rose-800',
  dim: 'border-slate-200 bg-slate-50 text-slate-600',
};

/** Array and index visualizer: cells, indices, and pointers. It only draws what it is given. */
export function ArrayStrip({ items, tones = {}, pointers = {}, label = 'Array', emptyText = 'Empty input' }: Props) {
  if (items.length === 0) {
    return <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">{emptyText}</p>;
  }
  return (
    <ol tabIndex={0} aria-label={label} className="flex gap-1 overflow-x-auto pb-1">
      {items.map((item, i) => {
        const tone = tones[i] ?? 'default';
        return (
          <li key={i} className="flex min-w-9 shrink-0 flex-col items-center gap-0.5">
            <span
              aria-label={`${label} ${i}: ${item}`}
              className={`flex h-9 min-w-9 items-center justify-center rounded-md border px-1 font-mono text-lg transition-colors duration-150 motion-reduce:transition-none ${toneClass[tone]}`}
            >
              {item === ' ' ? '␣' : item}
            </span>
            <span className="text-xs tabular-nums text-slate-500">{i}</span>
            <span className="h-4 text-xs font-medium text-brand-text">{pointers[i] ?? ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
