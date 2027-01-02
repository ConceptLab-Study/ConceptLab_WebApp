import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { DpGrid } from '../../../visualizers/tables/DpGrid';
import { plural } from '../../../utils/format';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeDp, traceDp, type DpId, type DpInput } from './solver';

interface Form {
  weights: string; values: string; capacity: string; a: string; b: string; coins: string; amount: string;
  nums: string; target: string; prices: string; rodLen: string; seq: string; dims: string; grid: string;
}

const EXAMPLES: Record<DpId, readonly { label: string; patch: Partial<Form> }[]> = {
  knapsack: [
    { label: 'Textbook', patch: { weights: '1 3 4 5', values: '1 4 5 7', capacity: '7' } },
    { label: 'Nothing fits', patch: { weights: '5 6', values: '10 20', capacity: '3' } },
    { label: 'Everything fits', patch: { weights: '2 3', values: '4 5', capacity: '10' } },
    { label: 'Greedy fails', patch: { weights: '1 3 4', values: '15 20 30', capacity: '4' } },
  ],
  lcs: [
    { label: 'ABCBDAB', patch: { a: 'ABCBDAB', b: 'BDCABA' } },
    { label: 'Nothing in common', patch: { a: 'ABC', b: 'XYZ' } },
    { label: 'Equal strings', patch: { a: 'HELLO', b: 'HELLO' } },
    { label: 'AGGTAB', patch: { a: 'AGGTAB', b: 'GXTXAYB' } },
  ],
  edit: [
    { label: 'kitten to sitting', patch: { a: 'kitten', b: 'sitting' } },
    { label: 'Equal strings', patch: { a: 'same', b: 'same' } },
    { label: 'From empty', patch: { a: '', b: 'abc' } },
    { label: 'Sunday to Saturday', patch: { a: 'Sunday', b: 'Saturday' } },
  ],
  unbounded: [
    { label: 'Items repeat', patch: { weights: '2 3 4', values: '3 5 7', capacity: '10' } },
    { label: 'Nothing fits', patch: { weights: '5 6', values: '10 20', capacity: '3' } },
    { label: 'One small item', patch: { weights: '1', values: '2', capacity: '6' } },
  ],
  subset: [
    { label: 'Possible', patch: { nums: '3 34 4 12 5 2', target: '9' } },
    { label: 'Not possible', patch: { nums: '3 34 4 12 5 2', target: '30' } },
    { label: 'Target 0', patch: { nums: '4 6', target: '0' } },
    { label: 'Exact total', patch: { nums: '2 3 7', target: '12' } },
  ],
  rod: [
    { label: 'Textbook prices', patch: { prices: '1 5 8 9 10 17 17 20', rodLen: '8' } },
    { label: 'Short rod', patch: { prices: '1 5 8 9 10 17 17 20', rodLen: '4' } },
    { label: 'Long piece pays most', patch: { prices: '1 2 3 4 20', rodLen: '5' } },
  ],
  lis: [
    { label: 'Textbook', patch: { seq: '10 9 2 5 3 7 101 18' } },
    { label: 'Already sorted', patch: { seq: '1 2 3 4 5' } },
    { label: 'Decreasing', patch: { seq: '5 4 3 2 1' } },
    { label: 'Equal numbers', patch: { seq: '3 3 3' } },
  ],
  matrix: [
    { label: 'Four matrices', patch: { dims: '40 20 30 10 30' } },
    { label: 'Three matrices', patch: { dims: '10 30 5 60' } },
    { label: 'Single matrix', patch: { dims: '4 5' } },
  ],
  grid: [
    { label: 'Textbook', patch: { grid: '1 3 1\n1 5 1\n4 2 1' } },
    { label: 'Single row', patch: { grid: '2 4 1 7' } },
    { label: 'Greedy fails', patch: { grid: '1 2 9\n1 9 1\n8 1 1' } },
  ],
  coins: [
    { label: 'Greedy fails', patch: { coins: '1 3 4', amount: '6' } },
    { label: 'US coins', patch: { coins: '1 5 10 25', amount: '30' } },
    { label: 'Impossible', patch: { coins: '5 10', amount: '7' } },
    { label: 'Amount 0', patch: { coins: '1 2', amount: '0' } },
  ],
};

