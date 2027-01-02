import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BinarySearchPage } from '../BinarySearchPage';

afterEach(() => vi.useRealTimers());

const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling!;
const activeLine = () => document.querySelector('[aria-current="step"]')?.textContent ?? '';
const setInputs = (list: string, target: string) => {
  fireEvent.change(screen.getByLabelText('Sorted list'), { target: { value: list } });
  fireEvent.change(screen.getByLabelText('Target'), { target: { value: target } });
};
const cells = () => [...document.querySelectorAll<HTMLElement>('[aria-label^="Item "]')];
const isDim = (el: HTMLElement) => el.className.includes('text-slate-600');
const isActive = (el: HTMLElement) => el.className.includes('bg-brand-700');

describe('binary search page', () => {
  it('opens on step 1 with the answer for the default example', () => {
    render(<BinarySearchPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Binary search' })).toBeInTheDocument();
    expect(within(screen.getByLabelText('Answer')).getByText('23 found at index 5')).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(screen.getByTestId('action')).toHaveTextContent('Set low = 0 and high = 9');
    expect(activeLine()).toContain('int low = 0, high');
    expect(value('low')).toHaveTextContent('0');
    expect(value('high')).toHaveTextContent('9');
  });

  it('steps through the first iteration with pointers, counters and code in sync', async () => {
    const user = userEvent.setup();
    render(<BinarySearchPage />);
    const next = screen.getByRole('button', { name: 'Next step' });
    await user.click(next); // check low <= high
    expect(activeLine()).toContain('while (low <= high)');
    await user.click(next); // mid
    expect(screen.getByTestId('action')).toHaveTextContent('mid = ⌊(0 + 9) / 2⌋ = 4');
    expect(activeLine()).toContain('int mid =');
    expect(value('mid')).toHaveTextContent('4');
    expect(value('Looks so far')).toHaveTextContent('1');
    expect(screen.getByText('L')).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument();
    expect(screen.getByText('H')).toBeInTheDocument();
    await user.click(next); // compare equal
    await user.click(next); // compare less
    await user.click(next); // low = 5
    expect(screen.getByTestId('action')).toHaveTextContent('low = 4 + 1 = 5');
    expect(value('low')).toHaveTextContent('5');
    expect(value('Items left')).toHaveTextContent('5');
    // the left half (indices 0 to 4, including the old middle) is ruled out; the rest is still in play
    expect(screen.queryByText('M')).not.toBeInTheDocument();
    expect(screen.getByText('L')).toBeInTheDocument();
    expect(cells().slice(0, 5).every(isDim)).toBe(true);
    expect(cells().slice(5).some(isDim)).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Previous step' }));
    expect(value('low')).toHaveTextContent('0');
    expect(cells().some(isDim)).toBe(false);
  });

  it('marks the middle cell as active while it is being checked', async () => {
    const user = userEvent.setup();
    render(<BinarySearchPage />);
    for (let i = 0; i < 2; i++) await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(cells().filter(isActive)).toHaveLength(1);
    expect(isActive(cells()[4])).toBe(true);
  });

  it('shows combined pointer labels when low, mid and high meet', () => {
    render(<BinarySearchPage />);
    setInputs('5', '5');
    fireEvent.change(screen.getByLabelText('Jump to step'), { target: { value: '2' } });
    expect(screen.getByText('L/M/H')).toBeInTheDocument();
  });

  it('ends on the found state and highlights the return line', () => {
    render(<BinarySearchPage />);
    const slider = screen.getByLabelText('Jump to step') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: slider.max } });
    expect(screen.getByTestId('action')).toHaveTextContent('Return 5');
    expect(activeLine()).toContain('return mid;');
    expect(screen.getByText('Found', { selector: 'dd' })).toBeInTheDocument();
  });

  it('reports a missing target and fades every cell on the last step', async () => {
    const user = userEvent.setup();
    render(<BinarySearchPage />);
    await user.click(screen.getByRole('button', { name: 'Not in the list' }));
    expect(within(screen.getByLabelText('Answer')).getByText('40 is not in the list')).toBeInTheDocument();
    const slider = screen.getByLabelText('Jump to step') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: slider.max } });
    expect(screen.getByTestId('action')).toHaveTextContent('Return not found');
    expect(screen.getByText('Not found', { selector: 'dd' })).toBeInTheDocument();
    expect(value('Items left')).toHaveTextContent('0');
    expect(cells()).toHaveLength(10);
    expect(cells().every(isDim)).toBe(true);
  });

  it('rejects an unsorted list, names the problem, and can sort it', async () => {
    const user = userEvent.setup();
    render(<BinarySearchPage />);
    setInputs('5, 1, 3', '3');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('must be sorted');
    expect(alert).toHaveTextContent('a[0] = 5 is larger than a[1] = 1');
    expect(screen.queryByLabelText('Answer')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sort the list for me' }));
    expect(screen.getByLabelText('Sorted list')).toHaveValue('1, 3, 5');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(within(screen.getByLabelText('Answer')).getByText('3 found at index 1')).toBeInTheDocument();
  });

  it('shows clear messages for bad input', () => {
    render(<BinarySearchPage />);
    setInputs('1, two, 3', '3');
    expect(screen.getByRole('alert')).toHaveTextContent('"two" is not a number');
    setInputs('1, 2, 3', '');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the number to search for');
    setInputs('1, 2, 3', 'abc');
    expect(screen.getByRole('alert')).toHaveTextContent('Target: "abc" is not a number');
    setInputs(Array.from({ length: 101 }, (_, i) => i).join(','), '5');
    expect(screen.getByRole('alert')).toHaveTextContent('at most 100');
  });

  it('handles an empty list', async () => {
    const user = userEvent.setup();
    render(<BinarySearchPage />);
    await user.click(screen.getByRole('button', { name: 'Empty list' }));
    expect(screen.getByText('Empty list: there is nothing to search')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Answer')).getByText('7 is not in the list')).toBeInTheDocument();
  });

  it('new input starts again from step 1', () => {
    render(<BinarySearchPage />);
    const slider = screen.getByLabelText('Jump to step') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '3' } });
    expect(screen.getByText(/^Step 4 of /)).toBeInTheDocument();
    setInputs('1, 2, 3', '2');
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
  });

  it('plays by itself to the end, and pause stops it', () => {
    vi.useFakeTimers();
    render(<BinarySearchPage />);
    setInputs('1, 3, 5, 7, 9', '7'); // 10 steps
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText('Step 2 of 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.getByText('Step 2 of 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(20000); });
    expect(screen.getByText('Step 10 of 10')).toBeInTheDocument();
  });

  it('reports the complexity bound for the list', () => {
    render(<BinarySearchPage />);
    expect(within(screen.getByLabelText('Complexity')).getByText(/most looks needed is 4/)).toBeInTheDocument();
  });
});
