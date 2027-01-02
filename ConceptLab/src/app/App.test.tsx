import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { ALGORITHM_PAGES, GROUPS, SUBJECTS } from './modules';

describe('app shell', () => {
  it('shows the home page with a floating calculator launcher', async () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'ConceptLab' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Open calculator' }, { timeout: 5000 })).toBeInTheDocument();
  });
  it('navigates to the calculator page and hides the floating launcher there', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    await user.click(screen.getByRole('link', { name: 'Open the calculator' }));
    expect(await screen.findByRole('heading', { name: 'Calculator' }, { timeout: 5000 })).toBeInTheDocument();
    expect(await screen.findByLabelText('Expression', undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open calculator' })).not.toBeInTheDocument();
  });
  it('opens the bracket matching page from the address', async () => {
    render(<MemoryRouter initialEntries={['/algorithms/bracket-matching']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Bracket matching' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('Bracket string')).toBeInTheDocument();
  });
  it('shows a not-found message for unknown addresses', async () => {
    render(<MemoryRouter initialEntries={['/nope']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'That page is not here' }, { timeout: 5000 })).toBeInTheDocument();
  });
  it('opens the binary search page from the address', async () => {
    render(<MemoryRouter initialEntries={['/algorithms/binary-search']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Binary search' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('Sorted list')).toBeInTheDocument();
  });
  it('opens the sorting page from the address', async () => {
    render(<MemoryRouter initialEntries={['/algorithms/sorting']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Sorting' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('List to sort')).toBeInTheDocument();
  });
  it('opens the searching page from the address', async () => {
    render(<MemoryRouter initialEntries={['/algorithms/searching']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Searching' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('Target')).toBeInTheDocument();
  });

  it.each([
    ['stacks-queues', 'Stacks and queues', 'Commands'],
    ['fibonacci', 'Fibonacci and memoization', 'n'],
    ['string-matching', 'String matching', 'Pattern'],
    ['dp', 'Dynamic programming', 'Weights'],
    ['hashing', 'Hashing', 'Table size'],
    ['divide-conquer', 'Divide and conquer', 'Base'],
    ['bankers', "Banker's algorithm", 'Allocation'],
    ['descriptive-statistics', 'Descriptive statistics', 'Data'],
    ['probability', 'Probability', 'n'],
    ['distributions', 'Distributions', 'n'],
    ['estimation', 'Estimation', 'Confidence level'],
    ['hypothesis-testing', 'Hypothesis testing', 'Significance level α'],
    ['regression-anova', 'Regression and ANOVA', 'x values'],
    ['advanced-statistics', 'Advanced statistics', 'Sample A'],
    ['bayes-network', 'Bayesian network', 'Query variable'],
    ['calculus', 'Calculus', 'Point x'],
    ['multivariable', 'Multivariable calculus', 'Point x'],
    ['linear-algebra', 'Linear algebra', 'Matrix A'],
    ['address-translation', 'Paging and segmentation', 'Page table'],
    ['synchronization', 'Synchronization', 'Schedule'],
    ['cpu-scheduling', 'CPU scheduling', 'Processes'],
    ['page-replacement', 'Page replacement', 'Frames'],
    ['disk-scheduling', 'Disk scheduling', 'Request queue'],
    ['memory-allocation', 'Memory allocation', 'Block sizes'],
    ['graphs', 'Graphs', 'Edges'],
    ['linked-lists', 'Linked lists', 'List'],
    ['trees', 'Trees', 'Values'],
  ])('opens /algorithms/%s from the address', async (path, heading, field) => {
    render(<MemoryRouter initialEntries={[`/algorithms/${path}`]}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText(field, { selector: 'input,textarea' })).toBeInTheDocument();
  });
});

describe('subject menu and home page', () => {
  it('lists every page under its area and subject', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: 'Subjects' }));
    for (const g of GROUPS) {
      const { area } = SUBJECTS.find((x) => x.name === g)!;
      await user.click(within(within(nav).getByRole('group', { name: 'Areas' })).getByRole('button', { name: area }));
      await user.click(within(within(nav).getByRole('group', { name: 'Subjects in this area' })).getByRole('button', { name: g }));
      const links = within(within(nav).getByRole('region', { name: g })).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
      expect(links).toEqual(ALGORITHM_PAGES.filter((p) => p.group === g).map((p) => [p.title, p.path]));
    }
  });
  it('the home page links to the same pages as the menu', () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    const main = screen.getByRole('main');
    const hrefs = within(main).getAllByRole('link').map((a) => a.getAttribute('href')).filter((h) => h?.startsWith('/algorithms/'));
    expect(hrefs.sort()).toEqual(ALGORITHM_PAGES.map((p) => p.path).sort());
  });
  it('has unique paths and every route resolves to a page', () => {
    expect(new Set(ALGORITHM_PAGES.map((p) => p.path)).size).toBe(ALGORITHM_PAGES.length);
    expect(ALGORITHM_PAGES.every((p) => GROUPS.includes(p.group))).toBe(true);
    expect(ALGORITHM_PAGES).toHaveLength(56);
  });
  it('closes the menu when Escape is pressed and returns focus to its button', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    const button = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Subjects' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
  it('closes the menu after choosing a page', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: 'Subjects' }));
    await user.click(within(nav).getByRole('button', { name: 'Computer systems' }));
    await user.click(within(nav).getByRole('link', { name: 'Disk scheduling' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Disk scheduling' }, { timeout: 5000 })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Subjects' })).toHaveAttribute('aria-expanded', 'false');
  });
});
