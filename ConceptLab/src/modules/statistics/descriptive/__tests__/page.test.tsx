import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DescriptivePage } from '../DescriptivePage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));

describe('Descriptive statistics page', () => {
  it('opens with the dot plot, the answer and the C++ code', () => {
    render(<DescriptivePage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Descriptive statistics' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Dot plot' })).toBeInTheDocument();
    expect(screen.getAllByTestId('stat-dot')).toHaveLength(9);
    expect(answer().getByText('Mean 80, median 85, mode 85')).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
  });
  it('results fill in as playback advances', () => {
    render(<DescriptivePage />);
    expect(screen.getAllByTestId('stat-result')).toHaveLength(1);
    toEnd();
    expect(screen.getAllByTestId('stat-result')).toHaveLength(4);
  });
  it('the outlier example draws a box plot with one outlier', async () => {
    const user = userEvent.setup();
    render(<DescriptivePage />);
    await user.click(screen.getByRole('button', { name: 'With an outlier' }));
    toEnd();
    expect(screen.getByTestId('stat-box')).toBeInTheDocument();
    expect(screen.getAllByTestId('stat-outlier')).toHaveLength(1);
    expect(answer().getByText(/Outliers: 40/)).toBeInTheDocument();
  });
  it('the spread example shows a working table', async () => {
    const user = userEvent.setup();
    render(<DescriptivePage />);
    await user.click(screen.getByRole('button', { name: 'Spread' }));
    toEnd();
    expect(screen.getByRole('table', { name: 'Working' })).toBeInTheDocument();
    expect(screen.getAllByTestId('stat-row')).toHaveLength(8);
  });
  it('the correlation example draws a scatter plot', async () => {
    const user = userEvent.setup();
    render(<DescriptivePage />);
    await user.click(screen.getByRole('button', { name: 'Rising together' }));
    expect(screen.getByRole('img', { name: 'Scatter plot' })).toBeInTheDocument();
    expect(screen.getAllByTestId('stat-dot')).toHaveLength(6);
    expect(answer().getByText(/Pearson r = 0\.9/)).toBeInTheDocument();
  });
  it('explains bad input', () => {
    render(<DescriptivePage />);
    type('Data', '1, two');
    expect(screen.getByRole('alert')).toHaveTextContent('"two" in the data is not a number');
  });
});
