import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { VizPlot } from '../../../visualizers/charts/VizPlot';
import type { VizTrace } from './viz';

export interface AlgoInfo { name: string; summary: string; rule: string; shortcut: string; mistake: string; time: string; space: string; code: readonly string[] }
export interface FieldDef { key: string; label: string; hint?: string; initial: string; multiline?: boolean; rows?: number; for?: readonly string[] }
export interface PageConfig<Id extends string> {
  title: string;
  intro: string;
  ids: readonly Id[];
  algorithms: Readonly<Record<Id, AlgoInfo>>;
  fields: readonly FieldDef[];
  examples: readonly { label: string; id: Id; patch: Readonly<Record<string, string>> }[];
  run: (id: Id, values: Readonly<Record<string, string>>) => VizTrace;
}

/** One page shell for the statistics modules: picker, input fields per algorithm, examples, playback, plot and code. */
export function StatsPage<Id extends string>({ config }: { config: PageConfig<Id> }) {
  const [id, setId] = useState<Id>(config.ids[0]);
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(config.fields.map((f) => [f.key, f.initial])));
  const algo = config.algorithms[id];
  const made = useMemo((): { trace: VizTrace } | { error: string } => {
    try { return { trace: config.run(id, form) }; } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [config, id, form]);
  const trace = 'trace' in made ? made.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;
  const shown = config.fields.filter((f) => !f.for || f.for.includes(id));

  let view: RunView | null = null;
  if (trace && step) {
    view = {
      answer: trace.result.answer,
      visual: <VizPlot state={step.state} />,
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">highlighted</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">shaded area (probability, rejection region)</Swatch>
      </>,
      counters: <Stat label="Results found">{step.state.results.length}</Stat>,
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}.`,
    };
  }
  const pick = (i: number) => { const e = config.examples[i]; setId(e.id); setForm((p) => ({ ...p, ...e.patch })); };
  return (
    <AlgoLayout
      title={config.title}
      intro={config.intro}
      picker={<AlgorithmPicker ids={config.ids} names={Object.fromEntries(config.ids.map((k) => [k, config.algorithms[k].name])) as Record<Id, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {shown.map((f) => <div key={f.key} className={f.multiline ? 'sm:col-span-2' : ''}><Field label={f.label} hint={f.hint} value={form[f.key]} onChange={(v) => setForm((p) => ({ ...p, [f.key]: v }))} multiline={f.multiline} rows={f.rows} maxLength={f.multiline ? 400 : 120} /></div>)}
        </div>
        <ExampleButtons labels={config.examples.map((e) => e.label)} onPick={pick} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
