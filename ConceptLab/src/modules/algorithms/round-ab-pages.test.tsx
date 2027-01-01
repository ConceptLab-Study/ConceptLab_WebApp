import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StacksQueuesPage } from './stacks-queues/StacksQueuesPage';
import { FibonacciPage } from './fibonacci/FibonacciPage';
import { StringMatchingPage } from './string-matching/StringMatchingPage';
import { CpuSchedulingPage } from './cpu-scheduling/CpuSchedulingPage';
import { PageReplacementPage } from './page-replacement/PageReplacementPage';
import { DiskSchedulingPage } from './disk-scheduling/DiskSchedulingPage';
import { MemoryAllocationPage } from './memory-allocation/MemoryAllocationPage';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));
const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling!;
const algos = () => within(screen.getByRole('group', { name: 'Choose an algorithm' })).getAllByRole('button').map((b) => b.textContent!);

const PAGES: [string, ComponentType, string][] = [
  ['Stacks and queues', StacksQueuesPage, 'Stacks and queues'],
  ['Fibonacci', FibonacciPage, 'Fibonacci and memoization'],
  ['String matching', StringMatchingPage, 'String matching'],
  ['CPU scheduling', CpuSchedulingPage, 'CPU scheduling'],
  ['Page replacement', PageReplacementPage, 'Page replacement'],
  ['Disk scheduling', DiskSchedulingPage, 'Disk scheduling'],
  ['Memory allocation', MemoryAllocationPage, 'Memory allocation'],
];

describe.each(PAGES)('%s page: shared behaviour', (_n, Page, title) => {
  it('opens on step 1 with an answer, the C++ panel, a visual and the complexity', () => {
    render(<Page />);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByLabelText('Answer')).toBeInTheDocument();
    expect(screen.getByLabelText('Visual')).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(screen.getByLabelText('Complexity')).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')).not.toBeNull();
    expect(screen.getByTestId('action').textContent).not.toBe('');
  });
  it('every algorithm renders, highlights a line, steps forward and jumps to the end', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const names = algos();
    expect(names.length).toBeGreaterThanOrEqual(2);
    for (const name of names) {
      await user.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByLabelText('Answer')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).toBeNull();
      const first = screen.getByText(/^Step 1 of /).textContent;
      await user.click(screen.getByRole('button', { name: 'Next step' }));
      expect(screen.getByText(/^Step 2 of /)).toBeInTheDocument();
      expect(first).not.toBe(screen.getByText(/^Step 2 of /).textContent);
      toEnd();
      const total = /of (\d+)/.exec(screen.getByText(/^Step \d+ of /).textContent!)![1];
      expect(screen.getByText(`Step ${total} of ${total}`)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    }
  });
});

describe('stacks and queues page', () => {
  it('runs stack commands and shows the output', () => {
    render(<StacksQueuesPage />);
    type('Commands', 'push 3, push 4, pop, peek');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(answer().getByText(/3/)).toBeInTheDocument();
  });
  it('converts infix to postfix', async () => {
    const user = userEvent.setup();
    render(<StacksQueuesPage />);
    await user.click(screen.getByRole('button', { name: /infix/i }));
    type('Infix expression', 'A+B*C');
    expect(answer().getByText('Postfix: A B C * +')).toBeInTheDocument();
  });
  it('evaluates postfix', async () => {
    const user = userEvent.setup();
    render(<StacksQueuesPage />);
    await user.click(screen.getByRole('button', { name: 'Postfix evaluation' }));
    type('Postfix expression', '2 3 4 * +');
    expect(answer().getByText('Value: 14')).toBeInTheDocument();
  });
  it('explains bad input in a message and hides the answer', async () => {
    const user = userEvent.setup();
    render(<StacksQueuesPage />);
    await user.click(screen.getByRole('button', { name: /infix/i }));
    type('Infix expression', 'A+*B');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByLabelText('Answer')).toBeNull();
    expect(screen.queryByLabelText('C++ code')).toBeNull();
  });
});

