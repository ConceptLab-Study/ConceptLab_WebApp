import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TreeMethodsPage, TreeProblemsPage } from '../TreeMethodsPage';
import { TREE_PROBLEMS, TREE_PROBLEM_IDS } from '../solver2';
import { TREE_METHOD_IDS, TREE_METHODS } from '../solver';

describe('More trees page', () => {
  it('opens on BST to AVL with a drawn tree and an answer', () => {
    render(<TreeMethodsPage />);
    expect(screen.getByRole('heading', { name: 'More trees' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('height 7 → 3');
    expect(screen.getAllByTestId('tree-node').length).toBe(7);
  });
  it('every method can be picked and answers its first example', async () => {
    const u = userEvent.setup();
    render(<TreeMethodsPage />);
    for (const id of TREE_METHOD_IDS) {
      await u.click(screen.getByRole('button', { name: TREE_METHODS[id].name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains bad input in plain words', async () => {
    const u = userEvent.setup();
    render(<TreeMethodsPage />);
    const f = screen.getByLabelText(/^Insertion order/);
    await u.clear(f);
    await u.type(f, '3 3');
    expect(screen.getByRole('alert')).toHaveTextContent(/appears twice/);
  });
});

describe('Red-black trees, B-trees and tree problems page', () => {
  it('opens on red-black insert with a red first node', () => {
    render(<TreeProblemsPage />);
    expect(screen.getByRole('heading', { name: 'Red-black trees, B-trees and tree problems' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('Red-black tree');
    expect(screen.getAllByTestId('tree-node').some((n) => n.getAttribute('data-tone') === 'red')).toBe(true);
  });
  it('every method can be picked and answers its first example', async () => {
    const u = userEvent.setup();
    render(<TreeProblemsPage />);
    for (const id of TREE_PROBLEM_IDS) {
      await u.click(screen.getByRole('button', { name: TREE_PROBLEMS[id].name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains a tree typed wrongly', async () => {
    const u = userEvent.setup();
    render(<TreeProblemsPage />);
    await u.click(screen.getByRole('button', { name: TREE_PROBLEMS['bst-valid'].name }));
    const f = screen.getByLabelText(/^Tree/);
    await u.clear(f);
    await u.type(f, '1 - - 5');
    expect(screen.getByRole('alert')).toHaveTextContent(/no parent/);
  });
});
