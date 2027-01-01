import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueueVisualizer } from './queues/QueueVisualizer';
import { GanttChart } from './charts/GanttChart';
import { FrameTable } from './tables/FrameTable';
import { HeadPath } from './disk/HeadPath';
import { MemoryBlocks } from './memory/MemoryBlocks';
import { AlignedRows } from './arrays/AlignedRows';

describe('QueueVisualizer', () => {
  it('lists items front first and shows the removed one', () => {
    render(<QueueVisualizer items={[{ label: '5' }, { label: '8' }]} removed={{ label: '2' }} />);
    const list = screen.getByRole('list', { name: 'Queue, front first' });
    expect(within(list).getAllByRole('listitem').filter((li) => li.getAttribute('aria-hidden') !== 'true').map((li) => li.textContent)).toEqual(['5', '8']);
    expect(screen.getByText(/front/i)).toBeInTheDocument();
    expect(screen.getByText(/rear/i)).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });
  it('renders an empty queue with placeholders only', () => {
    render(<QueueVisualizer items={[]} label="Ready" />);
    expect(screen.getByRole('list', { name: 'Ready, front first' })).toBeInTheDocument();
    expect(screen.queryByText('2')).toBeNull();
  });
});

describe('GanttChart', () => {
  it('says nothing has run yet when empty', () => {
    render(<GanttChart segments={[]} names={['P1']} time={0} />);
    expect(screen.getByText('Nothing has run yet (time 0)')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Gantt chart' })).toBeNull();
  });
  it('labels every block with its name and times, including idle time', () => {
    render(<GanttChart segments={[{ pid: null, start: 0, end: 2 }, { pid: 0, start: 2, end: 5 }, { pid: 1, start: 5, end: 6 }]} names={['P1', 'P2']} time={6} />);
    const items = within(screen.getByRole('list', { name: 'Gantt chart' })).getAllByRole('listitem').map((li) => li.getAttribute('aria-label')).filter(Boolean);
    expect(items).toEqual(['idle from 0 to 2', 'P1 from 2 to 5', 'P2 from 5 to 6']);
  });
  it('makes longer runs wider', () => {
    render(<GanttChart segments={[{ pid: 0, start: 0, end: 10 }, { pid: 1, start: 10, end: 12 }]} names={['P1', 'P2']} time={12} />);
    const [a, b] = [screen.getByLabelText('P1 from 0 to 10'), screen.getByLabelText('P2 from 10 to 12')];
    expect(parseInt(a.style.width, 10)).toBeGreaterThan(parseInt(b.style.width, 10));
  });
});

describe('FrameTable', () => {
  const cols = [
    { page: 7, frames: [7, null], outcome: 'fault' as const, slot: 0, replaced: null },
    { page: 7, frames: [7, null], outcome: 'hit' as const, slot: 0, replaced: null },
    { page: 1, frames: [7, 1], outcome: 'fault' as const, slot: 1, replaced: null },
  ];
  it('draws the reference row, one row per frame and the result row', () => {
    render(<FrameTable refs={[7, 7, 1]} frameCount={2} columns={cols} current={2} slot={1} />);
    const t = screen.getByRole('table', { name: 'Frames' });
    expect(within(t).getByLabelText('Frame 1 at reference 1: 7, loaded')).toBeInTheDocument();
    expect(within(t).getByLabelText('Frame 2 at reference 1: empty')).toBeInTheDocument();
    expect(within(t).getByLabelText('Frame 1 at reference 2: 7, hit')).toBeInTheDocument();
    expect(within(t).getByLabelText('Frame 2 at reference 3: 1, loaded')).toBeInTheDocument();
    expect(within(t).getAllByText('Fault')).toHaveLength(2);
    expect(within(t).getAllByText('Hit')).toHaveLength(1);
  });
  it('shows nothing under references that have not been handled yet', () => {
    render(<FrameTable refs={[7, 7, 1]} frameCount={2} columns={cols.slice(0, 1)} current={null} slot={null} />);
    expect(screen.queryByLabelText(/at reference 2/)).toBeNull();
    expect(screen.getAllByText('Fault')).toHaveLength(1);
  });
});

describe('HeadPath', () => {
  it('describes the path for screen readers and marks waiting requests', () => {
    render(<HeadPath path={[{ pos: 53, kind: 'start' }, { pos: 65, kind: 'serve' }, { pos: 199, kind: 'edge' }, { pos: 0, kind: 'jump' }]} size={200} pending={[10, 20]} jumpsCounted={false} />);
    const img = screen.getByRole('img');
    expect(img.getAttribute('aria-label')).toMatch(/^Head path: 53, then 65, then 199, then 0/);
    expect(img.querySelectorAll('line[stroke-dasharray], path[stroke-dasharray], polyline[stroke-dasharray]').length).toBeGreaterThan(0);
  });
  it('works with a path of one point', () => {
    render(<HeadPath path={[{ pos: 5, kind: 'start' }]} size={10} pending={[]} jumpsCounted />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('5');
  });
});

describe('MemoryBlocks', () => {
  it('labels each block with its size and free space and lists what it holds', () => {
    render(<MemoryBlocks blocks={[{ size: 500, free: 71, allocations: [{ proc: 0, size: 212 }, { proc: 1, size: 217 }] }, { size: 100, free: 100, allocations: [] }]} names={['P1', 'P2']} checking={0} candidate={1} />);
    const list = screen.getByRole('list', { name: 'Memory blocks' });
    expect(within(list).getByLabelText('Block 1: 500 total, 71 free')).toBeInTheDocument();
    expect(within(list).getByLabelText('Block 2: 100 total, 100 free')).toBeInTheDocument();
    expect(within(list).getByLabelText('Block 1: 500 total, 71 free').textContent).toContain('P1');
  });
});

describe('AlignedRows', () => {
  it('draws rows that share columns, with an offset', () => {
    render(<AlignedRows rows={[{ label: 'Text', items: ['A', 'B', ' ', 'C'], indices: true }, { label: 'Pattern', items: ['B', ' '], offset: 1 }]} />);
    expect(screen.getByRole('list', { name: 'Text cells' })).toBeInTheDocument();
    expect(screen.getByLabelText('Text 2: space')).toBeInTheDocument();
    expect(screen.getByLabelText('Pattern 0: B')).toBeInTheDocument();
    const pad = within(screen.getByRole('list', { name: 'Pattern cells' })).getAllByRole('listitem', { hidden: true })[0];
    expect(pad).toHaveAttribute('aria-hidden', 'true');
  });
  it('shows pointer captions', () => {
    render(<AlignedRows rows={[{ label: 'Text', items: ['A', 'B'], pointers: { 1: 'i' } }]} />);
    expect(screen.getByText('i')).toBeInTheDocument();
  });
});
