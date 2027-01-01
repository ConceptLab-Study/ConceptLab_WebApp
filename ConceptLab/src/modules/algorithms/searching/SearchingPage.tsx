import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { PlaybackControls } from '../../../components/playback/PlaybackControls';
import { CodeViewer } from '../../../components/code-viewer/CodeViewer';
import { StepExplanation } from '../../../components/step-explanation/StepExplanation';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { parseNumberList } from '../../../utils/numberList';
import {
  ALGORITHMS, ALGORITHM_IDS, describeLinear, describeSliding, describeTwoPointer, firstUnsortedIndex, fmt,
  traceLinearSearch, traceSlidingWindow, traceTwoPointer,
  type LinearState, type SearchAlgorithmId, type SlidingState, type TwoPointerState,
} from './solver';

const ITEM_LIMIT = 60;
const TEXT_LIMIT = 400;

interface Inputs { list: string; param: string }
interface Example { label: string; list: string; param: string }

const EXAMPLES: Record<SearchAlgorithmId, readonly Example[]> = {
  linear: [
    { label: 'Found in the middle', list: '4, 9, 2, 7, 5, 1', param: '7' },
    { label: 'First item', list: '4, 9, 2, 7, 5, 1', param: '4' },
    { label: 'Not in the list', list: '4, 9, 2, 7, 5, 1', param: '8' },
    { label: 'Duplicates', list: '3, 6, 3, 8, 3', param: '3' },
    { label: 'Empty list', list: '', param: '5' },
  ],
  'two-pointer': [
    { label: 'Pair exists', list: '1, 3, 4, 6, 8, 11, 15', param: '14' },
    { label: 'No pair', list: '1, 3, 4, 6, 8, 11, 15', param: '2' },
    { label: 'Pair at the ends', list: '1, 3, 4, 6, 8, 11, 15', param: '16' },
    { label: 'Negative numbers', list: '-7, -3, 0, 2, 5, 9', param: '2' },
    { label: 'One item', list: '5', param: '5' },
  ],
  'sliding-window': [
    { label: 'Window of 3', list: '2, 1, 5, 1, 3, 2, 7, 1', param: '3' },
    { label: 'Window of 1', list: '2, 1, 5, 1, 3, 2, 7, 1', param: '1' },
    { label: 'Whole list', list: '2, 1, 5, 1, 3, 2', param: '6' },
    { label: 'Negative numbers', list: '-4, -1, -3, -2, -6', param: '2' },
    { label: 'Tie (earliest wins)', list: '1, 3, 3, 1', param: '2' },
  ],
};

const DEFAULTS = Object.fromEntries(ALGORITHM_IDS.map((id) => [id, { list: EXAMPLES[id][0].list, param: EXAMPLES[id][0].param }])) as Record<SearchAlgorithmId, Inputs>;

const PARAM_LABEL: Record<SearchAlgorithmId, string> = {
  linear: 'Target',
  'two-pointer': 'Target sum',
  'sliding-window': 'Window size k',
};
const LIST_LABEL: Record<SearchAlgorithmId, string> = {
  linear: 'List',
  'two-pointer': 'Sorted list',
  'sliding-window': 'List',
};

type Prepared =
  | { ok: true; values: number[]; param: number }
  | { ok: false; error: string; canSort: boolean; values?: number[] };

function prepare(id: SearchAlgorithmId, input: Inputs): Prepared {
  let values: number[];
  try {
    values = parseNumberList(input.list);
  } catch (e) {
    return { ok: false, error: `List: ${e instanceof Error ? e.message : 'invalid'}`, canSort: false };
  }
  if (values.length > ITEM_LIMIT) return { ok: false, error: `List: please use at most ${ITEM_LIMIT} numbers (you entered ${values.length})`, canSort: false };
  const name = PARAM_LABEL[id];
  if (input.param.trim() === '') return { ok: false, error: `Enter a value for ${name.toLowerCase()}`, canSort: false };
  const param = Number(input.param);
  if (!Number.isFinite(param)) return { ok: false, error: `${name}: "${input.param.trim()}" is not a number`, canSort: false };
  if (id === 'sliding-window') {
    if (!Number.isInteger(param) || param < 1) return { ok: false, error: 'Window size k must be a whole number of at least 1', canSort: false };
    if (param > values.length) return { ok: false, error: `Window size k = ${param} is larger than the list (${values.length} item${values.length === 1 ? '' : 's'})`, canSort: false };
  }
  if (id === 'two-pointer') {
    const bad = firstUnsortedIndex(values);
    if (bad !== -1) {
      return { ok: false, canSort: true, values, error: `The list must be sorted from smallest to largest: a[${bad}] = ${values[bad]} is larger than a[${bad + 1}] = ${values[bad + 1]}` };
    }
  }
  return { ok: true, values, param };
}

