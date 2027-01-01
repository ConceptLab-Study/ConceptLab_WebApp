import { expect, test } from '@playwright/test';

// The floating calculator is on every page, so labels are matched by exact role and name.
const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });
const sideways = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('finds 23 and ends on the return line', async ({ page }) => {
  await page.goto('/algorithms/binary-search');
  await expect(answer(page)).toContainText('23 found at index 5');
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
  await expect(page.getByTestId('action')).toContainText('Return 5');
});

test('asks for a sorted list and can sort it', async ({ page }) => {
  await page.goto('/algorithms/binary-search');
  await page.getByLabel('Sorted list').fill('5, 1, 3');
  await page.getByLabel('Target', { exact: true }).fill('3');
  await expect(page.getByRole('alert')).toContainText('must be sorted');
  await page.getByRole('button', { name: 'Sort the list for me' }).click();
  await expect(answer(page)).toContainText('3 found at index 1');
});

test('works on a phone-sized screen without sideways page scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/binary-search');
  await expect(page.getByRole('heading', { name: 'Binary search' })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(1);
});

test('a 100 item list scrolls inside its own box on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/binary-search');
  await page.getByLabel('Sorted list').fill(Array.from({ length: 100 }, (_, i) => i * 3).join(', '));
  await page.getByLabel('Target', { exact: true }).fill('150');
  await expect(answer(page)).toContainText('150 found at index 50');
  expect(await sideways(page)).toBeLessThanOrEqual(1);
});

test('the floating calculator button does not cover the end of the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/binary-search');
  await expect(page.getByRole('region', { name: 'Complexity' })).toBeAttached(); // wait for the lazy page
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const launcher = await page.getByRole('button', { name: 'Open calculator' }).boundingBox();
  const last = await page.getByRole('region', { name: 'Complexity' }).boundingBox();
  expect(launcher).not.toBeNull();
  expect(last).not.toBeNull();
  expect(last!.y + last!.height).toBeLessThanOrEqual(launcher!.y);
});

test('the top navigation keeps each item on one line on a phone and the menu lists the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const box of [await nav.getByRole('link', { name: 'Calculator', exact: true }).boundingBox(), await nav.getByText('Algorithms', { exact: true }).boundingBox()]) {
    expect(box!.height).toBeLessThan(30);
  }
  await nav.getByText('Algorithms', { exact: true }).click();
  await expect(nav.getByRole('link', { name: 'Binary search', exact: true })).toBeVisible();
});
