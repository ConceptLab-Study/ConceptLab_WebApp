import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { searchPages } from './SearchDialog';
import { ALGORITHM_PAGES } from '../modules';

describe('search', () => {
  it('matches words in title, group and description; empty shows all', () => {
    expect(searchPages('').length).toBe(ALGORITHM_PAGES.length + 2);
    expect(searchPages('dijkstra').map((h) => h.path).sort()).toEqual(['/algorithms/graph-methods', '/algorithms/graphs']);
    expect(searchPages('BAYES').length).toBeGreaterThan(1);
    expect(searchPages('calculator').some((h) => h.path === '/calculator')).toBe(true);
    expect(searchPages('zzzz')).toEqual([]);
  });
  it('opens from the home page button and the header, and closes on Escape', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Browse the solvers' }));
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search the solvers' }), 'sorting');
    expect(screen.getByRole('list', { name: 'Search results' }).querySelectorAll('a').length).toBeGreaterThan(0);
  });
});
