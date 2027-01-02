import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ALGORITHM_PAGES, AREAS, pagesIn, subjectsIn, type Area, type SubjectName } from '../modules';
import { Icon } from '../../components/ui/Icon';

const ring = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';
const areasShown = () => AREAS.filter((a) => subjectsIn(a).length > 0);

/** The area and subject of the page being read, so menus open where the reader already is. */
function useHere(): { area: Area; subject: SubjectName } {
  const { pathname } = useLocation();
  const group = ALGORITHM_PAGES.find((p) => p.path === pathname)?.group;
  const area = areasShown().find((a) => subjectsIn(a).some((s) => s.name === group)) ?? areasShown()[0];
  const subject = subjectsIn(area).find((s) => s.name === group)?.name ?? subjectsIn(area)[0].name;
  return { area, subject };
}

const column = 'min-h-0 overflow-y-auto p-3';
const step = (on: boolean) =>
  `flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm ${ring} ${on ? 'bg-brand-50 font-semibold text-brand-text' : 'text-slate-800 hover:bg-slate-100'}`;

/** Up and down move within a column; Tab moves between columns as usual. */
function arrows(e: KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button,a'));
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
  items[to].focus();
}

/** Wide screens: choose an area, then a subject, then a page. */
export function SubjectMenu() {
  const { pathname } = useLocation();
  const here = useHere();
  const [open, setOpen] = useState(false);
  const [area, setArea] = useState(here.area);
  const [subject, setSubject] = useState(here.subject);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const toggle = () => {
    if (!open) { setArea(here.area); setSubject(here.subject); }
    setOpen((o) => !o);
  };
  const pickArea = (a: Area) => { setArea(a); setSubject(subjectsIn(a)[0].name); };

  return (
    <div ref={box}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="subject-menu"
        onClick={toggle}
        className={`flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 ${ring}`}
      >
        Subjects<Icon name="chevronDown" size={16} />
      </button>
      {open && (
        <div id="subject-menu" className="absolute left-4 right-4 top-full z-30 grid h-[min(28rem,calc(100vh-5rem))] grid-cols-[15rem_15rem_minmax(0,1fr)] divide-x divide-slate-200 overflow-hidden rounded-b-lg border border-slate-200 bg-card shadow-lg">
          <div className={column} onKeyDown={arrows} role="group" aria-label="Areas">
            <p className="eyebrow px-3 pb-2">1. Area</p>
            {areasShown().map((a) => (
              <button key={a} type="button" aria-pressed={a === area} onClick={() => pickArea(a)} className={step(a === area)}>
                {a}<Icon name="chevronRight" size={16} />
              </button>
            ))}
          </div>
          <div className={column} onKeyDown={arrows} role="group" aria-label="Subjects in this area">
            <p className="eyebrow px-3 pb-2">2. Subject</p>
            {subjectsIn(area).map((s) => (
              <button key={s.name} type="button" aria-pressed={s.name === subject} onClick={() => setSubject(s.name)} className={step(s.name === subject)}>
                {s.name}<Icon name="chevronRight" size={16} />
              </button>
            ))}
          </div>
          <section className={column} onKeyDown={arrows} aria-label={subject}>
            <p className="eyebrow px-3 pb-2">3. Page</p>
            <ul>
              {pagesIn(subject).map((p) => (
                <li key={p.path}>
                  <Link to={p.path} onClick={() => setOpen(false)} aria-current={p.path === pathname ? 'page' : undefined} className={`block rounded-md px-3 py-2 text-sm hover:bg-slate-100 ${ring} ${p.path === pathname ? 'bg-brand-50 font-semibold text-brand-text' : 'text-slate-800'}`}>{p.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

/** Small screens: the same three steps as nested lists that open one at a time. */
export function SubjectAccordion({ onNavigate }: { onNavigate: () => void }) {
  const { pathname } = useLocation();
  const here = useHere();
  const onPage = ALGORITHM_PAGES.some((p) => p.path === pathname);
  const [area, setArea] = useState<Area | null>(onPage ? here.area : null);
  const [subject, setSubject] = useState<SubjectName | null>(onPage ? here.subject : null);
  const row = `flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-left hover:bg-slate-100 ${ring}`;

  return (
    <ul>
      {areasShown().map((a) => (
        <li key={a}>
          <button type="button" aria-expanded={a === area} onClick={() => { setArea(a === area ? null : a); setSubject(null); }} className={`${row} font-semibold text-slate-900`}>
            {a}<Icon name={a === area ? 'chevronDown' : 'chevronRight'} />
          </button>
          {a === area && (
            <ul className="ml-2 border-l border-slate-200 pl-2">
              {subjectsIn(a).map((s) => (
                <li key={s.name}>
                  <button type="button" aria-expanded={s.name === subject} onClick={() => setSubject(s.name === subject ? null : s.name)} className={`${row} text-sm font-medium text-slate-800`}>
                    {s.name}<Icon name={s.name === subject ? 'chevronDown' : 'chevronRight'} size={16} />
                  </button>
                  {s.name === subject && (
                    <ul aria-label={s.name} className="ml-2 border-l border-slate-200 pl-2">
                      {pagesIn(s.name).map((p) => (
                        <li key={p.path}>
                          <Link to={p.path} onClick={onNavigate} aria-current={p.path === pathname ? 'page' : undefined} className={`flex min-h-11 items-center rounded-md px-2 text-sm hover:bg-slate-100 ${ring} ${p.path === pathname ? 'font-semibold text-brand-text' : 'text-slate-700'}`}>{p.title}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
