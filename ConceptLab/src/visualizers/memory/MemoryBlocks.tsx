import { colorFor } from '../../utils/format';

export interface MemoryBlock {
  size: number;
  free: number;
  allocations: readonly { proc: number; size: number }[];
}

interface Props {
  blocks: readonly MemoryBlock[];
  /** Process names, indexed like the allocations. */
  names: readonly string[];
  /** The block being looked at. */
  checking: number | null;
  /** The best block so far, or the chosen one. */
  candidate: number | null;
}

/** Memory blocks: one bar per block, drawn to scale, with each process's piece and the free rest. It only draws what it is given. */
export function MemoryBlocks({ blocks, names, checking, candidate }: Props) {
  const max = Math.max(...blocks.map((b) => b.size));
  return (
    <ol aria-label="Memory blocks" className="space-y-2">
      {blocks.map((b, i) => {
        const outline = i === checking ? 'ring-2 ring-slate-900' : i === candidate ? 'ring-2 ring-brand-600' : '';
        return (
          <li key={i} className="flex items-center gap-3" aria-label={`Block ${i + 1}: ${b.size} total, ${b.free} free`}>
            <span className="w-20 shrink-0 text-sm text-slate-700">Block {i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className={`flex h-9 overflow-hidden rounded-md border border-slate-300 bg-slate-50 ${outline}`} style={{ width: `${(b.size / max) * 100}%`, minWidth: '4.5rem' }}>
                {b.allocations.map((a, k) => (
                  <div
                    key={k}
                    className="flex min-w-0 items-center justify-center overflow-hidden border-r border-slate-50 text-xs font-medium text-white"
                    style={{ width: `${(a.size / b.size) * 100}%`, backgroundColor: colorFor(a.proc) }}
                    title={`${names[a.proc]}: ${a.size}`}
                  >
                    {names[a.proc]}
                  </div>
                ))}
                {b.free > 0 && (
                  <div className="flex min-w-0 flex-1 items-center justify-center text-xs text-slate-600" style={{ width: `${(b.free / b.size) * 100}%` }}>
                    free
                  </div>
                )}
              </div>
            </div>
            <span className="w-28 shrink-0 text-right font-mono text-xs tabular-nums text-slate-700">{b.free} / {b.size} free</span>
          </li>
        );
      })}
    </ol>
  );
}
