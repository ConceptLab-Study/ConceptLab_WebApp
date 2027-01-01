import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GraphMethodsPage } from '../GraphMethodsPage';
import { GRAPH_METHODS } from '../solver';

describe('More graph algorithms page', () => {
  it('opens on Floyd-Warshall with a drawn graph and a table', () => {
    render(<GraphMethodsPage />);
    expect(screen.getByRole('heading', { name: 'More graph algorithms' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
    expect(screen.getAllByTestId('vertex').length).toBeGreaterThan(2);
  });
  it('every topic opens with an answer and no error', async () => {
    const u = userEvent.setup();
    render(<GraphMethodsPage />);
    for (const m of GRAPH_METHODS) {
      await u.click(screen.getByRole('button', { name: m.name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains a wrong vertex name', async () => {
    const u = userEvent.setup();
    render(<GraphMethodsPage />);
    await u.click(screen.getByRole('button', { name: 'Dijkstra with a priority queue' }));
    const f = screen.getByLabelText(/^Start vertex/);
    await u.clear(f);
    await u.type(f, 'Q');
    expect(screen.getByRole('alert')).toHaveTextContent(/not in the graph/);
  });
});