const INITIAL: Form = {
  weights: '1 3 4 5', values: '1 4 5 7', capacity: '7', a: 'ABCBDAB', b: 'BDCABA', coins: '1 3 4', amount: '6',
  nums: '3 34 4 12 5 2', target: '9', prices: '1 5 8 9 10 17 17 20', rodLen: '8', seq: '10 9 2 5 3 7 101 18', dims: '40 20 30 10 30', grid: '1 3 1\n1 5 1\n4 2 1',
};

const ROW_HEAD: Record<DpId, string> = { knapsack: 'Items \\ capacity', unbounded: '', subset: 'Numbers \\ sum', rod: '', lcs: 'a \\ b', edit: 'a \\ b', coins: '', lis: '', matrix: 'Chain from \\ to', grid: '' };
const STAT_LABEL: Record<DpId, string> = { knapsack: 'Best value', unbounded: 'Best value', subset: 'Reachable (1 = yes)', rod: 'Best revenue', lcs: 'LCS length', edit: 'Edit distance', coins: 'Fewest coins', lis: 'LIS length', matrix: 'Fewest multiplications', grid: 'Cheapest path' };

function ints(text: string, name: string): number[] {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  return parts.map((p) => {
    const v = Number(p);
    if (!Number.isFinite(v)) throw new Error(`"${p}" in ${name} is not a number`);
    return v;
  });
}
function one(text: string, name: string): number {
  if (text.trim() === '') throw new Error(`Enter ${name}`);
  const v = Number(text);
  if (!Number.isFinite(v)) throw new Error(`"${text.trim()}" is not a number`);
  return v;
}

function toInput(id: DpId, f: Form): DpInput {
  if (id === 'unbounded') return { id, weights: ints(f.weights, 'the weights'), values: ints(f.values, 'the values'), capacity: one(f.capacity, 'the capacity') };
  if (id === 'subset') return { id, nums: ints(f.nums, 'the numbers'), target: one(f.target, 'the target') };
  if (id === 'rod') return { id, prices: ints(f.prices, 'the prices'), length: one(f.rodLen, 'the rod length') };
  if (id === 'lis') return { id, seq: ints(f.seq, 'the numbers') };
  if (id === 'matrix') return { id, dims: ints(f.dims, 'the dimensions') };
  if (id === 'grid') return { id, cost: f.grid.split('\n').map((l) => l.trim()).filter(Boolean).map((l, r) => ints(l, `row ${r + 1}`)) };
  if (id === 'knapsack') return { id, weights: ints(f.weights, 'the weights'), values: ints(f.values, 'the values'), capacity: one(f.capacity, 'the capacity') };
  if (id === 'coins') return { id, coins: ints(f.coins, 'the coins'), amount: one(f.amount, 'the amount') };
  return { id: id as 'lcs' | 'edit', a: f.a, b: f.b };
}

