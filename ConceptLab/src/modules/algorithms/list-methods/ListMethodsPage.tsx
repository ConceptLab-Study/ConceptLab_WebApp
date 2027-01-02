import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { ListView } from '../../../visualizers/lists/ListView';
import { LIST_METHODS, LIST_METHOD_IDS, traceListMethod, type ListMethodId, type ListMethodState } from './solver';

interface Example { label: string; text: string; extra?: string }
const EXAMPLES: Record<ListMethodId, readonly Example[]> = {
  nth: [
    { label: '2nd from the end', text: '1 2 3 4 5', extra: '2' },
    { label: 'The last node', text: '1 2 3 4 5', extra: '1' },
    { label: 'The head', text: '1 2 3 4 5', extra: '5' },
    { label: 'One node', text: '7', extra: '1' },
  ],
  palindrome: [
    { label: 'Odd palindrome', text: '1 2 3 2 1' },
    { label: 'Even palindrome', text: '1 2 2 1' },
    { label: 'Not a palindrome', text: '1 2 3 4 1' },
    { label: 'One node', text: '7' },
  ],
  doubly: [
    { label: 'Both ends', text: 'insertBack 1, insertBack 2, insertFront 0, removeBack, removeFront' },
    { label: 'Remove a middle value', text: 'insertBack 1, insertBack 2, insertBack 3, remove 2' },
    { label: 'Empty list', text: 'insertFront 4, removeBack, removeFront, remove 4' },
    { label: 'Value not found', text: 'insertBack 5, remove 9' },
  ],
  circular: [
    { label: 'Add and rotate', text: 'addBack 1, addBack 2, addBack 3, rotate, rotate' },
    { label: 'Remove the head', text: 'addBack 1, addBack 2, addBack 3, removeFront' },
    { label: 'One node', text: 'addFront 5, removeFront, removeFront' },
    { label: 'Front and back', text: 'addFront 1, addBack 2, addFront 3' },
  ],
  lru: [
    { label: 'Evicts the oldest', text: 'put 1 10, put 2 20, put 3 30, get 1, put 4 40, get 2', extra: '3' },
    { label: 'A get saves a key', text: 'put 1 10, put 2 20, get 1, put 3 30, get 1, get 2', extra: '2' },
    { label: 'Update a key', text: 'put 1 10, put 2 20, put 1 99, put 3 30, get 1', extra: '2' },
    { label: 'Capacity 1', text: 'put 1 5, put 2 6, get 1, get 2', extra: '1' },
  ],
};

export function ListMethodsPage() {
  const [id, setId] = useState<ListMethodId>('nth');
  const [inputs, setInputs] = useState<Record<ListMethodId, { text: string; extra: string }>>(
    () => Object.fromEntries(LIST_METHOD_IDS.map((m) => [m, { text: EXAMPLES[m][0].text, extra: EXAMPLES[m][0].extra ?? '3' }])) as Record<ListMethodId, { text: string; extra: string }>,
  );
  const m = LIST_METHODS[id];
  const cur = inputs[id];
  const set = (patch: Partial<{ text: string; extra: string }>) => setInputs({ ...inputs, [id]: { ...cur, ...patch } });

  const made = useMemo(() => {
    try { return { trace: traceListMethod(id, cur.text, cur.extra) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, cur.text, cur.extra]);
  const ok = 'trace' in made ? made.trace : null;
  const total = ok ? ok.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st: ListMethodState = step.state;
    const where = (at: number | null) => (at === null ? 'null' : `${st.values[at]}`);
    const summary = `Linked list nodes: ${st.rows[0].map((v) => `${st.values[v]} points to ${st.next[v] === null ? 'null' : st.values[st.next[v]!]}${st.tone[v] === 'removed' ? ' (removed)' : ''}`).join('; ') || 'none'}`;
    view = {
      answer: ok.result.answer,
      visual: st.strip ? (
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-slate-700">{st.strip.label}</h2>
          <ArrayStrip items={st.strip.items} tones={st.strip.tones} pointers={st.strip.pointers} label="Cache entry" emptyText="The cache is empty" />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <ListView values={st.values} next={st.next} rows={st.rows} rowLabels={['List']} tone={st.tone} ptrs={st.ptrs} summary={summary} />
            <table aria-label="Pointers" className="w-full border-collapse text-sm">
              <thead><tr className="border-b border-slate-300 text-left text-slate-600"><th className="py-1 pr-3 font-medium">Pointer</th><th className="py-1 font-medium">Points to</th></tr></thead>
              <tbody>
                {st.ptrs.map((p) => (
                  <tr key={p.name} className="border-b border-slate-200"><td className="py-1 pr-3 font-mono">{p.name}</td><td className="py-1 font-mono">{where(p.at)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {st.table && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-sm">
                <caption className="pb-1 text-left text-sm font-medium text-slate-700">{st.table.title}</caption>
                <thead><tr>{st.table.head.map((h) => <th key={h} scope="col" className="border border-slate-200 bg-slate-100 px-2 py-1 text-left font-medium text-slate-700">{h}</th>)}</tr></thead>
                <tbody>{st.table.rows.map((row, i) => <tr key={i}>{row.map((c, k) => <td key={k} className="border border-slate-200 px-2 py-1 font-mono">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      ),
      legend: (<>
        <Swatch className="border-brand-700 bg-brand-100">placed or matched</Swatch>
        <Swatch className="border-sky-700 bg-sky-100">new node</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">removed or mismatch</Swatch>
        <Swatch className="border-brand-700 bg-slate-50">a pointer is here</Swatch>
      </>),
      counters: (<>
        {st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}
        {st.output.length > 0 && <Stat label="Printed">{st.output.join(', ')}</Stat>}
      </>),
      code: m.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${m.name}: ${m.time}.`,
    };
  }

  return (
    <AlgoLayout
      title="More linked lists"
      intro="Five more linked-list topics: remove the n-th node from the end, check a palindrome, a doubly linked list, a circular list and an LRU cache."
      picker={<AlgorithmPicker ids={LIST_METHOD_IDS} names={Object.fromEntries(LIST_METHOD_IDS.map((k) => [k, LIST_METHODS[k].name])) as Record<ListMethodId, string>} value={id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className={`grid grid-cols-1 gap-3 ${m.extraLabel ? 'sm:grid-cols-[1fr_8rem]' : ''}`}>
            <Field label={m.label} hint={m.hint} value={cur.text} onChange={(v) => set({ text: v })} maxLength={400} />
            {m.extraLabel && <Field label={m.extraLabel} hint={m.extraHint} value={cur.extra} onChange={(v) => set({ extra: v })} inputMode="numeric" />}
          </div>
          <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => set({ text: EXAMPLES[id][i].text, extra: EXAMPLES[id][i].extra ?? cur.extra })} />
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
