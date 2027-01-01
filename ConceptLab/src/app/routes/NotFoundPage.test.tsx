import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';

describe('page not found', () => {
  it('is friendly, says which address was missing and offers a way on', async () => {
    render(<MemoryRouter initialEntries={['/algorithms/nothing-here']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'That page is not here' })).toBeInTheDocument();
    expect(screen.getByText('/algorithms/nothing-here')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search for it' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
    expect(document.title).toBe('Page not found | ConceptLab');
  });
});
