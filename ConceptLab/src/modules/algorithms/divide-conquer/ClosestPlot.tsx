import { useEffect, useRef, useState } from 'react';
import type { ClosestPlot as Plot, Pt } from './core';

const W = 640; const H = 400; const ML = 46; const MR = 12; const MT = 12; const MB = 30;
const LENS_R = 74;
const fmt = (v: number) => String(Math.round(v * 1e4) / 1e4);
/** Axis labels: whole numbers for wide ranges, more decimals for narrow ones. */
const tick = (v: number, span: number) => String(Number(v.toFixed(span >= 20 ? 0 : span >= 2 ? 1 : span >= 0.2 ? 2 : 4)));

interface View { x0: number; x1: number; y0: number; y1: number }

function extent(pts: readonly Pt[]): View {
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const pad = (a: number, b: number) => { const s = (b - a) || 1; return [a - s * 0.06, b + s * 0.06] as const; };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs));
  const [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
  return { x0, x1, y0, y1 };
}

/** The scatter picture of the closest-pair run: blue band = current part, dashed line = split, orange = strip, red = best pair. */
export function ClosestPlotView({ plot, zoomPart, magnifier, magZoom, onMagZoom, final }: { plot: Plot; zoomPart: boolean; magnifier: boolean; magZoom: number; onMagZoom: (z: number) => void; final: boolean }) {
  const full = extent(plot.pts);
  let v = full;
  if (zoomPart && !final) {
    const span = Math.max(plot.hi - plot.lo, (full.x1 - full.x0) * 0.01);
    const pad = span * 0.05;
    v = { ...full, x0: plot.lo - pad, x1: plot.lo + span + pad };
  }
  const sx = (x: number) => ML + ((x - v.x0) / (v.x1 - v.x0)) * (W - ML - MR);
  const sy = (y: number) => H - MB - ((y - v.y0) / (v.y1 - v.y0)) * (H - MT - MB);
  const n = plot.pts.length;
  const r = n < 15 ? 6 : n < 30 ? 5 : 4;
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef({ z: magZoom, on: magnifier, set: onMagZoom });
  live.current = { z: magZoom, on: magnifier, set: onMagZoom };

  // The mouse wheel changes the magnifier zoom. It needs a listener that may stop the page from scrolling.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!live.current.on) return;
      e.preventDefault();
      live.current.set(Math.min(40, Math.max(2, live.current.z * (e.deltaY < 0 ? 1.25 : 0.8))));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  useEffect(() => { if (!magnifier) setLens(null); }, [magnifier]);

  const toView = (e: React.PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H };
  };
  const ticks = (a: number, b: number) => Array.from({ length: 5 }, (_, i) => a + ((b - a) * (i + 0.5)) / 5);

  const scene = (key: string) => (
    <g key={key}>
      <rect x={sx(plot.lo)} y={MT} width={Math.max(2, sx(plot.hi) - sx(plot.lo))} height={H - MT - MB} fill="var(--viz-done)" opacity={0.6} />
      {plot.midX !== null && plot.stripHalf !== null && (
        <rect x={sx(plot.midX - plot.stripHalf)} y={MT} width={sx(plot.midX + plot.stripHalf) - sx(plot.midX - plot.stripHalf)} height={H - MT - MB} fill="var(--viz-warn)" opacity={0.8} />
      )}
      {plot.midX !== null && <line x1={sx(plot.midX)} x2={sx(plot.midX)} y1={MT} y2={H - MB} stroke="var(--viz-primary)" strokeWidth={1.6} strokeDasharray="6 4" />}
      {plot.pts.map((p, i) => <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={r} fill="var(--viz-ink-2)" stroke="var(--viz-surface)" strokeWidth={0.6} />)}
      {plot.strip.map((p, i) => <circle key={`s${i}`} cx={sx(p[0])} cy={sy(p[1])} r={r + 2.5} fill="var(--viz-warn-line)" stroke="#000" strokeWidth={0.8} />)}
      {plot.pair && (<>
        <line x1={sx(plot.pair[0][0])} y1={sy(plot.pair[0][1])} x2={sx(plot.pair[1][0])} y2={sy(plot.pair[1][1])} stroke="var(--viz-bad-line)" strokeWidth={2.6} />
        {plot.pair.map((p, i) => <circle key={`p${i}`} cx={sx(p[0])} cy={sy(p[1])} r={r + 1.5} fill="var(--viz-bad-line)" stroke="#000" strokeWidth={1.1} />)}
      </>)}
    </g>
  );

  return (
    <div className="space-y-2">
      <svg
        ref={svg}
        role="img"
        aria-label={`Points plot. ${plot.pts.length} points${plot.pair ? ', best pair in red' : ''}${plot.strip.length ? `, ${plot.strip.length} strip points in orange` : ''}`}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full rounded-md border border-slate-300 bg-card"
        style={{ touchAction: magnifier ? 'none' : 'auto', cursor: magnifier ? 'none' : 'default' }}
        onPointerMove={(e) => { if (magnifier) setLens(toView(e)); }}
        onPointerDown={(e) => { if (magnifier) setLens(toView(e)); }}
        onPointerLeave={() => setLens(null)}
      >
        <defs>
          <clipPath id="cp-area"><rect x={ML} y={MT} width={W - ML - MR} height={H - MT - MB} /></clipPath>
          {lens && <clipPath id="cp-lens"><circle cx={lens.x} cy={lens.y} r={LENS_R} /></clipPath>}
        </defs>
        <rect x={ML} y={MT} width={W - ML - MR} height={H - MT - MB} fill="var(--viz-idle)" stroke="var(--viz-idle-line)" />
        {ticks(v.x0, v.x1).map((t, i) => <text key={`x${i}`} x={sx(t)} y={H - MB + 16} fontSize={11} textAnchor="middle" fill="var(--viz-ink-2)">{tick(t, v.x1 - v.x0)}</text>)}
        {ticks(v.y0, v.y1).map((t, i) => <text key={`y${i}`} x={ML - 6} y={sy(t) + 4} fontSize={11} textAnchor="end" fill="var(--viz-ink-2)">{tick(t, v.y1 - v.y0)}</text>)}
        <g clipPath="url(#cp-area)">{scene('main')}</g>
        {lens && (
          <g>
            <g clipPath="url(#cp-lens)">
              <rect x={lens.x - LENS_R} y={lens.y - LENS_R} width={LENS_R * 2} height={LENS_R * 2} fill="var(--viz-surface)" />
              <g transform={`translate(${lens.x} ${lens.y}) scale(${magZoom}) translate(${-lens.x} ${-lens.y})`}>
                <g clipPath="url(#cp-area)" strokeWidth={1}>{scene('lens')}</g>
              </g>
            </g>
            <circle cx={lens.x} cy={lens.y} r={LENS_R} fill="none" stroke="var(--viz-bad-line)" strokeWidth={3} />
            <text x={lens.x} y={lens.y - LENS_R + 16} fontSize={13} fontWeight="bold" textAnchor="middle" fill="var(--viz-bad-line)">{magZoom.toFixed(0)}x</text>
          </g>
        )}
      </svg>
      {final && plot.pair && <PairInset plot={plot} />}
    </div>
  );
}

