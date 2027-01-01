import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MoreBasicsPage } from '../MoreBasicsPage';
import { MORE_IDS, MORE_METHODS } from '../solver';

describe('More basics page', () => {
  it('opens on the deque with an answer', () => {
    render(<MoreBasicsPage />);
    expect(screen.getByRole('heading', { name: 'More basics' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('Final deque');
  });
  it('every tool can be picked and answers its first example', async () => {
    const u = userEvent.setup();
    render(<MoreBasicsPage />);
    for (const id of MORE_IDS) {
      await u.click(screen.getByRole('button', { name: MORE_METHODS[id].name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains bad input in plain words', async () => {
    const u = userEvent.setup();
    render(<MoreBasicsPage />);
    const f = screen.getByLabelText(/^Commands/);
    await u.clear(f);
    await u.type(f, 'jump 3');
    expect(screen.getByRole('alert')).toHaveTextContent(/not known/);
  });
});
