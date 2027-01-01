import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { PlaybackControls } from '../../../components/playback/PlaybackControls';
import { CodeViewer } from '../../../components/code-viewer/CodeViewer';
import { StepExplanation } from '../../../components/step-explanation/StepExplanation';
import { BarChart, type BarTone } from '../../../visualizers/charts/BarChart';
import { parseNumberList } from '../../../utils/numberList';
import { ALGORITHMS, ALGORITHM_IDS, PIVOT_RULES, describeResult, stabilityReport, traceSort, type PivotRule, type SortAlgorithmId, type SortState } from './solver';

const ITEM_LIMIT = 30;
const TEXT_LIMIT = 300;

const EXAMPLES = [
  { label: 'Mixed', list: '5, 2, 9, 1, 7, 3, 8, 4' },
  { label: 'Already sorted', list: '1, 2, 3, 4, 5, 6, 7, 8' },
  { label: 'Reversed', list: '8, 7, 6, 5, 4, 3, 2, 1' },
  { label: 'With duplicates', list: '4, 2, 4, 1, 2, 3, 1' },
  { label: 'Small whole numbers', list: '170, 45, 75, 90, 802, 24, 2, 66' },
  { label: 'Single item', list: '7' },
  { label: 'Empty list', list: '' },
] as const;

type Prepared = { ok: true; values: number[] } | { ok: false; error: string };

function prepare(text: string): Prepared {
  try {
    const values = parseNumberList(text);
    if (values.length > ITEM_LIMIT) return { ok: false, error: `List: please use at most ${ITEM_LIMIT} numbers (you entered ${values.length})` };
    return { ok: true, values };
  } catch (e) {
    return { ok: false, error: `List: ${e instanceof Error ? e.message : 'invalid'}` };
  }
}

/** How each bar is drawn, from the state alone. */
function barTones(st: SortState): Record<number, BarTone> {
  const tones: Record<number, BarTone> = {};
  const done = new Set(st.done);
  st.values.forEach((_, i) => {
    if (done.has(i)) tones[i] = 'done';
    else if (st.range && (i < st.range[0] || i > st.range[1])) tones[i] = 'dim';
    else tones[i] = 'default';
  });
  if (st.marked !== null) tones[st.marked] = 'marked';
  st.active.forEach((i) => { tones[i] = 'active'; });
  return tones;
}

function pointerLabels(st: SortState): Record<number, string> {
  return st.marked !== null && st.markedLabel ? { [st.marked]: st.markedLabel } : {};
}

