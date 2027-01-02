import type { Plot, VizState } from '../../modules/statistics/shared/viz';
import { fmt } from '../../modules/statistics/shared/viz';
import { ContourPlot, FnPlot, VectorPlot } from './MathPlots';

const W = 640;
const PAD = 40;
const INK = 'var(--viz-ink)';
const cell = { background: 'var(--viz-idle-2)', color: INK, borderColor: 'var(--viz-grid-2)' } as const;
const hi = { background: 'var(--viz-active)', color: INK, borderColor: 'var(--viz-primary)' } as const;
const th = 'px-3 py-1 text-center text-xs font-medium text-slate-700';
const TONE = { a: 'var(--viz-primary)', b: 'var(--viz-amber)', c: 'var(--viz-bad-line)' } as const;

const span = (vals: readonly number[], padFrac = 0.05): [number, number] => {
  const lo = Math.min(...vals), hiV = Math.max(...vals);
  const p = (hiV - lo || 1) * padFrac;
  return [lo - p, hiV + p];
};
const ticks = (lo: number, hiV: number, n = 5) => Array.from({ length: n }, (_, i) => lo + ((hiV - lo) * i) / (n - 1));

function Curve({ p }: { p: Extract<Plot, { kind: 'curve' }> }) {
  const [x0, x1] = span(p.xs, 0);
  const ymax = Math.max(...p.ys, ...(p.extra?.ys ?? [])) * 1.1 || 1;
  const H = 230, base = 190;
  const px = (v: number) => PAD + ((v - x0) / (x1 - x0)) * (W - 2 * PAD);
  const py = (v: number) => base - (v / ymax) * 160;
  const path = (xs: readonly number[], ys: readonly number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)},${py(ys[i]).toFixed(1)}`).join('');
  const area = (from: number, to: number) => {
    const pts = p.xs.map((x, i) => [x, p.ys[i]] as const).filter(([x]) => x >= from && x <= to);
    if (pts.length < 2) return '';
    return `M${px(pts[0][0]).toFixed(1)},${base}` + pts.map(([x, y]) => `L${px(x).toFixed(1)},${py(y).toFixed(1)}`).join('') + `L${px(pts[pts.length - 1][0]).toFixed(1)},${base}Z`;
  };
  return (
    <svg role="img" aria-label="Distribution curve" viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      {(p.shade ?? []).map((s, i) => <path key={i} data-testid="shade" d={area(s.from, s.to)} fill="var(--viz-bad-soft)" stroke="none" opacity={0.8} />)}
      <line x1={PAD} y1={base} x2={W - PAD} y2={base} stroke="var(--viz-axis)" />
      {ticks(x0, x1).map((t, i) => <text key={i} x={px(t)} y={base + 16} textAnchor="middle" fontSize={11} fill={INK}>{fmt(t)}</text>)}
      {p.extra && <path d={path(p.extra.xs, p.extra.ys)} fill="none" stroke="var(--viz-amber)" strokeWidth={2} strokeDasharray="6 4" />}
      <path d={path(p.xs, p.ys)} fill="none" stroke="var(--viz-primary)" strokeWidth={2.5} />
      {(p.markers ?? []).map((m, i) => (
        <g key={i}>
          <line x1={px(m.x)} x2={px(m.x)} y1={18 + (i % 2) * 11} y2={base} stroke={TONE[m.tone ?? 'a']} strokeWidth={1.5} strokeDasharray="5 4" />
          <text x={px(m.x)} y={14 + (i % 2) * 11} textAnchor="middle" fontSize={10} fontWeight={600} fill={TONE[m.tone ?? 'a']}>{m.label}</text>
        </g>
      ))}
    </svg>
  );
}

function Bars({ p }: { p: Extract<Plot, { kind: 'bars' }> }) {
  const n = p.values.length;
  const ymax = Math.max(...p.values, ...(p.extra ?? [])) * 1.1 || 1;
  const H = 230, base = 185;
  const bw = Math.min(40, (W - 2 * PAD) / n - 4);
  const px = (i: number) => PAD + ((i + 0.5) * (W - 2 * PAD)) / n;
  const py = (v: number) => base - (v / ymax) * 155;
  const every = Math.max(1, Math.ceil(n / 14));
  return (
    <svg role="img" aria-label="Bar chart" viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      <line x1={PAD} y1={base} x2={W - PAD} y2={base} stroke="var(--viz-axis)" />
      {p.values.map((v, i) => {
        const on = p.highlight?.includes(i);
        return (
          <g key={i}>
            <rect data-testid="bar" data-on={on ? 'true' : 'false'} x={px(i) - bw / 2} y={py(v)} width={bw} height={Math.max(0, base - py(v))} fill={on ? 'var(--viz-primary-2)' : 'var(--viz-idle-line)'} stroke={on ? 'var(--viz-primary)' : 'var(--viz-muted)'} />
            {n <= 16 && <text x={px(i)} y={py(v) - 4} textAnchor="middle" fontSize={10} fill={INK}>{fmt(v)}</text>}
            {i % every === 0 && <text x={px(i)} y={base + 15} textAnchor="middle" fontSize={11} fill={INK}>{p.labels[i]}</text>}
          </g>
        );
      })}
      {p.extra && <path d={p.extra.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join('')} fill="none" stroke="var(--viz-amber)" strokeWidth={2} strokeDasharray="6 4" />}
    </svg>
  );
}

function Scatter({ p }: { p: Extract<Plot, { kind: 'scatter' }> }) {
  const [x0, x1] = span(p.x), [y0, y1] = span(p.y);
  const H = 250;
  const px = (v: number) => PAD + ((v - x0) / (x1 - x0)) * (W - 2 * PAD);
  const py = (v: number) => 210 - ((v - y0) / (y1 - y0)) * 190;
  const fit = (x: number) => (p.line ? p.line.a + p.line.b * x : 0);
  return (
    <svg role="img" aria-label="Scatter plot" viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      <line x1={PAD} y1={210} x2={W - PAD} y2={210} stroke="var(--viz-axis)" /><line x1={PAD} y1={20} x2={PAD} y2={210} stroke="var(--viz-axis)" />
      {ticks(x0, x1).map((t, i) => <text key={i} x={px(t)} y={228} textAnchor="middle" fontSize={11} fill={INK}>{fmt(t)}</text>)}
      {[0, 0.5, 1].map((t, i) => <text key={i} x={PAD - 6} y={py(y0 + t * (y1 - y0)) + 4} textAnchor="end" fontSize={11} fill={INK}>{fmt(y0 + t * (y1 - y0))}</text>)}
      {p.line && <line data-testid="fit-line" x1={px(x0)} y1={py(fit(x0))} x2={px(x1)} y2={py(fit(x1))} stroke="var(--viz-primary)" strokeWidth={2.5} />}
      {p.residuals && p.line && p.x.map((x, i) => <line key={i} x1={px(x)} x2={px(x)} y1={py(p.y[i])} y2={py(fit(x))} stroke="var(--viz-bad-line)" strokeWidth={1.5} />)}
      {p.x.map((x, i) => <circle key={i} data-testid="point" cx={px(x)} cy={py(p.y[i])} r={5} fill={p.highlight?.includes(i) ? 'var(--viz-primary-2)' : 'var(--viz-ink-2)'} stroke="var(--viz-surface)" />)}
    </svg>
  );
}

function Graph({ p }: { p: Extract<Plot, { kind: 'graph' }> }) {
  const H = Math.max(160, Math.max(...p.nodes.map((n) => n.y)) + 60);
  return (
    <svg role="img" aria-label="Graph" viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--viz-muted)" /></marker></defs>
      {p.edges.map((e, i) => {
        const a = p.nodes[e.from], b = p.nodes[e.to];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        const sx = a.x + (dx / len) * 30, sy = a.y + (dy / len) * 22, ex = b.x - (dx / len) * 32, ey = b.y - (dy / len) * 24;
        return (
          <g key={i} data-testid="edge">
            <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="var(--viz-muted)" strokeWidth={1.5} strokeDasharray={e.dashed ? '5 4' : undefined} markerEnd={e.undirected ? undefined : 'url(#arrow)'} />
            {e.label && <text x={(sx + ex) / 2 + 6} y={(sy + ey) / 2 - 4} fontSize={10} fill={INK}>{e.label}</text>}
          </g>
        );
      })}
      {p.nodes.map((n, i) => (
        <g key={i} data-testid="node">
          <ellipse cx={n.x} cy={n.y} rx={32} ry={22} fill={p.active?.includes(i) ? 'var(--viz-active)' : 'var(--viz-grid)'} stroke={p.active?.includes(i) ? 'var(--viz-primary)' : 'var(--viz-muted)'} strokeWidth={p.active?.includes(i) ? 2.5 : 1.5} />
          <text x={n.x} y={n.y + (n.note ? -2 : 4)} textAnchor="middle" fontSize={11} fontWeight={600} fill={INK}>{n.label}</text>
          {n.note && <text x={n.x} y={n.y + 11} textAnchor="middle" fontSize={10} fill={INK}>{n.note}</text>}
        </g>
      ))}
    </svg>
  );
}

/** Draws a statistics step: the plot on a fixed white panel (same in both themes), then the results and working tables. */
export function VizPlot({ state }: { state: VizState }) {
  const s = state;
  return (
    <div className="space-y-3">
      {s.plot && (
        <div className="overflow-x-auto rounded-md border border-slate-200 p-2" style={{ background: 'var(--viz-surface)' }}>
          {s.plot.kind === 'curve' ? <Curve p={s.plot} /> : s.plot.kind === 'bars' ? <Bars p={s.plot} /> : s.plot.kind === 'scatter' ? <Scatter p={s.plot} /> : s.plot.kind === 'fn' ? <FnPlot p={s.plot} /> : s.plot.kind === 'contour' ? <ContourPlot p={s.plot} /> : s.plot.kind === 'vectors' ? <VectorPlot p={s.plot} /> : <Graph p={s.plot} />}
        </div>
      )}
      <div className="flex flex-wrap items-start gap-6">
        {s.results.length > 0 && (
          <table aria-label="Results so far" className="border-collapse text-sm">
            <tbody>
              {s.results.map((r, i) => (
                <tr key={`${r.label}${i}`} data-testid="stat-result"><th scope="row" style={cell} className="border px-3 py-1 text-left text-xs font-medium">{r.label}</th><td style={cell} className="border px-3 py-1 text-right font-mono">{r.value}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {s.table && (
          <div tabIndex={0} aria-label="Working table, scrollable" role="region" className="max-h-72 max-w-full overflow-auto">
            <table aria-label="Working" className="border-collapse text-sm">
              <thead><tr>{s.table.headers.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {s.table.rows.map((r, i) => (
                  <tr key={i} data-testid="stat-row">{r.map((c, j) => <td key={j} style={s.table!.highlight?.includes(i) ? hi : cell} className="border px-3 py-1 text-right font-mono">{c}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
