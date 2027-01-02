import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, Stat, Swatch } from '../../../components/algo-ui/AlgoLayout';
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
    <AlgoLayout
      title="Sorting"
      intro="Watch ten sorting algorithms put the same list in order. Pick one, change the numbers, and step through every comparison and swap."
      picker={(
        <AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((id) => [id, ALGORITHMS[id].name])) as Record<SortAlgorithmId, string>} value={algoId} onChange={setAlgoId} summary={algo.summary}>
        {algoId === 'quick' && (
          <label className="block max-w-xs text-sm font-medium text-slate-800">Pivot rule
            <select aria-label="Pivot rule" value={pivot} onChange={(e) => setPivot(e.target.value as PivotRule)} className="mt-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
              {(Object.keys(PIVOT_RULES) as PivotRule[]).map((k) => <option key={k} value={k}>{PIVOT_RULES[k]}</option>)}
            </select>
          </label>
        )}
        </AlgorithmPicker>
      )}
      reference={(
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
      )}
      inputs={(
        <>
          <Field label="List to sort" hint={`up to ${ITEM_LIMIT} numbers, separated by commas or spaces`} value={listText} onChange={setListText} maxLength={TEXT_LIMIT} placeholder="For example 5, 2, 9, 1" />
          <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => setListText(EXAMPLES[i].list)} />
        </>
      )}
      error={(
        <>
          {!prepared.ok && <ErrorBox>{prepared.error}</ErrorBox>}
          {made.error && <ErrorBox>{`${algo.name}: ${made.error}. Pick a different list or another algorithm.`}</ErrorBox>}
        </>
      )}
      run={trace && st && step ? {
        answer: describeResult(trace.result),
        answerNote: prepared.ok && <p className="mt-1 text-sm text-slate-700">{stabilityReport(prepared.values, trace.result).text}</p>,
        visual: (
              <section aria-label="List">
                <h2 className="mb-2 text-sm font-medium text-slate-700">List <span className="font-normal text-slate-600">(bar height shows the order; the number above each bar is its value)</span></h2>
                <BarChart values={st.values} tones={barTones(st)} pointers={pointerLabels(st)} label="Bar" emptyText="Empty list: nothing to sort" />
                {st.aux && (
                  <div role="group" aria-label={st.aux.title} className="mt-2 rounded-md border border-slate-300 bg-slate-100 p-2 text-xs">
                    <p className="mb-1 font-medium text-slate-700">{st.aux.title}</p>
                    <ul className="flex flex-wrap gap-1">{st.aux.cells.map((c, i) => <li key={i} className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono tabular-nums">{c}</li>)}</ul>
                  </div>
                )}
              </section>
        ),
        legend: (
          <>
                  <Swatch className="border-transparent bg-amber-500">being compared or moved</Swatch>
                  <Swatch className="border-transparent bg-indigo-500">pivot or minimum</Swatch>
                  <Swatch className="border-transparent bg-brand-600">{algo.doneMeaning === 'final' ? 'in its final place' : 'sorted so far'}</Swatch>
                  <Swatch className="border-transparent bg-slate-300">outside the current range</Swatch>
          </>
        ),
        counters: (
          <>
            <Stat label="Comparisons">{st.comparisons}</Stat>
            <Stat label={algo.moveWord === 'writes' ? 'Writes' : 'Swaps'}>{st.moves}</Stat>
            {(algo.id === 'insertion' || algo.id === 'shell') && <Stat label="Key">{st.held === null ? '–' : st.held}</Stat>}
            <Stat label="Status" valueClass="font-semibold">{st.status === 'done' ? 'Sorted' : 'Sorting'}</Stat>
          </>
        ),
        code: algo.pseudocode,
        line: step.line,
        action: step.action,
        explanation: step.explanation,
        exec: run,
        total: trace.steps.length,
        complexity: (
          <>
            {algo.name}: best {algo.best}, average {algo.average}, worst {algo.worst}; extra space {algo.space}.
            {prepared.ok && prepared.values.length > 1 && <> On this list of {prepared.values.length} it made {trace.result.comparisons} comparisons and {trace.result.moves} {algo.moveWord}.</>}
          </>
        ),
      } : null}
    />
  );
}
