import { useMemo, useState } from 'react';
import { check, makeBoard, type Card, type Level } from './reorder';
import { MiniRun } from './MiniRun';
import { SNIPPETS, snippetById } from './snippets';

const btn = 'rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-sm hover:bg-slate-200 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
const LEVELS: { id: Level; name: string; help: string }[] = [
  { id: 'plain', name: 'Plain English', help: 'Put the sentences in the right order. Each one describes a line of the program.' },
  { id: 'code', name: 'Real lines', help: 'Put the real C++ lines in the right order. The spaces in front of each line are already right.' },
  { id: 'decoys', name: 'Real lines and decoys', help: 'Some lines look right but are wrong. Put the right lines in order and leave the others out.' },
];

export function ReorderPage() {
  const [id, setId] = useState(SNIPPETS[0].id);
  const [level, setLevel] = useState<Level>('plain');
  const [seed, setSeed] = useState(1);
  const snippet = snippetById(id)!;
  const start = useMemo(() => makeBoard(snippet, level, seed), [snippet, level, seed]);
  const [used, setUsed] = useState<Card[]>(start);
  const [spare, setSpare] = useState<Card[]>([]);
  const [shown, setShown] = useState<'none' | 'check' | 'hint'>('none');
  const [solvedOnce, setSolvedOnce] = useState(0);
  const [key, setKey] = useState('');
  const sig = `${id}|${level}|${seed}`;
  if (key !== sig) { setKey(sig); setUsed(start); setSpare([]); setShown('none'); }

  const verdict = useMemo(() => check(snippet, used, spare), [snippet, used, spare]);
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= used.length) return; const a = [...used]; [a[i], a[j]] = [a[j], a[i]]; setUsed(a); setShown('none'); };
  const leave = (i: number) => { setSpare([...spare, used[i]]); setUsed(used.filter((_, k) => k !== i)); setShown('none'); };
  const back = (i: number) => { setUsed([...used, spare[i]]); setSpare(spare.filter((_, k) => k !== i)); setShown('none'); };
  const firstWrong = verdict.rows.findIndex((r) => !r.ok);
  const doCheck = () => { setShown('check'); if (verdict.solved) setSolvedOnce((n) => n + 1); };
  const lv = LEVELS.find((l) => l.id === level)!;
  const text = (c: Card) => (level === 'plain' ? c.plain : c.code);

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Put the algorithm in order</h1>
        <p className="mt-1 max-w-prose text-slate-700">The lines of a short program have been shuffled. Move them back into the right order. If you get stuck, the page tells you why each line goes where it does.</p>
      </header>

      <section aria-label="Choose a task" className="space-y-3">
        <div role="group" aria-label="Algorithm" className="flex flex-wrap gap-2">
          {SNIPPETS.map((s) => <button key={s.id} type="button" aria-pressed={s.id === id} onClick={() => setId(s.id)} className={`min-h-10 rounded-md border px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${s.id === id ? 'border-teal-800 bg-teal-700 text-white' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'}`}>{s.title}</button>)}
        </div>
        <div role="group" aria-label="Level" className="flex flex-wrap gap-2">
          {LEVELS.map((l) => <button key={l.id} type="button" aria-pressed={l.id === level} onClick={() => setLevel(l.id)} className={`rounded-md border px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${l.id === level ? 'border-indigo-800 bg-indigo-700 text-white' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'}`}>{l.name}</button>)}
        </div>
        <p className="text-sm text-slate-700"><strong>Goal:</strong> {snippet.goal} {lv.help}</p>
      </section>

      <section aria-label="Your order" className="space-y-2">
        <p className="rounded-md bg-slate-100 px-3 py-2 font-mono text-sm text-slate-900">{snippet.head}</p>
        <ol aria-label="Lines in your order" className="space-y-1.5">
          {used.map((c, i) => {
            const r = shown === 'check' ? verdict.rows[i] : shown === 'hint' && i === firstWrong ? verdict.rows[i] : null;
            return (
              <li key={c.id} className={`rounded-md border p-2 ${r ? (r.ok ? 'border-emerald-600 bg-emerald-50' : 'border-rose-600 bg-rose-50') : 'border-slate-300 bg-slate-50'}`}>
                <div className="flex items-center gap-2">
                  <span className="w-6 shrink-0 text-right text-xs text-slate-600">{i + 1}</span>
                  <code className={`min-w-0 flex-1 whitespace-pre-wrap break-words text-sm ${level === 'plain' ? 'font-sans' : 'font-mono'}`}>{text(c)}</code>
                  <span className="flex shrink-0 gap-1">
                    <button type="button" className={btn} aria-label={`Move line ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className={btn} aria-label={`Move line ${i + 1} down`} disabled={i === used.length - 1} onClick={() => move(i, 1)}>↓</button>
                    {level === 'decoys' && <button type="button" className={btn} aria-label={`Leave out line ${i + 1}`} onClick={() => leave(i)}>Leave out</button>}
                  </span>
                </div>
                {r && <p className={`mt-1 pl-8 text-sm ${r.ok ? 'text-emerald-900' : 'text-rose-900'}`}>{r.ok ? 'Right place. ' : ''}{r.message}</p>}
              </li>
            );
          })}
        </ol>
        <p className="rounded-md bg-slate-100 px-3 py-2 font-mono text-sm text-slate-900">{'}'}</p>
        {level === 'decoys' && (
          <div aria-label="Left out" role="group" className="space-y-1.5">
            <h2 className="text-sm font-semibold">Left out ({spare.length})</h2>
            {spare.length === 0 && <p className="text-sm text-slate-600">Lines you think do not belong go here.</p>}
            <ul className="space-y-1.5">
              {spare.map((c, i) => {
                const r = shown === 'check' ? verdict.spareOk[i] : null;
                return (
                  <li key={c.id} className={`rounded-md border p-2 ${r ? (r.ok ? 'border-emerald-600 bg-emerald-50' : 'border-rose-600 bg-rose-50') : 'border-slate-300 bg-slate-50'}`}>
                    <div className="flex items-center gap-2"><code className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-sm">{text(c)}</code><button type="button" className={btn} aria-label={`Put back ${c.code.trim()}`} onClick={() => back(i)}>Put back</button></div>
                    {r && <p className={`mt-1 text-sm ${r.ok ? 'text-emerald-900' : 'text-rose-900'}`}>{r.message}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" className="rounded-md border border-teal-800 bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" onClick={doCheck}>Check my order</button>
          <button type="button" className={btn} disabled={verdict.solved} onClick={() => setShown('hint')}>Hint: show the first wrong line</button>
          <button type="button" className={btn} onClick={() => setSeed(seed + 1)}>Shuffle again</button>
        </div>
        {shown === 'check' && <p role="status" className={`text-sm font-medium ${verdict.solved ? 'text-emerald-800' : 'text-rose-800'}`}>{verdict.summary}</p>}
        {shown === 'hint' && firstWrong < 0 && verdict.spareOk.some((r) => !r.ok) && <p role="status" className="text-sm text-rose-800">A needed line is in the Left out box.</p>}
        {shown === 'hint' && firstWrong < 0 && !verdict.spareOk.some((r) => !r.ok) && !verdict.solved && <p role="status" className="text-sm text-rose-800">Every line placed so far is right, but some lines are still missing or extra.</p>}
        {solvedOnce > 0 && verdict.solved && <p className="text-sm text-slate-700">Well done. Now watch it run to see why this order works.</p>}
      </section>

      {verdict.solved && shown === 'check' && <MiniRun snippet={snippet} title="Watch your program run" />}
    </div>
  );
}