const Swatch = ({ className, children }: { className: string; children: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true" className={`inline-block size-3 rounded-sm ${className}`} />
    {children}
  </span>
);

export function SortingPage() {
  const [algoId, setAlgoId] = useState<SortAlgorithmId>('bubble');
  const [listText, setListText] = useState<string>(EXAMPLES[0].list);
  const [pivot, setPivot] = useState<PivotRule>('last');

  const algo = ALGORITHMS[algoId];
  const prepared = useMemo(() => prepare(listText), [listText]);
  const made = useMemo(() => {
    if (!prepared.ok) return { trace: null, error: null as string | null };
    try { return { trace: traceSort(algoId, prepared.values, { pivot }), error: null as string | null }; }
    catch (e) { return { trace: null, error: e instanceof Error ? e.message : 'This list cannot be sorted this way' }; }
  }, [prepared, algoId, pivot]);
  const trace = made.trace;
  const run = useExecution(trace ? trace.steps.length : 0);
  const step = trace ? trace.steps[Math.min(run.index, trace.steps.length - 1)] : null;
  const st = step?.state ?? null;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-2xl font-semibold">Sorting</h1>
        <p className="mt-1 max-w-prose text-slate-700">
          Watch ten sorting algorithms put the same list in order. Pick one, change the numbers, and step through every comparison and swap.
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
        {algoId === 'quick' && (
          <label className="block max-w-xs text-sm font-medium text-slate-800">Pivot rule
            <select aria-label="Pivot rule" value={pivot} onChange={(e) => setPivot(e.target.value as PivotRule)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
              {(Object.keys(PIVOT_RULES) as PivotRule[]).map((k) => <option key={k} value={k}>{PIVOT_RULES[k]}</option>)}
            </select>
          </label>
        )}
      </section>

      <section aria-label="Quick reference" className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800 md:grid-cols-3">
        <div>
          <h2 className="font-semibold">Cost</h2>
          <p className="mt-1">Best {algo.best}, average {algo.average}, worst {algo.worst}. Extra space {algo.space}.</p>
        </div>
        <div>
          <h2 className="font-semibold">Properties</h2>
          <p className="mt-1">{algo.stable ? 'Stable' : 'Not stable'} (equal values {algo.stable ? 'keep' : 'may lose'} their original order). {algo.inPlace ? 'Sorts in place.' : 'Needs extra memory.'}</p>
        </div>
        <div>
          <h2 className="font-semibold">Exam tip</h2>
          <p className="mt-1">{algo.tip}</p>
        </div>
      </section>

      <section aria-label="Input" className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">List to sort (up to {ITEM_LIMIT} numbers, separated by commas or spaces)</span>
          <input
            value={listText}
            onChange={(e) => setListText(e.target.value)}
            maxLength={TEXT_LIMIT}
            spellCheck={false}
            autoComplete="off"
            aria-label="List to sort"
            placeholder="For example 5, 2, 9, 1"
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-lg text-slate-900 focus:outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Examples">
          <span className="text-sm text-slate-600">Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => setListText(ex.list)}
              className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </section>

      {!prepared.ok && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">{prepared.error}</div>
      )}
      {made.error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">{algo.name}: {made.error}. Pick a different list or another algorithm.</div>
      )}

      {trace && st && step && (
        <>
          <section aria-label="Answer" className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3">
            <p className="text-sm text-slate-600">Answer</p>
            <p className="text-lg font-semibold">{describeResult(trace.result)}</p>
            {prepared.ok && <p className="mt-1 text-sm text-slate-700">{stabilityReport(prepared.values, trace.result).text}</p>}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="space-y-4">
              <section aria-label="List">
                <h2 className="mb-2 text-sm font-medium text-slate-700">List <span className="font-normal text-slate-600">(bar height shows the order; the number above each bar is its value)</span></h2>
                <BarChart values={st.values} tones={barTones(st)} pointers={pointerLabels(st)} label="Bar" emptyText="Empty list: nothing to sort" />
                {st.aux && (
                  <div role="group" aria-label={st.aux.title} className="mt-2 rounded-md border border-slate-300 bg-slate-100 p-2 text-xs">
                    <p className="mb-1 font-medium text-slate-700">{st.aux.title}</p>
                    <ul className="flex flex-wrap gap-1">{st.aux.cells.map((c, i) => <li key={i} className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono tabular-nums">{c}</li>)}</ul>
                  </div>
                )}
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                  <Swatch className="bg-amber-500">being compared or moved</Swatch>
                  <Swatch className="bg-indigo-500">pivot or minimum</Swatch>
                  <Swatch className="bg-teal-600">{algo.doneMeaning === 'final' ? 'in its final place' : 'sorted so far'}</Swatch>
                  <Swatch className="bg-slate-300">outside the current range</Swatch>
                </p>
              </section>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                <div className="flex gap-2"><dt className="text-slate-600">Comparisons</dt><dd className="tabular-nums">{st.comparisons}</dd></div>
                <div className="flex gap-2"><dt className="text-slate-600">{algo.moveWord === 'writes' ? 'Writes' : 'Swaps'}</dt><dd className="tabular-nums">{st.moves}</dd></div>
                {(algo.id === 'insertion' || algo.id === 'shell') && (
                  <div className="flex gap-2"><dt className="text-slate-600">Key</dt><dd className="font-mono tabular-nums">{st.held === null ? '–' : st.held}</dd></div>
                )}
                <div className="flex gap-2">
                  <dt className="text-slate-600">Status</dt>
                  <dd className="font-semibold">{st.status === 'done' ? 'Sorted' : 'Sorting'}</dd>
                </div>
              </dl>
            </div>
            <CodeViewer lines={algo.pseudocode} activeLine={step.line} />
          </div>

          <StepExplanation action={step.action} explanation={step.explanation} />

          <PlaybackControls
            index={run.index}
            total={trace.steps.length}
            playing={run.playing}
            speed={run.speed}
            onReset={run.reset}
            onPrev={run.prev}
            onNext={run.next}
            onPlay={run.play}
            onPause={run.pause}
            onJump={run.jump}
            onSpeed={run.setSpeed}
          />

          <section aria-label="Complexity" className="text-sm text-slate-700">
            <h2 className="font-semibold text-slate-900">Complexity</h2>
            <p className="mt-1">
              {algo.name}: best {algo.best}, average {algo.average}, worst {algo.worst}; extra space {algo.space}.
              {prepared.ok && prepared.values.length > 1 && <> On this list of {prepared.values.length} it made {trace.result.comparisons} comparisons and {trace.result.moves} {algo.moveWord}.</>}
            </p>
          </section>
        </>
      )}
    </main>
  );
}
