import { PageHeader } from '../../../app/components/PageHeader';
import { useMemo, useState } from 'react';
import { autoY, buildPlot, keyPoints, meets, niceStep, round, sample, type Special, type View } from './solver';

const COLORS = ['var(--viz-primary)', 'var(--viz-amber)', 'var(--viz-violet)', 'var(--viz-bad-line)'];
const NAMES = ['Blue-green', 'Orange', 'Indigo', 'Red'];
const EXAMPLES: { name: string; f: string[] }[] = [
  { name: 'Parabola and a line', f: ['x^2 - 4', 'x + 2', '', ''] },
  { name: 'Waves', f: ['sin(x)', 'cos(x)', '', ''] },
  { name: 'Curve and its slope', f: ['x^3 - 3x', '3x^2 - 3', '', ''] },
  { name: 'Asymptote', f: ['1/x', 'tan(x)', '', ''] },
  { name: 'Growth and decay', f: ['exp(x)', 'exp(-x)', 'log(x)', ''] },
];
const W = 640, H = 420, PAD = 34;
const field = 'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-base text-slate-900 focus:outline-none focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600';
const btn = 'rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';

const fmt = (v: number) => (Math.abs(v) < 1e-9 ? '0' : String(round(v, 6)));

export function GraphingPage() {
  const [texts, setTexts] = useState<string[]>(EXAMPLES[0].f);
  const [view, setView] = useState<View>({ x0: -6, x1: 6, y0: -6, y1: 8 });
  const [draft, setDraft] = useState<Record<keyof View, string> | null>(null);
  const [showSlope, setShowSlope] = useState(false);
  const [trace, setTrace] = useState(0);

  const plots = useMemo(() => texts.map(buildPlot), [texts]);
  const active = plots.filter((p) => p.fn);
  const sx = (x: number) => PAD + ((x - view.x0) / (view.x1 - view.x0)) * (W - 2 * PAD);
  const sy = (y: number) => H - PAD - ((y - view.y0) / (view.y1 - view.y0)) * (H - 2 * PAD);
  const path = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join('');

  const special = useMemo(() => {
    const out: { color: string; who: string; pts: Special[] }[] = [];
    plots.forEach((p, i) => { if (p.fn) out.push({ color: COLORS[i], who: `f${i + 1}`, pts: keyPoints(p, view) }); });
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const m = meets(plots[i], plots[j], view);
      if (m.length) out.push({ color: 'var(--viz-muted)', who: `f${i + 1} and f${j + 1}`, pts: m });
    }
    return out;
  }, [plots, view]);

  const setText = (i: number, v: string) => setTexts((t) => t.map((x, k) => (k === i ? v : x)));
  const zoom = (k: number) => setView((v) => {
    const cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, hx = ((v.x1 - v.x0) / 2) * k, hy = ((v.y1 - v.y0) / 2) * k;
    return { x0: cx - hx, x1: cx + hx, y0: cy - hy, y1: cy + hy };
  });
  const pan = (dx: number, dy: number) => setView((v) => ({ x0: v.x0 + dx * (v.x1 - v.x0), x1: v.x1 + dx * (v.x1 - v.x0), y0: v.y0 + dy * (v.y1 - v.y0), y1: v.y1 + dy * (v.y1 - v.y0) }));
  const fit = () => setView((v) => { const [a, b] = autoY(plots, v.x0, v.x1); return { ...v, y0: a, y1: b }; });
  const applyBox = () => {
    if (!draft) return;
    const n = { x0: Number(draft.x0), x1: Number(draft.x1), y0: Number(draft.y0), y1: Number(draft.y1) };
    if ([n.x0, n.x1, n.y0, n.y1].every(Number.isFinite) && n.x1 > n.x0 && n.y1 > n.y0 && n.x1 - n.x0 < 1e7 && n.y1 - n.y0 < 1e7) { setView(n); setDraft(null); }
  };
  const box = draft ?? { x0: fmt(view.x0), x1: fmt(view.x1), y0: fmt(view.y0), y1: fmt(view.y1) };
  const boxBad = draft !== null && !(Number(draft.x1) > Number(draft.x0) && Number(draft.y1) > Number(draft.y0) && Object.values(draft).every((s) => s.trim() !== '' && Number.isFinite(Number(s))));

  const tx = Math.min(view.x1, Math.max(view.x0, view.x0 + (trace / 1000) * (view.x1 - view.x0)));
  const gx = niceStep(view.x1 - view.x0), gy = niceStep(view.y1 - view.y0);
  const ticks = (a: number, b: number, s: number) => { const o: number[] = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9 && o.length < 60; v += s) o.push(round(v, 8)); return o; };

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <PageHeader title="Function graphs" intro={<>Type up to four formulas in x and see them drawn together. The page lists where each crosses the axes, its peaks and valleys, and where two curves meet.</>} />

      <section aria-label="Formulas" className="space-y-2">
        {texts.map((t, i) => (
          <div key={i} className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-2.5 inline-block size-3 shrink-0 rounded-sm" style={{ background: COLORS[i] }} />
            <label className="flex-1 text-sm font-medium text-slate-800">
              {`f${i + 1}(x) =`}<span className="sr-only"> ({NAMES[i]})</span>
              <input aria-label={`Formula f${i + 1}`} value={t} onChange={(e) => setText(i, e.target.value)} spellCheck={false} autoComplete="off" placeholder={i === 0 ? 'x^2 - 4' : 'leave empty to hide'} className={`${field} mt-1`} />
            </label>
          </div>
        ))}
        {plots.map((p, i) => p.error && <p key={i} role="alert" className="text-sm text-rose-700">{`f${i + 1}: ${p.error}`}</p>)}
        <p className="text-xs text-slate-600">Use * for multiplication in doubtful places (2*x), ^ for powers, and sin, cos, tan, exp, log, sqrt, abs, pi and e.</p>
        <div role="group" aria-label="Examples" className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button key={ex.name} type="button" className={btn} onClick={() => { setTexts(ex.f); setView({ x0: -6, x1: 6, y0: -6, y1: 8 }); setTrace(0); }}>{ex.name}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showSlope} onChange={(e) => setShowSlope(e.target.checked)} />Also draw the slope curve (derivative) of each formula, dashed</label>
      </section>

      <section aria-label="Graph" className="space-y-2">
        <svg role="img" aria-label={active.length ? `Graph of ${active.map((p) => p.text).join(', ')}` : 'Empty graph'} viewBox={`0 0 ${W} ${H}`} className="w-full rounded-md border border-slate-300 bg-slate-50">
          <defs><clipPath id="plotclip"><rect x={PAD} y={PAD / 2} width={W - 2 * PAD} height={H - PAD - PAD / 2} /></clipPath></defs>
          {ticks(view.x0, view.x1, gx).map((v) => (
            <g key={`x${v}`}><line x1={sx(v)} x2={sx(v)} y1={PAD / 2} y2={H - PAD} stroke="var(--viz-grid-2)" strokeWidth={v === 0 ? 0 : 0.6} /><text x={sx(v)} y={H - PAD + 14} textAnchor="middle" fontSize="11" fill="var(--viz-muted)">{fmt(v)}</text></g>
          ))}
          {ticks(view.y0, view.y1, gy).map((v) => (
            <g key={`y${v}`}><line x1={PAD} x2={W - PAD} y1={sy(v)} y2={sy(v)} stroke="var(--viz-grid-2)" strokeWidth={v === 0 ? 0 : 0.6} /><text x={PAD - 4} y={sy(v) + 4} textAnchor="end" fontSize="11" fill="var(--viz-muted)">{fmt(v)}</text></g>
          ))}
          {view.y0 <= 0 && view.y1 >= 0 && <line x1={PAD} x2={W - PAD} y1={sy(0)} y2={sy(0)} stroke="var(--viz-ink-2)" strokeWidth="1.2" />}
          {view.x0 <= 0 && view.x1 >= 0 && <line x1={sx(0)} x2={sx(0)} y1={PAD / 2} y2={H - PAD} stroke="var(--viz-ink-2)" strokeWidth="1.2" />}
          <g clipPath="url(#plotclip)" fill="none">
            {plots.map((p, i) => p.fn && sample(p.fn, view).map((pc, k) => <path key={`${i}-${k}`} d={path(pc)} stroke={COLORS[i]} strokeWidth="2.2" />))}
            {showSlope && plots.map((p, i) => p.deriv && sample(p.deriv, view).map((pc, k) => <path key={`d${i}-${k}`} d={path(pc)} stroke={COLORS[i]} strokeWidth="1.6" strokeDasharray="5 4" opacity="0.8" />))}
            {special.flatMap((s) => s.pts.map((p, k) => <circle key={`${s.who}${p.label}${k}`} cx={sx(p.x)} cy={sy(p.y)} r="3.8" fill="var(--viz-idle)" stroke={s.color} strokeWidth="2" />))}
            <line x1={sx(tx)} x2={sx(tx)} y1={PAD / 2} y2={H - PAD} stroke="var(--viz-axis)" strokeDasharray="3 3" />
            {active.map((p) => { const y = p.fn!.call(tx); return Number.isFinite(y) ? <circle key={p.text} cx={sx(tx)} cy={sy(y)} r="4.5" fill={COLORS[plots.indexOf(p)]} /> : null; })}
          </g>
        </svg>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-800">Trace along x<input type="range" aria-label="Trace x" min={0} max={1000} value={trace} onChange={(e) => setTrace(Number(e.target.value))} className="mt-1 w-full" /></label>
            <dl aria-label="Values at the trace" className="mt-1 text-sm">
              <div className="flex gap-2"><dt className="text-slate-600">x</dt><dd className="font-mono">{fmt(tx)}</dd></div>
              {plots.map((p, i) => p.fn && <div key={i} className="flex gap-2"><dt className="text-slate-600">{`f${i + 1}(x)`}</dt><dd className="font-mono">{Number.isFinite(p.fn.call(tx)) ? fmt(p.fn.call(tx)) : 'not defined here'}</dd></div>)}
            </dl>
          </div>
          <div role="group" aria-label="View" className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => zoom(0.6)}>Zoom in</button>
              <button type="button" className={btn} onClick={() => zoom(1 / 0.6)}>Zoom out</button>
              <button type="button" className={btn} onClick={() => pan(-0.25, 0)}>← Left</button>
              <button type="button" className={btn} onClick={() => pan(0.25, 0)}>Right →</button>
              <button type="button" className={btn} onClick={() => pan(0, 0.25)}>↑ Up</button>
              <button type="button" className={btn} onClick={() => pan(0, -0.25)}>Down ↓</button>
              <button type="button" className={btn} onClick={fit}>Fit height</button>
              <button type="button" className={btn} onClick={() => { setView({ x0: -6, x1: 6, y0: -6, y1: 8 }); setDraft(null); }}>Reset</button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {(['x0', 'x1', 'y0', 'y1'] as const).map((k) => (
                <label key={k} className="font-medium text-slate-800">{{ x0: 'x from', x1: 'x to', y0: 'y from', y1: 'y to' }[k]}
                  <input aria-label={{ x0: 'x from', x1: 'x to', y0: 'y from', y1: 'y to' }[k]} inputMode="decimal" value={box[k]} onChange={(e) => setDraft({ ...box, [k]: e.target.value })} onBlur={applyBox} onKeyDown={(e) => { if (e.key === 'Enter') applyBox(); }} className={`${field} mt-1 text-sm`} />
                </label>
              ))}
            </div>
            {boxBad && <p role="alert" className="text-sm text-rose-700">Each limit must be a number, and "from" must be smaller than "to".</p>}
          </div>
        </div>
      </section>

      <section aria-label="Special points" className="space-y-2">
        <h2 className="text-lg font-semibold">Special points in this view</h2>
        {special.length === 0 || special.every((s) => s.pts.length === 0) ? <p className="text-sm text-slate-700">None found. Try zooming out or fitting the height.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[20rem] text-left text-sm">
              <thead><tr className="border-b border-slate-300"><th scope="col" className="py-1 pr-3">Curve</th><th scope="col" className="pr-3">What</th><th scope="col" className="pr-3">x</th><th scope="col">y</th></tr></thead>
              <tbody>
                {special.flatMap((s) => s.pts.map((p, k) => (
                  <tr key={`${s.who}${p.label}${k}`} className="border-b border-slate-200"><td className="py-1 pr-3"><span aria-hidden="true" className="mr-1.5 inline-block size-2.5 rounded-sm align-middle" style={{ background: s.color }} />{s.who}</td><td className="pr-3">{p.label === 'Meet' ? 'Meeting point' : p.label}</td><td className="pr-3 font-mono">{fmt(p.x)}</td><td className="font-mono">{fmt(p.y)}</td></tr>
                )))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-slate-600">Points are found by searching the visible x range for sign changes, so a root outside the view, or a curve that only touches zero, can be missed. They are accurate to about four decimals.</p>
      </section>
    </main>
  );
}
