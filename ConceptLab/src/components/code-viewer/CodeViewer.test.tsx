import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CodeViewer } from './CodeViewer';

const CODE = ['int twice(int x) {', '    int y = x * 2;', '    return y;', '}'];

describe('CodeViewer language switch', () => {
  beforeEach(() => localStorage.clear());

  it('starts in C++ and keeps the existing label', () => {
    render(<CodeViewer lines={CODE} activeLine={2} />);
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'C++' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches to Python and highlights the matching line', async () => {
    const user = userEvent.setup();
    render(<CodeViewer lines={CODE} activeLine={2} />);
    await user.click(screen.getByRole('button', { name: 'Python' }));
    const region = screen.getByLabelText('Python code');
    expect(region).toHaveTextContent('def twice(x):');
    const active = region.querySelector('[aria-current="step"]');
    expect(active).toHaveTextContent('y = x * 2');
  });

  it('switches to pseudocode and remembers the choice', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<CodeViewer lines={CODE} activeLine={3} />);
    await user.click(screen.getByRole('button', { name: 'Pseudocode' }));
    expect(screen.getByLabelText('Pseudocode code')).toHaveTextContent('return y');
    unmount();
    render(<CodeViewer lines={CODE} />);
    expect(screen.getByRole('button', { name: 'Pseudocode' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('tells the reader when a Python version is not ready and shows the C++ instead', async () => {
    const user = userEvent.setup();
    render(<CodeViewer lines={['struct P { int x; P(int v) : x(v) {} };', 'int f() { return 1; }']} />);
    await user.click(screen.getByRole('button', { name: 'Python' }));
    expect(screen.getByRole('note')).toHaveTextContent(/not ready yet/);
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
  });

  it('has no switch for code the reader typed', () => {
    render(<CodeViewer title="Your code" languages={false} lines={CODE} />);
    expect(screen.queryByRole('button', { name: 'Python' })).toBeNull();
    expect(screen.getByLabelText('Your code')).toBeInTheDocument();
  });
});
