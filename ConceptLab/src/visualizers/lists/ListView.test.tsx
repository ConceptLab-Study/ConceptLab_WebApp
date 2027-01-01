import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ListView } from './ListView';

const base = { values: [3, 7, 1], next: [1, 2, null] as (number | null)[], rows: [[0, 1, 2]], rowLabels: ['List'], tone: ['idle', 'idle', 'idle'] as const, ptrs: [{ name: 'head', at: 0 }], summary: 'Linked list: 3, 7, 1' };

describe('ListView', () => {
  it('draws a box per node and an arrow per next pointer, with a text description', () => {
    render(<ListView {...base} />);
    expect(screen.getByRole('img', { name: 'Linked list: 3, 7, 1' })).toBeInTheDocument();
    expect(screen.getAllByTestId('list-node')).toHaveLength(3);
    expect(screen.getAllByTestId('list-arrow').map((a) => [a.getAttribute('data-from'), a.getAttribute('data-to')])).toEqual([['0', '1'], ['1', '2']]);
  });
  it('shows null as a symbol in the pointer cell, and pointer names above their nodes', () => {
    render(<ListView {...base} ptrs={[{ name: 'head', at: 0 }, { name: 'cur', at: 0 }, { name: 'prev', at: null }]} />);
    expect(screen.getByText('∅')).toBeInTheDocument();
    expect(screen.getByText('head / cur')).toBeInTheDocument();
    expect(screen.queryByText('prev')).toBeNull(); // a pointer at null has no node to sit on; the table beside the picture lists it
    expect(screen.getAllByTestId('list-node')[0]).toHaveAttribute('data-pointed', 'true');
    expect(screen.getAllByTestId('list-node')[1]).not.toHaveAttribute('data-pointed');
  });
  it('passes each node tone through, and draws a removed node faded', () => {
    render(<ListView {...base} tone={['idle', 'removed', 'found']} next={[2, 2, null]} />);
    expect(screen.getAllByTestId('list-node').map((n) => n.getAttribute('data-tone'))).toEqual(['idle', 'removed', 'found']);
    const arrows = screen.getAllByTestId('list-arrow');
    expect(arrows).toHaveLength(2);
    expect(arrows[1]).toHaveAttribute('data-removed', 'true');
  });
  it('a reversed list draws backward arrows underneath and a cycle draws one back to its start', () => {
    render(<ListView {...base} next={[null, 0, 1]} />);
    const back = screen.getAllByTestId('list-arrow');
    expect(back.map((a) => [a.getAttribute('data-from'), a.getAttribute('data-to')])).toEqual([['1', '0'], ['2', '1']]);
    for (const a of back) expect(a.querySelector('path')!.getAttribute('d')).toMatch(/Q/); // curved, so it does not run over the node boxes
  });
  it('a node that points at itself still gets an arrow', () => {
    render(<ListView {...base} values={[5]} next={[0]} rows={[[0]]} tone={['idle']} ptrs={[]} />);
    expect(screen.getAllByTestId('list-arrow')).toHaveLength(1);
  });
  it('two rows get their labels, and an arrow can cross between them', () => {
    render(<ListView values={[1, 4, 2]} next={[1, 2, null]} rows={[[0, 1], [2]]} rowLabels={['List A', 'List B']} tone={['idle', 'idle', 'idle']} ptrs={[]} summary="x" />);
    expect(screen.getByText('List A')).toBeInTheDocument();
    expect(screen.getByText('List B')).toBeInTheDocument();
    expect(screen.getAllByTestId('list-arrow')).toHaveLength(2);
  });
  it('an empty list draws no nodes', () => {
    render(<ListView values={[]} next={[]} rows={[[]]} rowLabels={['List']} tone={[]} ptrs={[{ name: 'head', at: null }]} summary="empty" />);
    expect(screen.queryAllByTestId('list-node')).toHaveLength(0);
  });
  it('nodes are laid out left to right in row order, not by id', () => {
    render(<ListView {...base} rows={[[2, 0, 1]]} />);
    const xs = screen.getAllByTestId('list-node').map((n) => Number(n.querySelector('rect')!.getAttribute('x')));
    // elements are rendered in id order; node 2 is leftmost, then 0, then 1
    expect(xs[2]).toBeLessThan(xs[0]);
    expect(xs[0]).toBeLessThan(xs[1]);
  });
});
