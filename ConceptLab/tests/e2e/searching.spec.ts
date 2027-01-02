import { expect, test } from '@playwright/test';
import { openSubject } from './nav';

// The floating calculator is on every page, so labels are matched by exact role and name.
const sideways = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });
const lastStep = async (page: import('@playwright/test').Page) => {
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
};

test('runs all three algorithms to their answers', async ({ page }) => {
  await page.goto('/algorithms/searching');
  await expect(answer(page)).toContainText('7 found at index 3');
  await lastStep(page);
  await expect(page.getByTestId('action')).toContainText('Return 3');

  await page.getByRole('button', { name: 'Two pointers', exact: true }).click();
  await expect(answer(page)).toContainText('3 + 11 = 14');
  await lastStep(page);
  await expect(page.getByTestId('action')).toContainText('equals the target 14');

  await page.getByRole('button', { name: 'Sliding window', exact: true }).click();
  await expect(answer(page)).toContainText('Largest sum 12, from indices 4 to 6');
  await lastStep(page);
  await expect(page.getByTestId('action')).toContainText('Return best = 12');
});

test('asks for a sorted list for two pointers and can sort it', async ({ page }) => {
  await page.goto('/algorithms/searching');
  await page.getByRole('button', { name: 'Two pointers', exact: true }).click();
  await page.getByLabel('Sorted list', { exact: true }).fill('9, 2, 5');
  await page.getByLabel('Target sum', { exact: true }).fill('7');
  await expect(page.getByRole('alert')).toContainText('must be sorted');
  await page.getByRole('button', { name: 'Sort the list for me' }).click();
  await expect(answer(page)).toContainText('2 + 5 = 7');
});

test('plays sliding window to the end by itself', async ({ page }) => {
  await page.goto('/algorithms/searching');
  await page.getByRole('button', { name: 'Sliding window', exact: true }).click();
  await page.getByLabel('Playback speed').selectOption({ label: '4×' });
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByTestId('action')).toContainText('Return best', { timeout: 30000 });
});

test('works on a phone-sized screen without sideways page scrolling, for each algorithm', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/searching');
  await expect(page.getByRole('heading', { name: 'Searching', exact: true })).toBeVisible();
  for (const name of ['Linear search', 'Two pointers', 'Sliding window']) {
    await page.getByRole('button', { name, exact: true }).click();
    expect(await sideways(page)).toBeLessThanOrEqual(1);
  }
});

test('a 60 item list scrolls inside its own box on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/searching');
  await page.getByRole('textbox', { name: 'List', exact: true }).fill(Array.from({ length: 60 }, (_, i) => i * 2).join(', '));
  await page.getByLabel('Target', { exact: true }).fill('118');
  await expect(answer(page)).toContainText('118 found at index 59');
  expect(await sideways(page)).toBeLessThanOrEqual(1);
});

test('algorithm buttons are tappable on a phone and the menu reaches this page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/searching');
  for (const name of ['Linear search', 'Two pointers', 'Sliding window']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(376);
    expect(box!.height).toBeGreaterThanOrEqual(40);
  }
  const drawer = await openSubject(page, 'Programming and algorithms', 'Searching and sorting');
  await expect(drawer.getByRole('link', { name: 'Searching', exact: true })).toBeVisible();
});
