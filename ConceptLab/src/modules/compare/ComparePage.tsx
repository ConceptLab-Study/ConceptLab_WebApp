import { useMemo, useState } from 'react';
import { useExecution } from '../../engine/execution';
import { PlaybackControls } from '../../components/playback/PlaybackControls';
import { StepExplanation } from '../../components/step-explanation/StepExplanation';
import { BarChart } from '../../visualizers/charts/BarChart';
import { ArrayStrip } from '../../visualizers/arrays/ArrayStrip';
import { FAMILIES, familyById } from './families';
import { laneStepAt, verdict, workSeries, type Frame, type Lane } from './lanes';

const A_COLOR = '#0f766e';
const B_COLOR = '#4338ca';

const box = 'mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-base text-slate-900';

function FrameView({ frame, label }: { frame: Frame; label: string }) {
  let body: React.ReactNode;
  if (frame.kind === 'bars') body = <BarChart values={frame.values} tones={frame.tones} pointers={frame.pointers} label="Bar" emptyText="Empty list" />;
  else if (frame.kind === 'cells') body = <ArrayStrip items={frame.items} tones={frame.tones} pointers={frame.pointers} label={label} emptyText="Empty list" />;
  else if (frame.kind === 'facts') {
    body = (
      <dl className="space-y-1 text-sm">
        {frame.rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-2"><dt className="text-slate-600">{k}</dt><dd className="break-words font-mono">{v}</dd></div>
        ))}
      </dl>
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <table aria-label={label} className="border-collapse text-center font-mono text-sm">
          <thead><tr>{frame.headers.map((h, i) => <th key={i} scope="col" className="border border-slate-300 bg-slate-100 px-2 py-1">{h}</th>)}</tr></thead>
          <tbody>
            {frame.rows.map((r, ri) => (
              <tr key={ri}>{r.map((c, ci) => <td key={ci} className={`border border-slate-300 px-2 py-1 ${ci === 0 ? 'bg-slate-100 text-left font-sans text-slate-700' : ci === r.length - 1 && frame.highlightLast ? 'bg-amber-100 font-semibold text-slate-900' : ''} ${c === 'Fault' ? 'text-rose-700' : ''}`}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <div className="space-y-1">{body}{frame.caption && <p className="font-mono text-sm text-slate-700">{frame.caption}</p>}</div>;
}

/** Running cost of both runs, step by step. The dotted line is the step on screen now. */
function CostChart({ a, b, total, index }: { a: Lane; b: Lane; total: number; index: number }) {
  const sa = workSeries(a, total), sb = workSeries(b, total);
  const max = Math.max(1, ...sa, ...sb);
  const W = 300, H = 110, P = 6;
  const x = (i: number) => P + (total <= 1 ? 0 : (i / (total - 1)) * (W - 2 * P));
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const line = (s: number[]) => s.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Running cost of each algorithm, step by step" className="h-auto w-full">
      <rect x="0" y="0" width={W} height={H} rx="6" fill="none" stroke="currentColor" strokeOpacity="0.2" />
      <polyline points={line(sa)} fill="none" stroke={A_COLOR} strokeWidth="2.5" />
      <polyline points={line(sb)} fill="none" stroke={B_COLOR} strokeWidth="2.5" strokeDasharray="6 3" />
      <line x1={x(index)} x2={x(index)} y1={P} y2={H - P} stroke="currentColor" strokeOpacity="0.5" strokeDasharray="2 3" />
    </svg>
  );
}

function Counter({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm"><span className="text-slate-600">{label}</span><span className="tabular-nums font-semibold">{value}</span></div>
      <div className="mt-0.5 h-2 rounded bg-slate-200"><div className="h-2 rounded" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} /></div>
    </div>
  );
}

export function ComparePage() {
  const [familyId, setFamilyId] = useState<string>(FAMILIES[0].id);
  const fam = familyById(familyId);
  const [aId, setAId] = useState<string>(fam.defaults[0]);
  const [bId, setBId] = useState<string>(fam.defaults[1]);
  const [values, setValues] = useState<Record<string, string>>({ ...fam.examples[0].values });

  const chooseFamily = (id: string) => {
    const f = familyById(id);
    setFamilyId(id); setAId(f.defaults[0]); setBId(f.defaults[1]); setValues({ ...f.examples[0].values });
  };

  const built = useMemo(() => {
    try { return { a: fam.build(aId, values), b: fam.build(bId, values) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Could not run these' }; }
  }, [fam, aId, bId, values]);

  const a = 'a' in built ? built.a : null;
  const b = 'b' in built ? built.b : null;
  const total = a && b ? Math.max(a.steps.length, b.steps.length) : 0;
  const run = useExecution(total);
  const index = Math.min(run.index, Math.max(total - 1, 0));

  const lane = (l: Lane, color: string, tag: string) => {
    const s = laneStepAt(l, index);
    const end = l.steps[l.steps.length - 1];
    const fin = index >= l.steps.length - 1;
    return (
      <section aria-label={`${tag}: ${l.name}`} className="min-w-0 space-y-3 rounded-md border border-slate-300 p-3" style={{ borderTopColor: color, borderTopWidth: 4 }}>
        <h2 className="text-lg font-semibold">{tag}: {l.name} {fin && <span className="ml-1 rounded bg-teal-100 px-1.5 py-0.5 text-xs font-medium text-teal-900">finished</span>}</h2>
        <FrameView frame={s.frame} label={`${l.name} picture`} />
        <div className="space-y-2">
          {s.counters.map((c, i) => <Counter key={c.label} label={c.label} value={c.value} max={Math.max(end.counters[i]?.value ?? 1, 1)} color={color} />)}
        </div>
        <StepExplanation action={s.action} explanation={s.explanation} />
      </section>
    );
  };

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4">
      <header>
        <h1 className="text-2xl font-semibold">Compare two algorithms</h1>
        <p className="mt-1 max-w-prose text-slate-700">
          Both run on the same input and step together from one playback bar. Watch how much work each one has done at the same moment.
        </p>
      </header>

      <section aria-label="Choose" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block text-sm font-medium text-slate-700">Problem
          <select aria-label="Problem" value={familyId} onChange={(e) => chooseFamily(e.target.value)} className={box}>
            {FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">Algorithm A
          <select aria-label="Algorithm A" value={aId} onChange={(e) => { const v = e.target.value; setAId(v); if (v === bId) setBId(fam.ids.find((i) => i !== v) ?? v); }} className={box}>
            {fam.ids.map((id) => <option key={id} value={id}>{fam.names[id]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">Algorithm B (versus A)
          <select aria-label="Algorithm B" value={bId} onChange={(e) => { const v = e.target.value; setBId(v); if (v === aId) setAId(fam.ids.find((i) => i !== v) ?? v); }} className={box}>
            {fam.ids.map((id) => <option key={id} value={id}>{fam.names[id]}</option>)}
          </select>
        </label>
      </section>
      <p className="-mt-2 text-sm text-slate-600">{fam.blurb}</p>

      <section aria-label="Input" className="space-y-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {fam.fields.map((f) => (
            <label key={f.key} className={`block text-sm font-medium text-slate-700 ${f.short || fam.fields.length === 1 ? '' : 'sm:col-span-2'} ${fam.fields.length === 1 ? 'sm:col-span-2' : ''}`}>
              {f.label}
              {f.kind === 'select' ? (
                <select aria-label={f.label} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} className={box}>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.kind === 'area' ? (
                <textarea aria-label={f.label} rows={5} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} spellCheck={false} className={`${box} font-mono`} />
              ) : (
                <input aria-label={f.label} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} maxLength={400} spellCheck={false} autoComplete="off" className={`${box} font-mono text-lg`} />
              )}
            </label>
          ))}
        </div>
        <div role="group" aria-label="Examples" className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-600">Try:</span>
          {fam.examples.map((ex) => (
            <button key={ex.label} type="button" onClick={() => setValues({ ...ex.values })}
              className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">{ex.label}</button>
          ))}
        </div>
      </section>

      {'error' in built && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">{built.error}</div>}

      {a && b && (
        <>
          <section aria-label="Verdict" className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3">
            <p className="text-sm text-slate-600">Result when both finish</p>
            <p className="font-semibold">{verdict(a, b)}</p>
            <p className="mt-1 text-sm text-slate-700">A: {a.answer} B: {b.answer} Try other inputs: which method wins can change with the data, and the gap usually grows with the size.</p>
          </section>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {lane(a, A_COLOR, 'A')}
            {lane(b, B_COLOR, 'B')}
          </div>

          {fam.chartTitle && (
            <section aria-label="Work so far" className="rounded-md border border-slate-300 p-3">
              <h2 className="font-semibold">{fam.chartTitle}</h2>
              <p className="mb-1 flex flex-wrap gap-x-4 text-xs text-slate-700">
                <span><span aria-hidden="true" style={{ color: A_COLOR }}>━</span> A: {a.name}</span>
                <span><span aria-hidden="true" style={{ color: B_COLOR }}>╍</span> B: {b.name}</span>
                <span>The dotted vertical line is the current step. A line that rises slowly means less cost.</span>
              </p>
              <CostChart a={a} b={b} total={total} index={index} />
            </section>
          )}

          <PlaybackControls
            index={index} total={total} playing={run.playing} speed={run.speed}
            onReset={run.reset} onPrev={run.prev} onNext={run.next} onPlay={run.play} onPause={run.pause} onJump={run.jump} onSpeed={run.setSpeed}
          />
        </>
      )}
    </main>
  );
}