export function DpPage() {
  const [id, setId] = useState<DpId>('knapsack');
  const [form, setForm] = useState<Form>(INITIAL);
  const algo = ALGORITHMS[id];
  const set = (k: keyof Form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  const made = useMemo(() => {
    try { return { trace: traceDp(toInput(id, form)) }; } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, form]);
  const trace = 'trace' in made ? made.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (trace && step) {
    const st = step.state;
    const cells = st.grid.reduce((s, r) => s + r.length, 0);
    view = {
      answer: describeDp(id, trace.result),
      visual: (<>
        {st.costs && (
          <div className="mb-3">
            <h3 className="mb-1 text-sm font-medium text-slate-700">Costs</h3>
            <DpGrid rowLabels={st.rowLabels} colLabels={st.colLabels} grid={st.costs} cell={null} deps={[]} path={[]} label="Cost grid" />
          </div>
        )}
        {st.costs && <h3 className="mb-1 text-sm font-medium text-slate-700">Cheapest total so far</h3>}
        <DpGrid rowLabels={st.rowLabels} colLabels={st.colLabels} grid={st.grid} cell={st.cell} deps={st.deps} path={st.path} rowHead={ROW_HEAD[id]} />
      </>),
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">cell being filled</Swatch>
        <Swatch className="border-amber-600 bg-amber-200">cells it is built from</Swatch>
        <Swatch className="border-green-700 bg-green-200">traceback path</Swatch>
        <Swatch className="border-slate-300 bg-slate-100">filled</Swatch>
      </>,
      counters: (<>
        <Stat label="Cells filled">{st.filled} of {cells}</Stat>
        <Stat label="Status">{st.status === 'done' ? 'Done' : 'Filling'}</Stat>
        <Stat label={STAT_LABEL[id]}>{st.status === 'done' ? (trace.result.value < 0 ? 'none' : trace.result.value) : '…'}</Stat>
      </>),
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}. This table has ${plural(cells, 'cell')}, each filled from cells that already exist, so nothing is computed twice.`,
    };
  }

  const inputs = id === 'knapsack' || id === 'unbounded' ? (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Field label="Weights" hint={`up to ${LIMITS.items}, each 1 to ${LIMITS.weight}`} value={form.weights} onChange={set('weights')} />
      <Field label="Values" hint="one per item" value={form.values} onChange={set('values')} />
      <Field label="Capacity" hint={`0 to ${LIMITS.capacity}`} value={form.capacity} onChange={set('capacity')} inputMode="numeric" />
    </div>
  ) : id === 'subset' ? (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
      <Field label="Numbers" hint={`up to ${LIMITS.nums}, each 1 to ${LIMITS.num}`} value={form.nums} onChange={set('nums')} />
      <Field label="Target" hint={`0 to ${LIMITS.target}`} value={form.target} onChange={set('target')} inputMode="numeric" />
    </div>
  ) : id === 'rod' ? (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
      <Field label="Prices" hint={`price of a piece of length 1, 2, 3, … (up to ${LIMITS.rod})`} value={form.prices} onChange={set('prices')} />
      <Field label="Rod length" hint="at most the number of prices" value={form.rodLen} onChange={set('rodLen')} inputMode="numeric" />
    </div>
  ) : id === 'lis' ? (
    <Field label="Numbers" hint={`up to ${LIMITS.seq}, from -${LIMITS.seqValue} to ${LIMITS.seqValue}`} value={form.seq} onChange={set('seq')} />
  ) : id === 'matrix' ? (
    <Field label="Dimensions" hint={`n + 1 numbers for n matrices: sizes 40 20 30 mean 40×20 then 20×30 (up to ${LIMITS.dims})`} value={form.dims} onChange={set('dims')} />
  ) : id === 'grid' ? (
    <Field label="Costs" hint={`one row per line, up to ${LIMITS.gridSide} by ${LIMITS.gridSide}`} value={form.grid} onChange={set('grid')} multiline rows={4} maxLength={200} />
  ) : id === 'coins' ? (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
      <Field label="Coins" hint={`up to ${LIMITS.coins}, each 1 to ${LIMITS.coin}`} value={form.coins} onChange={set('coins')} />
      <Field label="Amount" hint={`0 to ${LIMITS.amount}`} value={form.amount} onChange={set('amount')} inputMode="numeric" />
    </div>
  ) : (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="String a" hint={`up to ${LIMITS.text} characters`} value={form.a} onChange={set('a')} />
      <Field label="String b" hint={`up to ${LIMITS.text}`} value={form.b} onChange={set('b')} />
    </div>
  );

  return (
    <AlgoLayout
      title="Dynamic programming"
      intro="Fill a table one cell at a time, each cell built from cells already filled, then walk back through the table to recover the actual choices."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<DpId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        {inputs}
        <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => setForm((p) => ({ ...p, ...EXAMPLES[id][i].patch }))} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