type Run =
  | { id: 'linear'; trace: ReturnType<typeof traceLinearSearch> }
  | { id: 'two-pointer'; trace: ReturnType<typeof traceTwoPointer> }
  | { id: 'sliding-window'; trace: ReturnType<typeof traceSlidingWindow> };

function makeRun(id: SearchAlgorithmId, p: Prepared): Run | null {
  if (!p.ok) return null;
  if (id === 'linear') return { id, trace: traceLinearSearch(p.values, p.param) };
  if (id === 'two-pointer') return { id, trace: traceTwoPointer(p.values, p.param) };
  return { id, trace: traceSlidingWindow(p.values, p.param) };
}

/* How each cell is drawn, from the state alone. */
function linearView(st: LinearState) {
  const tones: Record<number, CellTone> = {};
  const pointers: Record<number, string> = {};
  st.values.forEach((_, i) => {
    if (st.status === 'not-found') tones[i] = 'dim';
    else if (st.status === 'found') tones[i] = i === st.foundIndex ? 'done' : 'dim';
    else if (st.index !== null && i < st.index) tones[i] = 'dim';
    else tones[i] = i === st.index ? 'active' : 'default';
  });
  if (st.index !== null && st.status === 'running') pointers[st.index] = 'i';
  return { tones, pointers };
}

function twoPointerView(st: TwoPointerState) {
  const tones: Record<number, CellTone> = {};
  const pointers: Record<number, string> = {};
  st.values.forEach((_, i) => {
    if (st.status === 'found') tones[i] = st.pair && (i === st.pair[0] || i === st.pair[1]) ? 'done' : 'dim';
    else if (st.status === 'not-found') tones[i] = 'dim';
    else if (i < st.left || i > st.right) tones[i] = 'dim';
    else tones[i] = i === st.left || i === st.right ? 'active' : 'default';
  });
  if (st.status !== 'not-found') {
    const at: Record<number, string[]> = {};
    (at[st.left] ??= []).push('L');
    (at[st.right] ??= []).push('R');
    Object.entries(at).forEach(([i, labels]) => {
      if (Number(i) >= 0 && Number(i) < st.values.length) pointers[Number(i)] = labels.join('/');
    });
  }
  return { tones, pointers };
}

function slidingView(st: SlidingState) {
  const tones: Record<number, CellTone> = {};
  const pointers: Record<number, string> = {};
  const inBest = (i: number) => i >= st.bestStart && i < st.bestStart + st.k;
  st.values.forEach((_, i) => {
    if (st.status === 'done') tones[i] = inBest(i) ? 'done' : 'dim';
    else if (i >= st.start && i <= st.end) tones[i] = 'active';
    else tones[i] = inBest(i) ? 'done' : 'default';
  });
  const at: Record<number, string[]> = {};
  if (st.status === 'running') (at[st.start] ??= []).push('S');
  (at[st.bestStart] ??= []).push('B');
  Object.entries(at).forEach(([i, labels]) => { pointers[Number(i)] = labels.join('/'); });
  return { tones, pointers };
}

const Stat = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex gap-2"><dt className="text-slate-600">{label}</dt><dd className="font-mono tabular-nums">{children}</dd></div>
);

