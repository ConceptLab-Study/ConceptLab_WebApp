// Every algorithm and every example on the three Mathematics pages renders without an error box or a typesetting error.
import { it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalculusPage } from '../../calculus/CalculusPage';
import { MultivariablePage } from '../../multivariable/MultivariablePage';
import { LinearAlgebraPage } from '../../linear-algebra/LinearAlgebraPage';
import { CALC_CONFIG } from '../../calculus/solution';
import { MV_CONFIG } from '../../multivariable/solution';
import { LIN_CONFIG } from '../../linear-algebra/solution';
for (const [n, P, C] of [['calc', CalculusPage, CALC_CONFIG], ['mv', MultivariablePage, MV_CONFIG], ['la', LinearAlgebraPage, LIN_CONFIG]] as const)
  it(n, async () => {
    const u = userEvent.setup();
    for (const id of C.ids) {
      cleanup(); render(<P />);
      await u.click(screen.getAllByRole('button', { name: (C.names as Record<string, string>)[id] })[0]);
      expect(document.querySelectorAll('.katex-error').length, `${n}/${id} default`).toBe(0);
      expect(screen.queryByRole('alert')?.textContent ?? '', `${n}/${id} alert`).toBe('');
    }
    for (const ex of C.examples) {
      cleanup(); render(<P />);
      await u.click(screen.getByRole('button', { name: ex.label, exact: true } as never));
      expect(document.querySelectorAll('.katex-error').length, `${n}/${ex.label}`).toBe(0);
    }
  }, 60000);
