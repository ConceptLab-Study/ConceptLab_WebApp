import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BracketMatchingPage } from '../BracketMatchingPage';

afterEach(() => vi.useRealTimers());

const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling!;
const activeLine = () => document.querySelector('[aria-current="step"]')?.textContent ?? '';

describe('bracket matching page', () => {
  it('opens on step 1 of the default example with the answer shown', () => {
    render(<BracketMatchingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bracket matching' })).toBeInTheDocument();
    expect(screen.getByLabelText('Bracket string')).toHaveValue('({[]})');
    expect(within(screen.getByLabelText('Answer')).getByText('Balanced')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 21')).toBeInTheDocument();
    expect(screen.getByTestId('action')).toHaveTextContent('Create an empty stack');
    expect(activeLine()).toContain('stack<pair<char, int>> st;');
  });

  it('steps forward and back, keeping stack, counters and code in sync', async () => {
    const user = userEvent.setup();
    render(<BracketMatchingPage />);
    const next = screen.getByRole('button', { name: 'Next step' });
    await user.click(next); // read s[0]
    expect(screen.getByTestId('action')).toHaveTextContent('Read s[0] = "("');
    expect(activeLine()).toContain('char c = s[i];');
    await user.click(next); // push
    expect(screen.getByTestId('action')).toHaveTextContent('Push "(" (index 0)');
    expect(activeLine()).toContain('st.push({c, i});');
    expect(value('Pushes')).toHaveTextContent('1');
    expect(value('Stack size')).toHaveTextContent('1');
    expect(within(screen.getByRole('list', { name: /Stack/ })).getAllByRole('listitem').filter((li) => li.textContent)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Previous step' }));
    expect(value('Stack size')).toHaveTextContent('0');
    expect(screen.getByText('Step 2 of 21')).toBeInTheDocument();
  });

  it('shows the matched pair being popped', async () => {
    const user = userEvent.setup();
    render(<BracketMatchingPage />);
    fireEvent.change(screen.getByLabelText('Bracket string'), { target: { value: '()' } });
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByTestId('action')).toHaveTextContent('Pop "(" (index 0)');
    expect(screen.getByText(/index 0, popped/)).toBeInTheDocument();
    expect(value('Pops')).toHaveTextContent('1');
  });

  it('recomputes for new input and starts again from step 1', async () => {
    const user = userEvent.setup();
    render(<BracketMatchingPage />);
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    fireEvent.change(screen.getByLabelText('Bracket string'), { target: { value: '([)]' } });
    expect(within(screen.getByLabelText('Answer')).getByText(/does not close "\["/)).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
  });

  it('jumps to the final step and shows the failure state', () => {
    render(<BracketMatchingPage />);
    fireEvent.change(screen.getByLabelText('Bracket string'), { target: { value: '())' } });
    const slider = screen.getByLabelText('Jump to step') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: slider.max } });
    expect(screen.getByTestId('action')).toHaveTextContent('Unbalanced: extra closing bracket at index 2');
    expect(within(screen.getByLabelText('Current step')).getByText(/nothing to close/)).toBeInTheDocument();
    expect(screen.getByText('Unbalanced', { selector: 'dd' })).toBeInTheDocument();
    expect(activeLine()).toContain('extra closing bracket');
  });

  it('example buttons load the case and label its outcome', async () => {
    const user = userEvent.setup();
    render(<BracketMatchingPage />);
    const examples = within(screen.getByRole('group', { name: 'Examples' }));
    expect(examples.getByRole('button', { name: /\(\[\)\] mismatch/ })).toBeInTheDocument();
    expect(examples.getByRole('button', { name: /\(\(\(\)\) unclosed/ })).toBeInTheDocument();
    await user.click(examples.getByRole('button', { name: /\(\)\) extra closing/ }));
    expect(screen.getByLabelText('Bracket string')).toHaveValue('())');
  });

  it('handles empty input', async () => {
    const user = userEvent.setup();
    render(<BracketMatchingPage />);
    await user.click(screen.getByRole('button', { name: /\(empty\)/ }));
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getByText('Empty input: nothing to scan')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Answer')).getByText('Balanced')).toBeInTheDocument();
  });

  it('plays automatically, stops at the end, and pause works', () => {
    vi.useFakeTimers();
    render(<BracketMatchingPage />);
    fireEvent.change(screen.getByLabelText('Bracket string'), { target: { value: '()' } }); // 9 steps
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText('Step 2 of 9')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.getByText('Step 2 of 9')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(20000); });
    expect(screen.getByText('Step 9 of 9')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument(); // stopped by itself
  });

  it('a faster speed ticks sooner', () => {
    vi.useFakeTimers();
    render(<BracketMatchingPage />);
    fireEvent.change(screen.getByLabelText('Playback speed'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(250); });
    expect(screen.getByText('Step 2 of 21')).toBeInTheDocument();
  });
});
