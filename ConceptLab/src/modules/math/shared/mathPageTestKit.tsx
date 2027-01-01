import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** Checks every Mathematics page shares: textbook layout, typeset equations, no code or playback, examples, errors. */
export function mathPageTests(name: string, Page: ComponentType, spec: { title: string; firstAnswer: RegExp; example: string; exampleAnswer: RegExp; badField: string; badValue: string }) {
  describe(`${name} page`, () => {
    it('opens as a worked solution: Given, Required, Solution, Answer', () => {
      render(<Page />);
      expect(screen.getByRole('heading', { level: 1, name: spec.title })).toBeInTheDocument();
      const sol = screen.getByLabelText('Solution');
      for (const h of ['Given', 'Required', 'Solution']) expect(within(sol).getByRole('heading', { name: h })).toBeInTheDocument();
      expect(within(sol).getAllByTestId('equation').length).toBeGreaterThan(0);
      expect(screen.getByLabelText('Answer').textContent).toMatch(spec.firstAnswer);
    });
    it('shows no code panel and no playback controls', () => {
      render(<Page />);
      expect(screen.queryByLabelText('C++ code')).toBeNull();
      expect(screen.queryByLabelText('Jump to step')).toBeNull();
    });
    it('an example changes the answer', async () => {
      const user = userEvent.setup();
      render(<Page />);
      const before = screen.getByLabelText('Answer').textContent;
      await user.click(screen.getByRole('button', { name: spec.example }));
      expect(screen.getByLabelText('Answer').textContent).toMatch(spec.exampleAnswer);
      expect(screen.getByLabelText('Answer').textContent).not.toBe(before);
    });
    it('explains bad input', () => {
      render(<Page />);
      fireEvent.change(screen.getByLabelText(spec.badField, { selector: 'input,textarea' }), { target: { value: spec.badValue } });
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });
}
