import { expect, test } from '@playwright/test';

test('Dijkstra shows the textbook iteration table and it grows with playback', async ({ page }) => {
  await page.goto('/algorithms/graphs');
  await page.getByRole('button', { name: 'Dijkstra', exact: true }).click();
  const table = page.getByRole('table', { name: 'Iteration table' });
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table).toContainText('∞');
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
  expect(await table.getByRole('row').count()).toBeGreaterThan(4);
});

test('Fibonacci call tree draws the calls and the answers', async ({ page }) => {
  await page.goto('/algorithms/fibonacci');
  await page.getByRole('button', { name: 'Call tree', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Call tree' })).toBeVisible();
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
  await expect(page.getByTestId('call-node')).toHaveCount(25);
});
