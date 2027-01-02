import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BOOKMARKS_EVENT, readBookmarks } from '../bookmarks';
import { metaFor } from '../pageMeta';
import { ALGORITHM_PAGES, AREAS, GROUPS, pagesIn, subjectsIn } from '../modules';
import { Icon } from '../../components/ui/Icon';
import { Logo, Wordmark } from '../components/Logo';
import { openSearch } from '../components/SearchDialog';
import { SITE } from '../siteInfo';

const STEPS = [
  { n: '1', title: 'Enter a problem', text: 'Type your own numbers, text or graph, or press one of the example buttons.' },
  { n: '2', title: 'Watch every step', text: 'A picture and a plain explanation change together, with the matching C++ line on the algorithm pages.' },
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
    <section aria-label="Saved pages" className="mx-auto max-w-6xl border-t border-slate-200 px-4 py-8">
      <p className="eyebrow">Saved</p>
      <h2 className="mt-1 text-xl font-semibold">Your saved pages</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {pages.map((p) => (
          <li key={p.path}><Link to={p.path} className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-100"><Icon name="bookmarkFilled" size={14} />{p.title}</Link></li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-600">Saved in this browser only.</p>
    </section>
  );
}

export function HomePage() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:pt-14">
        <p className="eyebrow">Learn. Practice. Excel.</p>
        <div className="mt-3 flex items-center gap-3">
          <Logo size={56} />
          <h1 aria-label="ConceptLab" className="text-3xl min-[400px]:text-4xl sm:text-5xl"><Wordmark /></h1>
        </div>
        <p className="mt-5 max-w-2xl text-xl font-semibold text-slate-900 sm:text-2xl">{SITE.tagline}</p>
        <p className="mt-2 max-w-2xl text-slate-600">{SITE.description} Everything runs in your browser.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={openSearch} className="inline-flex items-center gap-2 rounded-md bg-brand-700 px-5 py-2.5 font-medium text-white hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"><Icon name="search" />Browse the solvers</button>
          <Link to="/calculator" className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-5 py-2.5 font-medium text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><Icon name="calculator" />Open the calculator</Link>
        </div>
        <p className="mt-6 text-sm text-slate-600">{ALGORITHM_PAGES.length} solver pages in {GROUPS.length} subjects. No sign-up.</p>
      </section>

      <SavedPages />

      <section id="subjects" aria-label="Solvers by subject" className="mx-auto max-w-6xl scroll-mt-20 border-t border-slate-200 px-4 py-10">
        <h2 className="text-2xl font-bold">Solvers by subject</h2>
        {AREAS.filter((area) => subjectsIn(area).length > 0).map((area) => (
          <div key={area} className="mt-10">
            <p className="eyebrow border-b-2 border-brand-600 pb-2">{area}</p>
            {subjectsIn(area).map((subject) => (
              <section key={subject.name} aria-label={subject.name} className="grid grid-cols-1 gap-x-8 gap-y-3 border-b border-slate-200 py-6 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <h3 className="text-base font-semibold">{subject.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{subject.blurb}</p>
                </div>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-9 lg:grid-cols-3">
                  {pagesIn(subject.name).map((p) => (
                    <li key={p.path}>
                      <Link to={p.path} className="card card-link block h-full px-4 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                        <span className="block text-sm font-semibold text-slate-900">{p.title}</span>
                        <span className="mt-1 block text-sm text-slate-600">{p.blurb}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ))}
      </section>

      <section aria-label="How it works" className="mx-auto max-w-6xl px-4 py-8">
        <p className="eyebrow">Method</p>
        <h2 className="mt-1 text-xl font-semibold">How it works</h2>
        <ol className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="border-t border-slate-300 pt-4">
              <span className="brand-chip" aria-hidden="true">{s.n}</span>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Calculator" className="mx-auto max-w-6xl px-4 py-8">
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">A calculator on every page</h2>
            <p className="mt-1 text-sm text-slate-600">The button at the bottom right opens scientific, programmer, unit and maths tools without leaving the page.</p>
          </div>
          <Link to="/about" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">About ConceptLab</Link>
        </div>
      </section>
    </main>
  );
}
