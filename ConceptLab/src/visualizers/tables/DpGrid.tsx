type Cell = readonly [number, number];

interface Props {
  rowLabels: readonly string[];
  colLabels: readonly string[];
  /** null = not filled yet, Infinity = unreachable. */
  grid: readonly (readonly (number | null)[])[];
  cell: Cell | null;
  deps: readonly Cell[];
  path: readonly Cell[];
  rowHead?: string;
  label?: string;
}

const has = (list: readonly Cell[], r: number, c: number) => list.some(([a, b]) => a === r && b === c);

/** Dynamic-programming table. Fixed hex fills with dark text keep it readable in dark mode. It only draws what it is given. */
export function DpGrid({ rowLabels, colLabels, grid, cell, deps, path, rowHead = '', label = 'DP table' }: Props) {
  return (
    <div className="overflow-x-auto pb-1">
      <table aria-label={label} className="border-collapse text-sm">
        <thead>
          <tr>
            <th className="px-2 py-1 text-left text-xs font-medium text-slate-600">{rowHead}</th>
            {colLabels.map((c, j) => (
              <th key={j} scope="col" className="min-w-9 px-2 py-1 text-center font-mono font-medium text-slate-700">{c === ' ' ? '␣' : c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, i) => (
            <tr key={i}>
              <th scope="row" className="whitespace-nowrap px-2 py-1 text-left font-mono text-xs font-medium text-slate-700">{rowLabels[i] === ' ' ? '␣' : rowLabels[i]}</th>
              {row.map((v, j) => {
                const isCur = cell !== null && cell[0] === i && cell[1] === j;
                const isPath = has(path, i, j);
                const isDep = has(deps, i, j);
                // Fixed light fills need a fixed dark text colour: slate classes turn light in dark mode.
                const style = isCur ? { background: 'var(--viz-active)', borderColor: 'var(--viz-primary)', borderWidth: 2 }
                  : isPath ? { background: 'var(--viz-good)', borderColor: 'var(--viz-good-line)' }
                  : isDep ? { background: 'var(--viz-warn)', borderColor: 'var(--viz-warn-line)' }
                  : v === null ? { background: 'var(--viz-idle)', borderColor: 'var(--viz-grid)' }
                  : { background: 'var(--viz-idle-2)', borderColor: 'var(--viz-grid-2)' };
                const state = isCur ? 'current' : isPath ? 'path' : isDep ? 'source' : v === null ? 'empty' : 'filled';
                return (
                  <td key={j} data-testid="dp-cell" data-state={state} style={{ ...style, color: 'var(--viz-ink)' }}
                    className="min-w-9 border px-2 py-1.5 text-center font-mono"
                    aria-label={`${rowLabels[i] || 'start'}, ${colLabels[j] || 'start'}: ${v === null ? 'empty' : v === Infinity ? 'impossible' : v}`}>
                    {v === null ? '' : v === Infinity ? '∞' : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
