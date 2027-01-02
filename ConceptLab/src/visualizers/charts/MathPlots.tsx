import type { Plot } from '../../modules/statistics/shared/viz';
import { fmt } from '../../modules/statistics/shared/viz';

const W = 640, PAD = 44, INK = 'var(--viz-ink)';
const TONE = { a: 'var(--viz-primary)', b: 'var(--viz-amber)', c: 'var(--viz-bad-line)' } as const;
const ticks = (lo: number, hi: number, n = 5) => Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1));
const finite = (v: number) => Number.isFinite(v);

/** The vertical range to draw: everything finite, but clipped to the middle of the data when a few huge values (an asymptote) would flatten the rest. */
function yRange(vals: readonly number[]): [number, number] {
  const v = vals.filter(finite).sort((a, b) => a - b);
  if (v.length === 0) return [-1, 1];
  const q = (f: number) => v[Math.min(v.length - 1, Math.floor(f * v.length))];
  let lo = v[0], hi = v[v.length - 1];
  const clo = q(0.02), chi = q(0.98);
  if (hi - lo > 6 * (chi - clo + 1e-9)) { lo = clo; hi = chi; }
  lo = Math.min(lo, 0); hi = Math.max(hi, 0);
  const pad = (hi - lo || 1) * 0.1;
  return [lo - pad, hi + pad];
}

