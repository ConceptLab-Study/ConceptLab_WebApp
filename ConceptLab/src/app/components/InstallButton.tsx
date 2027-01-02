import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../components/ui/Icon';
import { useDialog } from '../hooks/useDialog';
import { detectPlatform, isInstalled, isIosNonSafari, promptInstall, subscribeInstall, type Platform } from '../install';

const STEPS: Record<Platform, { title: string; steps: string[] }> = {
  ios: { title: 'iPhone or iPad', steps: ['Open this page in Safari.', 'Tap the Share button (the square with an arrow pointing up).', 'Scroll down and tap “Add to Home Screen”.', 'Tap “Add”. ConceptLab now opens like an app.'] },
  android: { title: 'Android', steps: ['Open this page in Chrome.', 'Tap the ⋮ menu at the top right.', 'Tap “Install app” (or “Add to Home screen”).', 'Tap “Install”. ConceptLab now opens like an app.'] },
  desktop: { title: 'Computer', steps: ['In Chrome or Edge, look for the install icon at the right end of the address bar.', 'Click it, then “Install”.', 'Or open the browser menu and choose “Install ConceptLab”.'] },
};
const ORDER: Platform[] = ['android', 'ios', 'desktop'];

/** Installs the site as an app when the browser allows it, otherwise explains how for the reader's device. Hidden once installed. */
export function InstallButton() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const box = useDialog<HTMLDivElement>(open);
  // Re-render when the browser announces it can prompt (or the app was installed).
  useSyncExternalStore(subscribeInstall, () => isInstalled() ? 1 : 0, () => 0);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
  if (done || isInstalled()) return null;
  const mine = detectPlatform();

  async function click() {
    const r = await promptInstall();
    if (r === 'accepted') setDone(true);
    else if (r === 'unavailable') setOpen(true);
  }

  return (
    <>
      <button type="button" onClick={click} aria-label="Install app" title="Install app" className={'inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600'}>
        <Icon name="install" /><span className="lg:hidden">Install app</span>
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 pt-16" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div ref={box} role="dialog" aria-modal="true" aria-label="Install ConceptLab" className="w-full max-w-md rounded-lg border border-slate-300 bg-slate-50 p-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Put ConceptLab on your phone</h2>
            <p className="mt-1 text-sm text-slate-700">It gets its own icon and opens full screen. No app store needed.</p>
            {mine === 'ios' && isIosNonSafari() && <p role="note" className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">On iPhone this only works in Safari. Open this link in Safari first.</p>}
            {[mine, ...ORDER.filter((p) => p !== mine)].map((p, i) => (
              <section key={p} aria-label={STEPS[p].title} className={`mt-3 ${i > 0 ? 'opacity-80' : ''}`}>
                <h3 className="text-sm font-semibold text-slate-900">{STEPS[p].title}{p === mine && <span className="ml-2 rounded bg-brand-700 px-1.5 py-0.5 text-xs font-medium text-white">your device</span>}</h3>
                <ol className="ml-5 list-decimal text-sm text-slate-800">{STEPS[p].steps.map((s) => <li key={s}>{s}</li>)}</ol>
              </section>
            ))}
            <button type="button" onClick={() => setOpen(false)} className="mt-4 rounded-md border border-slate-300 px-4 py-2 text-slate-800 hover:bg-slate-200">Close (Esc)</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
