import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchingPage } from '../SearchingPage';

afterEach(() => vi.useRealTimers());

type User = ReturnType<typeof userEvent.setup>;
const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling!;
const activeLine = () => document.querySelector('[aria-current="step"]')?.textContent ?? '';
const cells = () => [...document.querySelectorAll<HTMLElement>('[aria-label^="Item "]')];
const isDim = (el: HTMLElement) => el.className.includes('text-slate-600');
const isActive = (el: HTMLElement) => el.className.includes('bg-brand-700');
const isDone = (el: HTMLElement) => el.className.includes('bg-brand-50');
const pick = (user: User, name: string) => user.click(screen.getByRole('button', { name }));
const next = (user: User, times = 1) => (async () => { for (let i = 0; i < times; i++) await user.click(screen.getByRole('button', { name: 'Next step' })); })();
const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));

describe('searching page: linear search', () => {
  it('opens on step 1 with the answer for the default example', () => {
    render(<SearchingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Searching' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Linear search' })).toHaveAttribute('aria-pressed', 'true');
    expect(answer().getByText('7 found at index 3')).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(activeLine()).toContain('for (int i = 0; i < (int)a.size(); i++)');
  });

  it('steps item by item, fading checked cells, and ends on the match', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    expect(screen.getByTestId('action')).toHaveTextContent('i = 0'); // step 1 already looks at index 0
    expect(isActive(cells()[0])).toBe(true);
    expect(screen.getAllByText('i')).toHaveLength(2); // the counter name and the caption under the cell
    await next(user); // compare a[0]
    expect(activeLine()).toContain('if (a[i] == target)');
    expect(screen.getByTestId('action')).toHaveTextContent('a[0] = 4 is not 7');
    expect(value('Comparisons')).toHaveTextContent('1');
    await next(user); // i = 1
    expect(isDim(cells()[0])).toBe(true);
    expect(isActive(cells()[1])).toBe(true);
    toEnd();
    expect(screen.getByTestId('action')).toHaveTextContent('Return 3');
    expect(isDone(cells()[3])).toBe(true);
    expect(cells().filter((c) => !isDone(c)).every(isDim)).toBe(true);
    expect(value('Status')).toHaveTextContent('Found');
    expect(value('Comparisons')).toHaveTextContent('4');
  });

  it('reports not found, empty list and the first of several matches', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    await user.click(screen.getByRole('button', { name: 'Not in the list' }));
    expect(answer().getByText('8 is not in the list')).toBeInTheDocument();
    toEnd();
    expect(value('Status')).toHaveTextContent('Not found');
    expect(cells().every(isDim)).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Duplicates' }));
    expect(answer().getByText('3 found at index 0')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Empty list' }));
    expect(answer().getByText('5 is not in the list')).toBeInTheDocument();
    expect(screen.getByText('Empty list: nothing to search')).toBeInTheDocument();
  });
});

describe('searching page: two pointers', () => {
  it('shows L and R, moves them by the sum, and fades discarded cells', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    await pick(user, 'Two pointers');
    expect(answer().getByText('3 + 11 = 14 (indices 1 and 5)')).toBeInTheDocument();
    expect(screen.getByText('L')).toBeInTheDocument();
    expect(screen.getByText('R')).toBeInTheDocument();
    expect(value('left')).toHaveTextContent('0');
    expect(value('right')).toHaveTextContent('6');
    await next(user, 2); // check, sum
    expect(screen.getByTestId('action')).toHaveTextContent('s = a[0] + a[6] = 1 + 15 = 16');
    expect(value('Sum')).toHaveTextContent('16');
    await next(user); // 16 > 14: right moves
    expect(activeLine()).toContain('right--;');
    expect(value('right')).toHaveTextContent('5');
    expect(isDim(cells()[6])).toBe(true);
    expect(isActive(cells()[5])).toBe(true);
    await next(user, 3); // check, sum 1+11=12 < 14 -> left moves
    expect(value('left')).toHaveTextContent('1');
    expect(isDim(cells()[0])).toBe(true);
    toEnd();
    expect(value('Status')).toHaveTextContent('Found');
    expect(cells().filter(isDone)).toHaveLength(2);
    expect(value('Rounds')).toHaveTextContent('3');
  });

  it('handles no pair, an unsorted list with a sort button, and negatives', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    await pick(user, 'Two pointers');
    await user.click(screen.getByRole('button', { name: 'No pair' }));
    expect(answer().getByText('No two items add up to 2')).toBeInTheDocument();
    toEnd();
    expect(cells().every(isDim)).toBe(true);
    type('Sorted list', '9, 2, 5');
    expect(screen.getByRole('alert')).toHaveTextContent('must be sorted');
    await user.click(screen.getByRole('button', { name: 'Sort the list for me' }));
    expect(screen.getByLabelText('Sorted list')).toHaveValue('2, 5, 9');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Negative numbers' }));
    expect(answer().getByText('-7 + 9 = 2 (indices 0 and 5)')).toBeInTheDocument();
  });
});

