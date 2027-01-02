export interface FrameColumn {
  page: number;
  frames: readonly (number | null)[];
  outcome: 'hit' | 'fault';
  /** The frame that was hit or loaded. */
  slot: number;
  replaced: number | null;
}

interface Props {
  /** The whole reference string; later columns are drawn faded until they are handled. */
  refs: readonly number[];
  frameCount: number;
  /** One column per reference handled so far. */
  columns: readonly FrameColumn[];
  /** The reference being handled right now, if any. */
  current: number | null;
  /** The frame found or chosen for the current reference. */
  slot: number | null;
}

const cell = 'border border-slate-300 px-2 py-1.5 text-center font-mono';

/** Page-replacement table: one column per reference, one row per frame. It only draws what it is given. */
export function FrameTable({ refs, frameCount, columns, current, slot }: Props) {
  return (
    <div className="overflow-x-auto pb-1">
      <table aria-label="Frames" className="border-collapse text-sm">
        <thead>
          <tr>
            <th scope="row" className="pr-3 text-left text-xs font-medium text-slate-600">Reference</th>
            {refs.map((page, i) => (
              <th
                key={i}
                scope="col"
                className={`min-w-10 px-2 py-1.5 text-center font-mono ${i === current ? 'rounded-t-md bg-brand-700 text-white' : i < columns.length ? 'text-slate-900' : 'text-slate-400'}`}
              >
                {page}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: frameCount }, (_, f) => (
            <tr key={f}>
              <th scope="row" className="pr-3 text-left text-xs font-medium text-slate-600">Frame {f + 1}</th>
              {refs.map((_, i) => {
                const col = columns[i];
                if (!col) return <td key={i} className={`${cell} border-dashed border-slate-200 text-slate-300`}>{i === current && slot === f ? '←' : ''}</td>;
                const v = col.frames[f];
                const touched = col.slot === f;
                const tone = touched && col.outcome === 'fault' ? 'bg-rose-100 text-rose-800 border-rose-200' : touched ? 'bg-brand-50 text-slate-900 border-brand-200' : 'bg-slate-50 text-slate-900';
                return (
                  <td key={i} className={`${cell} ${tone}`} aria-label={`Frame ${f + 1} at reference ${i + 1}: ${v === null ? 'empty' : v}${touched ? (col.outcome === 'hit' ? ', hit' : ', loaded') : ''}`}>
                    {v === null ? '' : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="pr-3 pt-1 text-left text-xs font-medium text-slate-600">Result</th>
            {refs.map((_, i) => {
              const col = columns[i];
              return (
                <td key={i} className={`pt-1 text-center text-xs font-semibold ${col ? (col.outcome === 'hit' ? 'text-brand-text' : 'text-rose-800') : ''}`}>
                  {col ? (col.outcome === 'hit' ? 'Hit' : 'Fault') : ''}
                </td>
              );
            })}
          </tr>
          <tr>
            <th scope="row" className="pr-3 text-left text-xs font-medium text-slate-600">Replaced</th>
            {refs.map((_, i) => (
              <td key={i} className="text-center font-mono text-xs text-slate-600">{columns[i]?.replaced ?? ''}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
