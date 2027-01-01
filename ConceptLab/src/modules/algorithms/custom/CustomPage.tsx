import { useEffect, useMemo, useRef, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { PlaybackControls } from '../../../components/playback/PlaybackControls';
import { CodeViewer } from '../../../components/code-viewer/CodeViewer';
import { StepExplanation } from '../../../components/step-explanation/StepExplanation';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { runProgram, fmt, type FrameView, type Plain, type VarView } from './interpreter';
import { EXAMPLES } from './examples';
import { AI_ENABLED, convertWithAI, DEFAULT_MODEL, MAX_INPUT, readKey, saveKey } from './ai';

const CODE_LIMIT = MAX_INPUT;
const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
const btn = `rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 ${focusRing}`;

function ArrayVar({ v, changed, cells, indexVars }: { v: VarView; changed: boolean; cells?: number[]; indexVars: [string, number][] }) {
  const arr = v.value as Plain[];
  const nested = arr.length > 0 && Array.isArray(arr[0]);
  return (
    <div>
      <p className="mb-1 text-sm"><span className="font-mono font-semibold">{v.name}</span> <span className="text-slate-600">{v.type} · {arr.length} item{arr.length === 1 ? '' : 's'}</span></p>
      {nested ? (
        <div className="space-y-1">
          {arr.map((row, r) => (
            <ArrayStrip key={r} label={`${v.name}[${r}]`} items={(row as Plain[]).map((x) => fmt(x, true))} />
          ))}
        </div>
      ) : (
        <ArrayStrip
          label={v.name}
          items={arr.map((x) => fmt(x, true))}
          tones={Object.fromEntries((cells ?? (changed ? arr.map((_, i) => i) : [])).map((i) => [i, 'active' as CellTone]))}
          pointers={Object.fromEntries(
            Object.entries(indexVars.reduce<Record<number, string[]>>((acc, [n, i]) => { (acc[i] ??= []).push(n); return acc; }, {}))
              .filter(([i]) => Number(i) < arr.length)
              .map(([i, names]) => [i, names.join('/')]),
          )}
          emptyText="Empty array"
        />
      )}
    </div>
  );
}

function Variables({ frame, changed, cells, indexNames, title }: { frame: FrameView; changed: string[]; cells: Record<string, number[]>; indexNames: Set<string>; title: string }) {
  const scalars = frame.vars.filter((v) => !Array.isArray(v.value));
  const arrays = frame.vars.filter((v) => Array.isArray(v.value));
  const indexVars: [string, number][] = scalars
    .filter((v) => typeof v.value === 'number' && Number.isInteger(v.value) && v.value >= 0 && indexNames.has(v.name))
    .map((v) => [v.name, v.value as number]);
  if (frame.vars.length === 0) return <p className="text-sm text-slate-600">{title}: no variables yet.</p>;
  return (
    <section aria-label={title} className="space-y-3">
      <h3 className="text-sm font-medium text-slate-700">{title}</h3>
      {scalars.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
          {scalars.map((v) => (
            <div key={v.name} className={`flex gap-2 rounded px-1 ${changed.includes(v.name) ? 'bg-teal-100 text-slate-900' : ''}`}>
              <dt className="font-mono text-slate-700">{v.name}</dt>
              <dd className="font-mono tabular-nums">{fmt(v.value, true)}</dd>
            </div>
          ))}
        </dl>
      )}
      {arrays.map((v) => (
        <ArrayVar key={v.name} v={v} changed={changed.includes(v.name)} cells={cells[v.name]} indexVars={indexVars} />
      ))}
    </section>
  );
}

