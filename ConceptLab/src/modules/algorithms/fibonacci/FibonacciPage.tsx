import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { RecursionTree, type CallTreeNode } from '../../../visualizers/recursion/RecursionTree';
import { StackVisualizer } from '../../../visualizers/stacks/StackVisualizer';
import { fmt, plural } from '../../../utils/format';
import { ALGORITHMS, ALGORITHM_IDS, MAX_N, describeFib, traceFibonacci, type FibId } from './solver';

const EXAMPLES: Record<FibId, readonly { label: string; n: string }[]> = {
  naive: [{ label: 'n = 5', n: '5' }, { label: 'n = 8', n: '8' }, { label: 'n = 12', n: '12' }, { label: 'n = 1', n: '1' }, { label: 'n = 0', n: '0' }],
  memo: [{ label: 'n = 6', n: '6' }, { label: 'n = 10', n: '10' }, { label: 'n = 40', n: '40' }, { label: 'n = 70', n: '70' }, { label: 'n = 0', n: '0' }],
  table: [{ label: 'n = 6', n: '6' }, { label: 'n = 10', n: '10' }, { label: 'n = 40', n: '40' }, { label: 'n = 70', n: '70' }, { label: 'n = 1', n: '1' }],
};

const Caption = ({ children }: { children: string }) => <h2 className="mb-1 text-sm font-medium text-slate-700">{children}</h2>;

function parseN(id: FibId, text: string): { n: number } | { error: string } {
  if (text.trim() === '') return { error: 'Enter a value for n' };
  const n = Number(text);
  if (!Number.isFinite(n)) return { error: `"${text.trim()}" is not a number` };
  if (!Number.isInteger(n) || n < 0) return { error: 'n must be a whole number, 0 or more' };
  if (n > MAX_N[id]) return { error: `For ${ALGORITHMS[id].name.toLowerCase()}, n can be at most ${MAX_N[id]}${id === 'naive' ? ' (it makes about 1.6ⁿ calls)' : ' (larger values are no longer exact in a double)'}` };
  return { n };
}

