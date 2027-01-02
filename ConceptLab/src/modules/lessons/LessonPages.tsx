import { useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { ArrayStrip } from '../../visualizers/arrays/ArrayStrip';
import { CodeViewer } from '../../components/code-viewer/CodeViewer';
import { SUBJECTS, lessonMeta, neighbours } from './catalog';
import { loadLesson } from './content';
import type { LessonBody, Picture } from './types';
import { NotFoundPage } from '../../app/routes/NotFoundPage';

const link = 'rounded px-2 py-1.5 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';

export function LessonsIndexPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <p className="eyebrow">Learn</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Lessons</h1>
      <p className="mt-2 text-slate-700">Short lessons in the order that is easiest to learn from: the rules first, then an example you can try before looking, then the same example solved step by step, then a question for you. Every lesson ends with a button that opens the matching visualizer so you can run your own numbers.</p>
      {SUBJECTS.map((s) => (
        <section key={s.id} className="mt-8" aria-labelledby={`sub-${s.id}`}>
          <h2 id={`sub-${s.id}`} className="text-xl font-semibold text-slate-900">{s.title}</h2>
          <p className="mt-1 text-slate-700">{s.blurb}</p>
          <ol className="mt-3 space-y-2">
            {s.lessons.map((l, i) => (
              <li key={l.id}>
                <Link to={`/learn/${l.id}`} className="block rounded-lg border border-slate-300 bg-card px-4 py-2.5 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                  <span className="font-medium text-slate-900">{i + 1}. {l.title}</span>
                  <span className="block text-sm text-slate-700">{l.summary}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="mt-8 text-sm text-slate-700">More subjects are being added one at a time.</p>
    </main>
  );
}

const Pic = ({ p }: { p: Picture }) => (
  <div className="space-y-1">
    <h4 className="text-sm font-medium text-slate-700">{p.label}</h4>
    <ArrayStrip items={p.items} tones={p.tones} pointers={p.pointers} label={p.label} />
  </div>
);

export function LessonPage() {
  const { id = '' } = useParams();
  const meta = lessonMeta(id);
  const [body, setBody] = useState<LessonBody | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setBody(null); setFailed(false);
    if (!meta) return;
    loadLesson(meta.subject, id).then((b) => { if (!live) return; if (b) setBody(b); else setFailed(true); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [id, meta]);
  if (!meta) return <NotFoundPage />;
  const { prev, next } = neighbours(id);
  const subject = SUBJECTS.find((s) => s.id === meta.subject)!;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 md:flex-row">
      <nav aria-label={`${subject.title} lessons`} className="md:w-56 md:shrink-0">
        <details className="md:open" open>
          <summary className="cursor-pointer text-sm font-semibold text-slate-800 md:cursor-default">{subject.title}</summary>
          <ul className="mt-2 space-y-0.5">
            {subject.lessons.map((l) => (
              <li key={l.id}><NavLink to={`/learn/${l.id}`} className={({ isActive }) => `block ${link} ${isActive ? '!bg-brand-700 font-medium text-white hover:!bg-brand-hover' : 'text-slate-800'}`}>{l.title}</NavLink></li>
            ))}
          </ul>
        </details>
        <Link to="/learn" className={`mt-3 block ${link} text-brand-text`}>All lessons</Link>
      </nav>
      <main className="min-w-0 flex-1">
        <p className="eyebrow">{meta.subjectTitle}</p>
        <h1 className="text-2xl font-bold text-slate-900">{meta.title}</h1>
        {failed && <p className="mt-4 text-slate-700">This lesson could not be loaded. Try reloading the page.</p>}
        {!body && !failed && <p className="mt-4 text-slate-700">Loading the lesson…</p>}
        {body && <Body b={body} />}
        <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4">
          {prev ? <Link to={`/learn/${prev.id}`} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><span aria-hidden="true">← </span>Previous: {prev.title}</Link> : <span />}
          {next && <Link to={`/learn/${next.id}`} className="rounded-lg bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">Next: {next.title}<span aria-hidden="true"> →</span></Link>}
        </div>
      </main>
    </div>
  );
}

function Body({ b }: { b: LessonBody }) {
  const h2 = 'mt-8 text-lg font-semibold text-slate-900';
  return (
    <div>
      <p className="mt-3 text-slate-800">{b.intro}</p>
      <h2 className={h2}>The rules</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-6 text-slate-800">{b.rules.map((r, i) => <li key={i}>{r}</li>)}</ol>
      {b.code && <div className="mt-4"><CodeViewer title={b.code.title} lines={b.code.lines} /></div>}
      {b.table && (
        <div className="mt-6 overflow-x-auto" role="region" aria-label={`${b.table.caption}, scrollable`} tabIndex={0}>
          <table className="w-full min-w-max border-collapse text-sm">
            <caption className="pb-1 text-left text-sm font-medium text-slate-700">{b.table.caption}</caption>
            <thead><tr>{b.table.head.map((h) => <th key={h} scope="col" className="border border-slate-200 bg-slate-100 px-2 py-1 text-left font-medium text-slate-700">{h}</th>)}</tr></thead>
            <tbody>{b.table.rows.map((r, i) => <tr key={i}>{r.map((c, k) => k === 0 ? <th key={k} scope="row" className="border border-slate-200 px-2 py-1 text-left font-medium text-slate-900">{c}</th> : <td key={k} className="border border-slate-200 px-2 py-1 text-slate-800">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {b.example && (
        <>
          <h2 className={h2}>The example</h2>
          <p className="mt-2 text-slate-800">{b.example.problem}</p>
          <p className="mt-1 text-sm text-slate-700">Try it on paper first, then scroll down to check.</p>
          <div className="mt-3"><Pic p={b.example.start} /></div>
          <h2 className={h2}>Solved, step by step</h2>
          <ol className="mt-3 space-y-5">
            {b.example.steps.map((s, i) => (
              <li key={i} className="rounded-lg border border-slate-200 bg-card p-3">
                <h3 className="font-medium text-slate-900">{i + 1}. {s.title}</h3>
                <p className="mt-1 text-slate-800">{s.text}</p>
                {s.picture && <div className="mt-2"><Pic p={s.picture} /></div>}
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-lg bg-brand-50 px-3 py-2 font-medium text-slate-900">{b.example.result}</p>
        </>
      )}
      {b.notes && (<><h2 className={h2}>Good to know</h2><ul className="mt-2 list-disc space-y-1 pl-6 text-slate-800">{b.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></>)}
      <h2 className={h2}>Your turn</h2>
      <p className="mt-2 text-slate-800">{b.question.text}</p>
      <details className="mt-2 rounded-lg border border-slate-300 bg-card px-3 py-2">
        <summary className="cursor-pointer font-medium text-slate-900">Show the answer</summary>
        <p className="mt-2 text-slate-800">{b.question.answer}</p>
      </details>
      <div className="mt-6">
        <Link to={b.tryIt.path} className="inline-block rounded-lg bg-brand-700 px-5 py-2.5 font-medium text-white hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">{b.tryIt.label}<span aria-hidden="true"> →</span></Link>
      </div>
    </div>
  );
}

