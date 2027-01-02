import { Icon } from '../../../components/ui/Icon';
import { useEffect, useRef, useState } from 'react';
import { CalculatorPanel } from './CalculatorPanel';

/**
 * Bottom-right launcher. The panel stays mounted while closed, so its state survives minimising.
 * Small screens get a bottom sheet; larger screens get a floating card.
 */
export function FloatingCalculator() {
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  // Move focus into the panel when it opens, and back to the launcher when it closes.
  useEffect(() => {
    if (open) {
      panelRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    } else if (wasOpen.current) {
      launcherRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <div
        ref={panelRef}
        id="floating-calculator-panel"
        role="dialog"
        aria-label="Calculator"
        hidden={!open}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-xl border border-slate-300 bg-slate-50 p-4 shadow-xl sm:inset-x-auto sm:bottom-20 sm:right-4 sm:max-h-[80vh] sm:w-[400px] sm:rounded-xl"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="font-semibold text-slate-900">Calculator</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Minimise calculator"
            className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <Icon name="close" />
          </button>
        </div>
        <CalculatorPanel />
      </div>
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="floating-calculator-panel"
        aria-label={open ? 'Close calculator' : 'Open calculator'}
        className={`${open ? 'max-sm:hidden ' : ''}fixed bottom-4 right-4 z-50 flex size-12 items-center justify-center rounded-full bg-brand-700 text-xl font-semibold text-white shadow-lg hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-600`}
      >
        <Icon name={open ? 'close' : 'calculator'} size={22} />
      </button>
    </>
  );
}
