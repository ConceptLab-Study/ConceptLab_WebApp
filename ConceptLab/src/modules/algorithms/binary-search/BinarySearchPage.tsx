import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, ErrorBox, ExampleButtons, Field, Stat, smallButton } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { parseNumberList } from '../../../utils/numberList';
import {
  describeResult, firstUnsortedIndex, maxIterations, PSEUDOCODE, traceBinarySearch, type BinarySearchState,
} from './solver';

const ITEM_LIMIT = 100;
const TEXT_LIMIT = 600;

const EXAMPLES = [
  { label: 'Found in the middle', list: '2, 5, 8, 12, 16, 23, 38, 56, 72, 91', target: '23' },
  { label: 'First item', list: '2, 5, 8, 12, 16, 23, 38, 56, 72, 91', target: '2' },
  { label: 'Not in the list', list: '2, 5, 8, 12, 16, 23, 38, 56, 72, 91', target: '40' },
  { label: 'Duplicates', list: '1, 2, 2, 2, 3, 5', target: '2' },
  { label: 'Empty list', list: '', target: '7' },
] as const;

type Prepared =
  | { ok: true; values: number[]; target: number }
  | { ok: false; error: string; canSort: boolean; values?: number[] };

function prepare(listText: string, targetText: string): Prepared {
  let values: number[];
  try {
    values = parseNumberList(listText);
  } catch (e) {
    return { ok: false, error: `List: ${e instanceof Error ? e.message : 'invalid'}`, canSort: false };
  }
  if (values.length > ITEM_LIMIT) {
    return { ok: false, error: `List: please use at most ${ITEM_LIMIT} numbers (you entered ${values.length})`, canSort: false };
  }
  if (targetText.trim() === '') return { ok: false, error: 'Enter the number to search for', canSort: false };
  const target = Number(targetText);
  if (!Number.isFinite(target)) return { ok: false, error: `Target: "${targetText.trim()}" is not a number`, canSort: false };
  const bad = firstUnsortedIndex(values);
  if (bad !== -1) {
    return {
      ok: false,
      canSort: true,
      values,
      error: `The list must be sorted from smallest to largest: a[${bad}] = ${values[bad]} is larger than a[${bad + 1}] = ${values[bad + 1]}`,
    };
  }
  return { ok: true, values, target };
}

/** How each cell is drawn, from the state alone. */
function cellTones(st: BinarySearchState): Record<number, CellTone> {
  const tones: Record<number, CellTone> = {};
  st.values.forEach((_, i) => {
    tones[i] = st.status === 'not-found' || i < st.low || i > st.high ? 'dim' : 'default';
  });
  // The middle cell only stands out while it is still inside the range. Once low or high has moved
  // past it, it is ruled out like the rest of that half.
  if (st.mid !== null && st.status !== 'not-found' && st.mid >= st.low && st.mid <= st.high) tones[st.mid] = 'active';
  return tones;
}

function pointerLabels(st: BinarySearchState): Record<number, string> {
  const at: Record<number, string[]> = {};
  const put = (i: number | null, label: string) => {
    if (i === null || i < 0 || i >= st.values.length) return;
    (at[i] ??= []).push(label);
  };
  if (st.status !== 'not-found') {
    put(st.low, 'L');
    if (st.mid !== null && st.mid >= st.low && st.mid <= st.high) put(st.mid, 'M');
    put(st.high, 'H');
  }
  return Object.fromEntries(Object.entries(at).map(([i, labels]) => [i, labels.join('/')]));
}

