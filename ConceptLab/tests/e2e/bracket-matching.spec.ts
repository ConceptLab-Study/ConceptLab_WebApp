import { expect, test } from '@playwright/test';

// The floating calculator is on every page, so labels are matched by exact role and name.
const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });
const sideways = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('steps through ([)] and ends on the mismatch', async ({ page }) => {
  await page.goto('/algorithms/bracket-matching');
  await page.getByLabel('Bracket string').fill('([)]');
  await expect(answer(page)).toContainText('does not close');
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
  await expect(page.getByTestId('action')).toContainText('wrong closing bracket at index 2');
});

test('play runs to the end by itself', async ({ page }) => {
  await page.goto('/algorithms/bracket-matching');
  await page.getByLabel('Bracket string').fill('()');
  await page.getByLabel('Playback speed').selectOption('4');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByText('Step 9 of 9')).toBeVisible({ timeout: 5000 });
});

test('works on a phone-sized screen without sideways page scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/bracket-matching');
  await expect(page.getByRole('heading', { name: 'Bracket matching' })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(1);
});

test('a long input scrolls inside its own box instead of widening the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/bracket-matching');
  await page.getByLabel('Bracket string').fill('('.repeat(60) + ')'.repeat(60));
  await expect(answer(page)).toContainText('Balanced');
  expect(await sideways(page)).toBeLessThanOrEqual(1);
});

test('the "top" marker does not overlap the index text on the stack card', async ({ page }) => {
  await page.goto('/algorithms/bracket-matching');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Next step' }).click(); // push ( then push {
  const marker = await page.getByText('top', { exact: true }).boundingBox();
  const index = await page.getByText('index 1', { exact: true }).first().boundingBox();
  expect(marker).not.toBeNull();
  expect(index).not.toBeNull();
  const overlap = marker!.x < index!.x + index!.width && index!.x < marker!.x + marker!.width
    && marker!.y < index!.y + index!.height && index!.y < marker!.y + marker!.height;
  expect(overlap).toBe(false);
});

test('code lines are fully visible on a desktop screen', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto('/algorithms/bracket-matching');
  const clipped = await page.evaluate(() =>
    [...document.querySelectorAll('section[aria-label="C++ code"] ol')].some((ol) => ol.scrollWidth > ol.clientWidth + 1));
  expect(clipped).toBe(false);
});
