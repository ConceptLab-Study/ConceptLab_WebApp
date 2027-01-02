import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { FrameTable } from '../../../visualizers/tables/FrameTable';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_FRAMES, MAX_REFS, describePages, parseReferences, tracePageReplacement, type PageId, type PageState,
} from './solver';

const EXAMPLES = [
  { label: 'Textbook string', refs: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', frames: '3' },
  { label: "Belady's anomaly, 3 frames", refs: '1 2 3 4 1 2 5 1 2 3 4 5', frames: '3' },
  { label: "Belady's anomaly, 4 frames", refs: '1 2 3 4 1 2 5 1 2 3 4 5', frames: '4' },
  { label: 'Repeated pages', refs: '1 1 1 2 2 3 3 1', frames: '2' },
  { label: 'One frame', refs: '1 2 1 2 1 2', frames: '1' },
] as const;

type Made = { trace: ReturnType<typeof tracePageReplacement>; refs: number[] } | { error: string };

export function PageReplacementPage() {
  const [id, setId] = useState<PageId>('fifo');
  const [refsText, setRefsText] = useState<string>(EXAMPLES[0].refs);
  const [framesText, setFramesText] = useState<string>(EXAMPLES[0].frames);
  const algo = ALGORITHMS[id];

  const made = useMemo((): Made => {
    try {
      const refs = parseReferences(refsText);
      const frames = Number(framesText);
      if (framesText.trim() === '' || !Number.isInteger(frames) || frames < 1 || frames > MAX_FRAMES) throw new Error(`The number of frames must be a whole number from 1 to ${MAX_FRAMES}`);
      return { refs, trace: tracePageReplacement(id, refs, frames) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, refsText, framesText]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state as PageState;
    const r = ok.trace.result;
    const n = ok.refs.length;
    const handled = st.columns.length;
    view = {
      answer: describePages(r, n),
      visual: (
        <div className="space-y-4">
          <FrameTable refs={st.refs} frameCount={st.frameCount} columns={st.columns} current={st.current} slot={st.slot} />
          {st.notes.some((x) => x !== '') && (
            <p className="text-xs text-slate-700">
              {st.frames.map((p, k) => (p === null || st.notes[k] === '' ? null : <span key={k} className="mr-4 inline-block">Frame {k + 1} holds page {p} ({st.notes[k]})</span>))}
            </p>
          )}
        </div>
      ),
      legend: <><Swatch className="border-rose-200 bg-rose-100">page fault (frame loaded)</Swatch><Swatch className="border-brand-200 bg-brand-50">hit (frame found)</Swatch><Swatch className="border-brand-hover bg-brand-700">reference being handled</Swatch></>,
      counters: (<>
        <Stat label="Reference">{st.current === null ? `${handled} of ${n}` : `${st.current + 1} of ${n}`}</Stat>
        <Stat label="Frames">{st.frameCount}</Stat>
        <Stat label="Faults">{st.faults}</Stat>
        <Stat label="Hits">{st.hits}</Stat>
        <Stat label="Fault ratio">{handled === 0 ? '–' : `${Math.round((st.faults / handled) * 1000) / 10}%`}</Stat>
      </>),
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. For this string of ${n} references and ${st.frameCount} frame${st.frameCount === 1 ? '' : 's'}: ${r.faults} fault${r.faults === 1 ? '' : 's'}, hit ratio ${Math.round((r.hits / n) * 1000) / 10}%. Try the other two policies on the same input to compare.`,
    };
  }

  return (
    <AlgoLayout
      title="Page replacement"
      intro="When memory is full and a page that is not there is needed, which page should be thrown out? Compare FIFO, LRU and the unrealistic Optimal policy."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<PageId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[3fr_1fr]">
          <Field label="Page reference string" hint={`up to ${MAX_REFS} page numbers, 0 to 99`} value={refsText} onChange={setRefsText} maxLength={200} placeholder="7 0 1 2 0 3" />
          <Field label="Frames" hint={`1 to ${MAX_FRAMES}`} value={framesText} onChange={setFramesText} inputMode="numeric" />
        </div>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setRefsText(EXAMPLES[i].refs); setFramesText(EXAMPLES[i].frames); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