export function FibonacciPage() {
  const [id, setId] = useState<FibId>('naive');
  const [mode, setMode] = useState<'cells' | 'tree'>('cells');
  const [texts, setTexts] = useState<Record<FibId, string>>({ naive: '6', memo: '10', table: '10' });
  const text = texts[id];
  const algo = ALGORITHMS[id];
  const parsed = useMemo(() => parseN(id, text), [id, text]);
  const trace = useMemo(() => ('n' in parsed ? traceFibonacci(id, parsed.n) : null), [id, parsed]);
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (trace && step && 'n' in parsed) {
    const st = step.state;
    const n = parsed.n;
    const tones: Record<number, CellTone> = {};
    let items: string[];
    let caption: string;
    if (id === 'naive') {
      items = st.calls.map(String);
      caption = 'Times each fib(i) has been called';
      st.calls.forEach((c, i) => { tones[i] = i === st.current ? 'active' : c > 1 ? 'bad' : c === 1 ? 'done' : 'default'; });
    } else {
      items = st.table.map((v) => (v === null ? '?' : fmt(v)));
      caption = id === 'memo' ? 'Memo: fib(i) once it is known' : 'Table: f[i]';
      st.table.forEach((v, i) => { tones[i] = i === st.current ? 'active' : v !== null ? 'done' : 'default'; });
    }
    const r = trace.result;
    const showTree = mode === 'tree' && id !== 'table';
    const finalNodes = trace.steps[total - 1].state.nodes;
    const treeNodes: CallTreeNode[] = finalNodes.map((f, i) => {
      const c = st.nodes[i];
      return { label: `fib(${f.k})`, parent: f.parent, status: c ? c.status : 'hidden', result: c && (c.status === 'done' || c.status === 'hit') ? fmt(c.result!) : null };
    });
    view = {
      answer: describeFib(n, r),
      visual: showTree ? (
        <div>
          <ViewSwitch mode={mode} onChange={setMode} />
          <RecursionTree nodes={treeNodes} label="Call tree" />
          {st.returned !== null && <p className="mt-2 text-sm text-slate-700">Returned {fmt(st.returned)}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr]">
          {id !== 'table' && <div className="sm:col-span-2"><ViewSwitch mode={mode} onChange={setMode} /></div>}
          {id !== 'table' && (
            <div>
              <Caption>Call stack</Caption>
              <StackVisualizer items={st.frames.map((k) => ({ label: `fib(${k})` }))} minSlots={3} label="Call stack" />
              {st.returned !== null && <p className="mt-2 text-sm text-slate-700">Returned {fmt(st.returned)}</p>}
            </div>
          )}
          <div className={`min-w-0 ${id === 'table' ? 'sm:col-span-2' : ''}`}>
            <Caption>{caption}</Caption>
            <ArrayStrip items={items} tones={tones} label={id === 'naive' ? 'Calls' : 'Value'} />
          </div>
        </div>
      ),
      legend: showTree
        ? <><Swatch className="border-brand-700 bg-brand-300">running now</Swatch><Swatch className="border-amber-600 bg-amber-100">waiting for its calls</Swatch><Swatch className="border-slate-500 bg-slate-200">finished (= answer)</Swatch>{id === 'memo' && <Swatch className="border-green-700 bg-green-200">answered from memo</Swatch>}</>
        : id === 'naive'
        ? <><Swatch className="border-brand-hover bg-brand-700">being called now</Swatch><Swatch className="border-brand-200 bg-brand-50">called once</Swatch><Swatch className="border-rose-200 bg-rose-100">called again (repeated work)</Swatch></>
        : <><Swatch className="border-brand-hover bg-brand-700">{id === 'memo' ? 'being handled' : 'being filled'}</Swatch><Swatch className="border-brand-200 bg-brand-50">known</Swatch><Swatch className="border-slate-300 bg-slate-50">not known yet (?)</Swatch></>,
      counters: (<>
        <Stat label="n">{n}</Stat>
        {id !== 'table' && <Stat label="Calls so far">{st.totalCalls}</Stat>}
        <Stat label="Additions">{st.additions}</Stat>
        {id !== 'table' && <Stat label="Call depth">{st.frames.length}</Stat>}
        <Stat label="Status">{st.status === 'done' ? 'Done' : 'Computing'}</Stat>
      </>),
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity:
        id === 'naive'
          ? `${algo.name}: time ${algo.time}, space ${algo.space}. For n = ${n} it made ${plural(r.calls, 'call')}. Memoization would need only ${n === 0 ? 1 : 2 * n - 1}.`
          : id === 'memo'
            ? `${algo.name}: time ${algo.time}, space ${algo.space}. For n = ${n} it made ${plural(r.calls, 'call')}. Plain recursion would make ${fibCalls(n)}.`
            : `${algo.name}: time ${algo.time}, space ${algo.space}. For n = ${n} it did ${plural(r.additions, 'addition')}. Plain recursion would make ${fibCalls(n)}.`,
    };
  }

  return (
    <AlgoLayout
      title="Fibonacci and memoization"
      intro="The same sequence computed three ways. Watch how much repeated work plain recursion does, and how a memo or a table removes it."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<FibId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="max-w-xs">
          <Field label="n" hint={`0 to ${MAX_N[id]}`} value={text} onChange={(v) => setTexts((p) => ({ ...p, [id]: v }))} inputMode="numeric" />
        </div>
        <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => setTexts((p) => ({ ...p, [id]: EXAMPLES[id][i].n }))} />
      </>}
      error={'error' in parsed ? <ErrorBox>{parsed.error}</ErrorBox> : null}
      run={view}
    />
  );
}

function ViewSwitch({ mode, onChange }: { mode: 'cells' | 'tree'; onChange: (m: 'cells' | 'tree') => void }) {
  const btn = (m: 'cells' | 'tree', text: string) => (
    <button type="button" aria-pressed={mode === m} onClick={() => onChange(m)}
      className={`px-3 py-1 text-sm ${mode === m ? 'bg-brand-700 text-white' : 'bg-card text-slate-700 hover:bg-slate-50'}`}>{text}</button>
  );
  return (
    <div role="group" aria-label="Visual view" className="mb-3 inline-flex overflow-hidden rounded-md border border-slate-300">
      {btn('cells', 'Stack and cells')}{btn('tree', 'Call tree')}
    </div>
  );
}

/** Number of calls plain recursion makes for fib(n): 2 * fib(n + 1) - 1. */
function fibCalls(n: number): string {
  let a = 0;
  let b = 1;
  for (let i = 0; i <= n; i++) [a, b] = [b, a + b];
  const calls = 2 * a - 1; // a is now fib(n + 1)
  return calls < 1e15 ? calls.toLocaleString('en-US') : `about ${calls.toExponential(2)}`;
}
