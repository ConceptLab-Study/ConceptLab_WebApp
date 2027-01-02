import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { TreeView } from '../../../visualizers/tree/TreeView';
import { plural } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_NODES, describeTree, parseTarget, parseTreeValues, traceTree, type TreeId, type TreeState,
} from './solver';

const EXAMPLES = [
  { label: 'Textbook tree', values: '8 3 10 1 6 14 4 7 13', target: '6' },
  { label: 'Sorted values', values: '1 2 3 4 5 6', target: '4' },
  { label: 'Several rotations', values: '10 20 30 40 50 25', target: '30' },
  { label: 'Double rotation', values: '30 10 20', target: '10' },
  { label: 'One value', values: '5', target: '5' },
  { label: 'Empty tree', values: '', target: '5' },
] as const;

type Made = { values: number[]; target: number; trace: ReturnType<typeof traceTree> } | { error: string };

const STACK_LABEL: Record<TreeId, string> = {
  inorder: 'Recursion path', preorder: 'Recursion path', postorder: 'Recursion path', levelorder: 'Queue (front first)',
  search: 'Nodes compared', insert: 'Recursion path', delete: 'Recursion path', avl: 'Recursion path',
};

export function TreesPage() {
  const [id, setId] = useState<TreeId>('inorder');
  const [valuesText, setValuesText] = useState<string>(EXAMPLES[0].values);
  const [targetText, setTargetText] = useState<string>(EXAMPLES[0].target);
  const algo = ALGORITHMS[id];

  const made = useMemo((): Made => {
    try {
      const values = parseTreeValues(valuesText);
      const target = algo.usesTarget ? parseTarget(targetText) : 0;
      return { values, target, trace: traceTree(id, values, target) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, valuesText, targetText, algo.usesTarget]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state as TreeState;
    const r = ok.trace.result;
    const nm = (t: number) => st.values[t];
    const shown: number[] = [];
    const walk = (t: number | null) => { if (t !== null && !shown.includes(t)) { shown.push(t); walk(st.left[t]); walk(st.right[t]); } };
    walk(st.root);
    const heightOf = (t: number | null): number => (t === null ? 0 : 1 + Math.max(heightOf(st.left[t]), heightOf(st.right[t])));
    const summary = shown.length === 0
      ? 'Binary tree: empty'
      : `Binary tree with ${shown.length} node${shown.length === 1 ? '' : 's'}, root ${st.values[st.root!]}: ${shown.map((t) => `${nm(t)} has ${st.left[t] === null ? 'no left child' : `left child ${nm(st.left[t]!)}`} and ${st.right[t] === null ? 'no right child' : `right child ${nm(st.right[t]!)}`}`).join('; ')}`;
    const traversal = id === 'inorder' || id === 'preorder' || id === 'postorder' || id === 'levelorder';
    const cur = st.current === null ? '–' : String(nm(st.current));

    const counters = {
      inorder: <><Stat label="Visited">{st.out.length} of {shown.length}</Stat><Stat label="Call depth">{st.stack.length}</Stat><Stat label="Current">{cur}</Stat></>,
      preorder: <><Stat label="Visited">{st.out.length} of {shown.length}</Stat><Stat label="Call depth">{st.stack.length}</Stat><Stat label="Current">{cur}</Stat></>,
      postorder: <><Stat label="Visited">{st.out.length} of {shown.length}</Stat><Stat label="Call depth">{st.stack.length}</Stat><Stat label="Current">{cur}</Stat></>,
      levelorder: <><Stat label="Visited">{st.out.length} of {shown.length}</Stat><Stat label="Queue size">{st.stack.length}</Stat><Stat label="Current">{cur}</Stat></>,
      search: <><Stat label="Comparisons">{st.compares}</Stat><Stat label="Current">{cur}</Stat></>,
      insert: <><Stat label="Nodes in tree">{shown.length}</Stat><Stat label="Comparisons">{st.compares}</Stat><Stat label="Height">{heightOf(st.root)}</Stat></>,
      delete: <><Stat label="Nodes in tree">{shown.length}</Stat><Stat label="Comparisons">{st.compares}</Stat><Stat label="Height">{heightOf(st.root)}</Stat></>,
      avl: <><Stat label="Nodes in tree">{shown.length}</Stat><Stat label="Rotations">{st.rotations}</Stat><Stat label="Height">{heightOf(st.root)}</Stat></>,
    }[id];

    view = {
      answer: describeTree(id, r, ok.target),
      visual: (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
          <TreeView values={st.values} left={st.left} right={st.right} h={st.h} root={st.root} tone={st.tone} current={st.current} showHeights={st.showHeights} summary={summary} />
          <div className="space-y-3 text-sm">
            {id !== 'insert' && id !== 'avl' && (
              <div>
                <h3 className="mb-1 font-medium text-slate-700">{STACK_LABEL[id]}</h3>
                {st.stack.length === 0
                  ? <p className="text-slate-500">empty</p>
                  : <ul aria-label={STACK_LABEL[id]} className="flex flex-wrap gap-1">{st.stack.map((t, i) => <li key={`${t}-${i}`} className="rounded border border-brand-600 bg-brand-50 px-2 py-0.5 font-mono">{nm(t)}</li>)}</ul>}
              </div>
            )}
            {(id === 'insert' || id === 'avl') && (
              <div>
                <h3 className="mb-1 font-medium text-slate-700">Recursion path</h3>
                {st.stack.length === 0
                  ? <p className="text-slate-500">empty</p>
                  : <ul aria-label="Recursion path" className="flex flex-wrap gap-1">{st.stack.map((t, i) => <li key={`${t}-${i}`} className="rounded border border-brand-600 bg-brand-50 px-2 py-0.5 font-mono">{nm(t)}</li>)}</ul>}
              </div>
            )}
            {traversal && (
              <div>
                <h3 className="mb-1 font-medium text-slate-700">Output so far</h3>
                {st.out.length === 0
                  ? <p className="text-slate-500">nothing yet</p>
                  : <ol aria-label="Output" className="flex flex-wrap gap-1">{st.out.map((t, i) => <li key={`${t}-${i}`} className="rounded border border-slate-400 bg-slate-100 px-2 py-0.5 font-mono">{nm(t)}</li>)}</ol>}
              </div>
            )}
          </div>
        </div>
      ),
      legend: <>
        <Swatch className="border-brand-700 bg-brand-100">visited</Swatch>
        <Swatch className="border-brand-700 bg-slate-50">current (thick ring)</Swatch>
        <Swatch className="border-amber-700 bg-amber-100">found or successor</Swatch>
        <Swatch className="border-sky-700 bg-sky-100">new node</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">being deleted</Swatch>
        <Swatch className="border-orange-700 bg-orange-100">out of balance</Swatch>
      </>,
      counters,
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. This tree has ${plural(shown.length, 'node')} and height ${heightOf(st.root)}.`,
    };
  }

  return (
    <AlgoLayout
      title="Trees"
      intro="Traverse a binary tree four ways, search, insert and delete in a binary search tree, and watch an AVL tree rotate to stay balanced. The tree is built from the values you write, in that order."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<TreeId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Values" hint={`in insert order, up to ${MAX_NODES}`} value={valuesText} onChange={setValuesText} maxLength={60} />
          {algo.usesTarget && <Field label={id === 'search' ? 'Value to find' : 'Value to delete'} hint="-99 to 99" value={targetText} onChange={setTargetText} maxLength={3} />}
        </div>
        <p className="text-xs text-slate-600">
          Whole numbers from -99 to 99, separated by spaces or commas, no duplicates. For every algorithm except AVL insert the tree is built by plain insertion: a smaller value goes left and a larger one goes right, so the order you write the values decides the shape. Deleting a node with two children copies in the smallest value of its right subtree.
        </p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setValuesText(EXAMPLES[i].values); setTargetText(EXAMPLES[i].target); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
