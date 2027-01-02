import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ListView } from '../../../visualizers/lists/ListView';
import { plural } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_LIST, MAX_MERGE, describeList, parseValues, parseWhole, traceList, type ListId, type ListInput, type ListState,
} from './solver';

interface Example { label: string; id: ListId; list: string; second?: string; value?: string; pos?: string; cycleAt?: string }

const EXAMPLES: readonly Example[] = [
  { label: 'Insert in the middle', id: 'insert', list: '3 7 1 9', value: '5', pos: '2' },
  { label: 'Delete a middle node', id: 'delete', list: '3 7 1 9', value: '1' },
  { label: 'Reverse five nodes', id: 'reverse', list: '1 2 3 4 5' },
  { label: 'Middle of an even list', id: 'middle', list: '1 2 3 4 5 6' },
  { label: 'A list with a cycle', id: 'cycle', list: '3 2 0 -4 8', cycleAt: '1' },
  { label: 'Merge two lists', id: 'merge', list: '1 4 7 9', second: '2 3 8 10' },
];

type Made = { input: ListInput; trace: ReturnType<typeof traceList> } | { error: string };

export function LinkedListsPage() {
  const [id, setId] = useState<ListId>('insert');
  const [list, setList] = useState(EXAMPLES[0].list);
  const [second, setSecond] = useState('2 3 8 10');
  const [value, setValue] = useState(EXAMPLES[0].value!);
  const [pos, setPos] = useState(EXAMPLES[0].pos!);
  const [cycleAt, setCycleAt] = useState('');
  const algo = ALGORITHMS[id];

  /** Merge needs ascending lists, so a list typed for another algorithm is swapped for a sorted one instead of showing an error at once. */
  const choose = (next: ListId) => {
    setId(next);
    if (next === 'merge') {
      try {
        const v = parseValues(list, 'List', MAX_MERGE);
        if (v.some((x, i) => i > 0 && x < v[i - 1])) setList('1 4 7 9');
      } catch {
        setList('1 4 7 9');
      }
    }
  };

  const made = useMemo((): Made => {
    try {
      const values = parseValues(list, id === 'merge' ? 'First list' : 'List', id === 'merge' ? MAX_MERGE : MAX_LIST);
      const input: ListInput = {
        values,
        second: id === 'merge' ? parseValues(second, 'Second list', MAX_MERGE) : [],
        value: id === 'insert' || id === 'delete' ? parseWhole(value, 'The value', -99, 99) : 0,
        pos: id === 'insert' ? parseWhole(pos, 'The position', 0, values.length) : 0,
        cycleAt: id === 'cycle' && cycleAt.trim() !== '' ? parseWhole(cycleAt, 'The cycle position', 0, Math.max(0, values.length - 1)) : null,
      };
      return { input, trace: traceList(id, input) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, list, second, value, pos, cycleAt]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state as ListState;
    const r = ok.trace.result;
    const where = (at: number | null) => (at === null ? 'null' : `${st.values[at]}`);
    const summary = `Linked list nodes: ${st.rows.flat().map((v) => `${st.values[v]} points to ${st.next[v] === null ? 'null' : st.values[st.next[v]!]}${st.tone[v] === 'removed' ? ' (removed)' : ''}`).join('; ') || 'none'}`;
    view = {
      answer: describeList(id, r, ok.input),
      visual: (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
          <ListView values={st.values} next={st.next} rows={st.rows} rowLabels={st.rowLabels} tone={st.tone} ptrs={st.ptrs} summary={summary} />
          <table aria-label="Pointers" className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-left text-slate-600">
                <th className="py-1 pr-3 font-medium">Pointer</th>
                <th className="py-1 font-medium">Points to</th>
              </tr>
            </thead>
            <tbody>
              {st.ptrs.map((p) => (
                <tr key={p.name} className="border-b border-slate-200">
                  <td className="py-1 pr-3 font-mono">{p.name}</td>
                  <td className="py-1 font-mono">{where(p.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
      legend: <>
        <Swatch className="border-brand-700 bg-brand-100">result or placed</Swatch>
        <Swatch className="border-sky-700 bg-sky-100">new node</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">removed</Swatch>
        <Swatch className="border-brand-700 bg-slate-50">a pointer is here</Swatch>
      </>,
      counters: <><Stat label="Pointer moves">{st.moves}</Stat><Stat label="Final length">{r.values.length}</Stat></>,
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. This list has ${plural(ok.input.values.length, 'node')}${id === 'merge' ? ` and the second list has ${plural(ok.input.second.length, 'node')}` : ''}.`,
    };
  }

  const pick = (i: number) => {
    const ex = EXAMPLES[i];
    setId(ex.id);
    setList(ex.list);
    if (ex.second !== undefined) setSecond(ex.second);
    if (ex.value !== undefined) setValue(ex.value);
    if (ex.pos !== undefined) setPos(ex.pos);
    setCycleAt(ex.cycleAt ?? '');
  };

  return (
    <AlgoLayout
      title="Linked lists"
      intro="Watch the pointers of a singly linked list change as nodes are inserted, deleted, reversed or merged, and as slow and fast pointers find the middle or a cycle."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<ListId, string>} value={id} onChange={choose} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={id === 'merge' ? 'First list' : 'List'} hint={`up to ${id === 'merge' ? MAX_MERGE : MAX_LIST} whole numbers${id === 'merge' ? ', ascending' : ''}`} value={list} onChange={setList} maxLength={60} />
          {id === 'merge' && <Field label="Second list" hint={`up to ${MAX_MERGE} whole numbers, ascending`} value={second} onChange={setSecond} maxLength={60} />}
          {(id === 'insert' || id === 'delete') && <Field label="Value" hint="-99 to 99" value={value} onChange={setValue} maxLength={3} />}
          {id === 'insert' && <Field label="Position" hint="0 is the front" value={pos} onChange={setPos} maxLength={2} inputMode="numeric" />}
          {id === 'cycle' && <Field label="Last node points back to position" hint="empty = no cycle" value={cycleAt} onChange={setCycleAt} maxLength={2} inputMode="numeric" />}
        </div>
        <p className="text-xs text-slate-600">
          Values are whole numbers from -99 to 99, separated by spaces or commas. Positions start at 0. Delete removes the first node that holds the value. For a list of even length the middle is the second of the two middle nodes. Merge takes from the first list when values are equal.
        </p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={pick} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
