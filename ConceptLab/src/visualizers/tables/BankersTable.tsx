interface Props {
  processes: readonly string[];
  resources: readonly string[];
  alloc: readonly (readonly number[])[];
  max: readonly (readonly number[])[];
  need: readonly (readonly number[])[];
  finish: readonly boolean[];
  current: number | null;
  /** Resource columns that are short for the current process. */
  short: readonly number[];
  order: readonly number[];
}

const th = 'px-2 py-1 text-center font-mono text-xs font-medium text-slate-700';

/** Allocation, Max and Need per process, with the process being tried highlighted. Fixed fills and dark text work in both themes. */
export function BankersTable({ processes, resources, alloc, max, need, finish, current, short, order }: Props) {
  const group = (name: string, rows: readonly (readonly number[])[], i: number, flagShort = false) =>
    resources.map((_, j) => {
      const bad = flagShort && i === current && short.includes(j);
      const style = bad ? { background: 'var(--viz-bad)', color: 'var(--viz-bad-ink)', borderColor: 'var(--viz-bad-line)' } : i === current ? { background: 'var(--viz-active)', color: 'var(--viz-ink)', borderColor: 'var(--viz-primary)' } : finish[i] ? { background: 'var(--viz-grid)', color: 'var(--viz-ink-2)', borderColor: 'var(--viz-grid-2)' } : { background: 'var(--viz-idle-2)', color: 'var(--viz-ink)', borderColor: 'var(--viz-grid-2)' };
      return <td key={`${name}${j}`} style={style} aria-label={`${processes[i]} ${name} ${resources[j]}: ${rows[i][j]}`} className="min-w-8 border px-2 py-1 text-center font-mono">{rows[i][j]}</td>;
    });
  return (
    <div className="overflow-x-auto pb-1">
      <table aria-label="Banker's table" className="border-collapse text-sm">
        <thead>
          <tr>
            <th rowSpan={2} className="px-2 text-left text-xs font-medium text-slate-600">Process</th>
            <th colSpan={resources.length} className="border-l border-slate-300 px-2 text-xs font-medium text-slate-700">Allocation</th>
            <th colSpan={resources.length} className="border-l border-slate-300 px-2 text-xs font-medium text-slate-700">Max</th>
            <th colSpan={resources.length} className="border-l border-slate-300 px-2 text-xs font-medium text-slate-700">Need</th>
            <th rowSpan={2} className="border-l border-slate-300 px-2 text-xs font-medium text-slate-700">State</th>
          </tr>
          <tr>
            {[0, 1, 2].flatMap((g) => resources.map((r) => <th key={`${g}${r}`} className={th}>{r}</th>))}
          </tr>
        </thead>
        <tbody>
          {processes.map((p, i) => (
            <tr key={p} data-testid="banker-row" data-state={i === current ? 'current' : finish[i] ? 'finished' : 'waiting'}>
              <th scope="row" className="px-2 py-1 text-left font-mono text-xs font-medium text-slate-800">{p}</th>
              {group('Allocation', alloc, i)}
              {group('Max', max, i)}
              {group('Need', need, i, true)}
              <td className="px-2 py-1 text-xs text-slate-700">{finish[i] ? `finished #${order.indexOf(i) + 1}` : i === current ? 'trying' : 'waiting'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
