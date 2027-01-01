import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ALGORITHM_PAGES, GROUPS } from '../modules';
import { Logo } from '../components/Logo';
import { BeginnerGuide } from '../components/BeginnerGuide';
import { OPEN_SEARCH_EVENT, SearchDialog } from '../components/SearchDialog';
import { FeedbackDialog, OPEN_FEEDBACK_EVENT, openFeedback } from '../components/FeedbackDialog';
import { InstallButton } from '../components/InstallButton';
import { PageTools } from '../components/PageTools';
import { documentTitle, metaFor } from '../pageMeta';
import { applyState, applyStep, decodeState } from '../shareState';
import { applyTheme, nextTheme, readTheme, saveTheme, type ThemeChoice } from '../theme';

const FloatingCalculator = lazy(() =>
  import('../../modules/calculator/ui/FloatingCalculator').then((m) => ({ default: m.FloatingCalculator })),
);

const navLink = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap border-b-2 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${isActive ? 'border-teal-600 font-medium text-slate-900' : 'border-transparent text-slate-600'}`;

/** A drop-down list of every algorithm page, grouped by subject. It closes when a page is chosen or Escape is pressed. */
function AlgorithmMenu() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      onKeyDown={(e) => {
        const box = e.currentTarget;
        if (e.key === 'Escape') { box.open = false; setOpen(false); box.querySelector('summary')?.focus(); return; }
        const links = Array.from(box.querySelectorAll<HTMLAnchorElement>('a'));
        const at = links.indexOf(document.activeElement as HTMLAnchorElement);
        const go = (el?: HTMLElement) => { if (el) { e.preventDefault(); el.focus(); } };
        if (e.key === 'ArrowDown') {
          if (document.activeElement === box.querySelector('summary')) { e.preventDefault(); if (!box.open) { box.open = true; setOpen(true); } window.setTimeout(() => links[0]?.focus(), 0); }
          else go(links[Math.min(links.length - 1, at + 1)]);
        } else if (e.key === 'ArrowUp' && at >= 0) {
          if (at === 0) go(box.querySelector('summary') as HTMLElement); else go(links[at - 1]);
        } else if (e.key === 'Home' && at >= 0) go(links[0]);
        else if (e.key === 'End' && at >= 0) go(links[links.length - 1]);
      }}
      className=""
    >
      <summary className="cursor-pointer select-none whitespace-nowrap text-slate-600 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">Algorithms</summary>
      <div className="absolute left-2 right-2 top-full z-30 max-h-[75vh] max-w-[40rem] overflow-y-auto rounded-md border border-slate-300 bg-slate-50 p-4 shadow-lg">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group} aria-label={group}>
              <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</h2>
              <ul className="space-y-0.5">
                {ALGORITHM_PAGES.filter((p) => p.group === group).map((p) => (
                  <li key={p.path}>
                    <Link to={p.path} className="block whitespace-nowrap rounded px-1 py-2 sm:py-1 text-slate-800 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">{p.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </details>
  );
}

const THEME_LABEL: Record<ThemeChoice, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

/** Cycles Auto (follow the device), Light and Dark. The choice is remembered in this browser. */
function ThemeButton() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);
  useEffect(() => applyTheme(choice), [choice]);
  return (
    <button
      type="button"
      onClick={() => setChoice((c) => { const n = nextTheme(c); saveTheme(n); return n; })}
      aria-label={`Theme: ${THEME_LABEL[choice]}. Switch to ${THEME_LABEL[nextTheme(choice)]}`}
      className="whitespace-nowrap rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
    >
      {choice === 'dark' ? '🌙' : choice === 'light' ? '☀️' : '🌓'} {THEME_LABEL[choice]}
    </button>
  );
}

/** Gives every page its own browser-tab title and description, and fills in a shared link's input. */
function usePageEffects(pathname: string, search: string) {
  useEffect(() => {
    const meta = metaFor(pathname);
    document.title = documentTitle(meta, pathname);
    if (meta) document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  }, [pathname]);
  useEffect(() => {
    const raw = new URLSearchParams(search).get('s');
    const state = raw ? decodeState(raw) : null;
    if (!state) return;
    const timers = [50, 250, 600, 1200, 2000].map((ms) => window.setTimeout(() => {
      const main = document.querySelector('main');
      if (main) applyState(main, state);
    }, ms));
    timers.push(window.setTimeout(() => {
      const main = document.querySelector('main');
      if (main) applyStep(main, state);
    }, 2400));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pathname, search]);
}

export function AppLayout() {
  const { pathname, search } = useLocation();
  usePageEffects(pathname, search);
  const [searching, setSearching] = useState(false);
  const [reporting, setReporting] = useState(false);
  useEffect(() => {
    const open = () => setSearching(true);
    const report = () => setReporting(true);
    window.addEventListener(OPEN_FEEDBACK_EVENT, report);
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true); } };
    window.addEventListener(OPEN_SEARCH_EVENT, open);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener(OPEN_SEARCH_EVENT, open); window.removeEventListener(OPEN_FEEDBACK_EVENT, report); window.removeEventListener('keydown', key); };
  }, []);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-50/85 backdrop-blur">
        <nav className="relative mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2.5" aria-label="Main">
          <Link to="/" className="flex items-center gap-2 whitespace-nowrap text-lg font-bold tracking-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
            <Logo size={26} />
            ConceptLab
          </Link>
          <NavLink to="/learn" className={navLink}>Lessons</NavLink>
          <NavLink to="/calculator" className={navLink}>Calculator</NavLink>
          <NavLink to="/compare" className={navLink}>Compare</NavLink>
          <AlgorithmMenu />
          <NavLink to="/about" className={navLink}>About</NavLink>
          <span className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => setSearching(true)} aria-label="Search" className="whitespace-nowrap rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">🔍<span className="ml-1 hidden sm:inline">Search</span></button>
            <PageTools />
            <InstallButton />
            <button type="button" onClick={openFeedback} aria-label="Report a problem" className="whitespace-nowrap rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">💬<span className="ml-1 hidden sm:inline">Report</span></button>
            <ThemeButton />
          </span>
        </nav>
      </header>
      <SearchDialog open={searching} onClose={() => setSearching(false)} />
      <FeedbackDialog open={reporting} onClose={() => setReporting(false)} />
      {/* Bottom padding keeps the last lines of every page clear of the floating calculator button. */}
      <div className="flex-1 pb-20">
        <BeginnerGuide path={pathname} />
        <Outlet />
      </div>
      <p className="print-only mx-auto max-w-5xl px-4 pt-4 text-xs text-slate-600">ConceptLab · {typeof window !== 'undefined' ? window.location.href : ''}</p>
      <footer className="border-t border-slate-200 py-6 text-sm text-slate-600">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4">
          <span className="flex items-center gap-2 font-semibold text-slate-900"><Logo size={20} />ConceptLab</span>
          <Link to="/" className="hover:text-slate-900">Home</Link>
          <Link to="/about" className="hover:text-slate-900">About</Link>
          <button type="button" onClick={openFeedback} className="underline hover:text-slate-900">Report a problem</button>
          <span className="sm:ml-auto">Runs in your browser. No sign-in. Nothing is sent unless you send a report.</span>
        </div>
      </footer>
      {/* The full calculator page already has a calculator, so the floating one hides there. */}
      {pathname !== '/calculator' && (
        <Suspense fallback={null}>
          <FloatingCalculator />
        </Suspense>
      )}
    </div>
  );
}
