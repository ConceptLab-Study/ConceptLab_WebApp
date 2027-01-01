import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GraphsPage } from '../GraphsPage';
import { ALGORITHMS, ALGORITHM_IDS } from '../solver';

const toEnd = () => { const s = screen.getByLabelText('Jump to step') as HTMLInputElement; fireEvent.change(s, { target: { value: s.max } }); };
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label, { selector: 'input,textarea' }), { target: { value: v } });
const answer = () => within(screen.getByLabelText('Answer'));
const pick = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name }));
const directed = () => screen.getByRole('checkbox', { name: 'Directed graph' }) as HTMLInputElement;
const tones = (testId: string) => [...document.querySelectorAll(`[data-testid="${testId}"]`)].map((e) => e.getAttribute('data-tone'));

describe('graphs page', () => {
  it('opens on BFS with the textbook graph, the answer, the drawing, the table and the C++ code', () => {
    render(<GraphsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Graphs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'BFS' })).toHaveAttribute('aria-pressed', 'true');
    expect(answer().getByText('Visit order: A, B, C, F, D, E')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Graph with 6 vertices and 9 edges: A–B, A–C/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Vertices' })).toBeInTheDocument();
    expect(screen.getByLabelText('C++ code')).toBeInTheDocument();
    expect(screen.getByText(/^Step 1 of /)).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('seen[s] = 1;');
  });

  it('every algorithm renders, highlights a line and plays to the end', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    for (const id of ALGORITHM_IDS) {
      await pick(user, ALGORITHMS[id].name);
      expect(screen.getByRole('button', { name: ALGORITHMS[id].name })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByRole('alert')).toBeNull();
      expect(document.querySelector('[aria-current="step"]')).not.toBeNull();
      await user.click(screen.getByRole('button', { name: 'Reset' }).hasAttribute('disabled') ? screen.getByRole('button', { name: 'Next step' }) : screen.getByRole('button', { name: 'Reset' }));
      toEnd();
      const total = /of (\d+)/.exec(screen.getByText(/^Step \d+ of /).textContent!)![1];
      expect(screen.getByText(`Step ${total} of ${total}`)).toBeInTheDocument();
      expect(screen.getByLabelText('Answer')).toBeInTheDocument();
    }
  });

  it('shows the textbook answers for each algorithm', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await pick(user, 'DFS');
    expect(answer().getByText('Visit order: A, B, C, D, E, F')).toBeInTheDocument();
    await pick(user, 'Dijkstra');
    expect(answer().getByText('Shortest distances from A: A 0, B 7, C 9, F 11, D 20, E 20')).toBeInTheDocument();
    await pick(user, 'Bellman-Ford');
    expect(answer().getByText('Shortest distances from A: A 0, B 7, C 9, F 11, D 20, E 20')).toBeInTheDocument();
    await pick(user, 'Prim');
    expect(answer().getByText('Minimum spanning tree weight 33')).toBeInTheDocument();
    await pick(user, 'Kruskal');
    expect(answer().getByText('Minimum spanning tree weight 33')).toBeInTheDocument();
  });

  it('switches the Directed box to what the algorithm needs', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    expect(directed().checked).toBe(false);
    await pick(user, 'Topological sort');
    expect(directed().checked).toBe(true);
    expect(answer().getByText('Order: A, B, C, D, E, F')).toBeInTheDocument();
    await pick(user, 'Prim');
    expect(directed().checked).toBe(false);
  });

  it('asks for the start vertex only when the algorithm uses one', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    expect(screen.getByLabelText('Start vertex')).toBeInTheDocument();
    await pick(user, 'Kruskal');
    expect(screen.queryByLabelText('Start vertex')).toBeNull();
    await pick(user, 'Topological sort');
    expect(screen.queryByLabelText('Start vertex')).toBeNull();
    await pick(user, 'BFS');
    await user.click(directed()); // topological sort ticked it; the textbook graph is undirected
    type('Start vertex', 'D');
    expect(answer().getByText(/^Visit order: D, B, C, E, A, F/)).toBeInTheDocument();
    type('Start vertex', 'Z');
    expect(screen.getByRole('alert')).toHaveTextContent('The start vertex "Z" is not in the graph. The vertices are A, B, C, F, D, E');
  });

  it('explains bad input and what an algorithm cannot do', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    type('Edges', 'A B 1 2');
    expect(screen.getByRole('alert')).toHaveTextContent(/at most three values/);
    expect(screen.queryByLabelText('Answer')).toBeNull();
    expect(screen.queryByLabelText('C++ code')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Negative edge' }));
    await pick(user, 'Dijkstra');
    expect(screen.getByRole('alert')).toHaveTextContent(/negative weight \(B A -3\).*Bellman-Ford/);
    await pick(user, 'Bellman-Ford');
    expect(answer().getByText('Shortest distances from S: S 0, A 2, B 5, C 4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Negative cycle' }));
    expect(answer().getByText(/Negative cycle reachable from A/)).toBeInTheDocument();
    await pick(user, 'Prim');
    expect(directed().checked).toBe(false);
  });

  it('a directed example with Prim or Kruskal says to untick Directed', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await pick(user, 'Prim');
    await user.click(screen.getByRole('button', { name: 'Directed, no cycle' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/undirected graph. Untick "Directed graph"/);
    await user.click(directed());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('colours edges and vertices from the step: Kruskal ends with five teal edges', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await pick(user, 'Kruskal');
    expect(tones('edge').every((t) => t === 'idle')).toBe(true);
    toEnd();
    expect(tones('edge').filter((t) => t === 'tree')).toHaveLength(5);
    expect(tones('edge').filter((t) => t === 'skipped')).toHaveLength(4);
    expect(within(screen.getByRole('list', { name: 'Edges by weight' })).getAllByRole('listitem')).toHaveLength(9);
    expect(screen.getByText('Edges taken').nextElementSibling).toHaveTextContent('5');
    expect(screen.getByText('Tree weight').nextElementSibling).toHaveTextContent('33');
  });

  it('steps through BFS with a queue and a current vertex', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByTestId('action')).toHaveTextContent('Take A from the front of the queue');
    expect(tones('vertex')[0]).toBe('current');
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByTestId('action')).toHaveTextContent('Visit A');
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByTestId('action')).toHaveTextContent('Discover B from A');
    expect(within(screen.getByRole('list', { name: 'Queue (front first)' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['B']);
    expect(screen.getByText('Queue size').nextElementSibling).toHaveTextContent('1');
  });

  it('Bellman-Ford shows the round and Dijkstra the distances in the table', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await pick(user, 'Dijkstra');
    toEnd();
    const rows = within(screen.getByRole('table', { name: 'Vertices' })).getAllByRole('row').slice(1).map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent));
    expect(rows[0]).toEqual(['A', '0', '–', 'final']);
    expect(rows[3]).toEqual(['F', '11', 'C', 'final']);
    await pick(user, 'Bellman-Ford');
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText('Round').nextElementSibling).toHaveTextContent('1 of 6');
  });

  it('a disconnected graph shows infinity and says so', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await user.click(screen.getByRole('button', { name: 'Disconnected' }));
    await pick(user, 'Dijkstra');
    expect(answer().getByText('Shortest distances from A: A 0, B 2, C 6, D ∞, E ∞, F ∞')).toBeInTheDocument();
    await pick(user, 'Prim');
    expect(answer().getByText(/covering only 3 of 6 vertices/)).toBeInTheDocument();
    await pick(user, 'Kruskal');
    expect(answer().getByText('Minimum spanning forest weight 9, with 3 separate trees')).toBeInTheDocument();
  });

  it('plays by itself and can be paused', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});

describe('iteration table', () => {
  it('Dijkstra shows the textbook table: vertices across the top, ∞ at the start, rows added as it runs', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    expect(screen.queryByRole('table', { name: 'Iteration table' })).toBeNull(); // BFS has none
    await pick(user, 'Dijkstra');
    const table = screen.getByRole('table', { name: 'Iteration table' });
    const heads = within(table).getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads.slice(1)).toEqual(['A', 'B', 'C', 'F', 'D', 'E']);
    expect(within(table).getAllByRole('row')).toHaveLength(2); // heading + start row
    expect(within(table).getByRole('row', { name: /start/ })).toHaveTextContent('∞');
    toEnd();
    expect(within(screen.getByRole('table', { name: 'Iteration table' })).getAllByRole('row').length).toBeGreaterThan(3);
  });
  it('Bellman-Ford and Prim have one; Kruskal and DFS do not', async () => {
    const user = userEvent.setup();
    render(<GraphsPage />);
    for (const [name, has] of [['Bellman-Ford', true], ['Prim', true], ['Kruskal', false], ['DFS', false]] as const) {
      await pick(user, name);
      expect(!!screen.queryByRole('table', { name: 'Iteration table' })).toBe(has);
    }
  });
});
