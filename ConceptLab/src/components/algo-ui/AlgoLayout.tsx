import type { ReactNode } from 'react';
import type { useExecution } from '../../engine/execution';
import { CodeViewer } from '../code-viewer/CodeViewer';
import { PlaybackControls } from '../playback/PlaybackControls';
import { StepExplanation } from '../step-explanation/StepExplanation';
import { useFocusableScroll } from './useFocusableScroll';
import { PageHeader } from '../../app/components/PageHeader';

export type Exec = ReturnType<typeof useExecution>;

export const fieldClass =
  'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-lg text-slate-900 focus:outline-none focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600';

export const smallButton =
  'rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';

/** A label and a value, used for the live counters under a visual. */
export const Stat = ({ label, children, valueClass = 'font-mono' }: { label: string; children: ReactNode; valueClass?: string }) => (
  <div className="flex gap-2"><dt className="text-slate-600">{label}</dt><dd className={`tabular-nums ${valueClass}`}>{children}</dd></div>
);

/** A legend entry: a small coloured square and a word. */
export const Swatch = ({ className, children }: { className: string; children: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true" className={`inline-block size-3 rounded-sm border ${className}`} />
    {children}
  </span>
);

interface PickerProps<T extends string> {
  ids: readonly T[];
  names: Readonly<Record<T, string>>;
  value: T;
  onChange: (id: T) => void;
  summary: string;
  /** Extra settings for the chosen algorithm, shown under the summary. */
  children?: ReactNode;
}

/** The row of algorithm buttons plus a one-line description of the chosen one. */
export function AlgorithmPicker<T extends string>({ ids, names, value, onChange, summary, children }: PickerProps<T>) {
  return (
    <section aria-label="Algorithm" className="space-y-2">
      <div role="group" aria-label="Choose an algorithm" className="flex flex-wrap gap-2">
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => onChange(id)}
            className={`min-h-10 rounded-md border px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
              id === value ? 'border-brand-hover bg-brand-700 text-white' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'
            }`}
          >
            {names[id]}
          </button>
        ))}
      </div>
      <p className="max-w-prose text-sm text-slate-700">{summary}</p>
      {children}
    </section>
  );
}

export function QuickReference({ rule, shortcut, mistake }: { rule: string; shortcut: string; mistake: string }) {
  return (
    <section aria-label="Quick reference" className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800 md:grid-cols-3">
      <div><h2 className="font-semibold">Rule</h2><p className="mt-1">{rule}</p></div>
      <div><h2 className="font-semibold">Shortcuts</h2><p className="mt-1">{shortcut}</p></div>
      <div><h2 className="font-semibold">Common mistakes</h2><p className="mt-1">{mistake}</p></div>
    </section>
  );
}

/** Row of "Try:" buttons that fill the inputs with a ready-made example. */
export function ExampleButtons({ labels, onPick }: { labels: readonly string[]; onPick: (index: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Examples">
      <span className="text-sm text-slate-600">Try:</span>
      {labels.map((label, i) => (
        <button key={label} type="button" onClick={() => onPick(i)} className={smallButton}>{label}</button>
      ))}
    </div>
  );
}

export function ErrorBox({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** A labelled text field. The visible label is the accessible name. */
export function Field({ label, hint, value, onChange, maxLength, placeholder, inputMode, multiline, rows }: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
  placeholder?: string;
  inputMode?: 'numeric' | 'decimal' | 'text';
  multiline?: boolean;
  rows?: number;
}) {
  const common = {
    value,
    maxLength,
    placeholder,
    spellCheck: false,
    autoComplete: 'off',
    'aria-label': label,
    className: fieldClass,
  };
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}{hint ? ` (${hint})` : ''}</span>
      {multiline ? (
        <textarea {...common} rows={rows ?? 4} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...common} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

export interface RunView {
  answer: string;
  /** 'bad' when the answer is a failure such as "not found". The words must say so too. */
  answerTone?: 'bad';
  /** A second line under the answer. */
  answerNote?: ReactNode;
  /** The picture of the algorithm. It gets the full page width. */
  visual: ReactNode;
  legend?: ReactNode;
  /** Live values, as <Stat> entries. */
  counters: ReactNode;
  code: readonly string[];
  line?: number;
  action: string;
  explanation: string;
  exec: Exec;
  total: number;
  /** Text of the closing "Complexity" section. */
  complexity: ReactNode;
}

interface LayoutProps {
  title: string;
  intro: string;
  picker?: ReactNode;
  reference?: ReactNode;
  inputs: ReactNode;
  error?: ReactNode;
  run: RunView | null;
}

/** One numbered part of a solver page, so the reader always knows where they are in it. */
function Part({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <h2 className="eyebrow flex items-center gap-2 border-b border-slate-200 pb-2">
        <span aria-hidden="true" className="inline-flex size-5 items-center justify-center rounded bg-brand-700 text-[0.7rem] text-white">{n}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

/**
 * The page skeleton shared by the solver pages, read from top to bottom in one column:
 * heading, 1 set up (algorithm and input), 2 watch (answer, picture, what just happened, live values),
 * 3 code, then the method notes and complexity. The playback bar stays at the bottom of the window.
 * Pages only decide what goes in each slot.
 */
export function AlgoLayout({ title, intro, picker, reference, inputs, error, run }: LayoutProps) {
  const visualRef = useFocusableScroll<HTMLElement>();
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-6">
      <PageHeader title={title} intro={intro} />

      <Part n={1} title="Set up">
        {picker}
        <section aria-label="Input" className="space-y-3">{inputs}</section>
        {error}
      </Part>

      {run && (
        <>
          <Part n={2} title="Watch it run">
            <section aria-label="Answer" className={`rounded-md border-l-4 px-4 py-3 ${run.answerTone === 'bad' ? 'border-rose-600 bg-rose-50' : 'border-brand-600 bg-brand-50'}`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Answer</p>
              <p className="text-lg font-semibold">{run.answer}</p>
              {run.answerNote}
            </section>

            <section ref={visualRef} aria-label="Visual" className="card space-y-3 p-4">
              {run.visual}
              {run.legend && <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-3 text-xs text-slate-700">{run.legend}</p>}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-sm empty:hidden sm:grid-cols-3">{run.counters}</dl>
            </section>

            <StepExplanation action={run.action} explanation={run.explanation} />
          </Part>

          <Part n={3} title="Code">
            <CodeViewer lines={run.code} activeLine={run.line} />
          </Part>

          <PlaybackControls
            index={run.exec.index}
            total={run.total}
            playing={run.exec.playing}
            speed={run.exec.speed}
            onReset={run.exec.reset}
            onPrev={run.exec.prev}
            onNext={run.exec.next}
            onPlay={run.exec.play}
            onPause={run.exec.pause}
            onJump={run.exec.jump}
            onSpeed={run.exec.setSpeed}
          />
        </>
      )}

      {(reference || run) && (
        <Part n={run ? 4 : 2} title="Method notes">
          {reference}
          {run && (
            <section aria-label="Complexity" className="text-sm text-slate-700">
              <h3 className="font-semibold text-slate-900">Complexity</h3>
              <p className="mt-1">{run.complexity}</p>
            </section>
          )}
        </Part>
      )}
    </main>
  );
}
