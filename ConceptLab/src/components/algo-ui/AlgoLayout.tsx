import type { ReactNode } from 'react';
import type { useExecution } from '../../engine/execution';
import { CodeViewer } from '../code-viewer/CodeViewer';
import { PlaybackControls } from '../playback/PlaybackControls';
import { StepExplanation } from '../step-explanation/StepExplanation';

export type Exec = ReturnType<typeof useExecution>;

export const fieldClass =
  'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-lg text-slate-900 focus:outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600';

export const smallButton =
  'rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';

/** A label and a value, used for the live counters under a visual. */
export const Stat = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex gap-2"><dt className="text-slate-600">{label}</dt><dd className="font-mono tabular-nums">{children}</dd></div>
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
}

/** The row of algorithm buttons plus a one-line description of the chosen one. */
export function AlgorithmPicker<T extends string>({ ids, names, value, onChange, summary }: PickerProps<T>) {
  return (
    <section aria-label="Algorithm" className="space-y-2">
      <div role="group" aria-label="Choose an algorithm" className="flex flex-wrap gap-2">
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => onChange(id)}
            className={`min-h-10 rounded-md border px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
              id === value ? 'border-teal-800 bg-teal-700 text-white' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'
            }`}
          >
            {names[id]}
          </button>
        ))}
      </div>
      <p className="max-w-prose text-sm text-slate-700">{summary}</p>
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
  /** The picture of the algorithm. It gets the full page width. */
  visual: ReactNode;
  legend?: ReactNode;
  counters: ReactNode;
  code: readonly string[];
  line?: number;
  action: string;
  explanation: string;
  exec: Exec;
  total: number;
  /** Heading and text of the closing "Complexity" section. */
  complexity: string;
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

/**
 * The page skeleton shared by the newer algorithm pages: heading, algorithm buttons, quick reference,
 * inputs, then (once the input is valid) the answer, the visual, counters, C++ code, explanation,
 * playback and complexity. Pages only decide what goes in each slot.
 */
export function AlgoLayout({ title, intro, picker, reference, inputs, error, run }: LayoutProps) {
  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-1 max-w-prose text-slate-700">{intro}</p>
      </header>
      {picker}
      {reference}
      <section aria-label="Input" className="space-y-3">{inputs}</section>
      {error}
      {run && (
        <>
          <section aria-label="Answer" className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3">
            <p className="text-sm text-slate-600">Answer</p>
            <p className="text-lg font-semibold">{run.answer}</p>
          </section>

          <section aria-label="Visual" className="space-y-2">
            {run.visual}
            {run.legend && <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">{run.legend}</p>}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <dl className="content-start grid grid-cols-2 gap-x-6 gap-y-1 text-sm">{run.counters}</dl>
            <CodeViewer lines={run.code} activeLine={run.line} />
          </div>

          <StepExplanation action={run.action} explanation={run.explanation} />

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

          <section aria-label="Complexity" className="text-sm text-slate-700">
            <h2 className="font-semibold text-slate-900">Complexity</h2>
            <p className="mt-1">{run.complexity}</p>
          </section>
        </>
      )}
    </main>
  );
}
