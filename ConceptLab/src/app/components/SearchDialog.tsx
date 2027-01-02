import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ALGORITHM_PAGES } from '../modules';
import { useDialog } from '../hooks/useDialog';

export const OPEN_SEARCH_EVENT = 'conceptlab:search';

interface Hit { path: string; title: string; group: string; blurb: string }

const EXTRA: Hit[] = [
  { path: '/calculator', title: 'Calculator', group: 'Tools', blurb: 'Scientific calculator with history' },
  { path: '/about', title: 'About', group: 'Site', blurb: 'What ConceptLab is and who made it' },
];
const ALL: Hit[] = [...ALGORITHM_PAGES, ...EXTRA];

/** Every word typed must appear in the title, group or description. An empty box shows everything. */
export function searchPages(query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return ALL.filter((p) => {
    const text = `${p.title} ${p.group} ${p.blurb}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Opens the search dialog from anywhere (used by the home page button). */
export function openSearch() {
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
}

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const hits = useMemo(() => searchPages(q), [q]);
  useEffect(() => { onClose(); setQ(''); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useDialog<HTMLDivElement>(open);
  useEffect(() => { if (open) ref.current?.focus(); }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-3 pt-16" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl rounded-lg border border-slate-300 bg-slate-50 p-3 shadow-xl"
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <input
          ref={ref}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) navigate(hits[0].path); }}
          placeholder="Search solvers, e.g. dijkstra, bayes, matrix"
          aria-label="Search the solvers"
          className="w-full rounded-md border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        />
        <ul className="mt-2 max-h-[60vh] overflow-y-auto" aria-label="Search results">
          {hits.map((p) => (
            <li key={p.path}>
              <Link to={p.path} className="block rounded px-2 py-2 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                <span className="font-medium text-slate-900">{p.title}</span>
                <span className="ml-2 text-xs uppercase tracking-wide text-slate-500">{p.group}</span>
                <span className="block text-sm text-slate-600">{p.blurb}</span>
              </Link>
            </li>
          ))}
          {hits.length === 0 && <li className="px-2 py-3 text-sm text-slate-600" role="status">No solver matches “{q}”. Try a shorter word.</li>}
        </ul>
        <button type="button" onClick={onClose} className="mt-2 text-sm text-slate-600 underline">Close (Esc)</button>
      </div>
    </div>
  );
}
