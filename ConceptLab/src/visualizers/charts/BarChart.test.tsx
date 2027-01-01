import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BarChart } from './BarChart';

const heights = () => [...document.querySelectorAll<HTMLElement>('[data-testid="bar"]')].map((b) => parseInt(b.style.height, 10));

describe('BarChart', () => {
  it('draws one bar per value with its number and index', () => {
    render(<BarChart values={[3, 1, 2]} />);
    expect(screen.getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual(['Bar 0: 3', 'Bar 1: 1', 'Bar 2: 2']);
    expect(heights()[0]).toBeGreaterThan(heights()[2]);
    expect(heights()[2]).toBeGreaterThan(heights()[1]);
  });

  it('keeps bars visible for equal, zero and negative values', () => {
    render(<BarChart values={[-5, 0, 5]} />);
    expect(heights().every((h) => h >= 10)).toBe(true);
    expect(heights()[0]).toBeLessThan(heights()[1]);
    expect(heights()[1]).toBeLessThan(heights()[2]);
  });

  it('gives equal values equal, full-height bars', () => {
    render(<BarChart values={[4, 4, 4]} />);
    expect(new Set(heights()).size).toBe(1);
    expect(heights()[0]).toBeGreaterThanOrEqual(100);
  });

  it('applies tones and pointer captions by index, and shows a message when empty', () => {
    const { rerender } = render(<BarChart values={[1, 2]} tones={{ 1: 'active' }} pointers={{ 0: 'min' }} />);
    expect(document.querySelectorAll('[data-testid="bar"]')[1]).toHaveAttribute('data-tone', 'active');
    expect(document.querySelectorAll('[data-testid="bar"]')[0]).toHaveAttribute('data-tone', 'default');
    expect(screen.getByText('min')).toBeInTheDocument();
    rerender(<BarChart values={[]} emptyText="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});
