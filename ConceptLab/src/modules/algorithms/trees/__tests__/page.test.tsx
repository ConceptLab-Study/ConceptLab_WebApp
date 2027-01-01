import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TreesPage } from '../TreesPage';
import { ALGORITHMS, ALGORITHM_IDS } from '../solver';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));
const pick = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name }));
const nodes = () => [...document.querySelectorAll('[data-testid="tree-node"]')];
const toneOf = (value: number) => nodes().find((n) => n.getAttribute('data-value') === String(value))?.getAttribute('data-tone');

describe('trees page', () => {
  it('opens on In-order with the textbook tree, the answer, the drawing and the C++ code', () => {
    render(<TreesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Trees' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In-order' })).toHaveAttribute('aria-pressed', 'true');
    expect(answer().getByText('In-order: 1, 3, 4, 6, 7, 8, 10, 13, 14')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Binary tree with 9 nodes, root 8: 8 has left child 3 and right child 10/ })).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')).not.toBeNull();
  });

  it('every algorithm renders, highlights a line and plays to the end', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    for (const id of ALGORITHM_IDS) {
      await pick(user, ALGORITHMS[id].name);
      expect(screen.getByRole('button', { name: ALGORITHMS[id].name })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByRole('alert')).toBeNull();
      expect(document.querySelector('[aria-current="step"]')).not.toBeNull();
      toEnd();
      const total = /of (\d+)/.exec(screen.getByText(/^Step \d+ of /).textContent!)![1];
      expect(screen.getByText(`Step ${total} of ${total}`)).toBeInTheDocument();
    }
  });

  it('shows the textbook answers for each algorithm', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await pick(user, 'Pre-order');
    expect(answer().getByText('Pre-order: 8, 3, 1, 6, 4, 7, 10, 14, 13')).toBeInTheDocument();
    await pick(user, 'Post-order');
    expect(answer().getByText('Post-order: 1, 4, 7, 6, 3, 13, 14, 10, 8')).toBeInTheDocument();
    await pick(user, 'Level order');
    expect(answer().getByText('Level order: 8, 3, 10, 1, 6, 14, 4, 7, 13')).toBeInTheDocument();
    await pick(user, 'BST search');
    expect(answer().getByText('Found 6 after 3 comparisons')).toBeInTheDocument();
    await pick(user, 'BST insert');
    expect(answer().getByText('Tree with 9 nodes and height 4')).toBeInTheDocument();
    await pick(user, 'BST delete');
    expect(answer().getByText('Deleted 6. In-order after: 1, 3, 4, 7, 8, 10, 13, 14')).toBeInTheDocument();
    await pick(user, 'AVL insert');
    expect(answer().getByText(/^AVL tree with 9 nodes, height 4, \d rotations?$/)).toBeInTheDocument();
  });

  it('asks for a value only for search and delete', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    expect(screen.queryByLabelText('Value to find')).toBeNull();
    await pick(user, 'BST search');
    expect(screen.getByLabelText('Value to find')).toBeInTheDocument();
    await pick(user, 'BST delete');
    expect(screen.getByLabelText('Value to delete')).toBeInTheDocument();
    await pick(user, 'AVL insert');
    expect(screen.queryByLabelText('Value to delete')).toBeNull();
  });

  it('explains bad input', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    type('Values', '8 3 8');
    expect(screen.getByRole('alert')).toHaveTextContent('The value 8 appears twice');
    expect(screen.queryByLabelText('Answer')).toBeNull();
    type('Values', '8 3 x');
    expect(screen.getByRole('alert')).toHaveTextContent('"x" is not a whole number');
    type('Values', '8 3 10');
    await pick(user, 'BST search');
    type('Value to find', 'abc');
    expect(screen.getByRole('alert')).toHaveTextContent('The value must be a whole number');
    type('Value to find', '9');
    expect(answer().getByText('9 is not in the tree (2 comparisons)')).toBeInTheDocument();
  });

  it('an empty tree works', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await user.click(screen.getByRole('button', { name: 'Empty tree' }));
    expect(answer().getByText('In-order: empty tree')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Binary tree: empty' })).toBeInTheDocument();
    await pick(user, 'BST delete');
    expect(answer().getByText('5 is not in the tree. The tree is unchanged')).toBeInTheDocument();
  });

  it('in-order output grows as the traversal runs, and the nodes turn teal when visited', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    expect(screen.getByText('nothing yet')).toBeInTheDocument();
    toEnd();
    expect(within(screen.getByRole('list', { name: 'Output' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['1', '3', '4', '6', '7', '8', '10', '13', '14']);
    expect(nodes().every((n) => n.getAttribute('data-tone') === 'visited')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(nodes().every((n) => n.getAttribute('data-tone') === 'idle')).toBe(true);
  });

  it('level order shows the queue', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await pick(user, 'Level order');
    const next = screen.getByRole('button', { name: 'Next step' });
    for (let i = 0; i < 2; i++) await user.click(next);
    expect(screen.getByTestId('action')).toHaveTextContent('Put the root (8) in the queue');
    expect(within(screen.getByRole('list', { name: 'Queue (front first)' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['8']);
  });

  it('AVL: a double rotation example ends balanced with the rotations counted', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await pick(user, 'AVL insert');
    await user.click(screen.getByRole('button', { name: 'Double rotation' }));
    toEnd();
    expect(answer().getByText('AVL tree with 3 nodes, height 2, 2 rotations')).toBeInTheDocument();
    expect(screen.getByText('Rotations').nextElementSibling).toHaveTextContent('2');
    expect(screen.getByText('h2 b0')).toBeInTheDocument();
  });

  it('AVL: shows the out-of-balance node in orange before rotating', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await pick(user, 'AVL insert');
    await user.click(screen.getByRole('button', { name: 'Double rotation' }));
    const next = screen.getByRole('button', { name: 'Next step' });
    let seen = false;
    for (let i = 0; i < 40 && !next.hasAttribute('disabled'); i++) {
      await user.click(next);
      if (toneOf(30) === 'unbalanced') seen = true;
    }
    expect(seen).toBe(true);
  });

  it('delete marks the node before removing it, and the tree shrinks by one', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await pick(user, 'BST delete');
    type('Value to delete', '14');
    const next = screen.getByRole('button', { name: 'Next step' });
    let marked = false;
    for (let i = 0; i < 40 && !next.hasAttribute('disabled'); i++) {
      await user.click(next);
      if (toneOf(14) === 'removed') marked = true;
    }
    expect(marked).toBe(true);
    expect(nodes()).toHaveLength(8);
  });

  it('play and pause work', async () => {
    const user = userEvent.setup();
    render(<TreesPage />);
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});
