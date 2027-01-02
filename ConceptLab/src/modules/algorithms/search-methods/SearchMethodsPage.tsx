import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { parseNumberList } from '../../../utils/numberList';
import { METHODS, METHOD_IDS, MAX_ITEMS, traceMethod, type SearchMethodId } from './solver';

interface Example { label: string; list: string; param: string }
const SORTED = '2, 5, 8, 12, 16, 23, 38, 45, 56, 72, 91';
const EXAMPLES: Record<SearchMethodId, readonly Example[]> = {
  jump: [
    { label: 'Found', list: SORTED, param: '45' },
    { label: 'First item', list: SORTED, param: '2' },
    { label: 'Not in the list', list: SORTED, param: '40' },
    { label: 'Larger than all', list: SORTED, param: '100' },
    { label: 'Duplicates', list: '1, 3, 3, 3, 3, 7, 9, 9', param: '3' },
  ],
  interpolation: [
    { label: 'Even spread', list: '10, 20, 30, 40, 50, 60, 70, 80, 90, 100', param: '70' },
    { label: 'Uneven spread', list: '1, 2, 3, 4, 5, 6, 7, 8, 9, 1000', param: '9' },
    { label: 'Not in the list', list: '10, 20, 30, 40, 50, 60', param: '35' },
    { label: 'Outside the range', list: '10, 20, 30, 40, 50, 60', param: '5' },
    { label: 'All equal', list: '4, 4, 4, 4', param: '4' },
  ],
  exponential: [
    { label: 'Near the front', list: SORTED, param: '12' },
    { label: 'Far away', list: SORTED, param: '72' },
    { label: 'First item', list: SORTED, param: '2' },
    { label: 'Not in the list', list: SORTED, param: '50' },
    { label: 'Larger than all', list: SORTED, param: '99' },
  ],
  first: [
    { label: 'Repeated value', list: '1, 2, 2, 2, 2, 3, 5, 5, 8', param: '2' },
    { label: 'Single copy', list: '1, 2, 2, 2, 2, 3, 5, 5, 8', param: '8' },
    { label: 'Missing value', list: '1, 2, 2, 2, 2, 3, 5, 5, 8', param: '4' },
    { label: 'Smaller than all', list: '3, 4, 4, 9', param: '1' },
    { label: 'All the same', list: '6, 6, 6, 6', param: '6' },
  ],
  last: [
    { label: 'Repeated value', list: '1, 2, 2, 2, 2, 3, 5, 5, 8', param: '2' },
    { label: 'Last item', list: '1, 2, 2, 2, 2, 3, 5, 5, 8', param: '8' },
    { label: 'Missing value', list: '1, 2, 2, 2, 2, 3, 5, 5, 8', param: '4' },
    { label: 'Larger than all', list: '3, 4, 4, 9', param: '10' },
    { label: 'All the same', list: '6, 6, 6, 6', param: '6' },
  ],
  rotated: [
    { label: 'Target in the right part', list: '6, 7, 9, 12, 1, 3, 4', param: '3' },
    { label: 'Target in the left part', list: '6, 7, 9, 12, 1, 3, 4', param: '9' },
    { label: 'Not in the list', list: '6, 7, 9, 12, 1, 3, 4', param: '5' },
    { label: 'Not rotated', list: '1, 3, 5, 7, 9', param: '7' },
    { label: 'Two items', list: '5, 1', param: '1' },
  ],
  answer: [
    { label: 'Textbook example', list: '1, 2, 3, 4, 5, 6, 7, 8, 9, 10', param: '5' },
    { label: 'One heavy package', list: '3, 2, 2, 4, 1, 4', param: '3' },
    { label: 'All in one day', list: '5, 5, 5', param: '1' },
    { label: 'One package a day', list: '8, 3, 6', param: '3' },
    { label: 'Mixed weights', list: '7, 2, 5, 10, 8', param: '2' },
  ],
};

