import { useEffect, useRef, useState } from 'react';
import { useDialog } from '../hooks/useDialog';
import { useLocation } from 'react-router-dom';
import {
  LEVELS, REPORT_TYPES, buildMessage, checkLimit, collectContext, emptyReport, feedbackKey,
  gmailUrl, reportAddress, sendReport, validateReport, type Context, type Errors, type Report,
} from '../feedback';

export const OPEN_FEEDBACK_EVENT = 'conceptlab:feedback';

/** Opens the feedback form from anywhere (the header button and the footer link). */
export function openFeedback() {
  window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT));
}

const field = 'mt-1 w-full rounded-md border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';

type Phase = 'form' | 'sending' | 'sent' | 'copied';

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-xs text-slate-600">{hint}</p>}
      {children}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pathname } = useLocation();
  const [report, setReport] = useState<Report>(emptyReport());
  const [ctx, setCtx] = useState<Context | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>('form');
  const [failure, setFailure] = useState('');
  const first = useRef<HTMLSelectElement>(null);
  const box = useDialog<HTMLDivElement>(open && !!ctx);
  const canSend = !!feedbackKey();

  // Each time the form opens it starts empty, with the page and step filled in from where the reader is.
  useEffect(() => {
    if (!open) return;
    const c = collectContext(pathname);
    setCtx(c);
    setReport(emptyReport(c.step));
    setErrors({}); setPhase('form'); setFailure('');
    setTimeout(() => first.current?.focus(), 0);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !ctx) return null;
  const set = (k: keyof Report) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setReport((r) => ({ ...r, [k]: e.target.value }));
  const props = (k: keyof Report) => ({
    id: `fb-${k}`, value: report[k], onChange: set(k), 'aria-invalid': !!errors[k] || undefined,
    'aria-describedby': errors[k] ? `fb-${k}-err` : undefined,
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = validateReport(report);
    setErrors(found);
    if (Object.keys(found).length) return;
    const limit = checkLimit();
    if (limit) { setFailure(limit); return; }
    setFailure('');
    if (!canSend) {
      // Sending is not switched on: open a ready Gmail message instead. This must happen before any await, or the browser blocks the new tab.
      window.open(gmailUrl(report, ctx!), '_blank', 'noopener,noreferrer');
      void navigator.clipboard?.writeText(`${'[ConceptLab] ' + report.type}\n\n${buildMessage(report, ctx!)}`).catch(() => {});
      setPhase('copied');
      return;
    }
    setPhase('sending');
    const res = await sendReport(report, ctx!);
    if (res.ok) setPhase('sent');
    else { setPhase('form'); setFailure(res.message); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Report a problem" className="my-4 w-full max-w-xl rounded-lg border border-slate-300 bg-slate-50 p-4 shadow-xl"
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <h2 className="text-lg font-bold text-slate-900">Report a problem or send feedback</h2>

        {phase === 'sent' && (
          <div role="status" className="mt-3 space-y-3 text-slate-800">
            <p>Thanks, your report was sent.</p>
            <button type="button" onClick={onClose} className="rounded-md border border-brand-hover bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-hover">Close</button>
          </div>
        )}

        {phase === 'copied' && (
          <div role="status" className="mt-3 space-y-3 text-slate-800">
            <p>Your report is open in a new Gmail tab, addressed to {reportAddress()}. Press Send there to finish.</p>
            <p className="text-sm text-slate-600">If no tab opened, allow pop-ups for this site or paste the copied report into an email.</p>
            <a href={gmailUrl(report, ctx!)} target="_blank" rel="noopener noreferrer" className="inline-block rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-900 hover:bg-slate-200">Open Gmail again</a>
            <div><button type="button" onClick={onClose} className="rounded-md border border-brand-hover bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-hover">Close</button></div>
          </div>
        )}

        {(phase === 'form' || phase === 'sending') && (
          <form onSubmit={submit} noValidate className="mt-2 space-y-3">
            <p className="text-sm text-slate-700">
              You are on <strong>{ctx.title}</strong>. Please fill in every box except email.
            </p>
            <Field id="fb-type" label="What kind of problem is it?" error={errors.type}>
              <select ref={first} {...props('type')} className={field}>
                <option value="">Choose one</option>
                {REPORT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field id="fb-step" label="Which step?" hint="Filled in if you are partway through a solver. Change it if needed." error={errors.step}>
              <input type="text" {...props('step')} maxLength={80} className={field} />
            </Field>
            <Field id="fb-trying" label="What were you trying to do? Which numbers or input did you use?" error={errors.trying}>
              <textarea rows={2} {...props('trying')} className={field} />
            </Field>
            <Field id="fb-problem" label="What confused you or went wrong?" hint="For example: “Step 5 says mid is 3 but I got 4.”" error={errors.problem}>
              <textarea rows={3} {...props('problem')} className={field} />
            </Field>
            <Field id="fb-expected" label="What did you expect, or what would have made it clear?" error={errors.expected}>
              <textarea rows={2} {...props('expected')} className={field} />
            </Field>
            <Field id="fb-level" label="How would you describe yourself with this topic?" error={errors.level}>
              <select {...props('level')} className={field}>
                <option value="">Choose one</option>
                {LEVELS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field id="fb-contact" label="Your email (optional)" hint="Only if you want a reply." error={errors.contact}>
              <input type="email" {...props('contact')} autoComplete="email" className={field} />
            </Field>
            {/* Honeypot: hidden from people and screen readers; bots tend to fill every field. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>Leave this empty<input type="text" tabIndex={-1} autoComplete="off" value={report.website} onChange={set('website')} /></label>
            </div>
            {canSend && <p className="text-xs text-slate-600">Only these answers, the page link and your device type are sent.</p>}
            {failure && <p role="alert" className="text-sm font-medium text-red-700">{failure}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={phase === 'sending'} className="min-h-10 rounded-md border border-brand-hover bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-hover disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-600">
                {phase === 'sending' ? 'Sending…' : 'Send report'}
              </button>
              <button type="button" onClick={onClose} className="min-h-10 rounded-md border border-slate-300 px-4 py-2 text-slate-800 hover:bg-slate-200">Cancel (Esc)</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
