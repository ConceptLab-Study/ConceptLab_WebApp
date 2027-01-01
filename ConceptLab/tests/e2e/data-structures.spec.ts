import { expect, test, type Page } from '@playwright/test';

// The floating calculator is on every page, so labels are matched by exact role and name.
const answer = (page: Page) => page.getByRole('region', { name: 'Answer', exact: true });
const lastStep = async (page: Page) => {
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
};
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const pick = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.describe('linked lists', () => {
  test('answers for the six algorithms', async ({ page }) => {
    await page.goto('/algorithms/linked-lists');
    await expect(answer(page)).toContainText('List after inserting 5 at position 2: 3 → 7 → 5 → 1 → 9');
    await pick(page, 'Delete');
    await field(page, 'Value').fill('1');
    await expect(answer(page)).toContainText('Removed the first 1. List after: 3 → 7 → 9');
    await pick(page, 'Reverse');
    await expect(answer(page)).toContainText('Reversed list: 9 → 1 → 7 → 3');
    await pick(page, 'Middle');
    await expect(answer(page)).toContainText('Middle node: 1');
    await pick(page, 'Cycle detection');
    await field(page, 'Last node points back to position').fill('1');
    await expect(answer(page)).toContainText('Cycle found. It starts at position 1 (value 7)');
    await pick(page, 'Merge sorted lists');
    await expect(answer(page)).toContainText('Merged list: 1 → 2 → 3 → 4 → 7 → 8 → 9 → 10');
  });

  test('reverse turns the arrows round, one node per round', async ({ page }) => {
    await page.goto('/algorithms/linked-lists');
    await page.getByRole('button', { name: 'Reverse five nodes', exact: true }).click();
    const arrows = () => page.getByTestId('list-arrow').evaluateAll((as) => as.map((a) => `${a.getAttribute('data-from')}>${a.getAttribute('data-to')}`));
    expect(await arrows()).toEqual(['0>1', '1>2', '2>3', '3>4']);
    await lastStep(page);
    expect(await arrows()).toEqual(['1>0', '2>1', '3>2', '4>3']);
  });

  test('a cycle is drawn as an arrow back, and the delete leaves a faded node', async ({ page }) => {
    await page.goto('/algorithms/linked-lists');
    await page.getByRole('button', { name: 'A list with a cycle', exact: true }).click();
    const arrows = await page.getByTestId('list-arrow').evaluateAll((as) => as.map((a) => `${a.getAttribute('data-from')}>${a.getAttribute('data-to')}`));
    expect(arrows).toContain('4>1');
    await page.getByRole('button', { name: 'Delete a middle node', exact: true }).click();
    await lastStep(page);
    await expect(page.getByTestId('list-node').and(page.locator('[data-tone="removed"]'))).toHaveCount(1);
  });

  test('a typed list, a bad value and an unsorted merge', async ({ page }) => {
    await page.goto('/algorithms/linked-lists');
    await field(page, 'List').fill('4 5 6');
    await field(page, 'Position').fill('3');
    await expect(answer(page)).toContainText('List after inserting 5 at position 3: 4 → 5 → 6 → 5');
    await field(page, 'List').fill('4 five');
    await expect(page.getByRole('alert')).toContainText('"five" is not a whole number');
    await field(page, 'List').fill('');
    await field(page, 'Position').fill('0');
    await expect(answer(page)).toContainText('List after inserting 5 at position 0: 5');
  });

  test('a long list scrolls inside its own box on a phone, not the page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/algorithms/linked-lists');
    await field(page, 'List').fill('1 2 3 4 5 6 7 8 9');
    await expect(page.getByTestId('list-node')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('trees', () => {
  test('traversals and searches on the textbook tree', async ({ page }) => {
    await page.goto('/algorithms/trees');
    await expect(answer(page)).toContainText('In-order: 1, 3, 4, 6, 7, 8, 10, 13, 14');
    await pick(page, 'Pre-order');
    await expect(answer(page)).toContainText('Pre-order: 8, 3, 1, 6, 4, 7, 10, 14, 13');
    await pick(page, 'Post-order');
    await expect(answer(page)).toContainText('Post-order: 1, 4, 7, 6, 3, 13, 14, 10, 8');
    await pick(page, 'Level order');
    await expect(answer(page)).toContainText('Level order: 8, 3, 10, 1, 6, 14, 4, 7, 13');
    await pick(page, 'BST search');
    await expect(answer(page)).toContainText('Found 6 after 3 comparisons');
    await pick(page, 'BST delete');
    await field(page, 'Value to delete').fill('3');
    await expect(answer(page)).toContainText('Deleted 3. In-order after: 1, 4, 6, 7, 8, 10, 13, 14');
  });

  test('AVL repairs sorted input: height stays small and the nodes show balance', async ({ page }) => {
    await page.goto('/algorithms/trees');
    await pick(page, 'AVL insert');
    await field(page, 'Values').fill('1 2 3 4 5 6 7 8 9 10 11 12');
    await expect(answer(page)).toContainText('AVL tree with 12 nodes, height 4');
    await lastStep(page);
    await expect(page.getByTestId('tree-node')).toHaveCount(12);
    await pick(page, 'BST insert');
    await expect(answer(page)).toContainText('Tree with 12 nodes and height 12');
  });

  test('the drawing follows the algorithm: nodes turn teal as they are visited, the root is in the middle', async ({ page }) => {
    await page.goto('/algorithms/trees');
    await expect(page.getByTestId('tree-node').and(page.locator('[data-tone="visited"]'))).toHaveCount(0);
    await lastStep(page);
    await expect(page.getByTestId('tree-node').and(page.locator('[data-tone="visited"]'))).toHaveCount(9);
    const xs = await page.getByTestId('tree-node').evaluateAll((ns) => ns.map((n) => [n.getAttribute('data-value'), Number(n.querySelector('circle')!.getAttribute('cx'))] as const));
    const byValue = Object.fromEntries(xs);
    expect(byValue['3']).toBeLessThan(byValue['8']);
    expect(byValue['8']).toBeLessThan(byValue['10']);
  });

  test('bad input and a duplicate value', async ({ page }) => {
    await page.goto('/algorithms/trees');
    await field(page, 'Values').fill('4 2 4');
    await expect(page.getByRole('alert')).toContainText('The value 4 appears twice');
    await field(page, 'Values').fill('');
    await expect(answer(page)).toContainText('In-order: empty tree');
  });

  test('a degenerate 12-node tree scrolls inside its box on a phone, not the page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/algorithms/trees');
    await pick(page, 'BST insert');
    await field(page, 'Values').fill('1 2 3 4 5 6 7 8 9 10 11 12');
    await lastStep(page);
    await expect(page.getByTestId('tree-node')).toHaveCount(12);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('dark mode keeps the drawing readable', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/algorithms/trees');
    await pick(page, 'AVL insert');
    await lastStep(page);
    await expect(page.getByRole('img', { name: /^Binary tree with 9 nodes/ })).toBeVisible();
  });
});
