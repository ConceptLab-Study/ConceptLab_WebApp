import { describe, expect, it } from 'vitest';
import { initialPlayback, intervalFor, playbackReducer as r, type PlaybackState } from './playback';

const s = (over: Partial<PlaybackState> = {}): PlaybackState => ({ ...initialPlayback(5), ...over });

describe('playback reducer', () => {
  it('moves forward and back within bounds', () => {
    expect(r(s(), { type: 'next' }).index).toBe(1);
    expect(r(s({ index: 4 }), { type: 'next' }).index).toBe(4);
    expect(r(s({ index: 2 }), { type: 'prev' }).index).toBe(1);
    expect(r(s(), { type: 'prev' }).index).toBe(0);
  });
  it('reset and jump clamp and pause', () => {
    expect(r(s({ index: 3, playing: true }), { type: 'reset' })).toMatchObject({ index: 0, playing: false });
    expect(r(s({ playing: true }), { type: 'jump', index: 3 })).toMatchObject({ index: 3, playing: false });
    expect(r(s(), { type: 'jump', index: 99 }).index).toBe(4);
    expect(r(s(), { type: 'jump', index: -5 }).index).toBe(0);
    expect(r(s(), { type: 'jump', index: NaN }).index).toBe(0);
  });
  it('plays, ticks, and stops on the last step', () => {
    let st = r(s(), { type: 'play' });
    expect(st.playing).toBe(true);
    for (let i = 0; i < 3; i++) st = r(st, { type: 'tick' });
    expect(st).toMatchObject({ index: 3, playing: true });
    st = r(st, { type: 'tick' });
    expect(st).toMatchObject({ index: 4, playing: false });
    expect(r(st, { type: 'tick' })).toBe(st);
  });
  it('play at the end starts again from the beginning', () => {
    expect(r(s({ index: 4 }), { type: 'play' })).toMatchObject({ index: 0, playing: true });
  });
  it('previous pauses playback; next at the end stops it', () => {
    expect(r(s({ index: 2, playing: true }), { type: 'prev' }).playing).toBe(false);
    expect(r(s({ index: 3, playing: true }), { type: 'next' })).toMatchObject({ index: 4, playing: false });
  });
  it('ignores play when there are no steps, and handles a single step', () => {
    expect(r(initialPlayback(0), { type: 'play' }).playing).toBe(false);
    expect(r(initialPlayback(1), { type: 'play' }).playing).toBe(false);
    expect(r(initialPlayback(0), { type: 'next' }).index).toBe(0);
  });
  it('load resets the position and keeps the speed', () => {
    const st = r(s({ index: 3, playing: true, speed: 2 }), { type: 'load', total: 9 });
    expect(st).toMatchObject({ index: 0, total: 9, playing: false, speed: 2 });
  });
  it('speed changes the tick interval', () => {
    expect(r(s(), { type: 'setSpeed', speed: 4 }).speed).toBe(4);
    expect(intervalFor(2)).toBeLessThan(intervalFor(1));
    expect(intervalFor(0.5)).toBeGreaterThan(intervalFor(1));
  });
});
