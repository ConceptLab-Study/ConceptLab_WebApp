import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { TreeView } from '../../../visualizers/tree/TreeView';
import { TREE_METHODS, TREE_METHOD_IDS, traceTreeMethod, type TreeMethodId, type TreeMethodInfo } from './solver';
import { TREE_PROBLEMS, TREE_PROBLEM_IDS, traceTreeProblem, type TreeProblemId, type TreeProblemInfo } from './solver2';
import type { ExecutionTrace } from '../../../engine/execution/types';
import type { TreeMethodResult, TreeMethodState } from './solver';
import type { ReactNode } from 'react';

interface Example { label: string; text: string; extra: string }
const EXAMPLES: Record<TreeMethodId, readonly Example[]> = {
  'bst-to-avl': [
    { label: 'Sorted input (a stick)', text: '1 2 3 4 5 6 7', extra: '' },
    { label: 'Lopsided', text: '10 5 20 3 25 30 40', extra: '' },
    { label: 'Already balanced', text: '4 2 6 1 3 5 7', extra: '' },
    { label: 'Falling stick', text: '9 8 7 6 5', extra: '' },
  ],
  'avl-delete': [
    { label: 'Single rotation', text: '5 3 8 2 4', extra: '8' },
    { label: 'Double rotation', text: '5 3 8 4', extra: '8' },
    { label: 'Two children', text: '50 30 70 20 40 60 80', extra: '50' },
    { label: 'Several deletes', text: '10 5 15 3 7 12 18 1', extra: '15 12 18' },
  ],
  segment: [
    { label: 'Sums and an update', text: '5 3 8 1 9 2', extra: 'sum 1 4, set 2 10, sum 1 4' },
    { label: 'Whole range', text: '1 2 3 4 5 6 7 8', extra: 'sum 0 7' },
    { label: 'One item', text: '4 7 1 9', extra: 'sum 2 2, set 2 5, sum 0 3' },
    { label: 'Partial overlap', text: '2 4 6 8 10 12', extra: 'sum 1 4' },
  ],
  fenwick: [
    { label: 'Prefix sums', text: '3 2 5 1 4 6 2 8', extra: 'sum 5, sum 8' },
    { label: 'Add then sum', text: '3 2 5 1 4 6 2 8', extra: 'add 3 10, sum 4, sum 8' },
    { label: 'Prefix of length 0', text: '5 5 5', extra: 'sum 0, sum 3' },
    { label: 'Add at the start', text: '1 1 1 1 1 1 1 1', extra: 'add 1 5, sum 1, sum 8' },
  ],
};


const EXAMPLES_B: Record<TreeProblemId, readonly Example[]> = {
  rbt: [
    { label: 'Recolour and rotate', text: '10 20 30 15 25', extra: '' },
    { label: 'Sorted input', text: '1 2 3 4 5 6 7', extra: '' },
    { label: 'Straight line (one rotation)', text: '10 5 1', extra: '' },
    { label: 'Textbook example', text: '7 3 18 10 22 8 11 26', extra: '' },
  ],
  btree: [
    { label: 'Ten keys, t = 2', text: '1 2 3 4 5 6 7 8 9 10', extra: '2' },
    { label: 'Same keys, t = 3', text: '1 2 3 4 5 6 7 8 9 10', extra: '3' },
    { label: 'Mixed order', text: '10 20 5 6 12 30 7 17', extra: '2' },
    { label: 'Falling keys', text: '50 40 30 20 10 60 70', extra: '2' },
  ],
  'bst-valid': [
    { label: 'Valid tree', text: '8 4 12 2 6 10 14', extra: '' },
    { label: 'Wrong side of the root', text: '10 5 15 - - 6 20', extra: '' },
    { label: 'Child larger than parent', text: '5 3 8 1 9', extra: '' },
    { label: 'Repeated value', text: '5 5 8', extra: '' },
  ],
  lca: [
    { label: 'Different sides', text: '6 2 8 0 4 7 9 - - 3 5', extra: '2 8' },
    { label: 'One above the other', text: '6 2 8 0 4 7 9 - - 3 5', extra: '2 4' },
    { label: 'Deep pair', text: '6 2 8 0 4 7 9 - - 3 5', extra: '3 5' },
    { label: 'Not a search tree', text: '1 2 3 4 5 6 7', extra: '4 7' },
  ],
  diameter: [
    { label: 'Bends at the root', text: '1 2 3 4 5', extra: '' },
    { label: 'Not through the root', text: '1 2 - 3 4 - - 5 - - 6', extra: '' },
    { label: 'A single chain', text: '1 - 2 - - - 3', extra: '' },
    { label: 'Full tree', text: '1 2 3 4 5 6 7', extra: '' },
  ],
  iterative: [
    { label: 'In-order', text: '4 2 6 1 3 5 7', extra: 'inorder' },
    { label: 'Pre-order', text: '4 2 6 1 3 5 7', extra: 'preorder' },
    { label: 'Post-order', text: '4 2 6 1 3 5 7', extra: 'postorder' },
    { label: 'Lopsided post-order', text: '1 2 3 - 4 5', extra: 'postorder' },
  ],
  morris: [
    { label: 'Full tree', text: '4 2 6 1 3 5 7', extra: '' },
    { label: 'Right chain', text: '1 - 2 - - - 3', extra: '' },
    { label: 'Left chain', text: '3 2 - 1', extra: '' },
    { label: 'Lopsided', text: '5 3 8 2 4 - 9', extra: '' },
  ],
};

