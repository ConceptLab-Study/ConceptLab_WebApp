import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BooleanPage, CountingPage, LogicSetsPage, NumberSystemsPage, NumberTheoryPage, SequentialPage, FiniteAutomataPage, GrammarsPage, MoreDpPage, MoreOsPage, MlBasicsPage, NeuralNetworksPage, GeometryPage, MoreGeometryPage } from '../pages';
import { BOOLEAN } from '../boolean';
import { NUMBER_SYSTEMS } from '../number-systems';
import { SEQUENTIAL } from '../sequential';
import { COUNTING } from '../counting';
import { LOGIC_SETS } from '../logic-sets';
import { NUMBER_THEORY } from '../number-theory';
import { AUTOMATA_1 } from '../automata';
import { AUTOMATA_2 } from '../grammars';
import { DP_MORE } from '../dp-more';
import { OS_MORE } from '../os-more';
import { ML_METHODS } from '../ai-ml';
import { NN_METHODS } from '../ai-nn';
import { GEO_METHODS } from '../geometry';
import { GEO2_METHODS } from '../geometry-more';

const PAGES = [
  { name: 'Number theory', Page: NumberTheoryPage, methods: NUMBER_THEORY },
  { name: 'Logic, sets and relations', Page: LogicSetsPage, methods: LOGIC_SETS },
  { name: 'Counting and graph degrees', Page: CountingPage, methods: COUNTING },
  { name: 'Number systems and codes', Page: NumberSystemsPage, methods: NUMBER_SYSTEMS },
  { name: 'Boolean minimisation', Page: BooleanPage, methods: BOOLEAN },
  { name: 'Flip-flops, counters and state machines', Page: SequentialPage, methods: SEQUENTIAL },
  { name: 'Finite automata', Page: FiniteAutomataPage, methods: AUTOMATA_1 },
  { name: 'Regular expressions, grammars, stacks and Turing machines', Page: GrammarsPage, methods: AUTOMATA_2 },
  { name: 'More dynamic programming', Page: MoreDpPage, methods: DP_MORE },
  { name: 'More operating systems', Page: MoreOsPage, methods: OS_MORE },
  { name: 'AI and machine learning basics', Page: MlBasicsPage, methods: ML_METHODS },
  { name: 'Neural network basics', Page: NeuralNetworksPage, methods: NN_METHODS },
  { name: 'Geometry basics', Page: GeometryPage, methods: GEO_METHODS },
  { name: 'More geometry', Page: MoreGeometryPage, methods: GEO2_METHODS },
];

describe('discrete maths pages', () => {
  for (const { name, Page, methods } of PAGES) {
    it(`${name}: every method opens with an answer and no error`, async () => {
      const u = userEvent.setup();
      render(<Page />);
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
      for (const m of methods) {
        await u.click(screen.getByRole('button', { name: m.name }));
        expect(screen.getByRole('region', { name: 'Answer' }).textContent?.length).toBeGreaterThan(8);
        expect(screen.queryByRole('alert')).toBeNull();
      }
    });
  }
  it('shows a plain message for a bad number', async () => {
    const u = userEvent.setup();
    render(<NumberTheoryPage />);
    const f = screen.getByLabelText(/^a/);
    await u.clear(f);
    await u.type(f, 'x');
    expect(screen.getByRole('alert')).toHaveTextContent(/whole number/);
  });
  it('an example button fills the fields', async () => {
    const u = userEvent.setup();
    render(<LogicSetsPage />);
    await u.click(screen.getByRole('button', { name: 'Tautology' }));
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('tautology');
  });
});
