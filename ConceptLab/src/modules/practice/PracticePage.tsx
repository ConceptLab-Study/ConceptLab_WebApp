import { useMemo, useState } from 'react';
import { CodeViewer } from '../../components/code-viewer/CodeViewer';
import { fmt } from '../algorithms/custom/interpreter';
import { makeQuestions, parseAnswer, sameValue, show, type Mode, type Question } from './questions';
import { SNIPPETS } from './snippets';

const btn = 'rounded-md border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
const field = 'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-base focus:outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600';
const COUNT = 8;
interface Answered { q: Question; given: string; ok: boolean }

export function PracticePage() {
  const [mode, setMode] = useState<Mode>('next');
  const [pick, setPick] = useState<string>('any');
  const [seed, setSeed] = useState(1);
  const qs = useMemo(() => makeQuestions(mode, pick, seed, COUNT), [mode, pick, seed]);
  const [done, setDone] = useState<Answered[]>([]);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [warn, setWarn] = useState('');
  const [key, setKey] = useState('');
  const sig = `${mode}|${pick}|${seed}`;
  if (key !== sig) { setKey(sig); setDone([]); setText(''); setChosen(null); setWarn(''); }

  const idx = done.length;
  const q = qs[idx];
  const finished = idx >= qs.length;
  const last = done[done.length - 1];
  const [revealed, setRevealed] = useState<Answered | null>(null);
  const score = done.filter((d) => d.ok).length;

  const answer = () => {
    if (!q) return;
    if (q.mode === 'next') {
      if (chosen === null) { setWarn('Pick one of the lines first.'); return; }
      const a = { q, given: q.options.find((o) => o.line === chosen)!.text, ok: chosen === q.answerLine };
      setRevealed(a);
    } else {
      const v = parseAnswer(text, q.answerValue);
      if (v === undefined) { setWarn(Array.isArray(q.answerValue) ? 'Type the list with commas, like 3, 1, 4.' : typeof q.answerValue === 'boolean' ? 'Type true or false.' : 'Type a number.'); return; }
      setRevealed({ q, given: show(v), ok: sameValue(v, q.answerValue) });
    }
    setWarn('');
  };
  const next = () => { if (revealed) setDone([...done, revealed]); setRevealed(null); setText(''); setChosen(null); };

  const step = q?.steps[q.at];
  const frame = step?.frames[step.frames.length - 1];

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Practice: be the computer</h1>
        <p className="mt-1 max-w-prose text-slate-700">You see a program stopped part way, with the values of its variables. Work out what happens next, then the page shows what the real program did.</p>
      </header>

      <section aria-label="Settings" className="space-y-2">
        <div role="group" aria-label="Question type" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={mode === 'next'} className={`${btn} ${mode === 'next' ? '!border-teal-800 !bg-teal-700 text-white' : ''}`} onClick={() => setMode('next')}>Which line runs next?</button>
          <button type="button" aria-pressed={mode === 'value'} className={`${btn} ${mode === 'value' ? '!border-teal-800 !bg-teal-700 text-white' : ''}`} onClick={() => setMode('value')}>What value will it have?</button>
        </div>
        <label className="block text-sm font-medium text-slate-800">Program
          <select aria-label="Program" value={pick} onChange={(e) => setPick(e.target.value)} className={`${field} mt-1 text-sm`}>
            <option value="any">Mixed: any program</option>
            {SNIPPETS.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
      </section>

      {!finished && q && step && frame && (
        <section aria-label={`Question ${idx + 1}`} className="space-y-3">
          <p className="text-sm text-slate-700">Question {idx + 1} of {qs.length}. Score {score}. <span className="text-slate-600">{q.snippet.title}</span></p>
          <CodeViewer title="Program" lines={q.lines} activeLine={step.line} languages={false} />
          <dl aria-label="Variables now" className="grid grid-cols-2 gap-x-4 rounded-md bg-slate-100 p-2 text-sm sm:grid-cols-3">
            {frame.vars.map((v) => <div key={v.name} className="flex gap-2"><dt className="text-slate-600">{v.name}</dt><dd className="font-mono">{fmt(v.value, true)}</dd></div>)}
          </dl>
          <p className="font-medium">{q.prompt}</p>
          {q.mode === 'next' ? (
            <div role="radiogroup" aria-label="Choose the next line" className="space-y-1.5">
              {q.options.map((o) => (
                <label key={o.line} className={`flex cursor-pointer items-start gap-2 rounded-md border p-2 ${revealed ? (o.line === q.answerLine ? 'border-emerald-600 bg-emerald-50' : o.line === chosen ? 'border-rose-600 bg-rose-50' : 'border-slate-300') : 'border-slate-300 bg-slate-50'}`}>
                  <input type="radio" name="opt" disabled={!!revealed} checked={chosen === o.line} onChange={() => setChosen(o.line)} className="mt-1" />
                  <span className="font-mono text-sm">{o.text}</span>
                </label>
              ))}
            </div>
          ) : (
            <label className="block text-sm font-medium text-slate-800">Your answer
              <input aria-label="Your answer" disabled={!!revealed} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !revealed) answer(); }} inputMode="text" autoComplete="off" className={`${field} mt-1`} />
            </label>
          )}
          {warn && <p role="alert" className="text-sm text-rose-700">{warn}</p>}
          {!revealed ? (
            <button type="button" className={`${btn} border-teal-800 bg-teal-700 text-white hover:bg-teal-800`} onClick={answer}>Check</button>
          ) : (
            <div role="status" className={`rounded-md border p-3 text-sm ${revealed.ok ? 'border-emerald-600 bg-emerald-50 text-emerald-950' : 'border-rose-600 bg-rose-50 text-rose-950'}`}>
              <p className="font-semibold">{revealed.ok ? 'Correct.' : 'Not quite.'}</p>
              <p className="mt-1">{q.mode === 'value' ? `${q.variable} becomes ${show(q.answerValue)}. ` : ''}{q.explanation}</p>
              <button type="button" className={`${btn} mt-2`} onClick={next}>{idx + 1 === qs.length ? 'See my score' : 'Next question'}</button>
            </div>
          )}
        </section>
      )}

      {finished && (
        <section aria-label="Result" className="space-y-3">
          <h2 className="text-lg font-semibold">You scored {score} out of {qs.length}</h2>
          {score === qs.length ? <p className="text-sm text-slate-700">No mistakes. Try the other question type or a different program.</p> : <p className="text-sm text-slate-700">Here are the ones to review.</p>}
          <ul className="space-y-2">
            {done.filter((d) => !d.ok).map((d, i) => (
              <li key={i} className="rounded-md border border-rose-600 bg-rose-50 p-3 text-sm text-rose-950">
                <p className="font-medium">{d.q.snippet.title}: {d.q.prompt}</p>
                <p>You answered: <span className="font-mono">{d.given}</span>. Right answer: <span className="font-mono">{d.q.mode === 'next' ? d.q.lines[d.q.answerLine - 1].trim() : show(d.q.answerValue)}</span>.</p>
                <p>{d.q.explanation}</p>
              </li>
            ))}
          </ul>
          <button type="button" className={btn} onClick={() => setSeed(seed + 1)}>Try 8 new questions</button>
        </section>
      )}
      {last === undefined && !q && <p>No questions could be made.</p>}
    </div>
  );
}