/** A function graph with axes, extra curves, rectangles, filled areas, points and vertical lines. */
export function FnPlot({ p }: { p: Extract<Plot, { kind: 'fn' }> }) {
  const x0 = Math.min(...p.xs), x1 = Math.max(...p.xs);
  const all = [...p.ys, ...(p.curves ?? []).flatMap((c) => c.ys), ...(p.rects ?? []).map((r) => r.y), ...(p.points ?? []).map((q) => q.y)];
  const [y0, y1] = yRange(all);
  const H = 280, T = 24, B = 252;
  const px = (v: number) => PAD + ((v - x0) / (x1 - x0 || 1)) * (W - 2 * PAD);
  const py = (v: number) => B - ((Math.max(y0, Math.min(y1, v)) - y0) / (y1 - y0)) * (B - T);
  const path = (xs: readonly number[], ys: readonly number[]) => {
    let d = '', pen = false;
    xs.forEach((x, i) => {
      const y = ys[i];
      if (!finite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)},${py(y).toFixed(1)}`; pen = true;
    });
    return d;
  };
  const area = (from: number, to: number) => {
    const pts = p.xs.map((x, i) => [x, p.ys[i]] as const).filter(([x, y]) => x >= from && x <= to && finite(y));
    if (pts.length < 2) return '';
    return `M${px(pts[0][0]).toFixed(1)},${py(0).toFixed(1)}` + pts.map(([x, y]) => `L${px(x).toFixed(1)},${py(y).toFixed(1)}`).join('') + `L${px(pts[pts.length - 1][0]).toFixed(1)},${py(0).toFixed(1)}Z`;
  };
  const yAxisX = x0 <= 0 && x1 >= 0 ? px(0) : PAD;
  return (
    <svg role="img" aria-label="Function graph" viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      {(p.fill ?? []).map((f, i) => <path key={i} data-testid="shade" d={area(f.from, f.to)} fill="var(--viz-done)" opacity={0.7} />)}
      {(p.rects ?? []).map((r, i) => <rect key={i} data-testid="riemann-rect" x={px(r.x0)} y={Math.min(py(0), py(r.y))} width={Math.max(0.5, px(r.x1) - px(r.x0))} height={Math.abs(py(r.y) - py(0))} fill="var(--viz-violet-soft)" stroke="var(--viz-violet)" strokeWidth={0.8} opacity={0.75} />)}
      <line x1={PAD} y1={py(0)} x2={W - PAD} y2={py(0)} stroke="var(--viz-axis)" />
      <line x1={yAxisX} y1={T} x2={yAxisX} y2={B} stroke="var(--viz-axis)" />
      {ticks(x0, x1).map((t, i) => <text key={i} x={px(t)} y={B + 16} textAnchor="middle" fontSize={11} fill={INK}>{fmt(t)}</text>)}
      {ticks(y0, y1, 5).map((t, i) => <text key={i} x={PAD - 6} y={py(t) + 4} textAnchor="end" fontSize={10} fill={INK}>{fmt(Math.round(t * 100) / 100)}</text>)}
      {(p.vlines ?? []).map((m, i) => (
        <g key={i}><line x1={px(m.x)} x2={px(m.x)} y1={T} y2={B} stroke={TONE[m.tone ?? 'b']} strokeWidth={1.3} strokeDasharray="5 4" />
          {m.label && <text x={px(m.x)} y={T - 6 + (i % 2) * 0} textAnchor="middle" fontSize={10} fontWeight={600} fill={TONE[m.tone ?? 'b']}>{m.label}</text>}</g>
      ))}
      {(p.curves ?? []).map((c, i) => <path key={i} d={path(c.xs, c.ys)} fill="none" stroke={TONE[c.tone ?? 'b']} strokeWidth={2} strokeDasharray="6 4"><title>{c.label}</title></path>)}
      <path d={path(p.xs, p.ys)} fill="none" stroke="var(--viz-primary)" strokeWidth={2.5} />
      {(p.points ?? []).map((q, i) => (
        <g key={i} data-testid="fn-point"><circle cx={px(q.x)} cy={py(q.y)} r={5} fill={TONE[q.tone ?? 'c']} stroke="var(--viz-surface)" strokeWidth={1.5} />
          {q.label && <text x={px(q.x) + 8} y={py(q.y) - 8 - (i % 2) * 11} fontSize={10} fontWeight={600} fill={TONE[q.tone ?? 'c']}>{q.label}</text>}</g>
      ))}
    </svg>
  );
}

const SEQ = ['#eef2ff', '#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1', '#4f46e5', '#4338ca', '#3730a3'];
/** A heat map of f(x, y) with optional path, arrows (gradients), points and an integration box. */
export function ContourPlot({ p }: { p: Extract<Plot, { kind: 'contour' }> }) {
  const rows = p.z.length, cols = p.z[0]?.length ?? 0;
  const flat = p.z.flat().filter(finite);
  const lo = Math.min(...flat), hi = Math.max(...flat);
  const S = 360, left = 60, top = 14;
  const px = (v: number) => left + ((v - p.x0) / (p.x1 - p.x0)) * S;
  const py = (v: number) => top + S - ((v - p.y0) / (p.y1 - p.y0)) * S;
  const col = (v: number) => (finite(v) ? SEQ[Math.min(SEQ.length - 1, Math.floor(((v - lo) / (hi - lo || 1)) * SEQ.length))] : 'var(--viz-grid)');
  const cw = S / cols, ch = S / rows;
  return (
    <svg role="img" aria-label="Contour plot" viewBox={`0 0 ${W} ${S + 40}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      <defs><marker id="ctr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--viz-bad-line)" /></marker></defs>
      {p.z.map((r, i) => r.map((v, j) => <rect key={`${i}-${j}`} x={left + j * cw} y={top + S - (i + 1) * ch} width={cw + 0.4} height={ch + 0.4} fill={col(v)} />))}
      <rect x={left} y={top} width={S} height={S} fill="none" stroke="var(--viz-axis)" />
      {ticks(p.x0, p.x1).map((t, i) => <text key={i} x={px(t)} y={top + S + 14} textAnchor="middle" fontSize={10} fill={INK}>{fmt(Math.round(t * 100) / 100)}</text>)}
      {ticks(p.y0, p.y1).map((t, i) => <text key={i} x={left - 6} y={py(t) + 4} textAnchor="end" fontSize={10} fill={INK}>{fmt(Math.round(t * 100) / 100)}</text>)}
      <text x={left + S + 14} y={top + 12} fontSize={10} fill={INK}>darker = higher</text>
      <text x={left + S + 14} y={top + 26} fontSize={10} fill={INK}>{`${fmt(lo)} to ${fmt(hi)}`}</text>
      {p.box && <rect data-testid="region" x={px(p.box.x0)} y={py(p.box.y1)} width={px(p.box.x1) - px(p.box.x0)} height={py(p.box.y0) - py(p.box.y1)} fill="none" stroke="var(--viz-amber)" strokeWidth={2.5} strokeDasharray="6 4" />}
      {(p.lines ?? []).length > 0 && <path data-testid="constraint" d={(p.lines ?? []).map(([a, b, c, d]) => `M${px(a).toFixed(1)},${py(b).toFixed(1)}L${px(c).toFixed(1)},${py(d).toFixed(1)}`).join('')} stroke="var(--viz-amber)" strokeWidth={2.5} fill="none" />}
      {p.path && p.path.length > 1 && <path data-testid="descent-path" d={p.path.map((q, i) => `${i ? 'L' : 'M'}${px(q.x).toFixed(1)},${py(q.y).toFixed(1)}`).join('')} fill="none" stroke="var(--viz-surface)" strokeWidth={4} opacity={0.9} />}
      {p.path && p.path.length > 1 && <path d={p.path.map((q, i) => `${i ? 'L' : 'M'}${px(q.x).toFixed(1)},${py(q.y).toFixed(1)}`).join('')} fill="none" stroke="var(--viz-bad-line)" strokeWidth={2} />}
      {(p.arrows ?? []).map((a, i) => <g key={i} data-testid="gradient-arrow"><line x1={px(a.x)} y1={py(a.y)} x2={px(a.x + a.dx)} y2={py(a.y + a.dy)} stroke="var(--viz-bad-line)" strokeWidth={2.5} markerEnd="url(#ctr-arrow)" />{a.label && <text x={px(a.x + a.dx) + 6} y={py(a.y + a.dy) - 6} fontSize={11} fontWeight={700} fill="var(--viz-bad-line)" stroke="var(--viz-surface)" strokeWidth={3} paintOrder="stroke">{a.label}</text>}</g>)}
      {(p.points ?? []).map((q, i) => <g key={i} data-testid="ctr-point"><circle cx={px(q.x)} cy={py(q.y)} r={5} fill={TONE[q.tone ?? 'c']} stroke="var(--viz-surface)" strokeWidth={1.5} />{q.label && <text x={px(q.x) + 8} y={py(q.y) - 8} fontSize={10} fontWeight={700} fill={INK} stroke="var(--viz-surface)" strokeWidth={3} paintOrder="stroke">{q.label}</text>}</g>)}
    </svg>
  );
}

/** Arrows from the origin (or a given start) on a grid, with optional polygons such as a transformed unit square. */
export function VectorPlot({ p }: { p: Extract<Plot, { kind: 'vectors' }> }) {
  const S = 340, left = (W - S) / 2, top = 10, r = p.range;
  const px = (v: number) => left + ((v + r) / (2 * r)) * S;
  const py = (v: number) => top + S - ((v + r) / (2 * r)) * S;
  const grid = Array.from({ length: 2 * Math.floor(r) + 1 }, (_, i) => i - Math.floor(r));
  return (
    <svg role="img" aria-label="Vector plot" viewBox={`0 0 ${W} ${S + 24}`} className="mx-auto block w-full" style={{ minWidth: 420 }}>
      <defs>{(['a', 'b', 'c'] as const).map((t) => <marker key={t} id={`vec-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={TONE[t]} /></marker>)}</defs>
      {grid.map((g) => <g key={g}><line x1={px(g)} y1={top} x2={px(g)} y2={top + S} stroke={g === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} /><line x1={left} y1={py(g)} x2={left + S} y2={py(g)} stroke={g === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} />
        {g !== 0 && <text x={px(g)} y={py(0) + 12} textAnchor="middle" fontSize={9} fill={INK}>{g}</text>}</g>)}
      {(p.polygons ?? []).map((q, i) => <polygon key={i} data-testid="polygon" points={q.pts.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(' ')} fill={q.dashed ? 'none' : TONE[q.tone ?? 'a']} fillOpacity={0.15} stroke={TONE[q.tone ?? 'a']} strokeWidth={1.8} strokeDasharray={q.dashed ? '5 4' : undefined} />)}
      {p.vectors.map((v, i) => {
        const [fx, fy] = v.from ?? [0, 0], t = v.tone ?? 'a';
        return <g key={i} data-testid="vector"><line x1={px(fx)} y1={py(fy)} x2={px(fx + v.x)} y2={py(fy + v.y)} stroke={TONE[t]} strokeWidth={2.5} markerEnd={`url(#vec-${t})`} />
          {v.label && <text x={px(fx + v.x) + 6} y={py(fy + v.y) - 6} fontSize={11} fontWeight={700} fill={TONE[t]} stroke="var(--viz-surface)" strokeWidth={3} paintOrder="stroke">{v.label}</text>}</g>;
      })}
    </svg>
  );
}
