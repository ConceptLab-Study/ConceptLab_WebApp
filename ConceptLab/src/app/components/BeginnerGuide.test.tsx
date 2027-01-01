import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { ALGORITHM_PAGES } from '../modules';
import { GUIDES } from '../beginnerGuides';

describe('beginner guides', () => {
  it('every solver page has a complete guide and no guide is orphaned', () => {
    for (const p of ALGORITHM_PAGES) {
      const g = GUIDES[p.path];
      expect(g, p.path).toBeDefined();
      expect(g.goal.length, p.path).toBeGreaterThan(30);
      expect(g.picture.length, p.path).toBeGreaterThan(20);
      expect(g.words.length, p.path).toBeGreaterThanOrEqual(3);
      expect(g.watch.length, p.path).toBeGreaterThan(20);
      expect(g.tryThis.length, p.path).toBeGreaterThan(20);
    }
    for (const k of Object.keys(GUIDES)) expect(ALGORITHM_PAGES.some((p) => p.path === k), k).toBe(true);
  });
  it('shows a collapsed guide bar on a page and opens it on click', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/algorithms/binary-search']}><App /></MemoryRouter>);
    const bar = await screen.findByText('New to this? Read the plain-English guide');
    expect(bar.closest('details')).not.toHaveAttribute('open');
    await user.click(bar);
    expect(screen.getByRole('region', { name: 'Beginner guide' })).toHaveTextContent('Guessing a number from 1 to 100');
  });
  it('the home page has no guide bar', () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.queryByText('New to this? Read the plain-English guide')).toBeNull();
  });
});
