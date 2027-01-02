import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { traceToText, type MethodInfo, type Plot } from './common';

function saveText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Props { title: string; intro: string; methods: readonly MethodInfo[]; emptyText?: string }

/** One page that offers several methods. Each method brings its own fields, examples and trace. */
export function DiscretePage({ title, intro, methods, emptyText = 'Empty' }: Props) {
  const [id, setId] = useState(methods[0].id);
  const [inputs, setInputs] = useState<Record<string, string[]>>(() => Object.fromEntries(methods.map((m) => [m.id, [...m.examples[0].values]])));
  const m = methods.find((x) => x.id === id) ?? methods[0];
  const cur = inputs[m.id];
  const setField = (i: number, v: string) => setInputs({ ...inputs, [m.id]: cur.map((x, k) => (k === i ? v : x)) });

  const made = useMemo(() => {
    try { return { trace: m.run(cur) }; } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [m, cur]);
  const ok = 'trace' in made ? made.trace : null;
  const total = ok ? ok.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state;
    view = {
      answer: ok.result.answer,
      visual: (
        <div className="space-y-3">
          {st.strips.map((s) => (
            <div key={s.label} className="space-y-1">
              <h2 className="text-sm font-medium text-slate-700">{s.label}</h2>
              <ArrayStrip items={s.items} tones={s.tones} pointers={s.pointers} label={s.label} emptyText={emptyText} />
            </div>
          ))}
          {st.plot && <PlotView plot={st.plot} />}
          {st.table && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-sm">
                <caption className="pb-1 text-left text-sm font-medium text-slate-700">{st.table.title}</caption>
                <thead><tr>{st.table.head.map((h, k) => <th key={`${h}-${k}`} scope="col" className="border border-slate-200 bg-slate-100 px-2 py-1 text-left font-medium text-slate-700">{h}</th>)}</tr></thead>
                <tbody>{st.table.rows.map((row, i) => <tr key={i} aria-current={st.table!.hot.includes(i) ? 'true' : undefined} className={st.table!.hot.includes(i) ? 'bg-brand-50 font-medium' : ''}>{row.map((c, k) => <td key={k} className="border border-slate-200 px-2 py-1 font-mono">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      ),
      counters: (<>
        {st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}
        {st.output.length > 0 && <Stat label="So far">{st.output.join(', ')}</Stat>}
      </>),
      code: m.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${m.name}: ${m.time}.`,
    };
  }

  return (
    <AlgoLayout
      title={title}
      intro={intro}
      picker={<AlgorithmPicker ids={methods.map((x) => x.id)} names={Object.fromEntries(methods.map((x) => [x.id, x.name]))} value={m.id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className="grid grid-cols-1 gap-3">
            {m.fields.map((f, i) => <Field key={`${m.id}-${f.label}`} label={f.label} hint={f.hint} value={cur[i] ?? ''} onChange={(v) => setField(i, v)} maxLength={f.maxLength ?? 80} />)}
          </div>
          <ExampleButtons labels={m.examples.map((e) => e.label)} onPick={(i) => setInputs({ ...inputs, [m.id]: [...m.examples[i].values] })} />
          {ok && (
            <button type="button" onClick={() => saveText(`${m.id}-steps.txt`, traceToText(m, cur, ok))} className="mt-1 rounded-md border border-slate-300 bg-card px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
              Save the steps as a text file
            </button>
          )}
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}

const TONE_STROKE: Record<string, string> = { default: 'stroke-slate-500', done: 'stroke-brand-600', active: 'stroke-amber-500', bad: 'stroke-rose-500', dim: 'stroke-slate-300' };
const TONE_FILL: Record<string, string> = { default: 'fill-slate-500', done: 'fill-brand-600', active: 'fill-amber-500', bad: 'fill-rose-500', dim: 'fill-slate-300' };

function PlotView({ plot }: { plot: Plot }) {
  const rad = (s: Plot['shapes'][number]) => (s.kind === 'circle' ? Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]) : 0);
  const xs = [...plot.points.map((p) => p.x), ...plot.shapes.filter((s) => s.kind !== 'line').flatMap((s) => (s.kind === 'circle' ? [s.pts[0][0] - rad(s), s.pts[0][0] + rad(s)] : s.pts.map((q) => q[0])))];
  const ys = [...plot.points.map((p) => p.y), ...plot.shapes.filter((s) => s.kind !== 'line').flatMap((s) => (s.kind === 'circle' ? [s.pts[0][1] - rad(s), s.pts[0][1] + rad(s)] : s.pts.map((q) => q[1])))];
  const lo = (a: number[]) => Math.min(0, ...a) - 1, hi = (a: number[]) => Math.max(0, ...a) + 1;
  const x0 = lo(xs), x1 = hi(xs), y0 = lo(ys), y1 = hi(ys);
  const W = 240, H = 200, pad = 14;
  const k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const sx = (x: number) => pad + (x - x0) * k, sy = (y: number) => H - pad - (y - y0) * k;
  const ext = (x1 - x0 + y1 - y0) * 4;
  const caption = `${plot.title}: ${plot.points.length === 0 ? 'no points' : plot.points.map((p) => `${p.label ?? ''}(${p.x}, ${p.y})`).join(', ')}`;
  return (
    <figure className="m-0">
      <figcaption className="pb-1 text-sm font-medium text-slate-700">{plot.title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={caption} className="w-full max-w-sm rounded border border-slate-200 bg-card">
        <line x1={sx(x0)} y1={sy(0)} x2={sx(x1)} y2={sy(0)} className="stroke-slate-200" strokeWidth="1" />
        <line x1={sx(0)} y1={sy(y0)} x2={sx(0)} y2={sy(y1)} className="stroke-slate-200" strokeWidth="1" />
        {plot.shapes.map((s, i) => {
          const cls = TONE_STROKE[s.tone ?? 'default'];
          if (s.kind === 'circle') return <circle key={i} cx={sx(s.pts[0][0])} cy={sy(s.pts[0][1])} r={rad(s) * k} className={`${cls} fill-none`} strokeWidth="2" />;
          if (s.kind === 'line' && s.pts.length === 2) {
            const [a, b] = s.pts; const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
            return <line key={i} x1={sx(a[0] - (dx / len) * ext)} y1={sy(a[1] - (dy / len) * ext)} x2={sx(a[0] + (dx / len) * ext)} y2={sy(a[1] + (dy / len) * ext)} className={cls} strokeWidth="1.5" strokeDasharray="4 3" />;
          }
          const pts = s.pts.map((q) => `${sx(q[0])},${sy(q[1])}`).join(' ');
          return s.kind === 'poly' ? <polygon key={i} points={pts} className={`${cls} fill-none`} strokeWidth="2" /> : <polyline key={i} points={pts} className={`${cls} fill-none`} strokeWidth="2" />;
        })}
        {plot.points.map((p, i) => (
          <g key={i}>
            <circle cx={sx(p.x)} cy={sy(p.y)} r="3.5" className={TONE_FILL[p.tone ?? 'default']} />
            {p.label && <text x={sx(p.x) + 5} y={sy(p.y) - 5} fontSize="9" className="fill-slate-700">{p.label}</text>}
          </g>
        ))}
      </svg>
    </figure>
  );
}
