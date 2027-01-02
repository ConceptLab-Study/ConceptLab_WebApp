import { useMemo, useState } from 'react';
import { CodeViewer } from '../../components/code-viewer/CodeViewer';
import { runProgram, fmt } from '../algorithms/custom/interpreter';
import { programFor, type Snippet } from './snippets';

const btn = 'rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';

/** Runs a snippet in the interpreter and lets the learner step through it with the variables beside the code. */
export function MiniRun({ snippet, call = 0, title = 'Run it' }: { snippet: Snippet; call?: number; title?: string }) {
  const trace = useMemo(() => runProgram(programFor(snippet, call)), [snippet, call]);
  const [i, setI] = useState(0);
  const step = trace.steps[Math.min(i, trace.steps.length - 1)];
  const frame = step?.frames[step.frames.length - 1];
  return (
    <section aria-label={title} className="space-y-2 rounded-md border border-slate-300 p-3">
      <h3 className="font-semibold">{title}</h3>
      <CodeViewer title="Program" lines={trace.lines} activeLine={step?.line} languages={false} />
      <div role="group" aria-label="Run controls" className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        <button type="button" className={btn} disabled={i >= trace.steps.length - 1} onClick={() => setI(i + 1)}>Next</button>
        <span className="text-sm text-slate-700">Step {i + 1} of {trace.steps.length}</span>
      </div>
      <p className="text-sm text-slate-800">{step?.explanation || step?.action}</p>
      <dl aria-label="Variables" className="grid grid-cols-2 gap-x-4 text-sm sm:grid-cols-3">
        {frame?.vars.map((v) => <div key={v.name} className="flex gap-2"><dt className="text-slate-600">{v.name}</dt><dd className="font-mono">{fmt(v.value, true)}</dd></div>)}
      </dl>
    </section>
  );
}
