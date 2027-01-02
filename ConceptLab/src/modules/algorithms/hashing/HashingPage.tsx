import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { HashTable } from '../../../visualizers/tables/HashTable';
import { plural } from '../../../utils/format';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeHash, parseOps, traceHashing, type HashId, type Outcome } from './solver';

const EXAMPLES = [
  { label: 'Collisions', size: '7', ops: 'insert 15, insert 22, insert 29, insert 8, find 29, find 36' },
  { label: 'Delete and reuse', size: '5', ops: 'insert 5, insert 10, insert 15, delete 10, find 15, insert 20' },
  { label: 'Table fills up', size: '3', ops: 'insert 1, insert 4, insert 7, insert 10' },
  { label: 'Duplicates', size: '7', ops: 'insert 12, insert 12, find 12, delete 12, delete 12' },
  { label: 'Quadratic trap', size: '4', ops: 'insert 0, insert 4, insert 8, insert 12, insert 16' },
] as const;

const OUTCOME_TEXT: Record<Outcome, string> = { inserted: 'inserted', duplicate: 'already there', found: 'found', missing: 'not found', deleted: 'deleted', full: 'no free slot' };

export function HashingPage() {
  const [id, setId] = useState<HashId>('chaining');
  const [sizeText, setSizeText] = useState<string>(EXAMPLES[0].size);
  const [opsText, setOpsText] = useState<string>(EXAMPLES[0].ops);
  const algo = ALGORITHMS[id];
  const made = useMemo(() => {
    try {
      if (sizeText.trim() === '' || !Number.isFinite(Number(sizeText))) throw new Error('The table size must be a number');
      return { trace: traceHashing(id, Number(sizeText), parseOps(opsText)) };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, sizeText, opsText]);
  const trace = 'trace' in made ? made.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (trace && step) {
    const st = step.state;
    const r = trace.result;
    const open = id !== 'chaining';
    view = {
      answer: describeHash(r),
      visual: (
        <div className="space-y-3">
          <p className="text-sm text-slate-700">
            {st.op ? <>Operation {st.opIndex + 1}: <strong className="font-mono">{st.op.kind} {st.op.key}</strong></> : st.status === 'done' ? 'All operations done' : 'Ready'}
          </p>
          <HashTable slots={st.slots} chains={st.chains} current={st.current} probes={st.probes} mark={st.outcome} />
          {st.done.length > 0 && (
            <ol aria-label="Results so far" className="flex flex-wrap gap-1 text-xs">
              {st.done.map((o, i) => <li key={i} className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-slate-800">{i + 1}. {OUTCOME_TEXT[o]}</li>)}
            </ol>
          )}
        </div>
      ),
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">{open ? 'slot being looked at' : 'bucket being used'}</Swatch>
        {open && <Swatch className="border-amber-600 bg-amber-200">slots already probed</Swatch>}
        <Swatch className="border-slate-300 bg-slate-100">other</Swatch>
      </>,
      counters: (<>
        <Stat label="Table size">{st.size}</Stat>
        <Stat label={open ? 'Probes' : 'Comparisons'}>{st.totalProbes}</Stat>
        <Stat label="Collisions">{st.collisions}</Stat>
        <Stat label="Keys stored">{open ? st.slots.filter((s) => typeof s === 'number').length : st.chains.reduce((a, c) => a + c.length, 0)}</Stat>
      </>),
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}. These ${plural(r.outcomes.length, 'operation')} needed ${plural(r.probes, open ? 'probe' : 'comparison')} and caused ${plural(r.collisions, 'collision')}.`,
    };
  }

  return (
    <AlgoLayout
      title="Hashing"
      intro="Store keys in a table using the hash function key mod size. See what happens when two keys want the same place."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<HashId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_3fr]">
          <Field label="Table size" hint={`${LIMITS.minSize} to ${LIMITS.maxSize}`} value={sizeText} onChange={setSizeText} inputMode="numeric" />
          <Field label="Operations" hint={`insert, find or delete a key (0 to ${LIMITS.maxKey}), separated by commas, up to ${LIMITS.maxOps}`} value={opsText} onChange={setOpsText} />
        </div>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setSizeText(EXAMPLES[i].size); setOpsText(EXAMPLES[i].ops); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
