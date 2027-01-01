import { expect, test, type Page } from '@playwright/test';

// The floating calculator is on every page, so labels are matched by exact role and name.
const answer = (page: Page) => page.getByRole('region', { name: 'Answer', exact: true });
const lastStep = async (page: Page) => {
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
};
const edges = (page: Page) => page.getByRole('textbox', { name: 'Edges', exact: true });
const pick = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const directed = (page: Page) => page.getByRole('checkbox', { name: 'Directed graph' });

test('textbook answers for the seven algorithms', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await expect(answer(page)).toContainText('Visit order: A, B, C, F, D, E');
  await pick(page, 'DFS');
  await expect(answer(page)).toContainText('Visit order: A, B, C, D, E, F');
  await pick(page, 'Dijkstra');
  await expect(answer(page)).toContainText('Shortest distances from A: A 0, B 7, C 9, F 11, D 20, E 20');
  await pick(page, 'Bellman-Ford');
  await expect(answer(page)).toContainText('Shortest distances from A: A 0, B 7, C 9, F 11, D 20, E 20');
  await pick(page, 'Prim');
  await expect(answer(page)).toContainText('Minimum spanning tree weight 33');
  await pick(page, 'Kruskal');
  await expect(answer(page)).toContainText('Minimum spanning tree weight 33');
  await pick(page, 'Topological sort');
  await expect(directed(page)).toBeChecked();
  await expect(answer(page)).toContainText('Order: A, B, C, D, E, F');
});

test('the drawing follows the algorithm and ends with the result edges in colour', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await pick(page, 'Kruskal');
  await lastStep(page);
  await expect(page.getByTestId('edge').and(page.locator('[data-tone="tree"]'))).toHaveCount(5);
  await expect(page.getByRole('img', { name: /^Graph with 6 vertices and 9 edges/ })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Edges by weight' }).getByRole('listitem')).toHaveCount(9);
});

test('negative weights: Dijkstra refuses, Bellman-Ford answers and finds the cycle', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await page.getByRole('button', { name: 'Negative edge', exact: true }).click();
  await pick(page, 'Dijkstra');
  await expect(page.getByRole('alert')).toContainText('Dijkstra cannot use a negative weight');
  await pick(page, 'Bellman-Ford');
  await expect(answer(page)).toContainText('S 0, A 2, B 5, C 4');
  await page.getByRole('button', { name: 'Negative cycle', exact: true }).click();
  await expect(answer(page)).toContainText('Negative cycle reachable from A');
  await lastStep(page);
  await expect(page.getByTestId('action')).toContainText('negative cycle');
});

test('typing your own graph, with a bad line and a bad start vertex', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await edges(page).fill('X Y\nY Z\nZ X\nZ W');
  await page.getByRole('textbox', { name: 'Start vertex' }).fill('X');
  await expect(answer(page)).toContainText('Visit order: X, Y, Z, W');
  await edges(page).fill('X Y\nY Y');
  await expect(page.getByRole('alert')).toContainText('an edge from a vertex to itself is not supported');
  await edges(page).fill('X Y');
  await page.getByRole('textbox', { name: 'Start vertex' }).fill('Q');
  await expect(page.getByRole('alert')).toContainText('The start vertex "Q" is not in the graph');
});

test('a graph with two vertices and one with a single vertex are drawn without overlapping', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await edges(page).fill('A B 3');
  const xs = await page.getByTestId('vertex').locator('circle').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().x));
  expect(Math.abs(xs[1] - xs[0])).toBeGreaterThan(60);
  await edges(page).fill('A');
  await expect(page.getByTestId('vertex')).toHaveCount(1);
});

test('dark mode keeps the drawing readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/algorithms/graphs');
  await pick(page, 'Dijkstra');
  await lastStep(page);
  await expect(page.getByRole('img', { name: /^Graph with 6 vertices/ })).toBeVisible();
});
