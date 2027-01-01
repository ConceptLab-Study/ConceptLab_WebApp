import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ListMethodsPage } from '../ListMethodsPage';
import { LIST_METHOD_IDS, LIST_METHODS } from '../solver';

describe('More linked lists page', () => {
  it('opens on remove-nth-from-end with an answer and a drawn list', () => {
    render(<ListMethodsPage />);
    expect(screen.getByRole('heading', { name: 'More linked lists' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('Removed 4. List: 1, 2, 3, 5');
    expect(screen.getAllByTestId('list-node').length).toBe(5);
  });
  it('every topic can be picked and answers its first example', async () => {
    const u = userEvent.setup();
    render(<ListMethodsPage />);
    for (const id of LIST_METHOD_IDS) {
      await u.click(screen.getByRole('button', { name: LIST_METHODS[id].name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains bad input in plain words', async () => {
    const u = userEvent.setup();
    render(<ListMethodsPage />);
    const n = screen.getByLabelText(/^n/);
    await u.clear(n);
    await u.type(n, '9');
    expect(screen.getByRole('alert')).toHaveTextContent(/from 1 to 5/);
  });
});
