import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PracticePage } from './PracticePage';
import { ReorderPage } from './ReorderPage';
import { GraphingPage } from '../math/graphing/GraphingPage';
import { makeQuestions } from './questions';

describe('Reorder page', () => {
  it('a shuffled board is not solved, moving lines can solve it, and the result is explained', async () => {
    const u = userEvent.setup();
    render(<ReorderPage />);
    await u.click(screen.getByRole('button', { name: 'Check my order' }));
    expect(screen.getByRole('status')).toHaveTextContent(/of 5 lines are in the right place/);
    // solve by bubble-moving: repeatedly fix position by position
    const want = ['Start the total at 0.', 'Go through every position of the list, one at a time.', 'Add the number at this position to the total.', 'The loop ends here.', 'Give the total back.'];
    for (let pos = 0; pos < want.length; pos++) {
      for (let guard = 0; guard < 10; guard++) {
        const items = within(screen.getByRole('list', { name: 'Lines in your order' })).getAllByRole('listitem');
        const at = items.findIndex((li, k) => k >= pos && li.textContent?.includes(want[pos]));
        if (at <= pos) break;
        await u.click(screen.getByRole('button', { name: `Move line ${at + 1} up` }));
      }
    }
    await u.click(screen.getByRole('button', { name: 'Check my order' }));
    expect(screen.getByRole('status')).toHaveTextContent('Correct. Every line is in the right place.');
    expect(screen.getByRole('region', { name: 'Watch your program run' })).toBeInTheDocument();
  });
  it('decoy level lets a line be left out and put back', async () => {
    const u = userEvent.setup();
    render(<ReorderPage />);
    await u.click(screen.getByRole('button', { name: 'Real lines and decoys' }));
    await u.click(screen.getAllByRole('button', { name: /^Leave out line/ })[0]);
    expect(screen.getByRole('group', { name: 'Left out' })).toHaveTextContent('Left out (1)');
    await u.click(screen.getByRole('button', { name: /^Put back/ }));
    expect(screen.getByRole('group', { name: 'Left out' })).toHaveTextContent('Left out (0)');
  });
});

describe('Practice page', () => {
  it('next-line: a wrong answer is explained and the score is shown at the end', async () => {
    const u = userEvent.setup();
    render(<PracticePage />);
    const qs = makeQuestions('next', 'any', 1, 8);
    for (let i = 0; i < 8; i++) {
      const group = screen.getByRole('radiogroup', { name: 'Choose the next line' });
      const right = qs[i].options.find((o) => o.line === qs[i].answerLine)!.text;
      const labels = within(group).getAllByRole('radio');
      const target = labels.find((r) => r.parentElement?.textContent?.trim() === right)!;
      await u.click(i % 2 === 0 ? target : labels.find((r) => r !== target)!);
      await u.click(screen.getByRole('button', { name: 'Check' }));
      expect(screen.getByRole('status')).toHaveTextContent(i % 2 === 0 ? 'Correct.' : 'Not quite.');
      await u.click(screen.getByRole('button', { name: i === 7 ? 'See my score' : 'Next question' }));
    }
    expect(screen.getByRole('heading', { name: 'You scored 4 out of 8' })).toBeInTheDocument();
    expect(screen.getAllByText(/You answered:/)).toHaveLength(4);
  });
  it('value: asks for a number and rejects text', async () => {
    const u = userEvent.setup();
    render(<PracticePage />);
    await u.click(screen.getByRole('button', { name: 'What value will it have?' }));
    await u.type(screen.getByLabelText('Your answer'), 'banana');
    await u.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('Graphing page', () => {
  it('shows the roots of the first example and reports an unreadable formula', async () => {
    const u = userEvent.setup();
    render(<GraphingPage />);
    const table = screen.getByRole('region', { name: 'Special points' });
    expect(table).toHaveTextContent('-2');
    await u.clear(screen.getByLabelText('Formula f3'));
    await u.type(screen.getByLabelText('Formula f3'), '2x +');
    expect(screen.getByRole('alert')).toHaveTextContent(/f3/);
    await u.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByLabelText('x from')).toHaveValue('-3.6');
  });
});
