import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ALGORITHM_PAGES, SUBJECTS } from '../modules';
import { Logo, Wordmark } from '../components/Logo';
import { SubjectAccordion, SubjectMenu } from '../components/SubjectMenu';
import { Icon } from '../../components/ui/Icon';
import { useDialog } from '../hooks/useDialog';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { EyebrowContext } from '../pageContext';
import { BeginnerGuide } from '../components/BeginnerGuide';
import { OPEN_SEARCH_EVENT, SearchDialog } from '../components/SearchDialog';
import { FeedbackDialog, OPEN_FEEDBACK_EVENT, openFeedback } from '../components/FeedbackDialog';
import { InstallButton } from '../components/InstallButton';
import { PageTools } from '../components/PageTools';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { documentTitle, metaFor } from '../pageMeta';
import { applyState, applyStep, decodeState } from '../shareState';
import { applyTheme, nextTheme, readTheme, saveTheme, type ThemeChoice } from '../theme';

const FloatingCalculator = lazy(() =>
  import('../../modules/calculator/ui/FloatingCalculator').then((m) => ({ default: m.FloatingCalculator })),
);

const ring = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';
const navLink = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-slate-100 ${ring} ${isActive ? 'bg-brand-50 text-brand-text' : 'text-slate-700'}`;
const drawerLink = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center rounded-md px-2 font-medium hover:bg-slate-100 ${ring} ${isActive ? 'bg-brand-50 text-brand-text' : 'text-slate-900'}`;
const tool = `inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 ${ring}`;

const LINKS = [['/learn', 'Lessons'], ['/compare', 'Compare'], ['/calculator', 'Calculator'], ['/about', 'About']] as const;

/** The hamburger drawer used when the screen is too narrow for the links. */
function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>(open);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) close.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/50" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Menu" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }} className="ml-auto flex h-full w-[min(22rem,90vw)] flex-col bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
          <p className="eyebrow">Menu</p>
          <button ref={close} type="button" onClick={onClose} aria-label="Close menu" className={tool}><Icon name="close" size={22} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-3">
          <ul>
            {LINKS.map(([to, label]) => <li key={to}><NavLink to={to} onClick={onClose} className={drawerLink}>{label}</NavLink></li>)}
          </ul>
          <p className="eyebrow mt-4 border-t border-slate-200 px-2 pb-1 pt-4">Subjects</p>
          <SubjectAccordion onNavigate={onClose} />
          <div className="mt-4 border-t border-slate-200 pt-3"><InstallButton /></div>
        </div>
      </div>
    </div>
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
      title={`Theme: ${THEME_LABEL[choice]}`}
      className={tool}
    >
      <Icon name={choice === 'dark' ? 'moon' : choice === 'light' ? 'sun' : 'auto'} />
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
  const wide = useMediaQuery('(min-width: 1024px)');
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [pathname, wide]);
  const page = ALGORITHM_PAGES.find((p) => p.path === pathname.replace(/\/+$/, ''));
  const subject = SUBJECTS.find((x) => x.name === page?.group);
  // The area is left out when it has the same name as the subject ("Practice").
  const eyebrow = subject ? (subject.area === subject.name ? subject.name : `${subject.area} / ${subject.name}`) : null;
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
      <a href="#content" className={`sr-only z-50 rounded-md bg-brand-700 px-3 py-2 font-medium text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2 ${ring}`}>Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-card">
        <nav className="relative mx-auto flex max-w-6xl items-center gap-1 px-4 py-2" aria-label="Main">
          <Link to="/" className={`mr-2 flex items-center gap-2 whitespace-nowrap rounded-md text-base sm:text-lg ${ring}`}>
            <Logo size={32} />
            <Wordmark className="max-[359px]:sr-only" />
          </Link>
          {/* CSS hides these at once on a narrow window; `wide` removes them a frame later. */}
          {wide && (
            <div className="contents max-lg:hidden">
              <SubjectMenu />
              {LINKS.map(([to, label]) => <NavLink key={to} to={to} className={navLink}>{label}</NavLink>)}
            </div>
          )}
          <span className="ml-auto flex items-center gap-0.5">
            <button type="button" onClick={() => setSearching(true)} aria-label="Search" title="Search (Ctrl+K)" className={tool}><Icon name="search" /></button>
            {wide && <span className="contents max-lg:hidden"><PageTools /><InstallButton /></span>}
            <button type="button" onClick={openFeedback} aria-label="Report a problem" title="Report a problem" className={tool}><Icon name="report" /></button>
            <ThemeButton />
            {!wide && <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" aria-haspopup="dialog" className={tool}><Icon name="menu" size={22} /></button>}
          </span>
        </nav>
        {!wide && <div className="flex justify-end gap-0.5 px-4 empty:hidden [&:has(button)]:pb-1.5"><PageTools /></div>}
      </header>
      {!wide && <Drawer open={menu} onClose={() => setMenu(false)} />}
      <SearchDialog open={searching} onClose={() => setSearching(false)} />
      <FeedbackDialog open={reporting} onClose={() => setReporting(false)} />
      {/* Bottom padding keeps the last lines of every page clear of the floating calculator button. */}
      <div id="content" tabIndex={-1} className="flex-1 pb-20 focus:outline-none">
        <EyebrowContext.Provider value={eyebrow}>
          <BeginnerGuide path={pathname} />
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </EyebrowContext.Provider>
      </div>
      <p className="print-only mx-auto max-w-6xl px-4 pt-4 text-xs text-slate-600">ConceptLab · {typeof window !== 'undefined' ? window.location.href : ''}</p>
      <footer className="border-t border-slate-200 py-6 text-sm text-slate-600">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4">
          <span className="flex items-center gap-2"><Logo size={24} /><Wordmark /></span>
          <Link to="/" className="hover:text-slate-900">Home</Link>
          <Link to="/about" className="hover:text-slate-900">About</Link>
          <button type="button" onClick={openFeedback} className="underline hover:text-slate-900">Report a problem</button>
          <span className="sm:ml-auto">Runs in your browser. No sign-in. Nothing is sent unless you choose to send it.</span>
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
