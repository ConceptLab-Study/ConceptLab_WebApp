import { useCallback, useEffect, useReducer } from 'react';
import { initialPlayback, intervalFor, playbackReducer, type Speed } from './playback';

/** Connects the playback reducer to a timer. `total` is the number of steps in the trace. */
export function useExecution(total: number) {
  const [state, dispatch] = useReducer(playbackReducer, total, initialPlayback);

  // A new trace (new input) always starts again from step one.
  useEffect(() => {
    dispatch({ type: 'load', total });
  }, [total]);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), intervalFor(state.speed));
    return () => clearInterval(id);
  }, [state.playing, state.speed]);

  return {
    ...state,
    next: useCallback(() => dispatch({ type: 'next' }), []),
    prev: useCallback(() => dispatch({ type: 'prev' }), []),
    reset: useCallback(() => dispatch({ type: 'reset' }), []),
    jump: useCallback((index: number) => dispatch({ type: 'jump', index }), []),
    play: useCallback(() => dispatch({ type: 'play' }), []),
    pause: useCallback(() => dispatch({ type: 'pause' }), []),
    setSpeed: useCallback((speed: Speed) => dispatch({ type: 'setSpeed', speed }), []),
  };
}
