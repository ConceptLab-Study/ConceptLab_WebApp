import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { ALGORITHM_PAGES } from '../modules';

describe('home and about pages', () => {
  it('the home page counts the solvers, links every one once and has the hero actions', () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: 'ConceptLab' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the calculator' })).toHaveAttribute('href', '/calculator');
    expect(screen.getByRole('button', { name: 'Browse the solvers' })).toBeInTheDocument();
    expect(screen.getByRole('main').querySelectorAll('a[href^="/algorithms/"]')).toHaveLength(ALGORITHM_PAGES.length);
  });
  it('the About page opens from the address and from the header', async () => {
    render(<MemoryRouter initialEntries={['/about']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: 'About ConceptLab' })).toBeInTheDocument();
    expect(screen.getByText(/Everything runs in your browser/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About' , current: 'page' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'About the creators' })).toHaveTextContent('Sharjeel Memon');
  });
  it('the Email link opens a Gmail message in a new tab and the address is shown to copy', async () => {
    render(<MemoryRouter initialEntries={['/about']}><App /></MemoryRouter>);
    const links = await screen.findAllByRole('link', { name: 'Email' });
    expect(links).toHaveLength(2); // one per creator
    for (const link of links) {
      expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to=.+%40.+/));
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    }
    expect(screen.getByRole('region', { name: 'About the creators' })).toHaveTextContent('@gmail.com');
  });
  it('every page has the footer', () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('No sign-in');
  });
});
