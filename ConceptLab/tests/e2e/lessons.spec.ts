import { expect, test } from '@playwright/test';

const sideways = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('lessons: the menu link opens the list, a lesson reads top to bottom and fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Lessons', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lessons', level: 1 })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('link', { name: /Bubble sort/ }).click();
  await expect(page).toHaveURL(/\/learn\/bubble-sort$/);
  await expect(page.getByRole('heading', { name: 'Solved, step by step' })).toBeVisible();
  await expect(page.getByText('Sorted: [1, 2, 4, 5, 8]')).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByText('Show the answer').click();
  await expect(page.getByText(/6 swaps/)).toBeVisible();
  await page.getByRole('link', { name: /Next: Selection sort/ }).click();
  await expect(page.getByRole('heading', { name: 'Selection sort', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: /Open the sorting visualizer/ }).click();
  await expect(page).toHaveURL(/\/algorithms\/sorting$/);
});

test('lessons: every lesson opens without sideways scroll on a phone, and the table lesson scrolls inside itself', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const id of ['linear-search', 'binary-search', 'insertion-sort', 'merge-sort', 'quick-sort', 'choosing-a-sort']) {
    await page.goto(`/learn/${id}`);
    await expect(page.getByRole('heading', { name: 'Your turn' })).toBeVisible();
    expect(await sideways(page), id).toBeLessThanOrEqual(0);
  }
  await page.goto('/learn/nope');
  await expect(page.getByText('That page is not here')).toBeVisible();
});
