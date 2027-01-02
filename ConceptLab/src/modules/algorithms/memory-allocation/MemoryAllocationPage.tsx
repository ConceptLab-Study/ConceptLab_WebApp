import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { MemoryBlocks } from '../../../visualizers/memory/MemoryBlocks';
import { colorFor } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_BLOCKS, MAX_PROCESSES, describeAllocation, parseSizes, traceAllocation, type FitId, type FitState,
} from './solver';

const EXAMPLES = [
  { label: 'Textbook', blocks: '100 500 200 300 600', procs: '212 417 112 426' },
  { label: 'Everything fits', blocks: '300 300 300', procs: '100 100 100' },
  { label: 'Equal blocks', blocks: '200 200', procs: '100 100 100 100' },
  { label: 'Fragmentation', blocks: '50 50 50', procs: '80 40' },
  { label: 'Tight fits', blocks: '30 60 20 90', procs: '20 55 25 85' },
] as const;

type Made = { trace: ReturnType<typeof traceAllocation>; procs: number[] } | { error: string };

export function MemoryAllocationPage() {
  const [id, setId] = useState<FitId>('first');
  const [blocksText, setBlocksText] = useState<string>(EXAMPLES[0].blocks);
  const [procsText, setProcsText] = useState<string>(EXAMPLES[0].procs);
  const algo = ALGORITHMS[id];

  const made = useMemo((): Made => {
    try {
      const blocks = parseSizes('block size', blocksText, MAX_BLOCKS);
      const procs = parseSizes('process size', procsText, MAX_PROCESSES);
      return { procs, trace: traceAllocation(id, blocks, procs) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, blocksText, procsText]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state as FitState;
    const r = ok.trace.result;
    const names = st.procs.map((_, i) => `P${i + 1}`);
    const placed = st.where.filter((w) => w !== null && w >= 0).length;
    const freeNow = st.blocks.reduce((s, b) => s + b.free, 0);
    view = {
      answer: describeAllocation(r, ok.procs),
      visual: (
        <div className="space-y-4">
          <MemoryBlocks blocks={st.blocks} names={names} checking={st.checking} candidate={st.candidate} />
          <ul aria-label="Processes" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {st.procs.map((size, p) => {
              const w = st.where[p];
              return (
                <li key={p} className={p === st.current ? 'font-semibold' : ''}>
                  <span className="mr-1.5 inline-block size-2.5 rounded-sm align-middle" style={{ backgroundColor: colorFor(p) }} aria-hidden="true" />
                  P{p + 1} ({size}): {w === null ? 'waiting' : w === -1 ? 'could not be placed' : `block ${w + 1}`}
                </li>
              );
            })}
          </ul>
        </div>
      ),
      legend: <><Swatch className="border-slate-900 bg-slate-50">block being checked</Swatch><Swatch className="border-brand-600 bg-slate-50">best so far, or chosen</Swatch><Swatch className="border-slate-300 bg-slate-50">free space</Swatch></>,
      counters: (<>
        <Stat label="Placing">{st.current === null ? '–' : `P${st.current + 1} (${st.procs[st.current]})`}</Stat>
        <Stat label="Looking at">{st.checking === null ? '–' : `block ${st.checking + 1}`}</Stat>
        <Stat label="Placed">{placed} of {st.procs.length}</Stat>
        <Stat label="Free in total">{freeNow}</Stat>
        <Stat label="Largest hole">{Math.max(...st.blocks.map((b) => b.free))}</Stat>
      </>),
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. ${r.unplaced.length === 0 ? 'Every process was placed.' : `${r.unplaced.length} process${r.unplaced.length === 1 ? '' : 'es'} could not be placed even though ${r.freeTotal} units are free in total: the biggest single hole is only ${r.largestHole}. This is external fragmentation.`} Try the other two policies on the same input to compare.`,
    };
  }

  return (
    <AlgoLayout
      title="Memory allocation"
      intro="Place processes into free blocks of memory with First Fit, Best Fit or Worst Fit, and see the leftover space and which processes cannot be placed."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<FitId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Block sizes" hint={`up to ${MAX_BLOCKS}`} value={blocksText} onChange={setBlocksText} maxLength={120} placeholder="100 500 200" />
          <Field label="Process sizes" hint={`up to ${MAX_PROCESSES}, placed in this order`} value={procsText} onChange={setProcsText} maxLength={120} placeholder="212 417 112" />
        </div>
        <p className="text-xs text-slate-600">A process takes the start of a block and the rest of that block stays free for later processes. Equal sizes go to the block listed first.</p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setBlocksText(EXAMPLES[i].blocks); setProcsText(EXAMPLES[i].procs); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
