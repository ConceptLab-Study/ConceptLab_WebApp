import { Link, useLocation } from 'react-router-dom';
import { openSearch } from '../components/SearchDialog';

const POPULAR = [
  { to: '/algorithms/sorting', label: 'Sorting' },
  { to: '/algorithms/graphs', label: 'Graphs' },
  { to: '/algorithms/dp', label: 'Dynamic programming' },
  { to: '/compare', label: 'Compare two algorithms' },
  { to: '/calculator', label: 'Calculator' },
];

export function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <main className="mx-auto max-w-2xl px-4 py-14 text-center">
      <p className="text-6xl font-bold text-brand-text" aria-hidden="true">404</p>
      <h1 className="mt-3 text-2xl font-semibold text-slate-900">That page is not here</h1>
      <p className="mt-2 text-slate-600">
        There is no page at <code className="rounded bg-slate-200 px-1 py-0.5 text-sm">{pathname}</code>. The link may be old or mistyped.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={openSearch} className="rounded-lg bg-brand-700 px-5 py-2.5 font-medium text-white hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">Search for it</button>
        <Link to="/" className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">Go to the home page</Link>
      </div>
      <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-slate-500">Popular pages</h2>
      <ul className="mt-3 flex flex-wrap justify-center gap-2">
        {POPULAR.map((p) => (
          <li key={p.to}><Link to={p.to} className="block rounded-full border border-slate-300 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-100">{p.label}</Link></li>
        ))}
      </ul>
    </main>
  );
}
