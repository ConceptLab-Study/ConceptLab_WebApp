import { expect, test } from '@playwright/test';

test('your own algorithm: runs, steps, highlights the line and shows variables', async ({ page }) => {
  await page.goto('/algorithms/custom');
  await expect(page.getByRole('heading', { level: 1, name: 'Your own algorithm' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('index 5');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('region', { name: 'Your code' }).locator('[aria-current="step"]')).toHaveCount(1);
  await expect(page.getByRole('region', { name: /Variables/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Bubble sort (C++)' }).click();
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('1 2 5 7 9');
  await page.getByRole('button', { name: 'Factorial (recursion)' }).click();
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('24');
});

test('your own algorithm: a bad line gives a clear error, and the page is in the menu and search', async ({ page }) => {
  await page.goto('/algorithms/custom');
  const box = page.getByRole('textbox', { name: 'Your code' });
  await box.fill('int a[2] = {1, 2};\nint x = a[5];');
  await page.getByRole('button', { name: 'Run and step through' }).click();
  await expect(page.getByRole('alert').first()).toContainText('Line 2');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search the solvers' }).fill('own algorithm');
  await expect(page.getByRole('list', { name: 'Search results' }).getByRole('link')).toHaveCount(1);
});

test('your own algorithm: fits a phone and works in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const w of [320, 360, 700]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/algorithms/custom');
    await page.getByRole('button', { name: 'Bubble sort (C++)' }).click();
    for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Next' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `width ${w}`).toBe(true);
  }
});

test('your own algorithm: an endless loop is stopped and the page stays usable', async ({ page }) => {
  await page.goto('/algorithms/custom');
  await page.getByRole('textbox', { name: 'Your code' }).fill('int i = 0;\nwhile (true) { i++; }');
  await page.getByRole('button', { name: 'Run and step through' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'stopped early' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
});
