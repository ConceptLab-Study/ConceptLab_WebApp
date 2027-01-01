import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HashingPage } from '../HashingPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });

describe('hashing page', () => {
  it('opens with chaining, the buckets, the answer and the C++ code', () => {
    render(<HashingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Hashing' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Hash table' })).toBeInTheDocument();
    expect(screen.getAllByTestId('hash-slot')).toHaveLength(7);
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Answer')).getByText(/collision/)).toBeInTheDocument();
  });
  it('plays to the end for every method', async () => {
    const user = userEvent.setup();
    render(<HashingPage />);
    for (const name of ['Chaining', 'Linear probing', 'Quadratic probing']) {
      await user.click(screen.getByRole('button', { name }));
      toEnd();
      expect(screen.getByText('All operations done')).toBeInTheDocument();
    }
  });
  it('shows a deleted marker in an open table', async () => {
    const user = userEvent.setup();
    render(<HashingPage />);
    await user.click(screen.getByRole('button', { name: 'Linear probing' }));
    await user.click(screen.getByRole('button', { name: 'Delete and reuse' }));
    expect(screen.getByLabelText('Size', { exact: false, selector: 'input' })).toBeDefined();
    const s = screen.getByLabelText('Jump to step') as HTMLInputElement;
    let found = false;
    for (let i = 1; i <= Number(s.max) && !found; i++) { fireEvent.change(s, { target: { value: String(i) } }); found = !!screen.queryByLabelText('Slot 5: deleted') || !!screen.queryByLabelText(/^Slot \d+: deleted$/); }
    expect(found).toBe(true);
  });
  it('shows errors for bad input', () => {
    render(<HashingPage />);
    type('Operations', 'add 5');
    expect(screen.getByText(/not an operation/)).toBeInTheDocument();
    type('Operations', 'insert 5');
    type('Table size', '99');
    expect(screen.getByText(/table size must be/)).toBeInTheDocument();
  });
});
