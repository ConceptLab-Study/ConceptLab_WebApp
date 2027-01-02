import { useState } from 'react';
import { translate, type Lang } from './translate';

interface Props {
  title?: string;
  lines: readonly string[];
  /** 1-based line to highlight. */
  activeLine?: number;
  /** Show the C++ / Python / Pseudocode switch. Off for code the reader typed themselves. */
  languages?: boolean;
}

const STORE = 'conceptlab-code-lang';
const LABELS: Record<Lang, string> = { cpp: 'C++', python: 'Python', pseudo: 'Pseudocode' };

function savedLang(): Lang {
  try {
    const v = localStorage.getItem(STORE);
    if (v === 'python' || v === 'pseudo' || v === 'cpp') return v;
  } catch { /* storage can be blocked */ }
  return 'cpp';
}

/** Lightweight code viewer: numbered lines with one highlighted. No editor dependency. */
export function CodeViewer({ title = 'C++ code', lines, activeLine, languages = true }: Props) {
  const [lang, setLang] = useState<Lang>(languages ? savedLang : () => 'cpp');
  const [copied, setCopied] = useState(false);

  const choose = (l: Lang) => {
    setLang(l);
    try { localStorage.setItem(STORE, l); } catch { /* ignore */ }
  };

  const tr = lang === 'cpp' ? null : translate(lines, lang);
  const unavailable = tr !== null && !tr.ok;
  const shown: { text: string; active: boolean }[] = !tr || unavailable
    ? lines.map((text, i) => ({ text, active: i + 1 === activeLine }))
    : tr.lines.map((l) => ({ text: l.text, active: activeLine !== undefined && l.origs.includes(activeLine) }));
  const label = languages ? `${LABELS[unavailable ? 'cpp' : lang]} code` : title;
  const plain = shown.map((l) => l.text).join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard can be blocked */ }
  };

  return (
    <section aria-label={label} className="overflow-hidden rounded-md border border-slate-300">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-slate-100 px-3 py-1.5">
        <h3 className="text-sm font-medium text-slate-700">{languages ? title.replace(/^C\+\+ code$/, 'Code') : title}</h3>
        <div className="flex items-center gap-2">
          {languages && (
            <div role="group" aria-label="Code language" className="flex overflow-hidden rounded border border-slate-300 bg-card text-xs">
              {(['cpp', 'python', 'pseudo'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={lang === l}
                  onClick={() => choose(l)}
                  className={`px-2 py-1 ${lang === l ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  {LABELS[l]}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => void copy()} className="rounded border border-slate-300 bg-card px-2 py-1 text-xs text-slate-700 hover:bg-slate-100">
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      {unavailable && (
        <p role="note" className="border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
          A Python version of this code is not ready yet, so the C++ is shown. The Pseudocode view works for it.
        </p>
      )}
      {lang !== 'cpp' && !unavailable && (
        <p className="border-b border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600">
          {lang === 'python' ? 'Translated from the C++ automatically, so it reads like the C++ line by line.' : 'A plain, textbook-style reading of the C++ steps.'}
        </p>
      )}
      <ol tabIndex={0} className="overflow-x-auto py-1 font-mono text-xs">
        {shown.map((l, i) => (
          <li
            key={i}
            aria-current={l.active ? 'step' : undefined}
            className={`flex border-l-4 pr-3 ${l.active ? 'border-brand-700 bg-brand-50 text-slate-900' : 'border-transparent text-slate-700'}`}
          >
            <span aria-hidden="true" className={`w-8 shrink-0 select-none pr-2 text-right tabular-nums ${l.active ? 'text-slate-700' : 'text-slate-500'}`}>{i + 1}</span>
            <pre className="whitespace-pre">{l.text}</pre>
          </li>
        ))}
      </ol>
    </section>
  );
}
