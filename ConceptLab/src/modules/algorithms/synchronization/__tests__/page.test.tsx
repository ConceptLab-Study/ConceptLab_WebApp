import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SynchronizationPage } from '../SynchronizationPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));

describe('Synchronization page', () => {
  it('opens with the producer and consumer, the buffer, the semaphores and the C++ code', () => {
    render(<SynchronizationPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Synchronization' })).toBeInTheDocument();
    expect(screen.getAllByTestId('sync-thread')).toHaveLength(2);
    expect(screen.getAllByTestId('buffer-slot')).toHaveLength(3);
    expect(screen.getAllByTestId('sync-sem')).toHaveLength(3);
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
  });
  it('the producer ends up blocked on empty when the buffer is full', () => {
    render(<SynchronizationPage />);
    const s = screen.getByLabelText('Jump to step') as HTMLInputElement;
    fireEvent.change(s, { target: { value: '16' } });
    expect(screen.getByText('blocked on empty')).toBeInTheDocument();
  });
  it('the deadlock example says so and ends with every philosopher blocked', async () => {
    const user = userEvent.setup();
    render(<SynchronizationPage />);
    await user.click(screen.getByRole('button', { name: 'Deadlock' }));
    expect(answer().getByText(/Deadlock: every thread is blocked/)).toBeInTheDocument();
    toEnd();
    expect(screen.getAllByText(/blocked on fork/)).toHaveLength(5);
    expect(screen.getAllByTestId('sync-thread')).toHaveLength(5);
  });
  it('ordered forks do not deadlock on the same schedule', async () => {
    const user = userEvent.setup();
    render(<SynchronizationPage />);
    await user.click(screen.getByRole('button', { name: 'Same schedule, ordered' }));
    expect(answer().getByText(/No deadlock/)).toBeInTheDocument();
  });
  it('explains a bad schedule', () => {
    render(<SynchronizationPage />);
    type('Schedule', 'P X');
    expect(screen.getByText(/not a thread/)).toBeInTheDocument();
  });
});
