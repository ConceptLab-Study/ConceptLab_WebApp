import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { StringMethodsPage } from '../StringMethodsPage';
import { STRING_METHOD_IDS, STRING_METHODS } from '../solver';

describe('More string tools page', () => {
  it('opens on the naive scan and shows the answer', () => {
    render(<StringMethodsPage />);
    expect(screen.getByRole('heading', { name: 'More string tools' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('index 0, 7');
  });
  it('every tool can be picked and answers its first example', async () => {
    const u = userEvent.setup();
    render(<StringMethodsPage />);
    for (const id of STRING_METHOD_IDS) {
      await u.click(screen.getByRole('button', { name: STRING_METHODS[id].name }));
      expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(10);
      expect(screen.queryByRole('alert')).toBeNull();
    }
  });
  it('explains bad input in plain words', async () => {
    const u = userEvent.setup();
    render(<StringMethodsPage />);
    await u.click(screen.getByRole('button', { name: 'Trie' }));
    const words = screen.getByLabelText(/^Words/);
    await u.clear(words);
    await u.type(words, 'Apple');
    expect(screen.getByRole('alert')).toHaveTextContent(/a to z/);
  });
});
