import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DivideConquerPage } from '../DivideConquerPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));
const nodes = () => [...document.querySelectorAll('[data-testid="call-node"]')].map((e) => e.getAttribute('data-status'));

describe('divide and conquer page', () => {
  it('opens on fast power with the call tree and C++ code', () => {
    render(<DivideConquerPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Divide and conquer' })).toBeInTheDocument();
    expect(answer().getByText('2^10 = 1024')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Call tree' })).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(nodes()).toEqual(['active']);
  });
  it('the tree grows with playback and ends with every call finished', async () => {
    const user = userEvent.setup();
    render(<DivideConquerPage />);
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(nodes()).toEqual(['waiting', 'active']);
    toEnd();
    expect(nodes()).toHaveLength(5);
    expect(new Set(nodes())).toEqual(new Set(['done']));
  });
  it('answers for maximum subarray and inversions, with the list drawn', async () => {
    const user = userEvent.setup();
    render(<DivideConquerPage />);
    await user.click(screen.getByRole('button', { name: 'Maximum subarray' }));
    expect(answer().getByText('Maximum subarray sum: 6')).toBeInTheDocument();
    expect(screen.getByLabelText('List 0: -2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Counting inversions' }));
    type('Numbers', '8 4 2 1');
    expect(answer().getByText('6 inversions')).toBeInTheDocument();
    toEnd();
    expect(screen.getByLabelText('List (merged parts become sorted) 0: 1')).toBeInTheDocument();
  });
  it('shows errors for bad input', () => {
    render(<DivideConquerPage />);
    type('Exponent', '99');
    expect(screen.getByText(/exponent must be/)).toBeInTheDocument();
    type('Exponent', 'x');
    expect(screen.getByText(/not a number/)).toBeInTheDocument();
  });
});

describe('closest pair and Karatsuba on the page', () => {
  it('closest pair: draws the points, steps through divide and combine, and ends with the check passed', async () => {
    const user = userEvent.setup();
    render(<DivideConquerPage />);
    await user.click(screen.getByRole('button', { name: 'Closest pair of points' }));
    expect(answer().getByText(/Closest pair \(.*\) and \(.*\), distance/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Points plot\. 12 points/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Calls on each level' })).toBeInTheDocument();
    expect(screen.getByText('Brute-force check').parentElement!).toHaveTextContent('PASS');
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByLabelText('Current step')).toHaveTextContent(/split at the median x/i);
    toEnd();
    expect(screen.getByRole('img', { name: 'Zoom on the closest pair' })).toBeInTheDocument();
    expect(new Set(nodes())).toEqual(new Set(['done']));
  });
  it('closest pair: bad input and the magnifier controls', async () => {
    const user = userEvent.setup();
    render(<DivideConquerPage />);
    await user.click(screen.getByRole('button', { name: 'Closest pair of points' }));
    await user.click(screen.getByRole('checkbox', { name: /Magnifier/ }));
    expect(screen.getByRole('group', { name: 'Magnifier zoom' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'More zoom' }));
    expect(screen.getByRole('group', { name: 'Magnifier zoom' })).toHaveTextContent('7x');
    type('Points', '1 2 3');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Points', '0 0\n3 4');
    expect(answer().getByText(/distance 5/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New random points' }));
    expect(screen.getByText('Brute-force check').parentElement!).toHaveTextContent('PASS');
  });
  it('Karatsuba: shows the calculation, the three calls and the level table', async () => {
    const user = userEvent.setup();
    render(<DivideConquerPage />);
    await user.click(screen.getByRole('button', { name: 'Karatsuba multiplication' }));
    expect(answer().getByText('1234 × 5678 = 7006652')).toBeInTheDocument();
    expect(screen.getByLabelText('Calculation at this step')).toHaveTextContent('x = 1234');
    expect(screen.getByRole('table', { name: 'Calls on each level' })).toHaveTextContent('Widest number');
    expect(screen.getByText('Simple-method check').parentElement!).toHaveTextContent('PASS');
    toEnd();
    expect(screen.getByLabelText('Calculation at this step')).toHaveTextContent('MATCH');
    type('First number', '12345678901');
    expect(screen.getByRole('alert')).toHaveTextContent(/9 digits/);
  });
  it('the older algorithms also show the level table and a passed check', async () => {
    render(<DivideConquerPage />);
    expect(screen.getByRole('table', { name: 'Calls on each level' })).toBeInTheDocument();
    expect(screen.getByText('Simple-method check').parentElement!).toHaveTextContent('PASS');
  });
});
