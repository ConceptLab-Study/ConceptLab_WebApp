import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { GanttChart } from '../../../visualizers/charts/GanttChart';
import { colorFor } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_ARRIVAL, MAX_BURST, MAX_PROCESSES, MAX_QUANTUM, describeSchedule, fmt2,
  parseProcesses, traceSchedule, type SchedId, type SchedState,
} from './solver';

const EXAMPLES = [
  { label: 'Four processes', text: '0 8 3\n1 4 1\n2 9 4\n3 5 2' },
  { label: 'Same arrival time', text: '0 6 2\n0 8 1\n0 7 3\n0 3 4' },
  { label: 'Convoy effect', text: '0 24 3\n1 3 1\n2 3 2' },
  { label: 'CPU idle gap', text: '2 3 1\n10 2 2\n11 4 3' },
  { label: 'One process', text: '0 5 1' },
] as const;

type Made = { run: { id: SchedId; trace: ReturnType<typeof traceSchedule> } } | { error: string };

export function CpuSchedulingPage() {
  const [id, setId] = useState<SchedId>('fcfs');
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const [quantum, setQuantum] = useState('2');
  const algo = ALGORITHMS[id];

  const made = useMemo((): Made => {
    try {
      const procs = parseProcesses(text, id === 'priority');
      let q = 2;
      if (id === 'rr') {
        q = Number(quantum);
        if (quantum.trim() === '' || !Number.isInteger(q) || q < 1 || q > MAX_QUANTUM) throw new Error(`The time quantum must be a whole number from 1 to ${MAX_QUANTUM}`);
      }
      return { run: { id, trace: traceSchedule(id, procs, q) } };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, text, quantum]);
  const run = 'run' in made ? made.run : null;
  const total = run ? run.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = run ? run.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (run && step) {
    const st = step.state as SchedState;
    const r = run.trace.result;
    const names = st.procs.map((p) => p.name);
    const finished = st.completion.filter((c) => c !== null).length;
    const chip = (i: number) => (
      <li key={i} className="rounded px-2 py-0.5 text-sm font-medium text-white" style={{ backgroundColor: colorFor(i) }}>{names[i]}</li>
    );
    view = {
      answer: describeSchedule(r),
      visual: (
        <div className="space-y-4">
          <GanttChart segments={st.gantt} names={names} time={st.time} running={st.running} />
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-medium text-slate-700">{id === 'rr' ? 'Ready queue (front first)' : 'Waiting, in scheduling order'}</h2>
            {st.ready.length === 0 ? <span className="text-sm text-slate-500">empty</span> : <ul aria-label="Ready queue" className="flex flex-wrap gap-1">{st.ready.map(chip)}</ul>}
          </div>
          <div className="overflow-x-auto">
            <table aria-label="Processes" className="w-full min-w-[34rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-300 text-left text-xs text-slate-600">
                  <th className="py-1 pr-3 font-medium">Process</th>
                  <th className="pr-3 font-medium">Arrival</th>
                  <th className="pr-3 font-medium">Burst</th>
                  {id === 'priority' && <th className="pr-3 font-medium">Priority</th>}
                  <th className="pr-3 font-medium">Left</th>
                  <th className="pr-3 font-medium">Completion</th>
                  <th className="pr-3 font-medium">Turnaround</th>
                  <th className="font-medium">Waiting</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {st.procs.map((p, i) => {
                  const c = st.completion[i];
                  return (
                    <tr key={i} className={`border-b border-slate-200 ${i === st.running ? 'bg-brand-50' : ''}`}>
                      <td className="py-1 pr-3 font-sans font-medium"><span className="mr-1.5 inline-block size-2.5 rounded-sm align-middle" style={{ backgroundColor: colorFor(i) }} aria-hidden="true" />{p.name}</td>
                      <td className="pr-3">{p.arrival}</td>
                      <td className="pr-3">{p.burst}</td>
                      {id === 'priority' && <td className="pr-3">{p.priority}</td>}
                      <td className="pr-3">{st.remaining[i]}</td>
                      <td className="pr-3">{c ?? '–'}</td>
                      <td className="pr-3">{c === null ? '–' : c - p.arrival}</td>
                      <td>{c === null ? '–' : c - p.arrival - p.burst}</td>
                    </tr>
                  );
                })}
              </tbody>
              {st.status === 'done' && (
                <tfoot className="font-mono tabular-nums">
                  <tr><td className="pt-1 font-sans text-xs font-medium text-slate-600" colSpan={id === 'priority' ? 6 : 5}>Averages</td><td className="pt-1 pr-3">{fmt2(r.avgTurnaround)}</td><td className="pt-1">{fmt2(r.avgWaiting)}</td></tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ),
      legend: <span>Turnaround = completion − arrival. Waiting = turnaround − burst. Response = first run − arrival (average {fmt2(r.avgResponse)}).</span>,
      counters: (<>
        <Stat label="Time">{st.time}</Stat>
        <Stat label="CPU">{st.running === null ? 'idle' : names[st.running]}</Stat>
        <Stat label="Finished">{finished} of {st.procs.length}</Stat>
        <Stat label="Waiting">{st.ready.length}</Stat>
        {id === 'rr' && <Stat label="Quantum">{quantum}</Stat>}
      </>),
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. This schedule ran ${st.procs.length} process${st.procs.length === 1 ? '' : 'es'} in ${r.length} time units, with ${r.idle} idle.`,
    };
  }

  return (
    <AlgoLayout
      title="CPU scheduling"
      intro="Decide which process gets the CPU next, and read the result off a Gantt chart: completion, turnaround, waiting and response times."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<SchedId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Processes" hint={`one per line: arrival burst${id === 'priority' ? ' priority' : ''}`} value={text} onChange={setText} multiline rows={5} maxLength={400} />
          {id === 'rr' && <div className="max-w-xs"><Field label="Time quantum" hint={`1 to ${MAX_QUANTUM}`} value={quantum} onChange={setQuantum} inputMode="numeric" /></div>}
        </div>
        <p className="text-xs text-slate-600">
          Up to {MAX_PROCESSES} processes, arrival 0 to {MAX_ARRIVAL}, burst 1 to {MAX_BURST}. They are named P1, P2, … from the top. {id === 'priority' ? 'A smaller priority number means a higher priority.' : 'A third number (priority) is ignored here.'}
        </p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => setText(EXAMPLES[i].text)} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
