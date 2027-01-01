import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CustomPage } from '../CustomPage';
import { EXAMPLES } from '../examples';
import { runProgram } from '../interpreter';

afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); localStorage.clear(); });

describe('Your own algorithm page', () => {
  it('runs the default example and shows output, variables, code and controls', () => {
    render(<CustomPage aiEnabled />);
    expect(screen.getByRole('heading', { level: 1, name: 'Your own algorithm' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('index 5');
    expect(screen.getByRole('region', { name: 'Your code' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByTestId('action')).toBeInTheDocument();
  });
  it('every non-pseudocode example runs without error', () => {
    for (const ex of EXAMPLES.filter((e) => !e.label.includes('needs AI'))) {
      const t = runProgram(ex.code);
      expect(t.error, ex.label).toBeNull();
      expect(t.steps.length, ex.label).toBeGreaterThan(3);
      expect(t.output.length + (t.returned?.length ?? 0), ex.label).toBeGreaterThan(0);
    }
  });
  it('shows the line and a hint for pseudocode, and does not run until Run is pressed', async () => {
    const user = userEvent.setup();
    render(<CustomPage aiEnabled />);
    await user.click(screen.getByRole('button', { name: 'Pseudocode (needs AI)' }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Line \d+/);
    expect(alert).toHaveTextContent(/optional AI/);
    const box = screen.getByRole('textbox', { name: 'Your code' });
    await user.clear(box);
    await user.type(box, 'int x = 2 + 3; print(x);');
    expect(screen.getByText(/The code changed/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run and step through' }));
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('5');
  });
  it('AI conversion: sends the code, fills the editor and runs the result', async () => {
    const user = userEvent.setup();
    const f = vi.fn(async () => new Response(JSON.stringify({ content: [{ type: 'text', text: '```cpp\nint m = 3;\nfor (int i = 4; i < 8; i++) if (i > m) m = i;\ncout << m;\n```' }] }), { status: 200 }));
    vi.stubGlobal('fetch', f);
    render(<CustomPage aiEnabled />);
    await user.click(screen.getByRole('button', { name: 'Pseudocode (needs AI)' }));
    await user.click(screen.getByText(/Optional AI/));
    await user.type(screen.getByLabelText('AI key'), 'sk-test');
    await user.click(screen.getByRole('button', { name: 'Convert my code with AI' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('7'));
    expect(f).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/interpreter, not by the AI/);
    expect(sessionStorage.getItem('conceptlab.aikey')).toBe('sk-test');
    expect(localStorage.getItem('conceptlab.aikey')).toBeNull();
  });
  it('AI errors are shown and nothing is sent without a key', async () => {
    const user = userEvent.setup();
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    render(<CustomPage aiEnabled />);
    await user.click(screen.getByText(/Optional AI/));
    await user.click(screen.getByRole('button', { name: 'Convert my code with AI' }));
    expect(await within(screen.getByText(/Optional AI/).closest('details')!).findByRole('alert')).toHaveTextContent(/key/);
    expect(f).not.toHaveBeenCalled();
  });

  it('keeps the AI helper hidden by default', () => {
    render(<CustomPage />);
    expect(screen.queryByText(/Optional AI/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pseudocode (needs AI)' })).toBeNull();
    expect(screen.queryByLabelText('AI key')).toBeNull();
    expect(document.body.textContent).not.toMatch(/AI button/);
  });
});
