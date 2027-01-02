import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip } from '../../../visualizers/arrays/ArrayStrip';
import { MORE_IDS, MORE_METHODS, traceMore, type MoreId } from './solver';

interface Example { label: string; text: string; extra?: string }
const EXAMPLES: Record<MoreId, readonly Example[]> = {
  deque: [
    { label: 'Both ends', text: 'pushBack 1, pushBack 2, pushFront 0, popBack, popFront, front' },
    { label: 'As a stack', text: 'pushBack 5, pushBack 8, pushBack 2, popBack, popBack' },
    { label: 'As a queue', text: 'pushBack 5, pushBack 8, pushBack 2, popFront, popFront' },
    { label: 'Underflow', text: 'pushFront 4, popBack, popBack, back' },
  ],
  circular: [
    { label: 'Wraps round', text: 'enqueue 1, enqueue 2, enqueue 3, dequeue, dequeue, enqueue 4, enqueue 5', extra: '3' },
    { label: 'Full queue', text: 'enqueue 1, enqueue 2, enqueue 3, enqueue 4', extra: '3' },
    { label: 'Empty queue', text: 'enqueue 9, dequeue, dequeue', extra: '4' },
    { label: 'Fill and empty', text: 'enqueue 1, enqueue 2, enqueue 3, enqueue 4, dequeue, dequeue, dequeue, dequeue, enqueue 5', extra: '4' },
  ],
  heap: [
    { label: 'Build and extract', text: 'insert 5, insert 3, insert 8, insert 1, extractMin, extractMin' },
    { label: 'Sinks to the bottom', text: 'insert 2, insert 4, insert 3, insert 9, insert 7, extractMin' },
    { label: 'Peek', text: 'insert 6, insert 2, peek, extractMin, peek' },
    { label: 'Underflow', text: 'insert 1, extractMin, extractMin' },
  ],
  monotonic: [
    { label: 'Mixed', text: '2 7 3 5 4 6 8' },
    { label: 'Falling', text: '9 7 5 3 1' },
    { label: 'Rising', text: '1 2 3 4 5' },
    { label: 'Repeats', text: '4 4 4 5 4' },
  ],
  fastfib: [
    { label: 'n = 10', text: '10' },
    { label: 'n = 13', text: '13' },
    { label: 'n = 50', text: '50' },
    { label: 'n = 90', text: '90' },
    { label: 'n = 0', text: '0' },
  ],
};

export function MoreBasicsPage() {
  const [id, setId] = useState<MoreId>('deque');
  const [inputs, setInputs] = useState<Record<MoreId, { text: string; extra: string }>>(
    () => Object.fromEntries(MORE_IDS.map((m) => [m, { text: EXAMPLES[m][0].text, extra: EXAMPLES[m][0].extra ?? '4' }])) as Record<MoreId, { text: string; extra: string }>,
  );
  const m = MORE_METHODS[id];
  const cur = inputs[id];
  const set = (patch: Partial<{ text: string; extra: string }>) => setInputs({ ...inputs, [id]: { ...cur, ...patch } });

  const made = useMemo(() => {
    try { return { trace: traceMore(id, cur.text, cur.extra) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, cur.text, cur.extra]);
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
          {st.strips.map((s) => (
            <div key={s.label} className="space-y-1">
              <h2 className="text-sm font-medium text-slate-700">{s.label}</h2>
              <ArrayStrip items={s.items} tones={s.tones} pointers={s.pointers} label={s.label} emptyText="Empty" />
            </div>
          ))}
        </div>
      ),
      legend: (<>
        <Swatch className="border-brand-hover bg-brand-700">in use now</Swatch>
        <Swatch className="border-brand-200 bg-brand-50">just finished</Swatch>
        <Swatch className="border-slate-200 bg-slate-50">free or ruled out</Swatch>
      </>),
      counters: (<>
        {st.facts.map((f) => <Stat key={f.label} label={f.label}>{f.value}</Stat>)}
        {id !== 'monotonic' && id !== 'fastfib' && <Stat label="Printed">{st.output.length ? st.output.join(', ') : 'nothing yet'}</Stat>}
      </>),
      code: m.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${m.name}: best ${m.best}, average ${m.average}, worst ${m.worst}; extra space ${m.space}.`,
    };
  }

  return (
    <AlgoLayout
      title="More basics"
      intro="Five more basic tools: a deque, a circular queue, a priority queue built on a heap, a monotonic stack and fast-doubling Fibonacci."
      picker={<AlgorithmPicker ids={MORE_IDS} names={Object.fromEntries(MORE_IDS.map((k) => [k, MORE_METHODS[k].name])) as Record<MoreId, string>} value={id} onChange={setId} summary={m.summary} />}
      reference={<QuickReference rule={m.rule} shortcut={m.shortcut} mistake={m.mistake} />}
      inputs={(
        <>
          <div className={`grid grid-cols-1 gap-3 ${m.extraLabel ? 'sm:grid-cols-[1fr_8rem]' : ''}`}>
            <Field label={m.label} hint={m.hint} value={cur.text} onChange={(v) => set({ text: v })} maxLength={400} />
            {m.extraLabel && <Field label={m.extraLabel} hint="2 to 8" value={cur.extra} onChange={(v) => set({ extra: v })} inputMode="numeric" />}
          </div>
          <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => set({ text: EXAMPLES[id][i].text, extra: EXAMPLES[id][i].extra ?? cur.extra })} />
        </>
      )}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