describe('searching page: sliding window', () => {
  it('slides the window, updating the sum and remembering the best window', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    await pick(user, 'Sliding window');
    expect(answer().getByText('Largest sum 12, from indices 4 to 6')).toBeInTheDocument();
    expect(screen.getByTestId('action')).toHaveTextContent('Sum of the first 3 items = 8');
    expect(value('Window')).toHaveTextContent('0..2');
    expect(value('Best sum')).toHaveTextContent('8');
    expect(cells().slice(0, 3).every(isActive)).toBe(true);
    expect(screen.getByText('S/B')).toBeInTheDocument();
    await next(user); // slide to [1..3]
    expect(screen.getByTestId('action')).toHaveTextContent('Slide to [1..3]: add 1, remove 2');
    expect(value('Window sum')).toHaveTextContent('7');
    expect(value('Slides')).toHaveTextContent('1');
    expect(isActive(cells()[0])).toBe(false);
    expect(isDone(cells()[0])).toBe(true); // the best window so far is still marked
    await next(user); // compare: not above
    expect(activeLine()).toContain('if (sum > best)');
    toEnd();
    expect(value('Status')).toHaveTextContent('Done');
    expect(value('Best window')).toHaveTextContent('4..6');
    expect(cells().slice(4, 7).every(isDone)).toBe(true);
    expect(isDim(cells()[0])).toBe(true);
  });

  it('shows messages for a bad window size and works for k = whole list', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    await pick(user, 'Sliding window');
    type('Window size k', '0');
    expect(screen.getByRole('alert')).toHaveTextContent('whole number of at least 1');
    type('Window size k', '1.5');
    expect(screen.getByRole('alert')).toHaveTextContent('whole number of at least 1');
    type('Window size k', '20');
    expect(screen.getByRole('alert')).toHaveTextContent('larger than the list (8 items)');
    await user.click(screen.getByRole('button', { name: 'Whole list' }));
    expect(answer().getByText('Largest sum 14, from indices 0 to 5')).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of 2$/)).toBeInTheDocument();
  });

  it('keeps the earlier window on a tie', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    await pick(user, 'Sliding window');
    await user.click(screen.getByRole('button', { name: 'Tie (earliest wins)' }));
    expect(answer().getByText('Largest sum 6, from indices 1 to 2')).toBeInTheDocument();
  });
});

describe('searching page: shared behaviour', () => {
  it('keeps each algorithm’s own inputs when switching, and restarts at step 1', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    type('List', '9, 8, 7');
    type('Target', '8');
    await next(user, 2);
    await pick(user, 'Two pointers');
    expect(screen.getByLabelText('Sorted list')).toHaveValue('1, 3, 4, 6, 8, 11, 15');
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    await pick(user, 'Linear search');
    expect(screen.getByLabelText('List', { selector: 'input' })).toHaveValue('9, 8, 7');
    expect(screen.getByLabelText('Target')).toHaveValue('8');
  });

  it('shows each algorithm’s own C++ code, quick reference and complexity', async () => {
    const user = userEvent.setup();
    render(<SearchingPage />);
    const sizes = { 'Linear search': 7, 'Two pointers': 13, 'Sliding window': 14 } as const;
    for (const [name, lines] of Object.entries(sizes)) {
      await pick(user, name);
      expect(within(screen.getByLabelText('C++ code')).getAllByRole('listitem')).toHaveLength(lines);
      expect(screen.getByLabelText('Complexity')).toHaveTextContent(`${name}: time O(n), extra space O(1)`);
      expect(screen.getByLabelText('Quick reference')).toHaveTextContent(/Rule/);
    }
  });

  it('shows clear messages for bad input and too many numbers', () => {
    render(<SearchingPage />);
    type('List', '3, x, 1');
    expect(screen.getByRole('alert')).toHaveTextContent('"x" is not a number');
    expect(screen.queryByLabelText('Answer')).not.toBeInTheDocument();
    type('List', '1 2 3');
    type('Target', '');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a value for target');
    type('Target', 'abc');
    expect(screen.getByRole('alert')).toHaveTextContent('Target: "abc" is not a number');
    type('Target', '2');
    type('List', Array.from({ length: 61 }, (_, i) => i).join(' '));
    expect(screen.getByRole('alert')).toHaveTextContent('at most 60 numbers (you entered 61)');
  });

  it('plays and pauses', () => {
    vi.useFakeTimers();
    render(<SearchingPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(3100); });
    expect(screen.getByText(/^Step [4-9] of /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    const now = document.body.textContent;
    act(() => { vi.advanceTimersByTime(5000); });
    expect(document.body.textContent).toBe(now);
  });
});
