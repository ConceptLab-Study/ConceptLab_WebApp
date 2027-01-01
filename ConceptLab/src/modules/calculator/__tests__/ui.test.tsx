import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalculatorPanel } from '../ui/CalculatorPanel';
import { FloatingCalculator } from '../ui/FloatingCalculator';

beforeEach(() => window.localStorage.clear());

const panel = (name: RegExp) => screen.getByRole('tabpanel', { name, hidden: true });

describe('times-ten-to-the-power key', () => {
  const press = (user: ReturnType<typeof userEvent.setup>, k: string) => user.click(screen.getByRole('button', { name: k }));
  it('2, ×10ⁿ, 3 means 2 × 10³ and explains itself', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    for (const k of ['2', '×10ⁿ (times ten to the power)', '3', 'Calculate']) await press(user, k);
    expect(screen.getByLabelText('Expression')).toHaveValue('2E3');
    expect(screen.getAllByText('2000').length).toBeGreaterThan(0);
    expect(screen.getByText(/means 2 × 10³ = 2000/)).toBeInTheDocument();
  });
  it('with no number before it, a 1 is added so E is not read as the constant e', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    for (const k of ['×10ⁿ (times ten to the power)', '3', 'Calculate']) await press(user, k);
    expect(screen.getByLabelText('Expression')).toHaveValue('1E3');
    expect(screen.getAllByText('1000').length).toBeGreaterThan(0);
  });
  it('the tab bar scrolls sideways only, never up and down', () => {
    render(<CalculatorPanel />);
    expect(screen.getByRole('tablist').className).toContain('overflow-y-hidden');
  });
});

describe('scientific keypad', () => {
  it('builds an expression from keys and shows the result', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    for (const k of ['7', 'Multiply', '6']) await user.click(screen.getByRole('button', { name: k }));
    await user.click(screen.getByRole('button', { name: 'Calculate' }));
    expect(screen.getByLabelText('Expression')).toHaveValue('7×6');
    expect(screen.getAllByText('42').length).toBeGreaterThan(0);
  });
  it('shows a readable error for division by zero', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.type(screen.getByLabelText('Expression'), '1/0{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Division by zero/);
  });
  it('respects DEG and RAD', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    const input = screen.getByLabelText('Expression');
    await user.type(input, 'sin(90){Enter}');
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'DEG' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'RAD' }));
    expect(screen.getByRole('button', { name: 'RAD' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('records history, reuses ans, and persists history to storage', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    const input = screen.getByLabelText('Expression');
    await user.type(input, '20+22{Enter}');
    await user.clear(input);
    await user.type(input, 'ans*2{Enter}');
    expect(screen.getAllByText('= 84').length).toBeGreaterThan(0);
    expect(JSON.parse(window.localStorage.getItem('conceptlab:calculator:history')!)).toHaveLength(2);
  });
});

describe('programmer calculator', () => {
  it('converts live between bases', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Programmer' }));
    const p = within(panel(/Programmer/));
    await user.type(p.getByLabelText('DEC'), '255');
    expect(p.getByLabelText('HEX')).toHaveValue('000000FF');
    expect(p.getByLabelText('BIN')).toHaveValue('0000 0000 0000 0000 0000 0000 1111 1111');
  });
  it('reports a value that does not fit the width', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Programmer' }));
    const p = within(panel(/Programmer/));
    await user.selectOptions(p.getByLabelText('Width'), '8');
    await user.type(p.getByLabelText('DEC'), '200');
    expect(p.getByRole('alert')).toHaveTextContent(/outside the 8-bit signed range/);
  });
  it('runs an operation and flags overflow', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Programmer' }));
    const p = within(panel(/Programmer/));
    await user.selectOptions(p.getByLabelText('Width'), '8');
    await user.selectOptions(p.getByLabelText('Interpretation'), 'unsigned');
    await user.type(p.getByLabelText('DEC'), '200');
    await user.type(p.getByLabelText('Second value'), '100');
    await user.click(p.getByRole('button', { name: 'ADD' }));
    expect(p.getByText(/Overflow/)).toBeInTheDocument();
    expect(p.getByText(/DEC 44/)).toBeInTheDocument();
  });
  it('flips bits', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Programmer' }));
    const p = within(panel(/Programmer/));
    await user.click(p.getByRole('button', { name: 'Bit 3' }));
    expect(p.getByLabelText('DEC')).toHaveValue('8');
  });
});

