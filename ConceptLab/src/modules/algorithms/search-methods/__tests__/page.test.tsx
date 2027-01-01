import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SearchMethodsPage } from '../SearchMethodsPage';
import { METHOD_IDS, METHODS } from '../solver';

describe('More ways to search page', () => {
  it('opens on jump search and shows the answer', () => {
    render(<SearchMethodsPage />);
    expect(screen.getByRole('heading', { name: 'More ways to search' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('45 found at index 7');
  });
  it('every method can be picked and gives an answer on its first example', async () => {
    const u = userEvent.setup();
    render(<SearchMethodsPage />);
    for (const id of METHOD_IDS) {
      await u.click(screen.getByRole('button', { name: METHODS[id].name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(10);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains a bad input in plain words', async () => {
    const u = userEvent.setup();
    render(<SearchMethodsPage />);
    const list = screen.getByLabelText(/Sorted list/);
    await u.clear(list);
    await u.type(list, '5, 1, 3');
    expect(screen.getByRole('alert')).toHaveTextContent(/must be sorted/);
  });
});
