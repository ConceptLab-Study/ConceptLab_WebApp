import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { StatPlot } from '../../../visualizers/charts/StatPlot';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeStats, traceCenter, traceCorrelation, traceQuartiles, traceShape, traceSpread, type StatId } from './solver';

interface Form { data: string; x: string; y: string }
const EXAMPLES: readonly { label: string; id: StatId; patch: Partial<Form> }[] = [
  { label: 'Exam scores', id: 'center', patch: { data: '72, 85, 90, 85, 60, 78, 95, 85, 70' } },
  { label: 'Even count, two modes', id: 'center', patch: { data: '4, 8, 8, 5, 5, 9' } },
  { label: 'Spread', id: 'spread', patch: { data: '2, 4, 4, 4, 5, 5, 7, 9' } },
  { label: 'With an outlier', id: 'quartiles', patch: { data: '12, 15, 14, 10, 8, 12, 14, 13, 40' } },
  { label: 'Right-skewed', id: 'shape', patch: { data: '1, 2, 2, 3, 3, 3, 4, 5, 9, 15' } },
  { label: 'Rising together', id: 'correlation', patch: { x: '1, 2, 3, 4, 5, 6', y: '2, 4, 5, 4, 6, 8' } },
  { label: 'Falling', id: 'correlation', patch: { x: '1, 2, 3, 4, 5, 6', y: '9, 8, 6, 5, 3, 2' } },
  { label: 'No pattern', id: 'correlation', patch: { x: '1, 2, 3, 4, 5, 6', y: '5, 1, 6, 2, 6, 1' } },
];
const INITIAL: Form = { data: '72, 85, 90, 85, 60, 78, 95, 85, 70', x: '1, 2, 3, 4, 5, 6', y: '2, 4, 5, 4, 6, 8' };

const nums = (text: string, what: string) => text.split(/[\s,;]+/).filter(Boolean).map((p) => {
  const v = Number(p);
  if (!Number.isFinite(v)) throw new Error(`"${p}" in ${what} is not a number`);
  return v;
});

export function DescriptivePage() {
  const [id, setId] = useState<StatId>('center');
  const [form, setForm] = useState<Form>(INITIAL);
  const algo = ALGORITHMS[id];
  const set = (k: keyof Form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  const made = useMemo(() => {
    try {
      if (id === 'correlation') return { trace: traceCorrelation(nums(form.x, 'X'), nums(form.y, 'Y')) };
      const d = nums(form.data, 'the data');
      const trace = id === 'center' ? traceCenter(d) : id === 'spread' ? traceSpread(d) : id === 'quartiles' ? traceQuartiles(d) : traceShape(d);
      return { trace };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, form]);
  const trace = 'trace' in made ? made.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (trace && step) {
    view = {
      answer: describeStats(id, trace.result),
      visual: <StatPlot state={step.state} label={id === 'correlation' ? 'Scatter plot' : id === 'quartiles' ? 'Dot plot and box plot' : 'Dot plot'} />,
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">highlighted values</Swatch>
        {id === 'quartiles' && <Swatch className="border-rose-700 bg-rose-100">outlier</Swatch>}
        <Swatch className="border-slate-400 bg-slate-200">dashed lines mark the statistic</Swatch>
      </>,
      counters: <Stat label="Values">{trace.result.n}</Stat>,
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}, for n = ${trace.result.n}.`,
    };
  }
  const pick = (i: number) => { const e = EXAMPLES[i]; setId(e.id); setForm((p) => ({ ...p, ...e.patch })); };
  return (
    <AlgoLayout
      title="Descriptive statistics"
      intro="Summarise a list of numbers: centre, spread, quartiles and outliers, shape, and the link between two variables. Step through each formula."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<StatId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        {id === 'correlation' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="X values" hint={`up to ${LIMITS.maxValues}, separated by commas`} value={form.x} onChange={set('x')} maxLength={200} />
            <Field label="Y values" hint="same number of values as X" value={form.y} onChange={set('y')} maxLength={200} />
          </div>
        ) : (
          <Field label="Data" hint={`numbers separated by commas or spaces, up to ${LIMITS.maxValues}`} value={form.data} onChange={set('data')} maxLength={200} />
        )}
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={pick} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
