import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BOOKMARKS_EVENT, readBookmarks, toggleBookmark } from '../bookmarks';
import { captureState, encodeState } from '../shareState';
import { metaFor } from '../pageMeta';
import { Icon } from '../../components/ui/Icon';

const btn = 'whitespace-nowrap rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';
const tool = 'inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600';

/** The Save (bookmark) and Share buttons in the header. They only show on real pages. */
export function PageTools() {
  const { pathname } = useLocation();
  const known = metaFor(pathname) !== null && pathname !== '/';
  const [saved, setSaved] = useState(() => readBookmarks().includes(pathname));
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setSaved(readBookmarks().includes(pathname));
    sync();
    window.addEventListener(BOOKMARKS_EVENT, sync);
    return () => window.removeEventListener(BOOKMARKS_EVENT, sync);
  }, [pathname]);
  useEffect(() => { setOpen(false); setNote(''); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!known) return null;

  const openShare = () => {
    const main = document.querySelector('main');
    const state = main ? captureState(main) : {};
    const hasState = Object.keys(state).length > 0;
    setLink(`${window.location.origin}${pathname}${hasState ? `?s=${encodeState(state)}` : ''}`);
    setNote('');
    setOpen((o) => !o);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNote('Link copied.');
    } catch {
      setNote('Copying is blocked here. Select the link and copy it by hand.');
    }
  };
  const share = async () => {
    try { await navigator.share({ title: document.title, url: link }); } catch { /* the reader closed the sheet */ }
  };

  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? 'Remove this page from saved' : 'Save this page'}
        onClick={() => setSaved(toggleBookmark(pathname))}
        title={saved ? 'Saved' : 'Save this page'}
        className={tool}
      >
        <Icon name={saved ? 'bookmarkFilled' : 'bookmark'} />
      </button>
      <div ref={box} className="relative">
        <button type="button" aria-expanded={open} aria-label="Share or export" onClick={openShare} title="Share or export" className={tool}>
          <Icon name="share" />
        </button>
        {open && (
          <div role="group" aria-label="Share or export" data-no-share className="absolute right-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-1rem))] space-y-3 rounded-md border border-slate-300 bg-slate-50 p-3 text-sm shadow-lg">
            <div>
              <label htmlFor="share-link" className="block font-medium text-slate-800">Link to this page with your input</label>
              <input id="share-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="mt-1 w-full rounded border border-slate-300 bg-card px-2 py-1 font-mono text-xs" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => void copy()} className={btn}>Copy link</button>
                {typeof navigator.share === 'function' && <button type="button" onClick={() => void share()} className={btn}>Send…</button>}
              </div>
              <p className="mt-1 text-xs text-slate-600">The link carries only what is typed in the boxes. Nothing is uploaded.</p>
            </div>
            <div className="border-t border-slate-200 pt-2">
              <button type="button" onClick={() => { setOpen(false); window.setTimeout(() => window.print(), 50); }} className={btn}>Print or save as PDF</button>
              <p className="mt-1 text-xs text-slate-600">Prints the page as it is now: the picture, the step and the code. Choose "Save as PDF" in the print window.</p>
            </div>
            {note && <p role="status" className="text-xs text-brand-text">{note}</p>}
          </div>
        )}
      </div>
    </>
  );
}
