import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TreeView } from './TreeView';

// 8 at the root, 3 on the left, 10 on the right
const base = { values: [8, 3, 10], left: [1, null, null] as (number | null)[], right: [2, null, null] as (number | null)[], h: [2, 1, 1], root: 0, tone: ['idle', 'idle', 'idle'] as const, current: null, showHeights: false, summary: 'Tree: 8 with children 3 and 10' };
const node = (value: number) => screen.getAllByTestId('tree-node').find((n) => n.getAttribute('data-value') === String(value))!;
const at = (value: number, attr: 'cx' | 'cy') => Number(node(value).querySelector('circle')!.getAttribute(attr));

describe('TreeView', () => {
  it('draws a circle per reachable node and a line per child link, with a text description', () => {
    render(<TreeView {...base} />);
    expect(screen.getByRole('img', { name: 'Tree: 8 with children 3 and 10' })).toBeInTheDocument();
    expect(screen.getAllByTestId('tree-node')).toHaveLength(3);
    expect(screen.getAllByTestId('tree-edge').map((e) => [e.getAttribute('data-from'), e.getAttribute('data-to')])).toEqual([['0', '1'], ['0', '2']]);
  });
  it('puts the left child left of its parent and the right child right of it, one level down', () => {
    render(<TreeView {...base} />);
    expect(at(3, 'cx')).toBeLessThan(at(8, 'cx'));
    expect(at(8, 'cx')).toBeLessThan(at(10, 'cx'));
    expect(at(3, 'cy')).toBeGreaterThan(at(8, 'cy'));
    expect(at(3, 'cy')).toBe(at(10, 'cy'));
  });
  it('places nodes by in-order position so nothing overlaps, even in a straight line', () => {
    const n = 6;
    render(<TreeView values={[1, 2, 3, 4, 5, 6]} left={Array(n).fill(null)} right={[1, 2, 3, 4, 5, null]} h={Array(n).fill(1)} root={0} tone={Array(n).fill('idle')} current={null} showHeights={false} summary="line" />);
    const pts = [1, 2, 3, 4, 5, 6].map((v) => [at(v, 'cx'), at(v, 'cy')]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])).toBeGreaterThan(34);
  });
  it('does not draw nodes that are not linked to the root yet', () => {
    render(<TreeView {...base} left={[null, null, null]} right={[null, null, null]} />);
    expect(screen.getAllByTestId('tree-node')).toHaveLength(1);
    expect(screen.queryAllByTestId('tree-edge')).toHaveLength(0);
  });
  it('marks the current node and passes tones through', () => {
    render(<TreeView {...base} tone={['visited', 'found', 'removed']} current={1} />);
    expect([8, 3, 10].map((v) => node(v).getAttribute('data-tone'))).toEqual(['visited', 'found', 'removed']);
    expect([8, 3, 10].map((v) => node(v).getAttribute('data-current'))).toEqual([null, 'true', null]);
  });
  it('shows height and balance under each node only for AVL, flagging a balance outside -1 to 1', () => {
    const { rerender } = render(<TreeView {...base} />);
    expect(screen.queryByText(/^h\d/)).toBeNull();
    rerender(<TreeView {...base} showHeights h={[2, 1, 1]} />);
    expect(screen.getByText('h2 b0')).toBeInTheDocument();
    rerender(<TreeView {...base} showHeights left={[1, null, null]} right={[null, null, null]} h={[2, 1, 1]} />);
    expect(screen.getByText('h2 b+1')).toBeInTheDocument();
    rerender(<TreeView values={[1, 2, 3]} left={[null, null, null]} right={[1, 2, null]} h={[3, 2, 1]} root={0} tone={['idle', 'idle', 'idle']} current={null} showHeights summary="s" />);
    expect(screen.getByText('h3 b-2')).toHaveAttribute('font-weight', '700');
  });
  it('an empty tree draws nothing and a broken (cyclic) tree does not hang', () => {
    const { unmount } = render(<TreeView {...base} root={null} />);
    expect(screen.queryAllByTestId('tree-node')).toHaveLength(0);
    unmount();
    render(<TreeView {...base} left={[1, 0, null]} right={[null, null, null]} />);
    expect(screen.getAllByTestId('tree-node').length).toBeGreaterThan(0);
  });
});
