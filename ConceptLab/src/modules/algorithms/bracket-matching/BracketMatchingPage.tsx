import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { PlaybackControls } from '../../../components/playback/PlaybackControls';
import { CodeViewer } from '../../../components/code-viewer/CodeViewer';
import { StepExplanation } from '../../../components/step-explanation/StepExplanation';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { StackVisualizer, type StackCard } from '../../../visualizers/stacks/StackVisualizer';
import { describeResult, PSEUDOCODE, traceBracketMatching, type BracketState } from './solver';

const INPUT_LIMIT = 200;
const EXAMPLES = ['({[]})', '([)]', '((())', '())', ''];

const card = (s: { char: string; index: number }, tone?: StackCard['tone']): StackCard => ({
  label: s.char,
  sublabel: `index ${s.index}`,
  tone,
});

/** Work out how each character is drawn from the state alone. */
function cellTones(st: BracketState): Record<number, CellTone> {
  const tones: Record<number, CellTone> = {};
  const upTo = st.index === null ? Array.from(st.input).length : st.index;
  for (let i = 0; i < upTo; i++) tones[i] = 'done';
  if (st.index !== null) tones[st.index] = 'active';
  if (st.error) {
    if (st.error.kind === 'unclosed') st.error.unclosed!.forEach((u) => (tones[u.index] = 'bad'));
    else tones[st.error.index] = 'bad';
    if (st.error.kind === 'mismatch') tones[st.error.opener!.index] = 'bad';
  }
  return tones;
}

export function BracketMatchingPage() {
  const [text, setText] = useState('({[]})');
  const trace = useMemo(() => traceBracketMatching(text), [text]);
  const run = useExecution(trace.steps.length);
  const step = trace.steps[Math.min(run.index, trace.steps.length - 1)];
  const st = step.state;
  const maxDepth = useMemo(() => Math.max(3, ...trace.steps.map((s) => s.state.stack.length)), [trace]);
  const failed = st.status === 'unbalanced';

  const stackCards = st.stack.map((s) => card(s, st.error?.kind === 'unclosed' ? 'bad' : undefined));
  const poppedCard = st.popped ? card(st.popped, st.error?.kind === 'mismatch' ? 'bad' : undefined) : null;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-2xl font-semibold">Bracket matching</h1>
        <p className="mt-1 max-w-prose text-slate-700">
          Check whether every opening bracket is closed by the right closing bracket, in the right order, and watch the stack do the work.
        </p>
      </header>

      <section aria-label="Quick reference" className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800 md:grid-cols-3">
        <div>
          <h2 className="font-semibold">Rule</h2>
          <p className="mt-1">Scan left to right. Push each opening bracket. A closing bracket must match the bracket on top of the stack. At the end the stack must be empty.</p>
        </div>
        <div>
          <h2 className="font-semibold">Shortcuts</h2>
          <p className="mt-1">Last opened is first closed, like a pile of plates. The first closing bracket you meet must pair with the opener just before it, after cancelling inner pairs.</p>
        </div>
        <div>
          <h2 className="font-semibold">Common mistakes</h2>
          <p className="mt-1">Counting brackets is not enough: <code className="font-mono">([)]</code> has equal counts but is wrong. Also check for an empty stack before popping, and check the stack again at the end.</p>
        </div>
      </section>

      <section aria-label="Input" className="space-y-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Bracket string (uses ( ) [ ] {'{ }'}; other characters are skipped)</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={INPUT_LIMIT}
            spellCheck={false}
            autoComplete="off"
            aria-label="Bracket string"
            placeholder="Type brackets, for example ({[]})"
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-lg text-slate-900 focus:outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Examples">
          <span className="text-sm text-slate-600">Try:</span>
          {EXAMPLES.map((ex) => {
            const r = traceBracketMatching(ex).result;
            return (
              <button
                key={ex || 'empty'}
                type="button"
                onClick={() => setText(ex)}
                className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <span className="font-mono">{ex === '' ? '(empty)' : ex}</span>{' '}
                <span className="ml-1 text-slate-600">{r.balanced ? 'balanced' : r.error!.kind === 'mismatch' ? 'mismatch' : r.error!.kind === 'unclosed' ? 'unclosed' : 'extra closing'}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-label="Answer"
        className={`rounded-md border px-4 py-3 ${trace.result.balanced ? 'border-teal-200 bg-teal-50' : 'border-rose-200 bg-rose-50'}`}
      >
        <p className="text-sm text-slate-600">Answer</p>
        <p className="text-lg font-semibold">{describeResult(text, trace.result)}</p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-5">
          <section aria-label="Input characters">
            <h2 className="mb-2 text-sm font-medium text-slate-700">Input</h2>
            <ArrayStrip
              items={[...text]}
              tones={cellTones(st)}
              pointers={st.index === null ? {} : { [st.index]: 'i' }}
              label="Character"
              emptyText="Empty input: nothing to scan"
            />
          </section>
          <section aria-label="Stack">
            <h2 className="mb-2 text-sm font-medium text-slate-700">Stack</h2>
            <div className="pl-1">
              <StackVisualizer items={stackCards} popped={poppedCard} minSlots={maxDepth} />
            </div>
          </section>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-2"><dt className="text-slate-600">Status</dt><dd className={`font-semibold ${failed ? 'text-rose-800' : 'text-slate-900'}`}>{st.status === 'running' ? 'Running' : st.status === 'balanced' ? 'Balanced' : 'Unbalanced'}</dd></div>
            <div className="flex gap-2"><dt className="text-slate-600">Pushes</dt><dd className="tabular-nums">{st.pushes}</dd></div>
            <div className="flex gap-2"><dt className="text-slate-600">Pops</dt><dd className="tabular-nums">{st.pops}</dd></div>
            <div className="flex gap-2"><dt className="text-slate-600">Stack size</dt><dd className="tabular-nums">{st.stack.length}</dd></div>
          </dl>
        </div>
        <CodeViewer lines={PSEUDOCODE} activeLine={step.line} />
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

      <section aria-label="Complexity" className="text-sm text-slate-700">
        <h2 className="font-semibold text-slate-900">Complexity</h2>
        <p className="mt-1">Time O(n): each character is pushed or popped at most once. Space O(n): the stack can hold every opening bracket, for example in <code className="font-mono">((((</code>.</p>
      </section>
    </main>
  );
}