/** A close-up of the finished answer: the area around the closest pair. */
function PairInset({ plot }: { plot: Plot }) {
  const [p, q] = plot.pair!;
  const cx = (p[0] + q[0]) / 2; const cy = (p[1] + q[1]) / 2;
  const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
  const rad = Math.max(d * 4, 1e-6);
  const S = 220;
  const mx = (x: number) => ((x - (cx - rad)) / (2 * rad)) * S;
  const my = (y: number) => S - ((y - (cy - rad)) / (2 * rad)) * S;
  return (
    <figure className="inline-block">
      <svg role="img" aria-label="Zoom on the closest pair" viewBox={`0 0 ${S} ${S}`} width={S} height={S} className="rounded-md border-2 border-red-600 bg-card">
        <defs><clipPath id="cp-inset"><rect width={S} height={S} /></clipPath></defs>
        <g clipPath="url(#cp-inset)">
          {plot.pts.map((a, i) => <circle key={i} cx={mx(a[0])} cy={my(a[1])} r={5} fill="var(--viz-ink-2)" stroke="var(--viz-surface)" strokeWidth={0.6} />)}
          <line x1={mx(p[0])} y1={my(p[1])} x2={mx(q[0])} y2={my(q[1])} stroke="var(--viz-bad-line)" strokeWidth={2.4} />
          {[p, q].map((a, i) => <circle key={`r${i}`} cx={mx(a[0])} cy={my(a[1])} r={7} fill="var(--viz-bad-line)" stroke="#000" strokeWidth={1.1} />)}
        </g>
      </svg>
      <figcaption className="mt-1 text-xs text-slate-600">Zoom on the closest pair, distance {fmt(d)}</figcaption>
    </figure>
  );
}
