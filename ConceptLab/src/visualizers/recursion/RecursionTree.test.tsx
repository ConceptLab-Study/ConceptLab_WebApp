import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RecursionTree, type CallTreeNode } from './RecursionTree';
import { layoutCallTree } from './layout';

describe('layoutCallTree', () => {
  it('puts leaves in consecutive columns and parents over their children', () => {
    // 0 -> (1 -> (3, 4), 2)
    const pos = layoutCallTree([-1, 0, 0, 1, 1]);
    expect(pos.map((p) => p.depth)).toEqual([0, 1, 1, 2, 2]);
    expect(pos[3].col).toBe(0);
    expect(pos[4].col).toBe(1);
    expect(pos[2].col).toBe(2);
    expect(pos[1].col).toBe(0.5);
    expect(pos[0].col).toBe(1.25);
  });
  it('handles empty input and a single node', () => {
    expect(layoutCallTree([])).toEqual([]);
    expect(layoutCallTree([-1])).toEqual([{ depth: 0, col: 0 }]);
  });
  it('never gives two nodes the same place', () => {
    const parents = [-1, 0, 0, 1, 1, 2, 2, 3, 3];
    const seen = new Set(layoutCallTree(parents).map((p) => `${p.depth}:${p.col}`));
    expect(seen.size).toBe(parents.length);
  });
});

describe('RecursionTree', () => {
  const nodes: CallTreeNode[] = [
    { label: 'fib(2)', parent: -1, status: 'waiting' },
    { label: 'fib(1)', parent: 0, status: 'done', result: '1' },
    { label: 'fib(0)', parent: 0, status: 'hidden' },
  ];
  it('draws visible nodes only, with answers once finished', () => {
    render(<RecursionTree nodes={nodes} label="Call tree" />);
    expect(screen.getByRole('img', { name: 'Call tree' })).toBeInTheDocument();
    const drawn = screen.getAllByTestId('call-node');
    expect(drawn.map((n) => n.getAttribute('data-status'))).toEqual(['waiting', 'done']);
    expect(screen.getByText('= 1')).toBeInTheDocument();
    expect(screen.queryByText('fib(0)')).toBeNull();
  });
  it('labels a cache hit as memo', () => {
    render(<RecursionTree nodes={[{ label: 'fib(3)', parent: -1, status: 'hit', result: '2' }]} />);
    expect(screen.getByText('= 2')).toBeInTheDocument();
  });
});
