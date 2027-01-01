import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../../app/App';

const open = () => render(<MemoryRouter initialEntries={['/compare']}><App /></MemoryRouter>);

describe('Compare page', () => {
  it('shows two lanes driven by one playback bar, and finishes with a verdict', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Compare two algorithms' }, { timeout: 8000 });
    const a = screen.getByRole('region', { name: 'A: Bubble sort' }), b = screen.getByRole('region', { name: 'B: Merge sort' });
    expect(screen.getAllByRole('button', { name: /^Next step/ })).toHaveLength(1);
    expect(within(a).getByText('Comparisons').nextSibling).toHaveTextContent('0');
    await user.click(screen.getByRole('button', { name: /^Next step/ }));
    await user.click(screen.getByRole('button', { name: /^Next step/ }));
    expect(within(a).getByText('Comparisons').nextSibling).not.toHaveTextContent(/^0$/);
    expect(within(b).getByText('Comparisons')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Verdict' })).toHaveTextContent(/came out ahead|came out level/);
  });
  it('switches to searching and checks the number to find', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Compare two algorithms' }, { timeout: 8000 });
    await user.selectOptions(screen.getByLabelText('Problem'), 'searching');
    expect(screen.getByRole('region', { name: 'B: Binary search' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Verdict' })).toHaveTextContent(/Binary search came out ahead/);
    await user.clear(screen.getByLabelText('Number to find'));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the number to search for');
  });
  it('is reachable from the header and rejects a bad list', async () => {
    const user = userEvent.setup();
    open();
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Compare' })).toHaveAttribute('href', '/compare');
    await screen.findByRole('heading', { name: 'Compare two algorithms' }, { timeout: 8000 });
    await user.clear(screen.getByLabelText(/List to sort/));
    await user.type(screen.getByLabelText(/List to sort/), '1, x, 3');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
  it('A and B are always two different algorithms: picking the same one moves the other', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Compare two algorithms' }, { timeout: 8000 });
    await user.selectOptions(screen.getByLabelText('Algorithm B'), 'bubble');
    expect(screen.getByLabelText('Algorithm A')).not.toHaveValue('bubble');
    await user.selectOptions(screen.getByLabelText('Algorithm A'), 'bubble');
    expect(screen.getByLabelText('Algorithm B')).not.toHaveValue('bubble');
    expect(screen.getByRole('region', { name: /^A: Bubble sort/ })).toBeInTheDocument();
    expect(screen.queryByRole('note')).toBeNull();
  });
  it('every problem type renders both sides, a verdict and one playback bar, and steps through to the end', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Compare two algorithms' }, { timeout: 8000 });
    const options = within(screen.getByLabelText('Problem')).getAllByRole('option').map((o) => (o as HTMLOptionElement).value);
    expect(options).toEqual(['sorting', 'searching', 'pages', 'disk', 'cpu', 'memory', 'strings', 'graph-search', 'graph-path', 'graph-mst', 'hashing', 'trees', 'knapsack', 'fibonacci']);
    for (const id of options) {
      await user.selectOptions(screen.getByLabelText('Problem'), id);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getAllByRole('region', { name: /^[AB]: / })).toHaveLength(2);
      expect(screen.getByRole('region', { name: 'Verdict' })).toHaveTextContent(/came out (ahead|level)/);
      expect(screen.getAllByRole('group', { name: 'Playback controls' })).toHaveLength(1);
      await user.click(screen.getByRole('button', { name: 'Next step' }));
    }
  });
  it('page replacement shows a table of frames and a bad frame count is explained', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('heading', { name: 'Compare two algorithms' }, { timeout: 8000 });
    await user.selectOptions(screen.getByLabelText('Problem'), 'pages');
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getAllByRole('table').length).toBeGreaterThanOrEqual(2);
    await user.clear(screen.getByLabelText('Frames'));
    await user.type(screen.getByLabelText('Frames'), '0');
    expect(screen.getByRole('alert')).toHaveTextContent('Frames must be a whole number');
  });
});