interface Config<Id extends string> {
  title: string; intro: string; ids: readonly Id[];
  methods: Record<Id, Pick<TreeMethodInfo, 'name' | 'code' | 'label' | 'hint' | 'extraLabel' | 'extraHint' | 'time' | 'summary' | 'rule' | 'shortcut' | 'mistake'>>;
  examples: Record<Id, readonly Example[]>;
  trace: (id: Id, text: string, extra: string) => ExecutionTrace<TreeMethodState, TreeMethodResult>;
  legend: (id: Id) => ReactNode;
  stackTitle?: (id: Id) => string;
}
function TreeView2<Id extends string>({ cfg }: { cfg: Config<Id> }) {
  const { ids, methods, examples, trace } = cfg;
  const [id, setId] = useState<Id>(ids[0]);
  const [inputs, setInputs] = useState<Record<Id, { text: string; extra: string }>>(
    () => Object.fromEntries(ids.map((m) => [m, { text: examples[m][0].text, extra: examples[m][0].extra }])) as Record<Id, { text: string; extra: string }>,
  );
  const m = methods[id];
  const cur = inputs[id];
  const set = (patch: Partial<{ text: string; extra: string }>) => setInputs({ ...inputs, [id]: { ...cur, ...patch } });

  const made = useMemo(() => {
    try { return { trace: trace(id, cur.text, cur.extra) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, cur.text, cur.extra]);
  const ok = 'trace' in made ? made.trace : null;
  const total = ok ? ok.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state;
    const shown: number[] = [];
    const walk = (t: number | null) => { if (t !== null && !shown.includes(t)) { shown.push(t); walk(st.left[t]); walk(st.right[t]); } };
    walk(st.root);
    const label = (t: number) => st.labels?.[t] ?? String(st.values[t]);
    const summary = shown.length === 0
      ? 'Binary tree: empty'
      : `Binary tree with ${shown.length} node${shown.length === 1 ? '' : 's'}, root ${label(st.root!)}: ${shown.map((t) => `${label(t)} has ${st.left[t] === null ? 'no left child' : `left child ${label(st.left[t]!)}`} and ${st.right[t] === null ? 'no right child' : `right child ${label(st.right[t]!)}`}`).join('; ')}`;
    view = {
      answer: ok.result.answer,
      visual: (
        <div className="space-y-3">
          {st.hasTree && (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
              <TreeView values={st.values} left={st.left} right={st.right} h={st.h} root={st.root} tone={st.tone} current={st.current} showHeights={st.showHeights} labels={st.labels} summary={summary} />
              {st.stack.length > 0 && (
                <div className="text-sm">
                  <h3 className="mb-1 font-medium text-slate-700">{cfg.stackTitle?.(id) ?? 'Path from the top'}</h3>
                  <ul aria-label={cfg.stackTitle?.(id) ?? 'Path from the top'} className="flex flex-wrap gap-1">{st.stack.map((t, i) => <li key={`${t}-${i}`} className="rounded border border-brand-600 bg-brand-50 px-2 py-0.5 font-mono">{label(t)}</li>)}</ul>
                </div>
              )}
            </div>
          )}
          {st.strips.map((s) => (
            <div key={s.label} className="space-y-1">
              <h2 className="text-sm font-medium text-slate-700">{s.label}</h2>
              <ArrayStrip items={s.items} tones={s.tones} pointers={s.pointers} label={s.label} emptyText="Empty" />
            </div>
          ))}
          {st.table && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-sm">
                <caption className="pb-1 text-left text-sm font-medium text-slate-700">{st.table.title}</caption>
                <thead><tr>{st.table.head.map((h) => <th key={h} scope="col" className="border border-slate-200 bg-slate-100 px-2 py-1 text-left font-medium text-slate-700">{h}</th>)}</tr></thead>
                <tbody>{st.table.rows.map((row, i) => <tr key={i} aria-current={st.table!.hot.includes(i) ? 'true' : undefined} className={st.table!.hot.includes(i) ? 'bg-brand-50 font-medium' : ''}>{row.map((c, k) => <td key={k} className="border border-slate-200 px-2 py-1 font-mono">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      ),
      legend: cfg.legend(id),
      counters: (<>
        {st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}
        {st.output.length > 0 && <Stat label="Results">{st.output.join(', ')}</Stat>}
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
      title={cfg.title}
      intro={cfg.intro}
      picker={<AlgorithmPicker ids={ids} names={Object.fromEntries(ids.map((k) => [k, methods[k].name])) as Record<Id, string>} value={id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className="grid grid-cols-1 gap-3">
            <Field label={m.label} hint={m.hint} value={cur.text} onChange={(v) => set({ text: v })} maxLength={120} />
            {m.extraLabel && <Field label={m.extraLabel} hint={m.extraHint} value={cur.extra} onChange={(v) => set({ extra: v })} maxLength={300} />}
          </div>
          <ExampleButtons labels={examples[id].map((e) => e.label)} onPick={(i) => set({ text: examples[id][i].text, extra: examples[id][i].extra })} />
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}

const legendA = (id: TreeMethodId): ReactNode => id === 'segment' ? (<>
  <Swatch className="border-amber-700 bg-amber-100">used or just built</Swatch>
  <Swatch className="border-brand-700 bg-brand-100">partly overlaps</Swatch>
  <Swatch className="border-rose-700 bg-rose-100">outside, skipped</Swatch>
  <Swatch className="border-sky-700 bg-sky-100">just updated</Swatch>
</>) : id === 'fenwick' ? (<>
  <Swatch className="border-brand-hover bg-brand-700">cell in use now</Swatch>
  <Swatch className="border-brand-200 bg-brand-50">already used or done</Swatch>
</>) : (<>
  <Swatch className="border-brand-700 bg-brand-100">visited</Swatch>
  <Swatch className="border-sky-700 bg-sky-100">new or moved up</Swatch>
  <Swatch className="border-rose-700 bg-rose-100">being deleted</Swatch>
  <Swatch className="border-orange-700 bg-orange-100">out of balance</Swatch>
  <Swatch className="border-amber-700 bg-amber-100">successor</Swatch>
</>);
const legendB = (id: TreeProblemId): ReactNode => id === 'rbt' ? (<>
  <Swatch className="border-red-700 bg-red-200">red node</Swatch>
  <Swatch className="border-slate-900 bg-slate-800">black node</Swatch>
</>) : id === 'btree' ? null : id === 'bst-valid' ? (<>
  <Swatch className="border-brand-700 bg-brand-100">inside its range</Swatch>
  <Swatch className="border-rose-700 bg-rose-100">breaks the rule</Swatch>
</>) : (<>
  <Swatch className="border-brand-700 bg-brand-100">visited or finished</Swatch>
  <Swatch className="border-amber-700 bg-amber-100">on the stack or found</Swatch>
  <Swatch className="border-sky-700 bg-sky-100">answer or best so far</Swatch>
</>);
export function TreeMethodsPage() {
  return <TreeView2 cfg={{ title: 'More trees', intro: 'Four tree structures: turn a plain search tree into an AVL tree, delete from an AVL tree with rotations, and two ways to get range sums quickly: the segment tree and the Fenwick tree.', ids: TREE_METHOD_IDS, methods: TREE_METHODS, examples: EXAMPLES, trace: traceTreeMethod, legend: legendA }} />;
}
export function TreeProblemsPage() {
  const m: Record<TreeProblemId, TreeProblemInfo> = TREE_PROBLEMS;
  return <TreeView2 cfg={{ title: 'Red-black trees, B-trees and tree problems', intro: 'Seven more tree topics: red-black insert, B-tree insert, checking a search tree, lowest common ancestor, diameter, and two ways to walk a tree without recursion (a stack, and the Morris trick with no stack at all).', ids: TREE_PROBLEM_IDS, methods: m, examples: EXAMPLES_B, trace: traceTreeProblem, legend: legendB, stackTitle: (id) => (id === 'iterative' ? 'Stack (bottom to top)' : id === 'lca' ? 'Calls waiting' : 'Path from the top') }} />;
}
