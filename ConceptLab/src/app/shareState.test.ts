import { describe, expect, it } from 'vitest';
import { applyState, captureState, decodeState, encodeState } from './shareState';

describe('shareable links', () => {
  it('packs and unpacks text, including accents and symbols', () => {
    const s = { 'Numbers#1': '5, 3, 8', 'Pattern#1': 'née ≤ ✓ & "q"' };
    expect(decodeState(encodeState(s))).toEqual(s);
  });
  it('ignores broken or hostile links', () => {
    expect(decodeState('%%%')).toBeNull();
    expect(decodeState(encodeState({ a: 'b' }).slice(0, 4))).toBeNull();
    expect(decodeState(btoa('[1,2]'))).toBeNull();
  });
  it('captures boxes, menus and options and puts them back', () => {
    document.body.innerHTML = `<main>
      <label>Numbers <input type="text" value="1 2 3"></label>
      <label for="alg">Algorithm</label><select id="alg"><option value="a">A</option><option value="b">B</option></select>
      <label><input type="checkbox" aria-label="Sorted"> sorted</label>
      <textarea aria-label="Edges">A B</textarea>
      <input type="range" aria-label="Playback speed" value="3">
      <input type="range" aria-label="Jump to step" value="4">
    </main>`;
    const main = document.querySelector('main')!;
    const saved = captureState(main);
    expect(Object.keys(saved).some((k) => k.includes('Playback speed'))).toBe(false);
    expect(saved['@step']).toBe('4');
    document.body.innerHTML = `<main>
      <label>Numbers <input type="text" value=""></label>
      <label for="alg">Algorithm</label><select id="alg"><option value="a">A</option><option value="b">B</option></select>
      <label><input type="checkbox" aria-label="Sorted"> sorted</label>
      <textarea aria-label="Edges"></textarea>
    </main>`;
    const target = document.querySelector('main')!;
    applyState(target, { ...saved, 'Algorithm#1': 'b', 'Sorted=on#1': '1', 'Edges#1': 'X Y' });
    expect(target.querySelector('input')!.value).toBe('1 2 3');
    expect(target.querySelector('select')!.value).toBe('b');
    expect(target.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
    expect(target.querySelector('textarea')!.value).toBe('X Y');
  });
});
