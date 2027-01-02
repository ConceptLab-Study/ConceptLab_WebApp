import { useSyncExternalStore } from 'react';

/** True when the media query matches. Where the browser cannot tell (test runners), returns `fallback`. */
export function useMediaQuery(query: string, fallback = true): boolean {
  const can = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  return useSyncExternalStore(
    (changed) => {
      if (!can) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    () => (can ? window.matchMedia(query).matches : fallback),
    () => fallback,
  );
}