export function BinarySearchPage() {
  const [listText, setListText] = useState<string>(EXAMPLES[0].list);
  const [targetText, setTargetText] = useState<string>(EXAMPLES[0].target);

  const prepared = useMemo(() => prepare(listText, targetText), [listText, targetText]);
  const trace = useMemo(() => (prepared.ok ? traceBinarySearch(prepared.values, prepared.target) : null), [prepared]);
  const run = useExecution(trace ? trace.steps.length : 0);
  const step = trace ? trace.steps[Math.min(run.index, trace.steps.length - 1)] : null;
  const st = step?.state ?? null;

  const rangeSize = st ? Math.max(0, st.high - st.low + 1) : 0;
  const worst = prepared.ok ? maxIterations(prepared.values.length) : 0;

  return (
    <AlgoLayout
      title="Binary search"
      intro="Find a number in a sorted list by checking the middle and throwing away the half that cannot hold it."
      reference={(
      <section aria-label="Quick reference" className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800 md:grid-cols-3">
        <div>
          <h2 className="font-semibold">Rule</h2>
          <p className="mt-1">Keep a range [low, high]. Look at the middle. If it is too small, move low past it. If it is too big, move high before it. Stop when you find the target or the range is empty.</p>
        </div>
        <div>
          <h2 className="font-semibold">Shortcuts</h2>
          <p className="mt-1">Each step halves the range, so n items need at most ⌊log₂ n⌋ + 1 looks. A million items need 20.</p>
        </div>
        <div>
          <h2 className="font-semibold">Common mistakes</h2>
          <p className="mt-1">The list must be sorted. Use mid + 1 and mid − 1, not mid, or the loop can run forever. The loop condition is low ≤ high, not low &lt; high.</p>
        </div>
      </section>
      )}
      inputs={(
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_10rem]">
            <Field label="Sorted list" hint="separate with commas or spaces" value={listText} onChange={setListText} maxLength={TEXT_LIMIT} placeholder="For example 2, 5, 8, 12, 16" />
            <Field label="Target" value={targetText} onChange={setTargetText} inputMode="decimal" />
          </div>
          <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setListText(EXAMPLES[i].list); setTargetText(EXAMPLES[i].target); }} />
        </>
      )}
      error={!prepared.ok && (
        <ErrorBox
          action={prepared.canSort && prepared.values && (
            <button type="button" onClick={() => setListText([...prepared.values!].sort((a, b) => a - b).join(', '))} className={smallButton}>
              Sort the list for me
            </button>
          )}
        >
          {prepared.error}
        </ErrorBox>
      )}
      run={trace && st && step && prepared.ok ? {
        answer: describeResult(prepared.target, trace.result),
        answerTone: trace.result.found ? undefined : 'bad',
        visual: (
              <section aria-label="List">
                <h2 className="mb-2 text-sm font-medium text-slate-700">
                  List <span className="font-normal text-slate-600">(L = low, M = mid, H = high; faded cells are ruled out)</span>
                </h2>
                <ArrayStrip
                  items={prepared.values.map(String)}
                  tones={cellTones(st)}
                  pointers={pointerLabels(st)}
                  label="Item"
                  emptyText="Empty list: there is nothing to search"
                />
              </section>
        ),
        counters: (
          <>
                <Stat label="Target">{st.target}</Stat>
                <Stat label="low">{st.low}</Stat>
                <Stat label="high">{st.high}</Stat>
                <Stat label="mid">{st.mid === null ? '–' : st.mid}</Stat>
                <Stat label="Items left">{rangeSize}</Stat>
                <Stat label="Looks so far">{st.iterations}</Stat>
                <Stat label="Comparisons">{st.comparisons}</Stat>
                <Stat label="Status" valueClass={`font-semibold ${st.status === 'not-found' ? 'text-rose-800' : ''}`}>{st.status === 'running' ? 'Searching' : st.status === 'found' ? 'Found' : 'Not found'}</Stat>
          </>
        ),
        code: PSEUDOCODE,
        line: step.line,
        action: step.action,
        explanation: step.explanation,
        exec: run,
        total: trace.steps.length,
        complexity: (
          <>
            Time O(log n): the range halves each time. Space O(1): only low, high and mid are kept.
            {prepared.values.length > 0 && <> For this list of {prepared.values.length}, the most looks needed is {worst}; this search used {trace.result.iterations}.</>}
          </>
        ),
      } : null}
    />
  );
}
