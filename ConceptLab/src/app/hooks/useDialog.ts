import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside an open dialog and gives it back to the control that opened it.
 * Put the returned ref on the element with role="dialog".
 */
export function useDialog<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null);
  const opener = useRef<HTMLElement | null>(null);
  // Remember the opener during render, before any effect moves focus into the dialog.
  if (open && !opener.current && typeof document !== 'undefined') opener.current = document.activeElement as HTMLElement | null;

  useEffect(() => {
    if (!open) return;
    const trap = (e: KeyboardEvent) => {
      const box = ref.current;
      if (e.key !== 'Tab' || !box) return;
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[aria-hidden="true"],[hidden]'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = box.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      const back = opener.current;
      opener.current = null;
      if (back?.isConnected) back.focus();
    };
  }, [open]);

  return ref;
}
