import { useLayoutEffect, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const render = (tex: string, display: boolean) => katex.renderToString(tex, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore', output: 'html' });

/** A sentence in which $...$ is typeset as maths. */
export function Prose({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$)/g);
  return <>{parts.map((s, i) => (s.startsWith('$') && s.endsWith('$') && s.length > 2 ? <span key={i} dangerouslySetInnerHTML={{ __html: render(s.slice(1, -1), false) }} /> : <span key={i}>{s}</span>))}</>;
}
/** A display equation with its IEEE-style number on the right. On a narrow screen a wide equation is shrunk to fit (down to 45%) instead of needing sideways scrolling. */
export function Equation({ tex, num }: { tex: string; num: number }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const inner = el.querySelector<HTMLElement>('.katex-display');
      if (!inner) return;
      inner.style.zoom = '1';
      const natural = inner.scrollWidth, room = el.clientWidth;
      inner.style.zoom = natural > room && room > 0 ? String(Math.max(0.45, (room - 2) / natural)) : '1';
    };
    fit();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => requestAnimationFrame(fit));
    ro?.observe(el);
    document.fonts?.ready.then(fit).catch(() => undefined);
    return () => ro?.disconnect();
  }, [tex]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1" data-testid="equation">
      <div ref={box} className="overflow-x-auto text-center" dangerouslySetInnerHTML={{ __html: render(tex, true) }} />
      <span className="pl-1">({num})</span>
    </div>
  );
}
