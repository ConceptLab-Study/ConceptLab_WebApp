import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { STRING_METHODS, STRING_METHOD_IDS, MAX_PATTERN, MAX_TEXT, traceStringMethod, type StringMethodId, type StringState } from './solver';

interface Example { label: string; a: string; b: string }
const EXAMPLES: Record<StringMethodId, readonly Example[]> = {
  naive: [
    { label: 'Two matches', a: 'abracadabra', b: 'abra' },
    { label: 'Overlapping', a: 'aaaaa', b: 'aa' },
    { label: 'Worst case', a: 'aaaaaaaaaaaa', b: 'aaab' },
    { label: 'Not found', a: 'hello world', b: 'xyz' },
  ],
  z: [
    { label: 'Two matches', a: 'abracadabra', b: 'abra' },
    { label: 'Overlapping', a: 'aaaaa', b: 'aa' },
    { label: 'Repeating pattern', a: 'abababab', b: 'abab' },
    { label: 'Not found', a: 'hello world', b: 'xyz' },
  ],
  horspool: [
    { label: 'Big jumps', a: 'the quick brown fox jumps', b: 'brown' },
    { label: 'Two matches', a: 'abracadabra', b: 'abra' },
    { label: 'Repeated letters', a: 'aaaabaaaab', b: 'aab' },
    { label: 'Not found', a: 'hello world', b: 'xyz' },
  ],
  manacher: [
    { label: 'Odd palindrome', a: 'babad', b: '' },
    { label: 'Even palindrome', a: 'cbbd', b: '' },
    { label: 'Whole text', a: 'racecar', b: '' },
    { label: 'Hidden inside', a: 'forgeeksskeegfor', b: '' },
    { label: 'No repeats', a: 'abcde', b: '' },
  ],
  trie: [
    { label: 'Whole word', a: 'app, apple, apply, bat, bath', b: 'apple' },
    { label: 'Prefix only', a: 'app, apple, apply, bat, bath', b: 'appl' },
    { label: 'Short word inside a longer one', a: 'app, apple, apply, bat, bath', b: 'app' },
    { label: 'Not there', a: 'app, apple, apply, bat, bath', b: 'cat' },
  ],
  aho: [
    { label: 'Classic', a: 'he, she, his, hers', b: 'ushers' },
    { label: 'Words inside words', a: 'a, aa, aaa', b: 'aaaa' },
    { label: 'No match', a: 'cat, dog', b: 'bird' },
    { label: 'Same start', a: 'ab, abc, bc', b: 'zabcab' },
  ],
};

function DataTable({ table }: { table: NonNullable<StringState['table']> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-sm">
        <caption className="pb-1 text-left text-sm font-medium text-slate-700">{table.title}</caption>
        <thead><tr>{table.head.map((h) => <th key={h} scope="col" className="border border-slate-200 bg-slate-100 px-2 py-1 text-left font-medium text-slate-700">{h}</th>)}</tr></thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i} aria-current={table.hot === i ? 'true' : undefined} className={table.hot === i ? 'bg-brand-50 font-medium' : ''}>
              {row.map((c, k) => <td key={k} className="border border-slate-200 px-2 py-1 font-mono">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StringMethodsPage() {
  const [id, setId] = useState<StringMethodId>('naive');
  const [inputs, setInputs] = useState<Record<StringMethodId, { a: string; b: string }>>(
    () => Object.fromEntries(STRING_METHOD_IDS.map((m) => [m, { a: EXAMPLES[m][0].a, b: EXAMPLES[m][0].b }])) as Record<StringMethodId, { a: string; b: string }>,
  );
  const m = STRING_METHODS[id];
  const cur = inputs[id];
  const set = (patch: Partial<{ a: string; b: string }>) => setInputs({ ...inputs, [id]: { ...cur, ...patch } });

  const made = useMemo(() => {
    try { return { trace: traceStringMethod(id, cur.a, cur.b) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, cur.a, cur.b]);
  const ok = 'trace' in made ? made.trace : null;
  const total = ok ? ok.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state;
    view = {
      answer: ok.result.answer,
      visual: (
        <div className="space-y-3">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-slate-700">{st.top.label}</h2>
            <ArrayStrip items={st.top.items} tones={st.top.tones} pointers={st.top.pointers} label={st.top.label} emptyText="Nothing to show yet" />
          </div>
          {st.bottom && (
            <div className="space-y-1">
              <h2 className="text-sm font-medium text-slate-700">{st.bottom.label}</h2>
              <ArrayStrip items={st.bottom.items} tones={st.bottom.tones} pointers={st.bottom.pointers} label={st.bottom.label} />
            </div>
          )}
          {st.table && <DataTable table={st.table} />}
        </div>
      ),
      legend: (<>
        <Swatch className="border-brand-hover bg-brand-700">being compared</Swatch>
        <Swatch className="border-brand-200 bg-brand-50">matched</Swatch>
        <Swatch className="border-rose-200 bg-rose-100">mismatch</Swatch>
        <Swatch className="border-slate-200 bg-slate-50">not in play</Swatch>
      </>),
      counters: (<>
        {st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}
        <Stat label="Comparisons">{st.comparisons}</Stat>
        <Stat label="Status">{st.status === 'running' ? 'Working' : st.status === 'not-found' ? 'Not found' : 'Done'}</Stat>
      </>),
      code: m.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${m.name}: best ${m.best}, average ${m.average}, worst ${m.worst}; extra space ${m.space}. This run made ${ok.result.comparisons} comparison${ok.result.comparisons === 1 ? '' : 's'}.`,
    };
  }

  return (
    <AlgoLayout
      title="More string tools"
      intro={`Six more ways to work with text: the plain scan, the Z algorithm, Boyer-Moore-Horspool, Manacher's palindromes, tries and Aho-Corasick. Text up to ${MAX_TEXT} characters, patterns up to ${MAX_PATTERN}.`}
      picker={<AlgorithmPicker ids={STRING_METHOD_IDS} names={Object.fromEntries(STRING_METHOD_IDS.map((k) => [k, STRING_METHODS[k].name])) as Record<StringMethodId, string>} value={id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className={`grid grid-cols-1 gap-3 ${m.secondLabel ? 'sm:grid-cols-2' : ''}`}>
            <Field label={m.firstLabel} hint={id === 'trie' || id === 'aho' ? 'separate with commas, lowercase letters' : undefined} value={cur.a} onChange={(v) => set({ a: v })} maxLength={id === 'trie' || id === 'aho' ? 120 : MAX_TEXT + 5} />
            {m.secondLabel && <Field label={m.secondLabel} hint={m.secondHint} value={cur.b} onChange={(v) => set({ b: v })} maxLength={id === 'aho' ? MAX_TEXT + 5 : MAX_PATTERN + 5} />}
          </div>
          <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => set({ a: EXAMPLES[id][i].a, b: EXAMPLES[id][i].b })} />
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
