import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PlaybackControls } from './PlaybackControls';

function setup(over: Partial<React.ComponentProps<typeof PlaybackControls>> = {}) {
  const fn = { onReset: vi.fn(), onPrev: vi.fn(), onNext: vi.fn(), onPlay: vi.fn(), onPause: vi.fn(), onJump: vi.fn(), onSpeed: vi.fn() };
  const view = render(
    <div>
      <input aria-label="Text box" />
      <button type="button">Example</button>
      <PlaybackControls index={3} total={10} playing={false} speed={1} {...fn} {...over} />
    </div>,
  );
  return { fn, ...view };
}

describe('playback keyboard shortcuts', () => {
  it('Home and End jump to the first and last step, plus and minus change the speed', () => {
    const { fn } = setup();
    fireEvent.keyDown(document.body, { key: 'Home' });
    fireEvent.keyDown(document.body, { key: 'End' });
    const group = screen.getByRole('button', { name: 'Next step' });
    fireEvent.keyDown(group, { key: '+' });
    fireEvent.keyDown(group, { key: '-' });
    expect(fn.onJump).toHaveBeenNthCalledWith(1, 0);
    expect(fn.onJump).toHaveBeenNthCalledWith(2, 9);
    expect(fn.onSpeed).toHaveBeenNthCalledWith(1, 2);
    expect(fn.onSpeed).toHaveBeenNthCalledWith(2, 0.5);
  });
  it('plus and minus do nothing unless the playback controls have focus (WCAG 2.1.4)', () => {
    const { fn } = setup();
    fireEvent.keyDown(document.body, { key: '+' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Example' }), { key: '-' });
    expect(fn.onSpeed).not.toHaveBeenCalled();
  });
  it('arrow keys are left to a focused area that scrolls sideways', () => {
    const { fn } = setup();
    const box = document.createElement('div');
    box.style.overflowX = 'auto';
    Object.defineProperty(box, 'scrollWidth', { value: 500 });
    Object.defineProperty(box, 'clientWidth', { value: 100 });
    document.body.appendChild(box);
    fireEvent.keyDown(box, { key: 'ArrowRight' });
    fireEvent.keyDown(box, { key: 'Home' });
    expect(fn.onNext).not.toHaveBeenCalled();
    expect(fn.onJump).not.toHaveBeenCalled();
    box.remove();
  });
  it('Home does nothing while the jump slider has focus', () => {
    const { fn } = setup();
    screen.getByRole('slider', { name: 'Jump to step' }).focus();
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Jump to step' }), { key: 'Home' });
    expect(fn.onJump).not.toHaveBeenCalled();
  });
  it('the right and left arrows step forwards and back', () => {
    const { fn } = setup();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(fn.onNext).toHaveBeenCalledTimes(1);
    expect(fn.onPrev).toHaveBeenCalledTimes(1);
  });
  it('Space plays, and pauses while playing', () => {
    const a = setup();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(a.fn.onPlay).toHaveBeenCalledTimes(1);
    a.unmount();
    const b = setup({ playing: true });
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(b.fn.onPause).toHaveBeenCalledTimes(1);
  });
  it('does not step past either end', () => {
    const a = setup({ index: 0 });
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(a.fn.onPrev).not.toHaveBeenCalled();
    a.unmount();
    const b = setup({ index: 9 });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(b.fn.onNext).not.toHaveBeenCalled();
  });
  it('leaves keys alone while typing, on the slider, with a modifier, or on other buttons', () => {
    const { fn } = setup();
    fireEvent.keyDown(screen.getByLabelText('Text box'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByLabelText('Text box'), { key: ' ' });
    fireEvent.keyDown(screen.getByLabelText('Jump to step'), { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight', ctrlKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Example' }), { key: ' ' });
    expect(fn.onNext).not.toHaveBeenCalled();
    expect(fn.onPlay).not.toHaveBeenCalled();
  });
  it('Space works with a playback button focused, and the key-up does not click it', () => {
    const { fn } = setup();
    const next = screen.getByRole('button', { name: 'Next step' });
    next.focus();
    fireEvent.keyDown(next, { key: ' ' });
    expect(fn.onPlay).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyUp(next, { key: ' ' })).toBe(false); // default prevented
  });
  it('stops listening when it is removed', () => {
    const { fn, unmount } = setup();
    unmount();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(fn.onNext).not.toHaveBeenCalled();
  });
});
