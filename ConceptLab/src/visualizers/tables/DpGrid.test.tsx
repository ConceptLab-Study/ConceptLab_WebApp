import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DpGrid } from './DpGrid';

describe('DpGrid', () => {
  it('draws headings, values, infinity and the four cell states', () => {
    render(<DpGrid rowLabels={['', 'a']} colLabels={['', 'b', 'c']} grid={[[0, 0, 0], [0, 1, Infinity]]} cell={[1, 1]} deps={[[0, 0]]} path={[[1, 2]]} />);
    expect(screen.getByRole('table', { name: 'DP table' })).toBeInTheDocument();
    const states = screen.getAllByTestId('dp-cell').map((c) => c.getAttribute('data-state'));
    expect(states).toEqual(['source', 'filled', 'filled', 'filled', 'current', 'path']);
    expect(screen.getByText('∞')).toBeInTheDocument();
  });
  it('leaves unfilled cells empty', () => {
    render(<DpGrid rowLabels={['x']} colLabels={['0']} grid={[[null]]} cell={null} deps={[]} path={[]} />);
    expect(screen.getByTestId('dp-cell')).toHaveAttribute('data-state', 'empty');
    expect(screen.getByLabelText('x, 0: empty')).toBeInTheDocument();
  });
});
