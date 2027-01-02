import { useEffect, useRef } from 'react';

/**
 * A picture wider than its box scrolls, and a keyboard reader must be able to reach it to scroll it
 * (WCAG 2.1.1). This gives every box that actually overflows a place in the tab order, and takes it
 * away again when it fits. Done here once so new drawings do not have to remember it.
 */
export function useFocusableScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const mark = () => {
      root.querySelectorAll<HTMLElement>('*').forEach((el) => {
        const mine = el.dataset.scrollFocus !== undefined;
        if (el.hasAttribute('tabindex') && !mine) return;
        const style = window.getComputedStyle(el);
        const scrolls = (/auto|scroll/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1)
          || (/auto|scroll/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1);
        if (scrolls) { el.tabIndex = 0; el.dataset.scrollFocus = ''; }
        else if (mine) { el.removeAttribute('tabindex'); delete el.dataset.scrollFocus; }
      });
    };
    mark();
    window.addEventListener('resize', mark);
    return () => window.removeEventListener('resize', mark);
  });
  return ref;
}
