import type { Slot } from '../../modules/algorithms/hashing/solver';

interface Props {
  slots: readonly Slot[];
  chains: readonly (readonly number[])[];
  current: number | null;
  probes: readonly number[];
  /** Key that was just placed or removed, if any, to mark in its slot. */
  mark?: 'inserted' | 'found' | 'deleted' | 'duplicate' | 'missing' | 'full' | null;
  label?: string;
}

/** A hash table drawn as a column of slots (open addressing) or buckets with lists (chaining). Fixed colours keep it readable in both themes. */
export function HashTable({ slots, chains, current, probes, mark = null, label = 'Hash table' }: Props) {
  const chaining = chains.length > 0;
  const n = chaining ? chains.length : slots.length;
  const fill = (i: number) => {
    if (i === current) return { background: 'var(--viz-active)', borderColor: 'var(--viz-primary)', borderWidth: 2 };
    if (probes.includes(i)) return { background: 'var(--viz-warn)', borderColor: 'var(--viz-warn-line)' };
    return { background: 'var(--viz-idle-2)', borderColor: 'var(--viz-grid-2)' };
  };
  const text = { color: 'var(--viz-ink)' } as const;
  return (
    <ol aria-label={label} className="space-y-1">
      {Array.from({ length: n }, (_, i) => {
        const state = i === current ? 'current' : probes.includes(i) ? 'probed' : 'idle';
        return (
          <li key={i} data-testid="hash-slot" data-state={state} className="flex items-center gap-2">
            <span className="w-6 text-right font-mono text-xs text-slate-600">{i}</span>
            {chaining ? (
              <div className="flex min-h-9 flex-wrap items-center gap-1">
                {chains[i].length === 0 && <span style={{ ...fill(i), ...text }} className="rounded-md border px-3 py-1 font-mono text-sm">empty</span>}
                {chains[i].map((k, j) => (
                  <span key={j} className="flex items-center gap-1">
                    {j > 0 && <span aria-hidden className="text-slate-500">→</span>}
                    <span style={{ ...fill(i), ...text }} className="min-w-9 rounded-md border px-2 py-1 text-center font-mono">{k}</span>
                  </span>
                ))}
              </div>
            ) : (
              <span style={{ ...fill(i), ...text }} aria-label={`Slot ${i}: ${slots[i] === null ? 'empty' : slots[i] === 'deleted' ? 'deleted' : slots[i]}`}
                className="min-h-9 min-w-20 rounded-md border px-3 py-1 text-center font-mono">
                {slots[i] === null ? '' : slots[i] === 'deleted' ? 'deleted' : slots[i]}
              </span>
            )}
            {i === current && mark && <span className="text-xs text-slate-700">{mark === 'inserted' ? '← placed' : mark === 'found' ? '← found' : mark === 'deleted' ? '← removed' : ''}</span>}
          </li>
        );
      })}
    </ol>
  );
}