describe('fibonacci page', () => {
  it('computes and rejects out-of-range n per algorithm', async () => {
    const user = userEvent.setup();
    render(<FibonacciPage />);
    type('n', '10');
    expect(answer().getByText(/55/)).toBeInTheDocument();
    type('n', '13'); // naive allows 12
    if (screen.queryByRole('alert')) expect(screen.queryByLabelText('Answer')).toBeNull();
    const names = algos();
    await user.click(screen.getByRole('button', { name: names[1] }));
    type('n', '70');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(answer().getByText(/190392490709135/)).toBeInTheDocument();
    type('n', '71');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    type('n', 'abc');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('string matching page', () => {
  it('finds every match and handles no match', () => {
    render(<StringMatchingPage />);
    type('Text', 'ABABDABACDABABCABAB');
    type('Pattern', 'ABABCABAB');
    expect(answer().getByText(/10/)).toBeInTheDocument();
    type('Pattern', 'ZZZ');
    expect(answer().getByText(/not found|no match|not in/i)).toBeInTheDocument();
  });
  it('rejects an empty pattern and treats a pattern longer than the text as no match', () => {
    render(<StringMatchingPage />);
    type('Pattern', '');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Text', 'AB');
    type('Pattern', 'ABC'); // longer than the text is allowed and simply never matches
    expect(screen.queryByRole('alert')).toBeNull();
    expect(answer().getByText(/not found|no match|not in/i)).toBeInTheDocument();
  });
});

describe('CPU scheduling page', () => {
  it('shows the convoy-effect average for FCFS and a quantum field only for Round Robin', async () => {
    const user = userEvent.setup();
    render(<CpuSchedulingPage />);
    expect(screen.queryByLabelText('Time quantum')).toBeNull();
    type('Processes', '0 24\n1 3\n2 3');
    expect(answer().getByText(/Average waiting time 16/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Round Robin/ }));
    type('Time quantum', '4');
    type('Processes', '0 24\n0 3\n0 3');
    expect(answer().getByText(/Average waiting time 5\.67/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing has run yet/)).toBeInTheDocument();
    toEnd();
    expect(screen.getByLabelText('Gantt chart')).toBeInTheDocument();
  });
  it('asks for a priority column only for Priority and explains errors', async () => {
    const user = userEvent.setup();
    render(<CpuSchedulingPage />);
    await user.click(screen.getByRole('button', { name: /Priority/ }));
    type('Processes', '0 5');
    expect(screen.getByRole('alert')).toHaveTextContent(/arrival burst priority/);
    type('Processes', '0 10 3\n0 1 1\n0 2 4\n0 1 5\n0 5 2');
    expect(answer().getByText(/Average waiting time 8\.2/)).toBeInTheDocument();
  });
  it('rejects a bad quantum', async () => {
    const user = userEvent.setup();
    render(<CpuSchedulingPage />);
    await user.click(screen.getByRole('button', { name: /Round Robin/ }));
    type('Time quantum', '0');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('page replacement page', () => {
  it('reproduces the textbook counts and Belady example', async () => {
    const user = userEvent.setup();
    render(<PageReplacementPage />);
    type('Page reference string', '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1');
    type('Frames', '3');
    expect(answer().getByText(/15 page faults and 5 hits in 20 references/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /LRU/ }));
    expect(answer().getByText(/12 page faults/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Optimal/ }));
    expect(answer().getByText(/9 page faults/)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Frames' })).toBeInTheDocument();
  });
  it('rejects bad input', () => {
    render(<PageReplacementPage />);
    type('Frames', '0');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Frames', '3');
    type('Page reference string', '1 x');
    expect(screen.getByRole('alert')).toHaveTextContent(/"x"/);
  });
});

describe('disk scheduling page', () => {
  const set = () => {
    type('Request queue', '98 183 37 122 14 124 65 67');
    type('Head starts at', '53');
    type('Disk size', '200');
  };
  it('reproduces the textbook totals', async () => {
    const user = userEvent.setup();
    render(<DiskSchedulingPage />);
    set();
    expect(answer().getByText(/640/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /SSTF/ }));
    expect(answer().getByText(/236/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^SCAN$/ }));
    expect(answer().getByText(/331/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Head direction'), { target: { value: 'down' } });
    expect(answer().getByText(/236/)).toBeInTheDocument();
  });
  it('can leave the C-SCAN jump out of the total', async () => {
    const user = userEvent.setup();
    render(<DiskSchedulingPage />);
    set();
    await user.click(screen.getByRole('button', { name: /^C-SCAN$/ }));
    expect(answer().getByText(/382/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('Count the return jump in the total'));
    expect(answer().getByText(/183/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Head path/ })).toBeInTheDocument();
  });
  it('rejects a request outside the disk and a head outside the disk', () => {
    render(<DiskSchedulingPage />);
    type('Disk size', '100');
    type('Request queue', '150');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Request queue', '10 20');
    type('Head starts at', '100');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('memory allocation page', () => {
  it('places the textbook processes with each strategy', async () => {
    const user = userEvent.setup();
    render(<MemoryAllocationPage />);
    type('Block sizes', '100 500 200 300 600');
    type('Process sizes', '212 417 112 426');
    expect(answer().getByText(/3 of 4 placed. P4 could not be placed/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Best/ }));
    expect(answer().getByText(/All 4 processes placed/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Worst/ }));
    expect(answer().getByText(/3 of 4 placed/)).toBeInTheDocument();
    toEnd();
    expect(value('Placed')).toHaveTextContent('3 of 4');
    expect(screen.getByRole('list', { name: 'Memory blocks' })).toBeInTheDocument();
  });
  it('rejects zero and non-numbers', () => {
    render(<MemoryAllocationPage />);
    type('Block sizes', '0 5');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Block sizes', '5');
    type('Process sizes', 'x');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
