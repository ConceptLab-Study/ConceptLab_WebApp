import { useEffect, useRef } from 'react';
import { SPEEDS, type Speed } from '../../engine/execution/playback';

interface Props {
  /** 0-based position and total number of steps. */
  index: number;
  total: number;
  playing: boolean;
  speed: Speed;
  onReset: () => void;
  onPrev: () => void;
  onNext: () => void;
  onPlay: () => void;
  onPause: () => void;
  onJump: (index: number) => void;
  onSpeed: (speed: Speed) => void;
}

const btn =
  'min-h-10 rounded-md border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800 ' +
  'hover:bg-slate-200 disabled:opacity-40 disabled:hover:bg-slate-100 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';

/** Keys that belong to the control they are typed in, so they must not step the algorithm. */
const OWN_KEYS = '[role="radio"],[role="tab"],[role="slider"],[role="listbox"],[role="menu"],[role="dialog"],summary';

export function PlaybackControls(p: Props) {
  const atStart = p.index <= 0;
  const atEnd = p.index >= p.total - 1;

  // Keyboard: ← and → step, Space plays or pauses. The latest props are read through a ref so the
  // listener is added once.
  const live = useRef(p);
  live.current = p;
  useEffect(() => {
    const inGroup = (t: HTMLElement | null) => !!t?.closest('[aria-label="Playback controls"]');
    const ignore = (e: KeyboardEvent): boolean => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return true;
      const t = e.target as HTMLElement | null;
      if (!t || t.isContentEditable || t.closest(OWN_KEYS)) return true;
      if (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
      if (t.tagName === 'INPUT') return (t as HTMLInputElement).type !== 'range' || e.key !== ' ';
      // Space on a button or link elsewhere on the page keeps its normal meaning.
      if ((t.tagName === 'BUTTON' || t.tagName === 'A') && e.key === ' ' && !inGroup(t)) return true;
      return false;
    };
    const onDown = (e: KeyboardEvent) => {
      if (ignore(e)) return;
      const c = live.current;
      if (e.key === ' ') { e.preventDefault(); if (c.total > 1) (c.playing ? c.onPause : c.onPlay)(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (c.index < c.total - 1) c.onNext(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (c.index > 0) c.onPrev(); }
      else if (e.key === 'Home') { e.preventDefault(); c.onJump(0); }
      else if (e.key === 'End') { e.preventDefault(); c.onJump(Math.max(0, c.total - 1)); }
      else if (e.key === '+' || e.key === '=') { const i = SPEEDS.indexOf(c.speed); if (i < SPEEDS.length - 1) c.onSpeed(SPEEDS[i + 1]); }
      else if (e.key === '-' || e.key === '_') { const i = SPEEDS.indexOf(c.speed); if (i > 0) c.onSpeed(SPEEDS[i - 1]); }
    };
    // A focused button would also click on Space's key-up; stop that for the playback buttons.
    const onUp = (e: KeyboardEvent) => { if (e.key === ' ' && !ignore(e) && inGroup(e.target as HTMLElement)) e.preventDefault(); };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); };
  }, []);

  return (
    <>
    {/* The bar is fixed to the bottom of the window, so the buttons never move when the page above them grows or shrinks.
        The spacer keeps the last lines of the page clear of it. */}
    <div aria-hidden="true" className="h-36 sm:h-28" />
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-slate-50/95 px-4 py-2 pr-16 shadow-[0_-4px_12px_rgb(15_23_42/0.06)] backdrop-blur">
    <div role="group" aria-label="Playback controls" className="mx-auto max-w-5xl space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={p.onReset} disabled={atStart && !p.playing} aria-label="Reset">⏮</button>
        <button type="button" className={btn} onClick={p.onPrev} disabled={atStart} ><span aria-hidden="true">◀</span> Prev<span className="sr-only">ious step</span></button>
        {p.playing ? (
          <button type="button" className={`${btn} min-w-20`} onClick={p.onPause} aria-label="Pause">⏸ Pause</button>
        ) : (
          <button
            type="button"
            className="min-h-10 min-w-20 rounded-md border border-teal-800 bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-600"
            onClick={p.onPlay}
            disabled={p.total <= 1}
            aria-label="Play"
          >
            ▶ Play
          </button>
        )}
        <button type="button" className={btn} onClick={p.onNext} disabled={atEnd} aria-label="Next step">Next ▶</button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-700">
          Speed
          <select
            aria-label="Playback speed"
            value={p.speed}
            onChange={(e) => p.onSpeed(Number(e.target.value) as Speed)}
            className="rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={Math.max(0, p.total - 1)}
          value={p.index}
          onChange={(e) => p.onJump(Number(e.target.value))}
          disabled={p.total <= 1}
          aria-label="Jump to step"
          className="w-full accent-teal-700"
        />
        <span className="shrink-0 text-sm tabular-nums text-slate-700" aria-live="off">
          Step {p.total === 0 ? 0 : p.index + 1} of {p.total}
        </span>
      </div>
      <p className="hidden text-xs text-slate-500 sm:block">Keys: <kbd className="rounded border border-slate-300 px-1">←</kbd> <kbd className="rounded border border-slate-300 px-1">→</kbd> step, <kbd className="rounded border border-slate-300 px-1">Space</kbd> play or pause</p>
    </div>
    </div>
    </>
  );
}