describe('units and math tools', () => {
  it('converts units', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Units' }));
    const p = within(panel(/Units/));
    await user.selectOptions(p.getByLabelText('Quantity'), 'temperature');
    await user.selectOptions(p.getByLabelText('From'), 'C');
    await user.selectOptions(p.getByLabelText('To'), 'F');
    const v = p.getByLabelText('Value to convert');
    await user.clear(v);
    await user.type(v, '100');
    expect(p.getByText(/212 F/)).toBeInTheDocument();
  });
  it('shows matrix determinant and a singular-matrix error', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Math tools' }));
    const p = within(panel(/Math tools/));
    await user.selectOptions(p.getByLabelText('Tool'), 'matrix');
    expect(p.getByText(/det\(A\)/)).toHaveTextContent('-2');
    await user.selectOptions(p.getByLabelText('Operation'), 'inverse');
    const a = p.getByLabelText('Matrix A');
    await user.clear(a);
    await user.type(a, '1 2; 2 4');
    expect(p.getByRole('alert')).toHaveTextContent(/singular/);
  });
});

describe('complex numbers and equation tabs', () => {
  it('multiplies complex numbers and shows the polar form', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Complex' }));
    const p = within(panel(/Complex/));
    expect(p.getByText('11 - 2i')).toBeInTheDocument();
    await user.selectOptions(p.getByLabelText('Operation'), 'root');
    const n = p.getByLabelText('n (1 to 12)');
    await user.clear(n);
    await user.type(n, '3');
    expect(p.getAllByText(/^z[₁₂₃] =/)).toHaveLength(3);
    const a = p.getByLabelText('A');
    await user.clear(a);
    await user.type(a, '3 4');
    expect(p.getByRole('alert')).toHaveTextContent(/between the parts/);
  });
  it('solves a cubic, a system and an equation in x', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.click(screen.getByRole('tab', { name: 'Equations' }));
    const p = within(panel(/Equations/));
    expect(p.getByText('x₁ = 1')).toBeInTheDocument();
    expect(p.getByText('x₃ = 3')).toBeInTheDocument();
    await user.selectOptions(p.getByLabelText('Kind of equation'), 'system');
    expect(p.getByText('x₁ = 2')).toBeInTheDocument();
    await user.selectOptions(p.getByLabelText('Kind of equation'), 'numeric');
    expect(p.getByText('x = 2.09455148154')).toBeInTheDocument();
    const eq = p.getByLabelText('Equation in x');
    await user.clear(eq);
    await user.type(eq, 'x^2 + 1 = 0');
    expect(p.getByText(/No real solution/)).toBeInTheDocument();
  });
});

describe('tab and floating behaviour', () => {
  it('keeps each tab\'s state when switching tabs', async () => {
    const user = userEvent.setup();
    render(<CalculatorPanel />);
    await user.type(screen.getByLabelText('Expression'), '12+30');
    await user.click(screen.getByRole('tab', { name: 'Units' }));
    await user.click(screen.getByRole('tab', { name: 'Scientific' }));
    expect(screen.getByLabelText('Expression')).toHaveValue('12+30');
  });
  it('opens, minimises with Escape, and preserves state', async () => {
    const user = userEvent.setup();
    render(<FloatingCalculator />);
    const launcher = screen.getByRole('button', { name: 'Open calculator' });
    expect(launcher).toHaveAttribute('aria-expanded', 'false');
    await user.click(launcher);
    expect(screen.getByRole('dialog', { name: 'Calculator' })).toBeVisible();
    await user.type(screen.getByLabelText('Expression'), '9*9');
    await user.keyboard('{Escape}');
    expect(document.getElementById('floating-calculator-panel')).not.toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Open calculator' }));
    expect(screen.getByLabelText('Expression')).toHaveValue('9*9');
  });
  it('moves focus into the panel on open and back to the launcher on close', async () => {
    const user = userEvent.setup();
    render(<FloatingCalculator />);
    await user.click(screen.getByRole('button', { name: 'Open calculator' }));
    expect(screen.getByRole('tab', { name: 'Scientific' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Open calculator' })).toHaveFocus();
  });
});