type Made = { trace: ReturnType<typeof traceMethod>; values: number[]; param: number } | { error: string };

export function SearchMethodsPage() {
  const [id, setId] = useState<SearchMethodId>('jump');
  const [inputs, setInputs] = useState<Record<SearchMethodId, { list: string; param: string }>>(
    () => Object.fromEntries(METHOD_IDS.map((m) => [m, { list: EXAMPLES[m][0].list, param: EXAMPLES[m][0].param }])) as Record<SearchMethodId, { list: string; param: string }>,
  );
  const m = METHODS[id];
  const cur = inputs[id];
  const set = (patch: Partial<{ list: string; param: string }>) => setInputs({ ...inputs, [id]: { ...cur, ...patch } });

  const made = useMemo((): Made => {
    try {
      const values = parseNumberList(cur.list);
      if (values.length > MAX_ITEMS) throw new Error(`List: please use at most ${MAX_ITEMS} numbers (you entered ${values.length})`);
      if (cur.param.trim() === '') throw new Error(`Enter a value for ${m.paramLabel.toLowerCase()}`);
      const param = Number(cur.param);
      if (!Number.isFinite(param)) throw new Error(`${m.paramLabel}: "${cur.param.trim()}" is not a number`);
      return { trace: traceMethod(id, values, param), values, param };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, cur.list, cur.param, m.paramLabel]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state;
    const r = ok.trace.result;
    view = {
      answer: r.answer,
      visual: (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-700">{id === 'answer' ? 'Package weights, in the order they must be shipped' : 'List'} <span className="font-normal text-slate-600">(faded cells are ruled out)</span></h2>
          <ArrayStrip items={st.values.map(String)} tones={st.tones} pointers={st.pointers} label="Item" emptyText="Empty list: there is nothing to search" />
        </div>
      ),
      legend: (<>
        <Swatch className="border-brand-hover bg-brand-700">being looked at</Swatch>
        <Swatch className="border-brand-200 bg-brand-50">found or works</Swatch>
        {id === 'answer' && <Swatch className="border-rose-200 bg-rose-100">needs too many days</Swatch>}
        <Swatch className="border-slate-200 bg-slate-50">ruled out</Swatch>
      </>),
      counters: (<>
        <Stat label={m.paramLabel}>{ok.param}</Stat>
        {st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}
        <Stat label={id === 'answer' ? 'Guesses tried' : 'Comparisons'}>{st.comparisons}</Stat>
        <Stat label="Status">{st.status === 'running' ? 'Searching' : st.status === 'not-found' ? 'Not found' : 'Done'}</Stat>
      </>),
      code: m.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${m.name}: best ${m.best}, average ${m.average}, worst ${m.worst}; extra space ${m.space}. ${id === 'answer' ? `This run tried ${r.comparisons} guess${r.comparisons === 1 ? '' : 'es'}.` : `On this list of ${ok.values.length} it made ${r.comparisons} comparison${r.comparisons === 1 ? '' : 's'}.`}`,
    };
  }

  return (
    <AlgoLayout
      title="More ways to search"
      intro="Seven searching methods beyond plain binary search: jumping in blocks, guessing by value, doubling, finding the first or last copy, searching a rotated list, and searching for the best answer instead of an item."
      picker={<AlgorithmPicker ids={METHOD_IDS} names={Object.fromEntries(METHOD_IDS.map((k) => [k, METHODS[k].name])) as Record<SearchMethodId, string>} value={id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_10rem]">
            <Field label={m.listLabel} hint="separate with commas or spaces" value={cur.list} onChange={(v) => set({ list: v })} maxLength={400} placeholder="For example 2, 5, 8, 12, 16" />
            <Field label={m.paramLabel} value={cur.param} onChange={(v) => set({ param: v })} inputMode="decimal" />
          </div>
          <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => set({ list: EXAMPLES[id][i].list, param: EXAMPLES[id][i].param })} />
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
