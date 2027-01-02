import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { SyncBoard } from '../../../visualizers/tables/SyncBoard';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeSync, parseSchedule, traceSync, type SyncId } from './solver';

interface Form { buffer: string; count: string; schedule: string }
const EXAMPLES: readonly { label: string; id: SyncId; patch: Partial<Form> }[] = [
  { label: 'Buffer fills up', id: 'prodcons', patch: { buffer: '3', schedule: 'P*20 C*5' } },
  { label: 'Consumer first', id: 'prodcons', patch: { buffer: '3', schedule: 'C*3 P*5 C*5' } },
  { label: 'Buffer of one', id: 'prodcons', patch: { buffer: '1', schedule: 'P*5 P*5 C*5 P*5 C*5' } },
  { label: 'Deadlock', id: 'philosophers', patch: { count: '5', schedule: '0 1 2 3 4 0 1 2 3 4' } },
  { label: 'Lucky schedule', id: 'philosophers', patch: { count: '5', schedule: '0*5 2*5 1*5 3*5' } },
  { label: 'Same schedule, ordered', id: 'ordered', patch: { count: '5', schedule: '0 1 2 3 4 0 1 2 3 4 3*4 2*4 1*4' } },
];
const INITIAL: Form = { buffer: '3', count: '5', schedule: 'P*20 C*5' };

export function SynchronizationPage() {
  const [id, setId] = useState<SyncId>('prodcons');
  const [form, setForm] = useState<Form>(INITIAL);
  const algo = ALGORITHMS[id];
  const set = (k: keyof Form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  const made = useMemo(() => {
    try {
      const n = Number(form.count);
      const schedule = parseSchedule(form.schedule, id, n);
      return { trace: traceSync(id, { buffer: Number(form.buffer), philosophers: n }, schedule) };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, form]);
  const trace = 'trace' in made ? made.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (trace && step) {
    const st = step.state;
    view = {
      answer: describeSync(id, trace.result),
      visual: <SyncBoard state={st} />,
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">just ran</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">blocked</Swatch>
        {id !== 'prodcons' && <Swatch className="border-green-700 bg-green-300">eating</Swatch>}
      </>,
      counters: (<>
        <Stat label="Schedule step">{st.position} of {st.total}</Stat>
        <Stat label="Verdict">{st.verdict === 'deadlock' ? 'Deadlock' : st.verdict === 'finished' ? 'Finished' : 'Running'}</Stat>
      </>),
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}.`,
    };
  }
  const pick = (i: number) => { const e = EXAMPLES[i]; setId(e.id); setForm((p) => ({ ...p, ...e.patch })); };
  const hint = id === 'prodcons' ? 'P = producer, C = consumer, P*5 = five steps' : `philosopher numbers, 2*3 = three steps`;
  return (
    <AlgoLayout
      title="Synchronization"
      intro="Threads share data using semaphores. You choose the order in which they run, one instruction per step, and see who waits and when it deadlocks."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<SyncId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {id === 'prodcons'
            ? <Field label="Buffer size" hint={`${LIMITS.minBuffer} to ${LIMITS.maxBuffer}`} value={form.buffer} onChange={set('buffer')} inputMode="numeric" maxLength={2} />
            : <Field label="Philosophers" hint={`${LIMITS.minPhilosophers} to ${LIMITS.maxPhilosophers}`} value={form.count} onChange={set('count')} inputMode="numeric" maxLength={2} />}
          <div className="sm:col-span-2"><Field label="Schedule" hint={`${hint}, up to ${LIMITS.maxSteps} steps`} value={form.schedule} onChange={set('schedule')} maxLength={120} /></div>
        </div>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={pick} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
