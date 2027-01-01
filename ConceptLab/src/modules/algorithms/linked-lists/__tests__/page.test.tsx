import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LinkedListsPage } from '../LinkedListsPage';
import { ALGORITHMS, ALGORITHM_IDS } from '../solver';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));
const pick = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name }));
const nodes = () => [...document.querySelectorAll('[data-testid="list-node"]')];
const tones = () => nodes().map((n) => n.getAttribute('data-tone'));

describe('linked lists page', () => {
  it('opens on Insert with the example list, the answer, the drawing, the pointer table and the C++ code', () => {
    render(<LinkedListsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Linked lists' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Insert' })).toHaveAttribute('aria-pressed', 'true');
    expect(answer().getByText('List after inserting 5 at position 2: 3 → 7 → 5 → 1 → 9')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Linked list nodes: 3 points to 7; 7 points to 1; 5 points to null; 1 points to 9; 9 points to null/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Pointers' })).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')).not.toBeNull();
  });

  it('every algorithm renders, highlights a line and plays to the end', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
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

  it('shows the right inputs for each algorithm', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    expect(screen.getByLabelText('Value')).toBeInTheDocument();
    expect(screen.getByLabelText('Position')).toBeInTheDocument();
    expect(screen.queryByLabelText('Second list')).toBeNull();
    await pick(user, 'Delete');
    expect(screen.getByLabelText('Value')).toBeInTheDocument();
    expect(screen.queryByLabelText('Position')).toBeNull();
    await pick(user, 'Reverse');
    expect(screen.queryByLabelText('Value')).toBeNull();
    await pick(user, 'Cycle detection');
    expect(screen.getByLabelText('Last node points back to position')).toBeInTheDocument();
    await pick(user, 'Merge sorted lists');
    expect(screen.getByLabelText('Second list')).toBeInTheDocument();
    expect(screen.getByLabelText('First list')).toBeInTheDocument();
  });

  it('answers for each algorithm', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    await pick(user, 'Delete');
    type('Value', '1');
    expect(answer().getByText('Removed the first 1. List after: 3 → 7 → 9')).toBeInTheDocument();
    type('Value', '4');
    expect(answer().getByText('4 is not in the list. The list is unchanged: 3 → 7 → 1 → 9')).toBeInTheDocument();
    await pick(user, 'Reverse');
    expect(answer().getByText('Reversed list: 9 → 1 → 7 → 3')).toBeInTheDocument();
    await pick(user, 'Middle');
    expect(answer().getByText('Middle node: 1 (position 2, the second of the two middle nodes)')).toBeInTheDocument();
    await pick(user, 'Cycle detection');
    expect(answer().getByText('No cycle')).toBeInTheDocument();
    type('Last node points back to position', '1');
    expect(answer().getByText('Cycle found. It starts at position 1 (value 7)')).toBeInTheDocument();
    await pick(user, 'Merge sorted lists');
    type('First list', '1 4 7 9');
    expect(answer().getByText('Merged list: 1 → 2 → 3 → 4 → 7 → 8 → 9 → 10')).toBeInTheDocument();
  });

  it('explains bad input', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    type('List', '3 x');
    expect(screen.getByRole('alert')).toHaveTextContent('List: "x" is not a whole number');
    expect(screen.queryByLabelText('Answer')).toBeNull();
    type('List', '3 7 1 9');
    type('Position', '9');
    expect(screen.getByRole('alert')).toHaveTextContent('The position must be between 0 and 4');
    type('Position', '2');
    expect(screen.queryByRole('alert')).toBeNull();
    await pick(user, 'Merge sorted lists');
    type('First list', '5 1');
    expect(screen.getByRole('alert')).toHaveTextContent('First list must be in ascending order (5 is followed by 1)');
    await pick(user, 'Cycle detection');
    type('List', '1 2 3');
    type('Last node points back to position', '3');
    expect(screen.getByRole('alert')).toHaveTextContent('The cycle position must be between 0 and 2');
  });

  it('example buttons switch to the matching algorithm and fill its inputs', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    await user.click(screen.getByRole('button', { name: 'A list with a cycle' }));
    expect(screen.getByRole('button', { name: 'Cycle detection' })).toHaveAttribute('aria-pressed', 'true');
    expect(answer().getByText('Cycle found. It starts at position 1 (value 2)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reverse' }));
    await user.click(screen.getByRole('button', { name: 'Merge two lists' }));
    expect(screen.getByRole('button', { name: 'Merge sorted lists' })).toHaveAttribute('aria-pressed', 'true');
    expect(answer().getByText('Merged list: 1 → 2 → 3 → 4 → 7 → 8 → 9 → 10')).toBeInTheDocument();
  });

  it('colours nodes from the step: a deleted node is marked, and the new node of an insert starts as new', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(tones()).toContain('new');
    await pick(user, 'Delete');
    type('Value', '1');
    expect(tones().filter((t) => t === 'removed')).toHaveLength(0);
    toEnd();
    expect(tones().filter((t) => t === 'removed')).toHaveLength(1);
  });

  it('the pointer table follows the steps (reverse: prev starts as null, ends at the old last node)', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    await pick(user, 'Reverse');
    const row = (name: string) => within(screen.getByRole('table', { name: 'Pointers' })).getByText(name).closest('tr')!;
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(row('prev')).toHaveTextContent('null');
    toEnd();
    expect(row('head')).toHaveTextContent('9');
  });

  it('steps through the middle search with slow and fast', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    await pick(user, 'Middle');
    const next = screen.getByRole('button', { name: 'Next step' });
    await user.click(next);
    await user.click(next);
    expect(screen.getByTestId('action')).toHaveTextContent('fast starts at the head');
    await user.click(next);
    await user.click(next);
    expect(screen.getByTestId('action')).toHaveTextContent('slow moves one node');
    await user.click(next);
    expect(screen.getByTestId('action')).toHaveTextContent('fast moves two nodes');
    expect(screen.getByText('Pointer moves').nextElementSibling).toHaveTextContent('2');
  });

  it('play and pause work', async () => {
    const user = userEvent.setup();
    render(<LinkedListsPage />);
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});
