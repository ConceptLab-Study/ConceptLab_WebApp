import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { HeadPath } from '../../../visualizers/disk/HeadPath';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_CYLINDERS, MAX_REQUESTS, parseRequests, traceDisk, type Direction, type DiskId, type DiskState,
} from './solver';

const EXAMPLES = [
  { label: 'Textbook queue', requests: '98 183 37 122 14 124 65 67', head: '53', size: '200' },
  { label: 'Head in the middle', requests: '10 190 100 50 150', head: '100', size: '200' },
  { label: 'All on one side', requests: '60 70 80', head: '50', size: '100' },
  { label: 'Duplicate request', requests: '30 30 80', head: '30', size: '100' },
  { label: 'Small disk', requests: '5 7 3 9', head: '6', size: '10' },
] as const;

type Made = { trace: ReturnType<typeof traceDisk> } | { error: string };

const selectClass = 'rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:outline-none focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600';

export function DiskSchedulingPage() {
  const [id, setId] = useState<DiskId>('fcfs');
  const [requests, setRequests] = useState<string>(EXAMPLES[0].requests);
  const [head, setHead] = useState<string>(EXAMPLES[0].head);
  const [size, setSize] = useState<string>(EXAMPLES[0].size);
  const [direction, setDirection] = useState<Direction>('up');
  const [countJump, setCountJump] = useState(true);
  const algo = ALGORITHMS[id];

  const made = useMemo((): Made => {
    try {
      const cylinders = Number(size);
      if (size.trim() === '' || !Number.isInteger(cylinders) || cylinders < 2 || cylinders > MAX_CYLINDERS) throw new Error(`The disk size must be a whole number from 2 to ${MAX_CYLINDERS}`);
      const start = Number(head);
      if (head.trim() === '' || !Number.isInteger(start) || start < 0 || start >= cylinders) throw new Error(`The head must start at a whole number from 0 to ${cylinders - 1}`);
      const req = parseRequests(requests, cylinders);
      return { trace: traceDisk(id, req, start, cylinders, { direction, countJump }) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, requests, head, size, direction, countJump]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state as DiskState;
    const r = ok.trace.result;
    const n = st.requests.length;
    view = {
      answer: `Total head movement ${r.total} cylinders (average ${Math.round((r.total / n) * 100) / 100} per request)`,
      visual: (
        <div className="space-y-3">
          <HeadPath path={st.path} size={st.size} pending={st.pending} jumpsCounted={st.countJump} />
          <p className="text-sm text-slate-700">Served so far: {st.served.length === 0 ? 'none' : st.served.join(', ')}</p>
        </div>
      ),
      legend: (
        <>
          <Swatch className="border-slate-600 bg-slate-600">starting position</Swatch>
          <Swatch className="border-brand-hover bg-brand-700">request served</Swatch>
          <Swatch className="border-rose-800 bg-slate-50">disk end or jump</Swatch>
          <Swatch className="border-amber-700 bg-amber-700">waiting request (ticks on the top axis)</Swatch>
        </>
      ),
      counters: (<>
        <Stat label="Head at">{st.head}</Stat>
        <Stat label="Total movement">{st.total}</Stat>
        <Stat label="Served">{st.served.length} of {n}</Stat>
        <Stat label="Waiting">{st.pending.length === 0 ? '–' : st.pending.join(', ')}</Stat>
        {algo.usesDirection && <Stat label="Direction">{direction === 'up' ? 'up (higher)' : 'down (lower)'}</Stat>}
      </>),
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. ${n} request${n === 1 ? '' : 's'} on a disk of ${st.size} cylinders cost ${r.total} cylinders of movement in total. Try the other algorithms on the same queue to compare.`,
    };
  }

  return (
    <AlgoLayout
      title="Disk scheduling"
      intro="In which order should a disk arm serve its waiting requests? Watch the head move, and add up the distance it travels."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<DiskId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[3fr_1fr_1fr]">
          <Field label="Request queue" hint={`up to ${MAX_REQUESTS} cylinders`} value={requests} onChange={setRequests} maxLength={200} placeholder="98 183 37 122" />
          <Field label="Head starts at" value={head} onChange={setHead} inputMode="numeric" />
          <Field label="Disk size" hint="cylinders" value={size} onChange={setSize} inputMode="numeric" />
        </div>
        {(algo.usesDirection || algo.usesJump) && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {algo.usesDirection && (
              <label className="flex items-center gap-2">
                <span className="font-medium text-slate-700">Head moves first</span>
                <select aria-label="Head direction" value={direction} onChange={(e) => setDirection(e.target.value as Direction)} className={selectClass}>
                  <option value="up">towards higher cylinders</option>
                  <option value="down">towards lower cylinders</option>
                </select>
              </label>
            )}
            {algo.usesJump && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={countJump} onChange={(e) => setCountJump(e.target.checked)} className="size-4 accent-brand-700" />
                <span className="text-slate-700">Count the return jump in the total</span>
              </label>
            )}
          </div>
        )}
        <p className="text-xs text-slate-600">Cylinders are numbered 0 to (disk size − 1). SCAN and C-SCAN go to the disk end; LOOK and C-LOOK turn at the last request.</p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setRequests(EXAMPLES[i].requests); setHead(EXAMPLES[i].head); setSize(EXAMPLES[i].size); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
