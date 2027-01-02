export type BarTone = 'default' | 'active' | 'done' | 'marked' | 'dim';

interface Props {
  values: readonly number[];
  /** Tone per index. Anything not listed is `default`. */
  tones?: Readonly<Record<number, BarTone>>;
  /** Short caption under a bar (for example a pointer name), by index. */
  pointers?: Readonly<Record<number, string>>;
  label?: string;
  emptyText?: string;
}

const MAX_BAR_PX = 120;
const MIN_BAR_PX = 10;

const toneClass: Record<BarTone, string> = {
  default: 'bg-slate-500',
  active: 'bg-amber-500',
  done: 'bg-brand-600',
  marked: 'bg-indigo-500',
  dim: 'bg-slate-300',
};

/** Bar chart visualizer: one bar per value, with its number above and its index below. It only draws what it is given. */
export function BarChart({ values, tones = {}, pointers = {}, label = 'Bar', emptyText = 'Empty list' }: Props) {
  if (values.length === 0) {
    return <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">{emptyText}</p>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  // Bar height shows the order of the values; the number above each bar is the exact value.
  const heightFor = (v: number) => (span === 0 ? MAX_BAR_PX : Math.round(MIN_BAR_PX + ((v - min) / span) * (MAX_BAR_PX - MIN_BAR_PX)));

  return (
    <ol tabIndex={0} aria-label={`${label}s`} className="flex gap-1 overflow-x-auto pb-1">
      {values.map((v, i) => {
        const tone = tones[i] ?? 'default';
        return (
          <li key={i} aria-label={`${label} ${i}: ${v}`} className="flex min-w-9 flex-1 shrink-0 flex-col items-center">
            <div className="flex h-36 w-full flex-col items-center justify-end gap-0.5">
              <span className={`font-mono text-xs tabular-nums ${tone === 'active' ? 'font-bold text-slate-900' : 'text-slate-700'}`}>{v}</span>
              <div
                data-testid="bar"
                data-tone={tone}
                style={{ height: heightFor(v) }}
                className={`w-full rounded-t-sm transition-[height,background-color] duration-150 motion-reduce:transition-none ${toneClass[tone]}`}
              />
            </div>
            <span className="mt-0.5 text-xs tabular-nums text-slate-500">{i}</span>
            <span className="h-4 text-xs font-medium text-brand-text">{pointers[i] ?? ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
