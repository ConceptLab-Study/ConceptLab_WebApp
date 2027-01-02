import type { Mark, StatState } from '../../modules/statistics/descriptive/solver';
import { fmt } from '../../modules/statistics/descriptive/solver';

const TONE: Record<Mark['tone'], string> = { mean: 'var(--viz-primary)', median: 'var(--viz-amber)', q: 'var(--viz-violet)', fence: 'var(--viz-bad-line)', sd: 'var(--viz-axis)' };
const W = 640;
const PAD = 34;
const INK = 'var(--viz-ink)';
const cell = { background: 'var(--viz-idle-2)', color: INK, borderColor: 'var(--viz-grid-2)' } as const;
const th = 'px-3 py-1 text-center text-xs font-medium text-slate-700';

function domain(vals: readonly number[]): [number, number] {
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo || 1) * 0.06;
  return [lo - pad, hi + pad];
}

/** A dot plot with markers and an optional box plot (one variable), or a scatter plot (two). Fixed light panel and dark ink, so it reads the same in both themes. */
export function StatPlot({ state, label }: { state: StatState; label: string }) {
  const s = state;
  const scatter = s.y !== null;
  const xs = [...s.values, ...s.marks.filter((m) => m.axis !== 'y').map((m) => m.value), ...(s.box ? [s.box.low, s.box.high] : [])];
  const [x0, x1] = domain(xs);
  const px = (v: number) => PAD + ((v - x0) / (x1 - x0)) * (W - 2 * PAD);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => x0 + t * (x1 - x0));
  let body;
  let height: number;
  if (scatter) {
    height = 250;
    const [y0, y1] = domain([...s.y!, ...s.marks.filter((m) => m.axis === 'y').map((m) => m.value)]);
    const py = (v: number) => 210 - ((v - y0) / (y1 - y0)) * 190;
    body = (
      <>
        <line x1={PAD} y1={210} x2={W - PAD} y2={210} stroke="var(--viz-axis)" />
        <line x1={PAD} y1={20} x2={PAD} y2={210} stroke="var(--viz-axis)" />
        {ticks.map((t, i) => <text key={`x${i}`} x={px(t)} y={228} textAnchor="middle" fontSize={11} fill={INK}>{fmt(t)}</text>)}
        {[0, 0.5, 1].map((t, i) => <text key={`y${i}`} x={PAD - 6} y={py(y0 + t * (y1 - y0)) + 4} textAnchor="end" fontSize={11} fill={INK}>{fmt(y0 + t * (y1 - y0))}</text>)}
        {s.marks.map((m) => m.axis === 'y'
          ? <line key={m.label} x1={PAD} x2={W - PAD} y1={py(m.value)} y2={py(m.value)} stroke={TONE[m.tone]} strokeDasharray="5 4" strokeWidth={1.5} />
          : <line key={m.label} y1={20} y2={210} x1={px(m.value)} x2={px(m.value)} stroke={TONE[m.tone]} strokeDasharray="5 4" strokeWidth={1.5} />)}
        {s.values.map((v, i) => <circle key={i} data-testid="stat-dot" cx={px(v)} cy={py(s.y![i])} r={5} fill="var(--viz-ink-2)" stroke="var(--viz-surface)" />)}
      </>
    );
  } else {
    height = s.box ? 250 : 200;
    const base = height - 50;
    const seen = new Map<number, number>();
    const stack = s.values.map((v) => { const k = seen.get(v) ?? 0; seen.set(v, k + 1); return k; });
    const labelY = (i: number) => 12 + (i % 3) * 11;
    body = (
      <>
        <line x1={PAD} y1={base + 8} x2={W - PAD} y2={base + 8} stroke="var(--viz-axis)" />
        {ticks.map((t, i) => <text key={i} x={px(t)} y={base + 24} textAnchor="middle" fontSize={11} fill={INK}>{fmt(t)}</text>)}
        {s.marks.map((m, i) => (
          <g key={m.label}>
            <line x1={px(m.value)} x2={px(m.value)} y1={labelY(i) + 3} y2={base + 8} stroke={TONE[m.tone]} strokeDasharray="5 4" strokeWidth={1.5} />
            <text x={px(m.value)} y={labelY(i)} textAnchor="middle" fontSize={10} fontWeight={600} fill={TONE[m.tone]}>{m.label} {fmt(m.value)}</text>
          </g>
        ))}
        {s.box && (
          <g data-testid="stat-box">
            <line x1={px(s.box.whiskerLow)} x2={px(s.box.q1)} y1={78} y2={78} stroke={INK} strokeWidth={1.5} />
            <line x1={px(s.box.q3)} x2={px(s.box.whiskerHigh)} y1={78} y2={78} stroke={INK} strokeWidth={1.5} />
            <line x1={px(s.box.whiskerLow)} x2={px(s.box.whiskerLow)} y1={68} y2={88} stroke={INK} strokeWidth={1.5} />
            <line x1={px(s.box.whiskerHigh)} x2={px(s.box.whiskerHigh)} y1={68} y2={88} stroke={INK} strokeWidth={1.5} />
            <rect x={px(s.box.q1)} y={56} width={Math.max(2, px(s.box.q3) - px(s.box.q1))} height={44} fill="var(--viz-violet-soft)" stroke={INK} strokeWidth={1.5} />
            <line x1={px(s.box.med)} x2={px(s.box.med)} y1={56} y2={100} stroke="var(--viz-amber)" strokeWidth={3} />
            {s.box.outliers.map((o, i) => <circle key={i} data-testid="stat-outlier" cx={px(o)} cy={78} r={5} fill="var(--viz-bad)" stroke="var(--viz-bad-line)" strokeWidth={2} />)}
          </g>
        )}
        {s.values.map((v, i) => {
          const on = s.active.includes(i);
          return <circle key={i} data-testid="stat-dot" data-active={on} cx={px(v)} cy={base - stack[i] * 12} r={5} fill={on ? 'var(--viz-primary-2)' : 'var(--viz-ink-2)'} stroke={on ? 'var(--viz-primary)' : 'var(--viz-surface)'} strokeWidth={on ? 2 : 1} />;
        })}
      </>
    );
  }
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-md border border-slate-200 p-2" style={{ background: 'var(--viz-surface)' }}>
        <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${height}`} className="mx-auto block w-full" style={{ minWidth: 420, maxHeight: height }}>{body}</svg>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        {s.results.length > 0 && (
          <table aria-label="Results so far" className="border-collapse text-sm">
            <tbody>
              {s.results.map((r) => (
                <tr key={r.label} data-testid="stat-result"><th scope="row" style={cell} className="border px-3 py-1 text-left text-xs font-medium">{r.label}</th><td style={cell} className="border px-3 py-1 text-right font-mono">{r.value}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {s.table && (
          <div tabIndex={0} aria-label="Working table, scrollable" role="region" className="max-h-64 overflow-auto">
            <table aria-label="Working" className="border-collapse text-sm">
              <thead><tr>{s.table.headers.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {s.table.rows.map((row, i) => (
                  <tr key={i} data-testid="stat-row">{row.map((c, j) => <td key={j} style={cell} className="border px-3 py-1 text-right font-mono">{c}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
