import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { readBookmarks } from '../bookmarks';

describe('Save and Share', () => {
  beforeEach(() => localStorage.clear());

  it('saves the page and lists it on the home page', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/algorithms/sorting']}><App /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Save this page' }));
    expect(readBookmarks()).toEqual(['/algorithms/sorting']);
    expect(screen.getByRole('button', { name: 'Remove this page from saved' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('link', { name: 'ConceptLab' }));
    const saved = await screen.findByRole('region', { name: 'Saved pages' });
    expect(saved).toHaveTextContent('Sorting');
  });

  it('builds a link that carries what is typed, and offers print', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/algorithms/binary-search']}><App /></MemoryRouter>);
    await screen.findByRole('main', undefined, { timeout: 8000 });
    await user.click(screen.getByRole('button', { name: 'Share or export' }));
    const link = screen.getByLabelText('Link to this page with your input') as HTMLInputElement;
    expect(link.value).toMatch(/\/algorithms\/binary-search\?s=/);
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument();
  });

  it('has no Save or Share on the home page', () => {
    render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'Save this page' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Share or export' })).toBeNull();
  });
});
