import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BankersPage } from '../BankersPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));

describe("Banker's algorithm page", () => {
  it('opens with the textbook state, the table, the answer and the C++ code', () => {
    render(<BankersPage />);
    expect(screen.getByRole('heading', { level: 1, name: "Banker's algorithm" })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: "Banker's table" })).toBeInTheDocument();
    expect(screen.getAllByTestId('banker-row')).toHaveLength(5);
    expect(answer().getByText('Safe state. Safe sequence: P1 → P3 → P4 → P0 → P2')).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
  });
  it('work grows as processes finish and ends with everyone finished', () => {
    render(<BankersPage />);
    expect(screen.getByLabelText('Work')).toHaveTextContent('(3, 3, 2)');
    toEnd();
    expect(screen.getByLabelText('Work')).toHaveTextContent('(10, 5, 7)');
    expect(document.querySelectorAll('[data-testid="banker-row"][data-state="finished"]')).toHaveLength(5);
    expect(screen.getByText('Safe', { exact: true })).toBeInTheDocument();
  });
  it('the unsafe example says so', async () => {
    const user = userEvent.setup();
    render(<BankersPage />);
    await user.click(screen.getByRole('button', { name: 'Nothing free: unsafe' }));
    expect(answer().getByText(/^Unsafe state/)).toBeInTheDocument();
  });
  it('request mode: granted, unsafe request denied, and the request fields appear only there', async () => {
    const user = userEvent.setup();
    render(<BankersPage />);
    expect(screen.queryByLabelText('Process', { selector: 'input' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Resource request' }));
    expect(answer().getByText(/granted/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Free but unsafe' }));
    expect(answer().getByText(/denied/)).toBeInTheDocument();
    toEnd();
    expect(screen.getByText('Denied', { exact: true })).toBeInTheDocument();
  });
  it('shows errors for bad input', () => {
    render(<BankersPage />);
    type('Max', '1 2 3');
    expect(screen.getByText(/rows/)).toBeInTheDocument();
    type('Available', 'x');
    expect(screen.getByText(/not a number/)).toBeInTheDocument();
  });
});
