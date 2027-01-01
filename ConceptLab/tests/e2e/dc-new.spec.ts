import { expect, test } from '@playwright/test';

test('closest pair: steps to the end, the magnifier follows the pointer, and a phone screen does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/algorithms/divide-conquer');
  await page.getByRole('button', { name: 'Closest pair of points' }).click();
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('Closest pair');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('checkbox', { name: /Magnifier/ }).check();
  const plot = page.getByRole('img', { name: /Points plot/ });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(plot.locator('text', { hasText: '5x' })).toBeVisible();
  await page.getByRole('button', { name: 'More zoom' }).click();
  await expect(page.getByRole('group', { name: 'Magnifier zoom' })).toContainText('7x');
  for (let i = 0; i < 12; i++) { const n = page.getByRole('button', { name: 'Next step' }); if (await n.isEnabled()) await n.click(); }
  await expect(page.getByRole('img', { name: 'Zoom on the closest pair' })).toBeVisible();
  await expect(page.getByText('Brute-force check').locator('..')).toContainText('PASS');
});

test('Karatsuba: shows the split, three calls and the level table, in dark mode on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/algorithms/divide-conquer');
  await page.getByRole('button', { name: 'Karatsuba multiplication' }).click();
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('1234 × 5678 = 7006652');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByLabel('Calculation at this step')).toContainText('(a+b)(c+d)');
  await expect(page.getByRole('table', { name: 'Calls on each level' })).toContainText('Widest number');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
