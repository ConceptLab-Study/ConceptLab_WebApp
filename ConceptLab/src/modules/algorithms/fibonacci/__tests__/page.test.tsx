import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FibonacciPage } from '../FibonacciPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const nodes = () => [...document.querySelectorAll('[data-testid="call-node"]')].map((e) => e.getAttribute('data-status'));

describe('Fibonacci call tree view', () => {
  it('switches between the stack-and-cells view and a call tree', async () => {
    const user = userEvent.setup();
    render(<FibonacciPage />);
    expect(screen.getByRole('button', { name: 'Stack and cells' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('img', { name: 'Call tree' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Call tree' }));
    expect(screen.getByRole('img', { name: 'Call tree' })).toBeInTheDocument();
    expect(nodes()).toEqual(['active']); // first step: only fib(6) has been called
  });
  it('grows with playback and ends with every call finished', async () => {
    const user = userEvent.setup();
    render(<FibonacciPage />);
    await user.click(screen.getByRole('button', { name: 'Call tree' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(nodes()).toEqual(['waiting', 'active']);
    toEnd();
    expect(nodes()).toHaveLength(25); // fib(6) makes 2*fib(7)-1 = 25 calls
    expect(new Set(nodes())).toEqual(new Set(['done']));
  });
  it('memoization shows reused calls as memo hits', async () => {
    const user = userEvent.setup();
    render(<FibonacciPage />);
    await user.click(screen.getByRole('button', { name: 'Memoization' }));
    await user.click(screen.getByRole('button', { name: 'Call tree' }));
    toEnd();
    expect(nodes()).toContain('hit');
    expect(screen.getByText('answered from memo')).toBeInTheDocument();
  });
  it('the table method has no tree option', async () => {
    const user = userEvent.setup();
    render(<FibonacciPage />);
    await user.click(screen.getByRole('button', { name: 'Table (bottom-up)' }));
    expect(screen.queryByRole('button', { name: 'Call tree' })).toBeNull();
  });
});
