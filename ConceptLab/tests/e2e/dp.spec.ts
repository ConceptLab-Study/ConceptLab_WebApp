import { expect, test } from '@playwright/test';

test('dynamic programming: knapsack answer, table fill and other algorithms', async ({ page }) => {
  await page.goto('/algorithms/dp');
  const answer = page.getByRole('region', { name: 'Answer', exact: true });
  await expect(answer).toContainText('Best value 9, taking item 2, item 3');
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
  await expect(page.getByText('Done', { exact: true })).toBeVisible();
  expect(await page.locator('[data-testid="dp-cell"][data-state="path"]').count()).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Edit distance', exact: true }).click();
  await page.getByRole('textbox', { name: 'String a', exact: true }).fill('kitten');
  await page.getByRole('textbox', { name: 'String b', exact: true }).fill('sitting');
  await expect(answer).toContainText('Edit distance 3');
  await page.getByRole('button', { name: 'Coin change', exact: true }).click();
  await expect(answer).toContainText('Fewest coins: 2 (3 + 3)');
});

test('dynamic programming: the table fits a phone screen without sideways page scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/algorithms/dp');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
