import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddressTranslationPage } from '../AddressTranslationPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));

describe('Paging and segmentation page', () => {
  it('opens with the page table, the answer and the C++ code', () => {
    render(<AddressTranslationPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Paging and segmentation' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Page table' })).toBeInTheDocument();
    expect(screen.getAllByTestId('xlat-row')).toHaveLength(4);
    expect(answer().getByText('4 of 4 translated, 0 page faults')).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
  });
  it('fills the translations table as it plays to the end', () => {
    render(<AddressTranslationPage />);
    expect(screen.getByText('None yet')).toBeInTheDocument();
    toEnd();
    expect(screen.getAllByTestId('xlat-done')).toHaveLength(4);
    expect(within(screen.getByRole('table', { name: 'Translations so far' })).getByText('450')).toBeInTheDocument();
  });
  it('shows the TLB and counts hits', async () => {
    const user = userEvent.setup();
    render(<AddressTranslationPage />);
    await user.click(screen.getByRole('button', { name: 'TLB hits' }));
    expect(screen.getByRole('table', { name: 'TLB' })).toBeInTheDocument();
    expect(answer().getByText(/TLB: 3 hits, 4 misses/)).toBeInTheDocument();
  });
  it('shows the segment table and a segmentation fault', async () => {
    const user = userEvent.setup();
    render(<AddressTranslationPage />);
    await user.click(screen.getByRole('button', { name: 'Past the limit' }));
    expect(screen.getByRole('table', { name: 'Segment table' })).toBeInTheDocument();
    expect(answer().getByText('2 of 5 translated, 3 segmentation faults')).toBeInTheDocument();
  });
  it('explains bad input', () => {
    render(<AddressTranslationPage />);
    type('Page size', '100');
    expect(screen.getByRole('alert')).toHaveTextContent('power of 2');
    type('Page size', '64');
    type('Page table', '5 x');
    expect(screen.getByRole('alert')).toHaveTextContent('not a frame number');
  });
});
