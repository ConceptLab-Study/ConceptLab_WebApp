/** Playback timeline: a pure reducer, so it can be tested without React or timers. */
export const SPEEDS = [0.5, 1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

export const BASE_INTERVAL_MS = 1000;
export const intervalFor = (speed: Speed): number => BASE_INTERVAL_MS / speed;

export interface PlaybackState {
  index: number;
  total: number;
  playing: boolean;
  speed: Speed;
}

export type PlaybackAction =
  | { type: 'load'; total: number }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'reset' }
  | { type: 'jump'; index: number }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'tick' }
  | { type: 'setSpeed'; speed: Speed };

export const initialPlayback = (total = 0): PlaybackState => ({ index: 0, total, playing: false, speed: 1 });

const last = (s: PlaybackState) => Math.max(0, s.total - 1);

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case 'load':
      return { ...state, index: 0, total: action.total, playing: false };
    case 'next': {
      const index = Math.min(state.index + 1, last(state));
      return { ...state, index, playing: state.playing && index < last(state) };
    }
    case 'prev':
      return { ...state, index: Math.max(state.index - 1, 0), playing: false };
    case 'reset':
      return { ...state, index: 0, playing: false };
    case 'jump': {
      const index = Math.min(Math.max(Math.trunc(action.index) || 0, 0), last(state));
      return { ...state, index, playing: false };
    }
    case 'play':
      if (state.total === 0) return state;
      // Pressing play at the end starts again from the beginning.
      return state.index >= last(state) ? { ...state, index: 0, playing: last(state) > 0 } : { ...state, playing: true };
    case 'pause':
      return { ...state, playing: false };
    case 'tick': {
      if (!state.playing) return state;
      const index = Math.min(state.index + 1, last(state));
      return { ...state, index, playing: index < last(state) };
    }
    case 'setSpeed':
      return { ...state, speed: action.speed };
  }
}