const Swatch = ({ className, children }: { className: string; children: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true" className={`inline-block size-3 rounded-sm border ${className}`} />
    {children}
  </span>
);

const fieldClass =
  'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-lg text-slate-900 focus:outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600';

export function SearchingPage() {
  const [algoId, setAlgoId] = useState<SearchAlgorithmId>('linear');
  const [inputs, setInputs] = useState<Record<SearchAlgorithmId, Inputs>>(DEFAULTS);
  const algo = ALGORITHMS[algoId];
  const input = inputs[algoId];
  const setInput = (patch: Partial<Inputs>) => setInputs((prev) => ({ ...prev, [algoId]: { ...prev[algoId], ...patch } }));

  const prepared = useMemo(() => prepare(algoId, input), [algoId, input]);
  const run = useMemo(() => makeRun(algoId, prepared), [algoId, prepared]);
  const total = run ? run.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = run ? run.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: { tones: Record<number, CellTone>; pointers: Record<number, string> } | null = null;
  let answer = '';
  let counters: React.ReactNode = null;
  let complexity = '';
  const n = prepared.ok ? prepared.values.length : 0;

  if (run && step && prepared.ok) {
    if (run.id === 'linear') {
      const st = step.state as LinearState;
      view = linearView(st);
      answer = describeLinear(prepared.param, run.trace.result);
      counters = (<>
        <Stat label="Target">{fmt(st.target)}</Stat>
        <Stat label="i">{st.index === null ? '–' : st.index}</Stat>
        <Stat label="Comparisons">{st.comparisons}</Stat>
        <Stat label="Status">{st.status === 'running' ? 'Searching' : st.status === 'found' ? 'Found' : 'Not found'}</Stat>
      </>);
      complexity = n > 0 ? ` For this list of ${n}, this search made ${run.trace.result.comparisons} comparison${run.trace.result.comparisons === 1 ? '' : 's'}; the most it can need is ${n}.` : '';
    } else if (run.id === 'two-pointer') {
      const st = step.state as TwoPointerState;
      view = twoPointerView(st);
      answer = describeTwoPointer(prepared.param, run.trace.result, prepared.values);
      counters = (<>
        <Stat label="Target sum">{fmt(st.target)}</Stat>
        <Stat label="left">{st.left}</Stat>
        <Stat label="right">{st.right}</Stat>
        <Stat label="Sum">{st.sum === null ? '–' : fmt(st.sum)}</Stat>
        <Stat label="Rounds">{st.rounds}</Stat>
        <Stat label="Status">{st.status === 'running' ? 'Searching' : st.status === 'found' ? 'Found' : 'Not found'}</Stat>
      </>);
      complexity = n > 1 ? ` For this list of ${n}, it needed ${run.trace.result.rounds} round${run.trace.result.rounds === 1 ? '' : 's'}; the most it can need is ${n - 1}. Trying every pair would take up to ${(n * (n - 1)) / 2}.` : '';
    } else {
      const st = step.state as SlidingState;
      view = slidingView(st);
      answer = describeSliding(run.trace.result);
      counters = (<>
        <Stat label="k">{st.k}</Stat>
        <Stat label="Window">{st.start}..{st.end}</Stat>
        <Stat label="Window sum">{fmt(st.sum)}</Stat>
        <Stat label="Best sum">{fmt(st.best)}</Stat>
        <Stat label="Best window">{st.bestStart}..{st.bestStart + st.k - 1}</Stat>
        <Stat label="Slides">{st.slides}</Stat>
        <Stat label="Status">{st.status === 'running' ? 'Sliding' : 'Done'}</Stat>
      </>);
      complexity = ` For this list of ${n} and k = ${prepared.param}, there are ${n - prepared.param + 1} window${n - prepared.param + 1 === 1 ? '' : 's'}. Recalculating every sum from scratch would take about ${(n - prepared.param + 1) * prepared.param} additions; sliding needed about ${prepared.param + 2 * run.trace.result.slides}.`;
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-2xl font-semibold">Searching</h1>
        <p className="mt-1 max-w-prose text-slate-700">
          Three ways to look through a list: one item at a time, with two pointers closing in, or with a window that slides along. Binary search has its own page.
        </p>
      </header>

      <section aria-label="Algorithm" className="space-y-2">
        <div role="group" aria-label="Choose an algorithm" className="flex flex-wrap gap-2">
          {ALGORITHM_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === algoId}
              onClick={() => setAlgoId(id)}
              className={`min-h-10 rounded-md border px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                id === algoId ? 'border-teal-800 bg-teal-700 text-white' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'
              }`}
            >
              {ALGORITHMS[id].name}
            </button>
          ))}
        </div>
        <p className="max-w-prose text-sm text-slate-700">{algo.summary}</p>
      </section>

      <section aria-label="Quick reference" className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800 md:grid-cols-3">
        <div><h2 className="font-semibold">Rule</h2><p className="mt-1">{algo.rule}</p></div>
        <div><h2 className="font-semibold">Shortcuts</h2><p className="mt-1">{algo.shortcut}</p></div>
        <div><h2 className="font-semibold">Common mistakes</h2><p className="mt-1">{algo.mistake}</p></div>
      </section>

      <section aria-label="Input" className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_11rem]">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{LIST_LABEL[algoId]} (up to {ITEM_LIMIT} numbers, separated by commas or spaces)</span>
            <input
              value={input.list}
              onChange={(e) => setInput({ list: e.target.value })}
              maxLength={TEXT_LIMIT}
              spellCheck={false}
              autoComplete="off"
              aria-label={LIST_LABEL[algoId]}
              placeholder="For example 4, 9, 2, 7"
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{PARAM_LABEL[algoId]}</span>
            <input
              value={input.param}
              onChange={(e) => setInput({ param: e.target.value })}
              inputMode={algoId === 'sliding-window' ? 'numeric' : 'decimal'}
              spellCheck={false}
              autoComplete="off"
              aria-label={PARAM_LABEL[algoId]}
              className={fieldClass}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Examples">
          <span className="text-sm text-slate-600">Try:</span>
          {EXAMPLES[algoId].map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => setInput({ list: ex.list, param: ex.param })}
              className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </section>

      {!prepared.ok && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
          <p>{prepared.error}</p>
          {prepared.canSort && prepared.values && (
            <button
              type="button"
              onClick={() => setInput({ list: [...prepared.values!].sort((a, b) => a - b).join(', ') })}
              className="rounded-md border border-rose-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-rose-800 hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Sort the list for me
            </button>
          )}
        </div>
      )}

      {run && step && view && prepared.ok && (
        <>
          <section aria-label="Answer" className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3">
            <p className="text-sm text-slate-600">Answer</p>
            <p className="text-lg font-semibold">{answer}</p>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="space-y-4">
              <section aria-label="Array">
                <h2 className="mb-2 text-sm font-medium text-slate-700">List</h2>
                <ArrayStrip items={prepared.values.map(fmt)} tones={view.tones} pointers={view.pointers} label="Item" emptyText="Empty list: nothing to search" />
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                  <Swatch className="border-teal-800 bg-teal-700">{algoId === 'sliding-window' ? 'current window' : 'being checked'}</Swatch>
                  <Swatch className="border-teal-200 bg-teal-50">{algoId === 'sliding-window' ? 'best window so far' : 'the answer'}</Swatch>
                  <Swatch className="border-slate-200 bg-slate-50">{algoId === 'sliding-window' ? 'not in a window' : 'ruled out'}</Swatch>
                </p>
              </section>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">{counters}</dl>
            </div>
            <CodeViewer lines={algo.pseudocode} activeLine={step.line} />
          </div>

          <StepExplanation action={step.action} explanation={step.explanation} />

          <PlaybackControls
            index={exec.index}
            total={total}
            playing={exec.playing}
            speed={exec.speed}
            onReset={exec.reset}
            onPrev={exec.prev}
            onNext={exec.next}
            onPlay={exec.play}
            onPause={exec.pause}
            onJump={exec.jump}
            onSpeed={exec.setSpeed}
          />

          <section aria-label="Complexity" className="text-sm text-slate-700">
            <h2 className="font-semibold text-slate-900">Complexity</h2>
            <p className="mt-1">{algo.name}: time {algo.time}, extra space {algo.space}.{complexity}</p>
          </section>
        </>
      )}
    </main>
  );
}
