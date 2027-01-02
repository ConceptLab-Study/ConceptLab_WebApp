import { toneClass, type CellTone } from './ArrayStrip';

export interface AlignedRow {
  label: string;
  items: readonly string[];
  tones?: Readonly<Record<number, CellTone>>;
  /** Short caption under a cell, by index. */
  pointers?: Readonly<Record<number, string>>;
  /** Empty columns before the first cell, so a row can line up under part of another row. */
  offset?: number;
  /** Show the index under each cell. */
  indices?: boolean;
}

/**
 * Several rows of cells that share one horizontal scroll area and the same column width, so a pattern
 * can be drawn exactly under the part of the text it is being compared with. It only draws what it is given.
 */
export function AlignedRows({ rows }: { rows: readonly AlignedRow[] }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="inline-flex min-w-full flex-col gap-3">
        {rows.map((row) => (
          <div key={row.label}>
            <p className="sticky left-0 mb-1 text-xs font-medium text-slate-600">{row.label}</p>
            <ol aria-label={`${row.label} cells`} className="flex gap-1">
              {Array.from({ length: row.offset ?? 0 }, (_, i) => <li key={`pad${i}`} aria-hidden="true" className="min-w-9 shrink-0" />)}
              {row.items.map((item, i) => (
                <li key={i} className="flex min-w-9 shrink-0 flex-col items-center gap-0.5">
                  <span
                    aria-label={`${row.label} ${i}: ${item === ' ' ? 'space' : item}`}
                    className={`flex h-9 min-w-9 items-center justify-center rounded-md border px-1 font-mono text-lg transition-colors duration-150 motion-reduce:transition-none ${toneClass[row.tones?.[i] ?? 'default']}`}
                  >
                    {item === ' ' ? '␣' : item}
                  </span>
                  {row.indices !== false && <span className="text-xs tabular-nums text-slate-500">{i}</span>}
                  <span className="h-4 text-xs font-medium text-brand-text">{row.pointers?.[i] ?? ''}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}
