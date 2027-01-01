import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GraphView } from './GraphView';

const base = {
  names: ['A', 'B', 'C'],
  edges: [{ from: 0, to: 1, w: 4 }, { from: 1, to: 2, w: -2 }],
  nodeTone: ['current', 'frontier', 'unseen'] as const,
  edgeTone: ['tree', 'idle'] as const,
  currentEdge: null,
};

describe('GraphView', () => {
  it('describes the whole graph for screen readers', () => {
    render(<GraphView {...base} directed={false} showWeights />);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Graph with 3 vertices and 2 edges: A–B (4), B–C (-2)');
  });
  it('leaves weights out when the algorithm ignores them, and says → for directed edges', () => {
    render(<GraphView {...base} directed showWeights={false} />);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Graph with 3 vertices and 2 edges: A→B, B→C');
    expect(screen.queryByText('4')).toBeNull();
  });
  it('shows weights, vertex names and the little labels', () => {
    render(<GraphView {...base} directed={false} showWeights labels={['0', '∞', '']} />);
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('-2')).toBeInTheDocument();
    ['A', 'B', 'C', '0', '∞'].forEach((t) => expect(screen.getByText(t)).toBeInTheDocument());
  });
  it('passes the tone of each vertex and edge through', () => {
    render(<GraphView {...base} directed={false} showWeights />);
    expect([...document.querySelectorAll('[data-testid="vertex"]')].map((e) => e.getAttribute('data-tone'))).toEqual(['current', 'frontier', 'unseen']);
    expect([...document.querySelectorAll('[data-testid="edge"]')].map((e) => e.getAttribute('data-tone'))).toEqual(['tree', 'idle']);
  });
  it('draws an arrowhead on every edge only when directed', () => {
    const { container, rerender } = render(<GraphView {...base} directed={false} showWeights />);
    expect(container.querySelectorAll('polygon')).toHaveLength(0);
    rerender(<GraphView {...base} directed showWeights />);
    expect(container.querySelectorAll('polygon')).toHaveLength(2);
  });
  it('highlights the edge being looked at with an extra thick line', () => {
    const { container, rerender } = render(<GraphView {...base} directed={false} showWeights currentEdge={null} />);
    const lines = container.querySelectorAll('line').length;
    rerender(<GraphView {...base} directed={false} showWeights currentEdge={1} />);
    expect(container.querySelectorAll('line').length).toBe(lines + 1);
  });
  it('keeps both directions visible when two directed edges join the same pair', () => {
    const { container } = render(<GraphView {...base} names={['A', 'B']} edges={[{ from: 0, to: 1, w: 1 }, { from: 1, to: 0, w: 2 }]} nodeTone={['unseen', 'unseen']} edgeTone={['idle', 'idle']} directed showWeights />);
    const [a, b] = [...container.querySelectorAll('[data-testid="edge"] line')];
    expect(a.getAttribute('y1')).not.toBe(b.getAttribute('y1'));
  });
  it('puts two vertices side by side, not on top of each other', () => {
    render(<GraphView names={['A', 'B']} edges={[]} directed={false} showWeights={false} nodeTone={['unseen', 'unseen']} edgeTone={[]} currentEdge={null} />);
    const xs = [...document.querySelectorAll('[data-testid="vertex"] circle')].map((c) => Number(c.getAttribute('cx')));
    expect(xs[1] - xs[0]).toBeGreaterThan(100);
  });
  it('handles one vertex and two vertices', () => {
    const { rerender } = render(<GraphView names={['A']} edges={[]} directed={false} showWeights={false} nodeTone={['unseen']} edgeTone={[]} currentEdge={null} />);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Graph with 1 vertices and 0 edges: none');
    rerender(<GraphView names={['A', 'B']} edges={[{ from: 0, to: 1, w: 1 }]} directed={false} showWeights={false} nodeTone={['unseen', 'unseen']} edgeTone={['idle']} currentEdge={null} />);
    expect(document.querySelectorAll('[data-testid="vertex"]')).toHaveLength(2);
  });
});
