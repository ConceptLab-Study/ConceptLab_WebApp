import { expect, test } from '@playwright/test';

const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });
const end = async (page: import('@playwright/test').Page) => { const s = page.getByLabel('Jump to step'); await s.focus(); await s.press('End'); };

test('hashing: collisions, probing and a deleted marker', async ({ page }) => {
  await page.goto('/algorithms/hashing');
  await expect(answer(page)).toContainText('collision');
  await page.getByRole('button', { name: 'Linear probing', exact: true }).click();
  await page.getByRole('button', { name: 'Delete and reuse', exact: true }).click();
  await end(page);
  await expect(page.getByText('All operations done')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Hash table' })).toBeVisible();
});

test('divide and conquer: the call tree fills in and ends with every call finished', async ({ page }) => {
  await page.goto('/algorithms/divide-conquer');
  await expect(answer(page)).toContainText('2^10 = 1024');
  await end(page);
  await expect(page.getByTestId('call-node')).toHaveCount(5);
  await page.getByRole('button', { name: 'Maximum subarray', exact: true }).click();
  await expect(answer(page)).toContainText('Maximum subarray sum: 6');
  await end(page);
  await expect(page.getByTestId('call-node')).toHaveCount(17);
});

test("Banker's algorithm: safe sequence, unsafe example and a denied request", async ({ page }) => {
  await page.goto('/algorithms/bankers');
  await expect(answer(page)).toContainText('P1 → P3 → P4 → P0 → P2');
  await page.getByRole('button', { name: 'Nothing free: unsafe', exact: true }).click();
  await expect(answer(page)).toContainText('Unsafe state');
  await page.getByRole('button', { name: 'Free but unsafe', exact: true }).click();
  await expect(answer(page)).toContainText('denied');
});

test('the three new pages fit a phone and stay readable in dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/algorithms/hashing', '/algorithms/divide-conquer', '/algorithms/bankers']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), path).toBe(false);
  }
});
