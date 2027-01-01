import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CodeViewer } from './code-viewer/CodeViewer';
import { ArrayStrip } from '../visualizers/arrays/ArrayStrip';
import { StackVisualizer } from '../visualizers/stacks/StackVisualizer';

describe('CodeViewer', () => {
  it('numbers lines and marks only the active one', () => {
    render(<CodeViewer lines={['a', '  b', 'c']} activeLine={2} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');
  });
  it('highlights nothing when no line is given', () => {
    render(<CodeViewer lines={['a', 'b']} />);
    expect(document.querySelector('[aria-current]')).toBeNull();
  });
});

describe('ArrayStrip', () => {
  it('shows each item with its index and pointer', () => {
    render(<ArrayStrip items={['a', 'b']} pointers={{ 1: 'i' }} tones={{ 1: 'active' }} />);
    expect(screen.getByLabelText('Array 0: a')).toBeInTheDocument();
    expect(screen.getByLabelText('Array 1: b')).toBeInTheDocument();
    expect(screen.getByText('i')).toBeInTheDocument();
  });
  it('shows a message when empty and makes spaces visible', () => {
    const { rerender } = render(<ArrayStrip items={[]} emptyText="nothing" />);
    expect(screen.getByText('nothing')).toBeInTheDocument();
    rerender(<ArrayStrip items={[' ']} />);
    expect(screen.getByText('␣')).toBeInTheDocument();
  });
});

describe('StackVisualizer', () => {
  it('draws the stack with the top first and marks the top', () => {
    render(<StackVisualizer items={[{ label: '(' }, { label: '[' }]} />);
    const rows = screen.getByRole('list', { name: /top first/ }).querySelectorAll('li:not([aria-hidden])');
    expect([...rows].map((r) => r.textContent)).toEqual(['[top', '(']);
  });
  it('says when it is empty and shows a popped card', () => {
    render(<StackVisualizer items={[]} popped={{ label: '(', sublabel: 'index 0' }} />);
    expect(screen.getByText('empty')).toBeInTheDocument();
    expect(screen.getByText(/index 0, popped/)).toBeInTheDocument();
  });
  it('reserves rows so the layout does not jump', () => {
    render(<StackVisualizer items={[]} minSlots={5} />);
    expect(screen.getByRole('list', { name: /top first/ }).querySelectorAll('li')).toHaveLength(5);
  });
});
