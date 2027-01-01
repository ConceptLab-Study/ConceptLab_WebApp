interface Props {
  action: string;
  explanation: string;
}

/** The "what just happened and why" box shown under every algorithm. */
export function StepExplanation({ action, explanation }: Props) {
  return (
    <section aria-label="Current step" className="min-h-32 rounded-md border border-slate-300 px-4 py-3">
      <p className="font-semibold" data-testid="action">{action}</p>
      <p aria-live="polite" className="mt-1 text-slate-700" data-testid="explanation">{explanation}</p>
    </section>
  );
}
