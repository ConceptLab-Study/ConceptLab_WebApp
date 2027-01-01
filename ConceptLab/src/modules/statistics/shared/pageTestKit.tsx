import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** The same four checks for every statistics page: it opens, an example works, playback ends, bad input is explained. */
export function pageTests(name: string, Page: ComponentType, spec: { title: string; firstAnswer: RegExp; example: string; exampleAnswer: RegExp; badField: string; badValue: string }) {
  describe(`${name} page`, () => {
    it('opens with the picture, the answer and the C++ code', () => {
      render(<Page />);
      expect(screen.getByRole('heading', { level: 1, name: spec.title })).toBeInTheDocument();
      expect(within(screen.getByLabelText('Answer')).getByText(spec.firstAnswer)).toBeInTheDocument();
      expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    });
    it('plays to the last step and the results table fills in', () => {
      render(<Page />);
      const s = screen.getByLabelText('Jump to step') as HTMLInputElement;
      const before = screen.queryAllByTestId('stat-result').length;
      fireEvent.change(s, { target: { value: s.max } });
      expect(screen.getAllByTestId('stat-result').length).toBeGreaterThanOrEqual(Math.max(1, before));
    });
    it('an example changes the answer', async () => {
      const user = userEvent.setup();
      render(<Page />);
      await user.click(screen.getByRole('button', { name: spec.example }));
      expect(within(screen.getByLabelText('Answer')).getByText(spec.exampleAnswer)).toBeInTheDocument();
    });
    it('explains bad input', () => {
      render(<Page />);
      fireEvent.change(screen.getByLabelText(spec.badField, { selector: 'input,textarea' }), { target: { value: spec.badValue } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });
}
