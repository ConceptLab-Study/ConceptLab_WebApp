import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { GraphView } from '../../../visualizers/graph/GraphView';
import { GRAPH_METHODS } from './solver';

/** One page for ten graph topics. Each topic brings its own fields, examples and recorded trace. */
export function GraphMethodsPage() {
  const methods = GRAPH_METHODS;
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
    const gr = st.graph;
    view = {
      answer: ok.result.answer,
      visual: (
        <div className="space-y-3">
          {gr && <GraphView names={gr.names} edges={gr.edges} directed={gr.directed} showWeights={gr.showWeights} nodeTone={gr.nodeTone} edgeTone={gr.edgeTone} currentEdge={gr.currentEdge} labels={gr.labels} />}
          {st.strips.map((s) => (
            <div key={s.label} className="space-y-1">
              <h2 className="text-sm font-medium text-slate-700">{s.label}</h2>
              <ArrayStrip items={s.items} tones={s.tones} pointers={s.pointers} label={s.label} emptyText="Empty" />
            </div>
          ))}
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
      legend: gr ? (<>
        <Swatch className="border-brand-700 bg-brand-700">current</Swatch>
        <Swatch className="border-brand-700 bg-brand-100">finished</Swatch>
        <Swatch className="border-brand-600 bg-brand-50">waiting</Swatch>
        <Swatch className="border-brand-700 bg-brand-700">edge in the result</Swatch>
        <Swatch className="border-amber-600 bg-amber-500">edge being looked at</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">edge skipped, back or bridge</Swatch>
      </>) : undefined,
      counters: <>{st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}</>,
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
      title="More graph algorithms"
      intro="Ten more graph topics: all-pairs shortest paths, union-find, two-colouring, bridges, strongly connected components, maximum flow, A* on a grid, Dijkstra and Prim with a priority queue, and the four kinds of edge in a depth-first walk."
      picker={<AlgorithmPicker ids={methods.map((x) => x.id)} names={Object.fromEntries(methods.map((x) => [x.id, x.name]))} value={m.id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className="grid grid-cols-1 gap-3">
            {m.fields.map((f, i) => <Field key={`${m.id}-${f.label}`} label={f.label} hint={f.hint} value={cur[i] ?? ''} onChange={(v) => setField(i, v)} maxLength={f.maxLength ?? 80} multiline={f.multiline} rows={f.rows} />)}
          </div>
          <ExampleButtons labels={m.examples.map((e) => e.label)} onPick={(i) => setInputs({ ...inputs, [m.id]: [...m.examples[i].values] })} />
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