export function CustomPage({ aiEnabled = AI_ENABLED }: { aiEnabled?: boolean } = {}) {
  const [code, setCode] = useState(EXAMPLES[0].code);
  const [ran, setRan] = useState(EXAMPLES[0].code);
  const trace = useMemo(() => runProgram(ran), [ran]);
  const run = useExecution(trace.steps.length);
  const step = trace.steps.length ? trace.steps[Math.min(run.index, trace.steps.length - 1)] : null;
  const indexNames = useMemo(() => new Set(trace.indexNames), [trace]);

  // ----- optional AI -----
  const [key, setKey] = useState(() => readKey().key);
  const [remember, setRemember] = useState(() => readKey().remembered);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [busy, setBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { if (aiEnabled) saveKey(key.trim(), remember); }, [key, remember, aiEnabled]);

  async function convert(problem?: string) {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setAiMsg(null);
    try {
      const out = await convertWithAI({ apiKey: key, model, code, problem, signal: ctl.signal });
      setCode(out);
      setRan(out);
      setAiMsg({ ok: true, text: 'The AI rewrote your algorithm. Read it before trusting it. The steps below are run by the built-in interpreter, not by the AI.' });
    } catch (e) {
      setAiMsg({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong' });
    } finally {
      setBusy(false);
    }
  }

  const stackNow = step ? step.frames : [];
  const top = stackNow.length ? stackNow[stackNow.length - 1] : null;
  const globals = stackNow.length > 1 ? stackNow[0] : null;
  const dirty = code !== ran;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-2xl font-semibold">Your own algorithm</h1>
        <p className="mt-1 max-w-prose text-slate-700">
          Paste your own code and step through it line by line, with every variable shown. It reads C++ and JavaScript style code.{aiEnabled && ' Pseudocode or other languages can be rewritten by the optional AI button.'}
        </p>
      </header>

      <section aria-label="Quick reference" className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800 md:grid-cols-3">
        <div>
          <h2 className="font-semibold">What runs</h2>
          <p className="mt-1">Numbers, text, true/false, arrays and vectors, if, for, while, functions and recursion, swap, min, max, abs, sqrt, pow. Print with cout, print() or console.log().</p>
        </div>
        <div>
          <h2 className="font-semibold">How to start</h2>
          <p className="mt-1">Code outside functions runs from the top. If you only write a function, add a line at the bottom that calls it. A main() function also works.</p>
        </div>
        <div>
          <h2 className="font-semibold">Safe by design</h2>
          <p className="mt-1">Your code is read by a small built-in interpreter in this page, never by eval. It stops after {2000} steps or {200} nested calls so a loop that never ends cannot freeze the page.</p>
        </div>
      </section>

      <section aria-label="Input" className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Your code</span>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={CODE_LIMIT}
            rows={14}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Your code"
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm leading-relaxed text-slate-900 focus:outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setRan(code)} className={`rounded-md bg-teal-700 px-4 py-1.5 font-medium text-white hover:bg-teal-800 ${focusRing}`}>Run and step through</button>
          {dirty && <span className="text-sm text-amber-800">The code changed. Press Run to update the steps.</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Examples">
          <span className="text-sm text-slate-600">Try:</span>
          {EXAMPLES.filter((ex) => aiEnabled || !ex.label.includes('needs AI')).map((ex) => (
            <button key={ex.label} type="button" onClick={() => { setCode(ex.code); setRan(ex.code); }} className={btn}>{ex.label}</button>
          ))}
        </div>
      </section>

      {aiEnabled && <details className="rounded-md border border-slate-300 bg-slate-50 p-3">
        <summary className={`cursor-pointer font-medium ${focusRing}`}>Optional AI: turn pseudocode or other languages into runnable code</summary>
        <div className="mt-3 space-y-3 text-sm text-slate-800">
          <p>
            The AI only rewrites your text into the code style this page understands. It never runs the algorithm and never gives answers; the interpreter does that, so the steps are real.
            Nothing is sent unless you press the button. Your code and your key go straight from your browser to the AI service (Anthropic). ConceptLab has no server and never sees them.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_14rem]">
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Your AI key (Anthropic API key)</span>
              <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} aria-label="AI key" placeholder="sk-ant-…"
                className="w-full rounded-md border border-slate-300 bg-card px-3 py-2 font-mono text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-slate-700">Model</span>
              <input value={model} onChange={(e) => setModel(e.target.value)} spellCheck={false} aria-label="Model"
                className="w-full rounded-md border border-slate-300 bg-card px-3 py-2 font-mono text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Remember the key on this device (otherwise it is forgotten when you close the tab)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} onClick={() => convert()} className={`${btn} font-medium disabled:opacity-60`}>{busy ? 'Converting…' : 'Convert my code with AI'}</button>
            {trace.error && <button type="button" disabled={busy} onClick={() => convert(`${trace.error!.message} (line ${trace.error!.line})`)} className={`${btn} disabled:opacity-60`}>Fix this error with AI</button>}
            {busy && <button type="button" onClick={() => abort.current?.abort()} className={btn}>Stop</button>}
          </div>
          {aiMsg && <p role={aiMsg.ok ? 'status' : 'alert'} className={aiMsg.ok ? 'text-teal-800' : 'text-rose-800'}>{aiMsg.text}</p>}
        </div>
      </details>}

      {trace.error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
          <p className="font-medium">Line {trace.error.line}: {trace.error.message}</p>
          {aiEnabled && trace.steps.length === 0 && <p className="mt-1 text-sm">If this is pseudocode or another language, open the optional AI box above and press Convert.</p>}
        </div>
      )}
      {trace.truncated && (
        <p role="status" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          The run was stopped early to keep the page responsive (too many steps). The first {trace.steps.length} steps are shown. Does a loop never end?
        </p>
      )}

      {step && top && (
        <>
          <section aria-label="Answer" className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3">
            <p className="text-sm text-slate-600">Output (whole run)</p>
            <pre className="whitespace-pre-wrap font-mono text-lg font-semibold">{trace.output || (trace.error ? '(stopped by an error)' : '(nothing printed)')}</pre>
            {trace.returned !== null && <p className="text-sm text-slate-700">main returned {trace.returned}</p>}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
            <div className="space-y-5">
              <Variables frame={top} changed={step.changed} cells={step.changedCells} indexNames={indexNames} title={stackNow.length > 1 ? `Variables inside ${top.fn}` : 'Variables'} />
              {globals && <Variables frame={globals} changed={step.changed} cells={step.changedCells} indexNames={indexNames} title="Variables outside the functions" />}
              {stackNow.length > 1 && (
                <section aria-label="Call stack">
                  <h3 className="mb-1 text-sm font-medium text-slate-700">Call stack (newest on top)</h3>
                  <ol className="space-y-0.5 font-mono text-sm">
                    {[...stackNow].slice(1).reverse().map((f, i) => <li key={i} className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5">{f.fn}({f.args})</li>)}
                  </ol>
                </section>
              )}
              {step.output && (
                <section aria-label="Printed so far">
                  <h3 className="mb-1 text-sm font-medium text-slate-700">Printed so far</h3>
                  <pre className="whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-sm">{step.output}</pre>
                </section>
              )}
            </div>
            <CodeViewer title="Your code" languages={false} lines={trace.lines} activeLine={step.line} />
          </div>

          <StepExplanation action={step.action} explanation={step.explanation} />

          <PlaybackControls
            index={run.index}
            total={trace.steps.length}
            playing={run.playing}
            speed={run.speed}
            onReset={run.reset}
            onPrev={run.prev}
            onNext={run.next}
            onPlay={run.play}
            onPause={run.pause}
            onJump={run.jump}
            onSpeed={run.setSpeed}
          />

          <section aria-label="Notes" className="text-sm text-slate-700">
            <h2 className="font-semibold text-slate-900">Good to know</h2>
            <p className="mt-1">Whole-number division cuts off the fraction, like in C++ (7 / 2 is 3) unless one side is a decimal. Array positions start at 0. Reading outside an array stops the run and shows the line.</p>
          </section>
        </>
      )}
    </main>
  );
}
