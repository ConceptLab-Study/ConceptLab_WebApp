import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BOOKMARKS_EVENT, readBookmarks } from '../bookmarks';
import { metaFor } from '../pageMeta';
import { ALGORITHM_PAGES, GROUPS } from '../modules';
import { Logo } from '../components/Logo';
import { openSearch } from '../components/SearchDialog';
import { GROUP_INFO, SITE, accent } from '../siteInfo';

const STEPS = [
  { n: '1', title: 'Enter a problem', text: 'Type your own numbers, text or graph, or press one of the example buttons.' },
  { n: '2', title: 'Watch every step', text: 'A picture, the matching C++ line and a plain explanation change together.' },
  { n: '3', title: 'Replay it', text: 'Play, pause, step back or jump anywhere. The arrow keys and Space work too.' },
];

/** Pages the reader starred. They are kept in this browser only. */
function SavedPages() {
  const [list, setList] = useState<string[]>(readBookmarks);
  useEffect(() => {
    const sync = () => setList(readBookmarks());
    window.addEventListener(BOOKMARKS_EVENT, sync);
    return () => window.removeEventListener(BOOKMARKS_EVENT, sync);
  }, []);
  const pages = list.flatMap((path) => { const m = metaFor(path); return m ? [{ path, title: m.title }] : []; });
  if (pages.length === 0) return null;
  return (
    <section aria-label="Saved pages" className="mx-auto max-w-5xl px-4 py-4">
      <h2 className="text-xl font-semibold">Your saved pages</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {pages.map((p) => (
          <li key={p.path}><Link to={p.path} className="block rounded-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-100">★ {p.title}</Link></li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-600">Saved in this browser only.</p>
    </section>
  );
}

export function HomePage() {
  const stats: [string, string][] = [
    [String(ALGORITHM_PAGES.length), 'solver pages'],
    [String(GROUPS.length), 'subjects'],
    ['C++', 'code beside every step'],
    ['0', 'sign-ups or installs'],
  ];
  return (
    <main>
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-12 text-center sm:pt-16">
        <div className="mx-auto flex w-fit items-center gap-3">
          <Logo size={56} />
          <h1 className="brand-text text-4xl font-bold tracking-tight min-[400px]:text-5xl sm:text-6xl">ConceptLab</h1>
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-2xl font-medium text-slate-900 sm:text-3xl">{SITE.tagline}</p>
        <p className="mx-auto mt-3 max-w-xl text-slate-600">{SITE.description} Everything runs in your browser.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={openSearch} className="rounded-lg bg-teal-700 px-5 py-2.5 font-medium text-white shadow-sm hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-600">Browse the solvers</button>
          <Link to="/calculator" className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">Open the calculator</Link>
        </div>
        <dl className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
          {stats.map(([v, label]) => (
            <div key={label} className="card px-3 py-4">
              <dt className="sr-only">{label}</dt>
              <dd className="text-2xl font-bold text-slate-900" aria-hidden="true">{v}</dd>
              <dd className="text-sm text-slate-600">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <SavedPages />

      <section aria-label="How it works" className="mx-auto max-w-5xl px-4 py-8">
        <h2 className="text-xl font-semibold">How it works</h2>
        <ol className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="card p-4">
              <span className="brand-chip" aria-hidden="true">{s.n}</span>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="subjects" aria-label="Solvers by subject" className="mx-auto max-w-5xl scroll-mt-20 px-4 py-8">
        <h2 className="text-xl font-semibold">Solvers by subject</h2>
        {GROUPS.map((group) => (
          <section key={group} aria-label={group} className="mt-6">
            <div className="flex items-baseline gap-3">
              <span className="inline-block h-3 w-3 shrink-0 translate-y-0.5 rounded-full" style={{ background: accent(group) }} aria-hidden="true" />
              <h3 className="text-lg font-semibold">{group}</h3>
              <p className="hidden text-sm text-slate-600 sm:block">{GROUP_INFO[group].blurb}</p>
            </div>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ALGORITHM_PAGES.filter((p) => p.group === group).map((p) => (
                <li key={p.path}>
                  <Link to={p.path} className="card card-link block h-full border-l-4 px-4 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" style={{ borderLeftColor: accent(group) }}>
                    <span className="block font-medium text-slate-900">{p.title}</span>
                    <span className="block text-sm text-slate-600">{p.blurb}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section aria-label="Calculator" className="mx-auto max-w-5xl px-4 py-8">
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">A calculator on every page</h2>
            <p className="mt-1 text-sm text-slate-600">The round button at the bottom right opens scientific, programmer, unit and maths tools without leaving the page.</p>
          </div>
          <Link to="/about" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">About ConceptLab</Link>
        </div>
      </section>
    </main>
  );
}
