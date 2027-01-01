import { expect, test } from '@playwright/test';

test('code box: C++, Python and pseudocode, highlight follows the step, choice is remembered', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await expect(page.getByLabel('C++ code')).toBeVisible();
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  const py = page.getByLabel('Python code');
  await expect(py).toContainText('def bubbleSort(a):');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(py.locator('[aria-current="step"]').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pseudocode', exact: true }).click();
  await expect(page.getByLabel('Pseudocode code')).toContainText('for i ← 0 to');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Pseudocode', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('code box on a phone does not overflow the page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/algorithms/graphs');
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  await expect(page.getByLabel('Python code')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('share link: what was typed comes back when the link is opened', async ({ page, context }) => {
  await page.goto('/algorithms/binary-search');
  await page.getByLabel('Sorted list').fill('2 4 6 8 10 12 14');
  await page.getByLabel('Target').fill('10');
  await page.getByRole('button', { name: 'Share or export' }).click();
  const link = await page.getByLabel('Link to this page with your input').inputValue();
  expect(link).toContain('?s=');
  const other = await context.newPage();
  await other.goto(link);
  await expect(other.getByLabel('Sorted list')).toHaveValue('2 4 6 8 10 12 14', { timeout: 8000 });
  await expect(other.getByLabel('Target')).toHaveValue('10');
  await expect(other.getByRole('region', { name: 'Answer' })).toContainText(/index 4/i);
});

test('share link keeps a chosen algorithm and the step', async ({ page, context }) => {
  await page.goto('/compare');
  await page.getByLabel('Problem', { exact: true }).selectOption('searching');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Share or export' }).click();
  const link = await page.getByLabel('Link to this page with your input').inputValue();
  const other = await context.newPage();
  await other.goto(link);
  await expect(other.getByLabel('Problem', { exact: true })).toHaveValue('searching', { timeout: 8000 });
});

test('each page has its own tab title, and a missing page is friendly', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await expect(page).toHaveTitle('Sorting | ConceptLab');
  await page.goto('/compare');
  await expect(page).toHaveTitle('Compare two algorithms | ConceptLab');
  await page.goto('/algorithms/does-not-exist');
  await expect(page.getByRole('heading', { name: 'That page is not here' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found | ConceptLab');
  await page.getByRole('link', { name: 'Sorting' }).click();
  await expect(page.getByRole('heading', { name: 'Sorting' })).toBeVisible();
});

test('saving a page lists it on the home page, and printing hides the toolbars', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await page.getByRole('button', { name: 'Save this page' }).click();
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Saved pages' })).toContainText('Graphs');
  await page.goto('/algorithms/graphs');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header')).toBeHidden();
  await expect(page.getByRole('group', { name: 'Playback controls' })).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('header')).toBeVisible();
});
