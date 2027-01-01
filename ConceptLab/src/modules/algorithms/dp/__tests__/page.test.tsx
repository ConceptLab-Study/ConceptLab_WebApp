import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DpPage } from '../DpPage';
import { ALGORITHM_IDS, ALGORITHMS } from '../solver';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));

describe('dynamic programming page', () => {
  it('opens on knapsack with the table, answer and C++ code', () => {
    render(<DpPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Dynamic programming' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'DP table' })).toBeInTheDocument();
    expect(answer().getByText('Best value 9, taking item 2, item 3')).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('dp(n + 1');
  });
  it('every algorithm renders and plays to a finished table', async () => {
    const user = userEvent.setup();
    render(<DpPage />);
    for (const id of ALGORITHM_IDS) {
      await user.click(screen.getByRole('button', { name: ALGORITHMS[id].name }));
      toEnd();
      expect(screen.getByText('Done')).toBeInTheDocument();
      expect(document.querySelectorAll('[data-testid="dp-cell"][data-state="path"]').length).toBeGreaterThan(0);
    }
  });
  it('answers for the other three', async () => {
    const user = userEvent.setup();
    render(<DpPage />);
    await user.click(screen.getByRole('button', { name: 'Longest common subsequence' }));
    expect(answer().getByText(/has length 4/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit distance' }));
    type('String a', 'kitten'); type('String b', 'sitting');
    expect(answer().getByText(/^Edit distance 3/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Coin change' }));
    expect(answer().getByText('Fewest coins: 2 (3 + 3)')).toBeInTheDocument();
    type('Amount', '7'); type('Coins', '5 10');
    expect(answer().getByText(/cannot be made/)).toBeInTheDocument();
  });
  it('shows errors instead of a table for bad input', () => {
    render(<DpPage />);
    type('Capacity', '99');
    expect(screen.getByText(/Capacity must be/)).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'DP table' })).toBeNull();
    type('Capacity', 'x');
    expect(screen.getByText(/not a number/)).toBeInTheDocument();
  });
  it('the table fills as playback advances and example buttons load inputs', async () => {
    const user = userEvent.setup();
    render(<DpPage />);
    const filled = () => document.querySelectorAll('[data-testid="dp-cell"][data-state="empty"]').length;
    const before = filled();
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(filled()).toBeLessThan(before);
    await user.click(screen.getByRole('button', { name: 'Greedy fails' }));
    expect(answer().getByText(/Best value 35/)).toBeInTheDocument();
  });

  it('answers for the six newer algorithms', async () => {
    const user = userEvent.setup();
    render(<DpPage />);
    const go = (name: string) => user.click(screen.getByRole('button', { name }));
    await go('Unbounded knapsack');
    type('Weights', '2 3 4'); type('Values', '3 5 7'); type('Capacity', '10');
    expect(answer().getByText(/^Best value 17/)).toBeInTheDocument();
    await go('Subset sum');
    expect(answer().getByText(/^Yes, a subset adds up/)).toBeInTheDocument();
    type('Target', '30');
    expect(answer().getByText('No subset adds up to the target')).toBeInTheDocument();
    await go('Rod cutting');
    expect(answer().getByText(/^Best revenue 22/)).toBeInTheDocument();
    await go('Longest increasing subsequence');
    expect(answer().getByText(/length 4/)).toBeInTheDocument();
    await go('Matrix chain multiplication');
    expect(answer().getByText(/^Fewest multiplications 26000/)).toBeInTheDocument();
    await go('Grid path (minimum sum)');
    expect(answer().getByText(/^Cheapest path costs 7/)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Cost grid' })).toBeInTheDocument();
    type('Costs', '1 2\n3');
    expect(screen.getByText(/same number of values/)).toBeInTheDocument();
  });
  it('lists all ten algorithms', () => {
    render(<DpPage />);
    expect(ALGORITHM_IDS).toHaveLength(10);
    for (const id of ALGORITHM_IDS) expect(screen.getByRole('button', { name: ALGORITHMS[id].name })).toBeInTheDocument();
  });
});
