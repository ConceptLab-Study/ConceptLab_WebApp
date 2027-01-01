import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SortingPage } from '../SortingPage';
import { ALGORITHMS, ALGORITHM_IDS } from '../solver';

afterEach(() => vi.useRealTimers());

const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling!;
const activeLine = () => document.querySelector('[aria-current="step"]')?.textContent ?? '';
const setList = (list: string) => fireEvent.change(screen.getByLabelText('List to sort'), { target: { value: list } });
const bars = () => [...document.querySelectorAll<HTMLElement>('[data-testid="bar"]')];
const tones = () => bars().map((b) => b.dataset.tone);
const labels = () => [...document.querySelectorAll('ol[aria-label="Bars"] > li')].map((li) => li.getAttribute('aria-label'));
const pick = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name }));
const toEnd = () => {
  const slider = screen.getByLabelText('Jump to step') as HTMLInputElement;
  fireEvent.change(slider, { target: { value: slider.max } });
};

describe('sorting page', () => {
  it('opens on bubble sort, step 1, with the answer for the default list', () => {
    render(<SortingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Sorting' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bubble sort' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(screen.getByLabelText('Answer')).getByText('Sorted: 1, 2, 3, 4, 5, 7, 8, 9')).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(screen.getByTestId('action')).toHaveTextContent('Start');
    expect(labels()[0]).toBe('Bar 0: 5');
    expect(value('Comparisons')).toHaveTextContent('0');
  });

  it('steps through the first bubble comparison and swap with bars, counters and code in sync', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    const next = screen.getByRole('button', { name: 'Next step' });
    await user.click(next); // pass 1
    expect(screen.getByTestId('action')).toHaveTextContent('Pass 1');
    expect(activeLine()).toContain('bool swapped = false;');
    await user.click(next); // compare 5 and 2
    expect(screen.getByTestId('action')).toHaveTextContent('Compare a[0] = 5 and a[1] = 2');
    expect(tones().slice(0, 3)).toEqual(['active', 'active', 'default']);
    expect(value('Comparisons')).toHaveTextContent('1');
    await user.click(next); // swap
    expect(activeLine()).toContain('swap(a[j], a[j + 1]);');
    expect(labels().slice(0, 2)).toEqual(['Bar 0: 2', 'Bar 1: 5']);
    expect(value('Swaps')).toHaveTextContent('1');
    await user.click(screen.getByRole('button', { name: 'Previous step' }));
    expect(labels().slice(0, 2)).toEqual(['Bar 0: 5', 'Bar 1: 2']);
    expect(value('Swaps')).toHaveTextContent('0');
  });

  it('shows every algorithm with its own C++ code and quick reference', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    for (const id of ALGORITHM_IDS) {
      const a = ALGORITHMS[id];
      await pick(user, a.name);
      expect(screen.getByRole('button', { name: a.name })).toHaveAttribute('aria-pressed', 'true');
      expect(within(screen.getByLabelText('C++ code')).getAllByRole('listitem')).toHaveLength(a.pseudocode.length);
      expect(screen.getByLabelText('Quick reference')).toHaveTextContent(`Best ${a.best}`);
      expect(screen.getByLabelText('Quick reference')).toHaveTextContent(a.stable ? 'Stable' : 'Not stable');
      expect(within(screen.getByLabelText('Answer')).getByText('Sorted: 1, 2, 3, 4, 5, 7, 8, 9')).toBeInTheDocument();
    }
  });

  it('switching algorithm restarts at step 1 and keeps the list', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await pick(user, 'Quick sort');
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(labels()[0]).toBe('Bar 0: 5');
  });

  it('marks the pivot and shows a pointer caption for quick sort', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    await pick(user, 'Quick sort');
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByTestId('action')).toHaveTextContent('Pivot = a[7] = 4');
    expect(tones()[7]).toBe('active');
    expect(screen.getByText('pivot')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(tones()[7]).toBe('marked');
    expect(tones()[0]).toBe('active');
  });

  it('shows the held key while insertion sort shifts values', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    await pick(user, 'Insertion sort');
    expect(value('Key')).toHaveTextContent('–');
    await user.click(screen.getByRole('button', { name: 'Next step' })); // pick up key 2
    expect(screen.getByTestId('action')).toHaveTextContent('Pick up key = 2');
    expect(value('Key')).toHaveTextContent('2');
    expect(value('Writes')).toHaveTextContent('0');
  });

  it('merge sort counts writes, and heap sort finishes with every bar done', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    await pick(user, 'Merge sort');
    expect(screen.getByText('Writes', { selector: 'dt' })).toBeInTheDocument();
    await pick(user, 'Heap sort');
    toEnd();
    expect(screen.getByTestId('action')).toHaveTextContent('Sorted');
    expect(tones().every((t) => t === 'done')).toBe(true);
  });

  it('ends with every bar done and the status Sorted, for every algorithm', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    for (const id of ALGORITHM_IDS) {
      await pick(user, ALGORITHMS[id].name);
      toEnd();
      expect(value('Status')).toHaveTextContent('Sorted');
      expect(tones().every((t) => t === 'done')).toBe(true);
      expect(labels()).toEqual(['Bar 0: 1', 'Bar 1: 2', 'Bar 2: 3', 'Bar 3: 4', 'Bar 4: 5', 'Bar 5: 7', 'Bar 6: 8', 'Bar 7: 9']);
    }
  });

  it('loads examples, including empty and single item', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    await user.click(screen.getByRole('button', { name: 'Reversed' }));
    expect(screen.getByLabelText('List to sort')).toHaveValue('8, 7, 6, 5, 4, 3, 2, 1');
    await user.click(screen.getByRole('button', { name: 'Single item' }));
    expect(within(screen.getByLabelText('Answer')).getByText('Sorted: 7')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Empty list' }));
    expect(within(screen.getByLabelText('Answer')).getByText('Empty list: nothing to sort')).toBeInTheDocument();
    expect(screen.getByText('Empty list: nothing to sort', { selector: 'p.text-center' })).toBeInTheDocument();
  });

  it('shows clear messages for bad input and too many numbers', () => {
    render(<SortingPage />);
    setList('3, x, 1');
    expect(screen.getByRole('alert')).toHaveTextContent('"x" is not a number');
    expect(screen.queryByLabelText('Answer')).not.toBeInTheDocument();
    setList(Array.from({ length: 31 }, (_, i) => i).join(' '));
    expect(screen.getByRole('alert')).toHaveTextContent('at most 30 numbers (you entered 31)');
    setList(Array.from({ length: 30 }, (_, i) => 30 - i).join(' '));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('accepts negative and decimal numbers', () => {
    render(<SortingPage />);
    setList('2.5, -1, 0, -7.25');
    expect(within(screen.getByLabelText('Answer')).getByText('Sorted: -7.25, -1, 0, 2.5')).toBeInTheDocument();
  });

  it('resets to step 1 when the list changes', async () => {
    const user = userEvent.setup();
    render(<SortingPage />);
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    setList('3, 2, 1');
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(value('Comparisons')).toHaveTextContent('0');
  });

  it('plays and pauses', () => {
    vi.useFakeTimers();
    render(<SortingPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(3100); });
    expect(screen.getByText(/^Step [4-9] of /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    const now = document.body.textContent;
    act(() => { vi.advanceTimersByTime(5000); });
    expect(document.body.textContent).toBe(now);
  });

  it('shows complexity text with this run’s counts', () => {
    render(<SortingPage />);
    const c = screen.getByLabelText('Complexity');
    expect(c).toHaveTextContent('Bubble sort: best O(n), average O(n²), worst O(n²)');
    expect(c).toHaveTextContent(/On this list of 8 it made \d+ comparisons and \d+ swaps/);
  });
});
